import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchRoleManageData,
  createRole,
  updateRole,
  deleteRole,
  updateRoleActions,
  clearRoleError,
} from '../../store/slices/roleSlice';
import { fetchMe } from '../../store/slices/AuthSliceStore';
import { roleApi } from '../../api/role/roleApi';
import { matchesAnyField } from '../../utils/searchMatch';
import styles from './RoleManagePage.module.css';

/**
 * 역할/권한 관리 페이지 (6단계 완성: 역할 CRUD + 부모-자식 권한 제약 + 리소스/메뉴 뷰 전환)
 */
export default function RoleManagePage() {
  const dispatch = useDispatch();

  // 1) Redux store에서 서버 데이터 및 로딩/저장/에러 상태 구독
  const { roles, allActions, menuTree, loading, saving, error } = useSelector((state) => state.role);

  // 2) 화면 전용 로컬 UI 상태
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [isNewMode, setIsNewMode] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [viewMode, setViewMode] = useState('RESOURCE'); // 'RESOURCE' | 'MENU'
  const [formData, setFormData] = useState({
    roleCode: '',
    roleName: '',
    parentRoleId: '',
    description: '',
  });
  const [selectedRoleActions, setSelectedRoleActions] = useState(new Set());
  const [initialRoleActions, setInitialRoleActions] = useState(new Set());
  const [parentRoleActions, setParentRoleActions] = useState(null); // null = 최상위(제한 없음)

  const reloadData = useCallback(() => dispatch(fetchRoleManageData()), [dispatch]);

  // 마운트 시 역할 목록 / 전체 액션 / 메뉴 트리 병렬 조회
  useEffect(() => {
    reloadData();
  }, [reloadData]);

  // roles 로드 후 아직 선택된 역할이 없으면(새 역할 등록 모드가 아닐 때만) 첫 번째 역할을 자동 선택
  useEffect(() => {
    if (roles.length > 0 && selectedRoleId === null && !isNewMode) {
      setSelectedRoleId(roles[0].id);
    }
  }, [roles, selectedRoleId, isNewMode]);

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || null,
    [roles, selectedRoleId]
  );

  // 시스템 불변 역할(ROLE_SUPER, ROLE_USER)은 권한 세트 수정 불가
  const isImmutableRole =
    selectedRole?.roleCode === 'ROLE_SUPER' || selectedRole?.roleCode === 'ROLE_USER';

  // 선택된 역할이 바뀌면 중앙 폼 + 보유 액션 목록 동기화
  useEffect(() => {
    if (!selectedRole) {
      setSelectedRoleActions(new Set());
      setInitialRoleActions(new Set());
      return;
    }

    setFormData({
      roleCode: (selectedRole.roleCode || '').replace(/^ROLE_/, ''),
      roleName: selectedRole.roleName || '',
      parentRoleId: selectedRole.parentRoleId ?? '',
      description: selectedRole.description || '',
    });

    let cancelled = false;
    roleApi
      .getRoleActionIds(selectedRole.id)
      .then((res) => {
        if (!cancelled) {
          const loaded = new Set(res?.data || []);
          setSelectedRoleActions(loaded);
          setInitialRoleActions(new Set(loaded));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSelectedRoleActions(new Set());
          setInitialRoleActions(new Set());
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedRole]);

  // 상위 역할이 선택되면 상위 역할의 보유 권한을 조회해 상한선으로 사용
  useEffect(() => {
    if (!formData.parentRoleId) {
      setParentRoleActions(null);
      return;
    }

    let cancelled = false;
    roleApi
      .getRoleActionIds(Number(formData.parentRoleId))
      .then((res) => {
        if (!cancelled) setParentRoleActions(new Set(res?.data || []));
      })
      .catch(() => {
        if (!cancelled) setParentRoleActions(null);
      });

    return () => {
      cancelled = true;
    };
  }, [formData.parentRoleId]);

  // 1단 패널: 부모-자식 계층 구조를 평탄화해 depth 계산 + 검색어 필터
  const visibleRoles = useMemo(() => {
    const buildTree = (parentId = null, depth = 0) => {
      const children = roles.filter((r) => (r.parentRoleId ?? null) === parentId);
      return children.flatMap((child) => [
        { ...child, depth },
        ...buildTree(child.id, depth + 1),
      ]);
    };

    const flatTree = buildTree(null, 0);
    if (!searchKeyword.trim()) return flatTree;

    return flatTree.filter((r) => matchesAnyField([r.roleName, r.roleCode], searchKeyword));
  }, [roles, searchKeyword]);

  // 3단 패널(리소스 중심 뷰): allActions를 도메인(resourceName)별로 그룹화
  const domainGroups = useMemo(() => {
    const groups = {};
    allActions.forEach((act) => {
      const domain = act.resourceName || '기타';
      if (!groups[domain]) groups[domain] = [];
      groups[domain].push(act);
    });
    return Object.entries(groups).map(([domain, actions]) => ({ domain, actions }));
  }, [allActions]);

  // 선택된 역할의 모든 하위(자손) 역할 목록 (연쇄 권한 회수 경고 및 순환 참조 방지용)
  const descendantRoles = useMemo(() => {
    if (!selectedRole) return [];
    const list = [];
    const collectDescendants = (parentId) => {
      roles
        .filter((r) => r.parentRoleId === parentId)
        .forEach((child) => {
          list.push(child);
          collectDescendants(child.id);
        });
    };
    collectDescendants(selectedRole.id);
    return list;
  }, [roles, selectedRole]);

  // 상위 역할 드롭다운에서 제외할 ID 목록 (자기 자신 + 모든 자손 역할 -> 순환 참조 방지)
  const excludedParentIds = useMemo(() => {
    if (!selectedRole) return new Set();
    return new Set([selectedRole.id, ...descendantRoles.map((r) => r.id)]);
  }, [selectedRole, descendantRoles]);

  // 상위 역할 권한 회수 시 하위 역할 연쇄 회수 사전 경고
  const confirmCascadeRevocationIfNeeded = () => {
    if (!selectedRole || isImmutableRole || descendantRoles.length === 0) {
      return true;
    }
    const revokedCount = Array.from(initialRoleActions).filter(
      (id) => !selectedRoleActions.has(id)
    ).length;
    if (revokedCount === 0) {
      return true;
    }
    const affectedList = descendantRoles
      .map((r) => `- ${r.roleName} (${r.roleCode})`)
      .join('\n');
    return window.confirm(
      `'${selectedRole.roleName}' 역할에서 ${revokedCount}개 권한이 해제됩니다.\n\n` +
        `아래 하위 역할에서도 해당 권한이 함께 연쇄 회수됩니다:\n${affectedList}\n\n` +
        `계속 저장하시겠습니까?`
    );
  };

  // 상위 역할 보유 권한 일괄 복사
  const handleCopyParentActions = () => {
    if (isImmutableRole || parentRoleActions === null) return;
    setSelectedRoleActions(new Set(parentRoleActions));
  };

  // 선택된 권한 전체 해제
  const handleClearAllActions = () => {
    if (isImmutableRole) return;
    setSelectedRoleActions(new Set());
  };

  // 새 역할 등록 모드 전환
  const handleStartNewRole = () => {
    setIsNewMode(true);
    setSelectedRoleId(null);
    setFormData({ roleCode: '', roleName: '', parentRoleId: '', description: '' });
    setSelectedRoleActions(new Set());
    setInitialRoleActions(new Set());
    dispatch(clearRoleError());
  };

  // 기존 역할 선택
  const handleSelectRole = (roleId) => {
    setIsNewMode(false);
    setSelectedRoleId(roleId);
  };

  // 역할 등록 또는 수정 저장
  const handleSaveRole = async () => {
    const codeSuffix = formData.roleCode.trim().toUpperCase().replace(/^ROLE_/, '');
    if (!selectedRole && !codeSuffix) {
      alert('역할 코드를 입력해 주세요.');
      return;
    }
    if (!formData.roleName.trim()) {
      alert('역할명을 입력해 주세요.');
      return;
    }

    const payload = {
      roleName: formData.roleName.trim(),
      parentRoleId: formData.parentRoleId ? Number(formData.parentRoleId) : null,
      description: formData.description.trim(),
      actionIds: isImmutableRole ? null : Array.from(selectedRoleActions),
    };

    try {
      if (!selectedRole) {
        payload.roleCode = `ROLE_${codeSuffix}`;
        const created = await dispatch(createRole(payload)).unwrap();
        alert('신규 역할이 성공적으로 등록되었습니다.');
        setIsNewMode(false);
        await reloadData();
        if (created?.id) setSelectedRoleId(created.id);
      } else {
        if (!confirmCascadeRevocationIfNeeded()) return;
        await dispatch(updateRole({ roleId: selectedRole.id, payload })).unwrap();
        if (!isImmutableRole) {
          setInitialRoleActions(new Set(selectedRoleActions));
        }
        alert(
          isImmutableRole
            ? '역할 기본 정보가 성공적으로 수정되었습니다.'
            : '역할 정보 및 권한 매핑이 성공적으로 수정되었습니다.'
        );
        await reloadData();
      }
    } catch (err) {
      if (err?.code === 'ROLE_PERMISSION_EXCEEDS_PARENT') {
        alert('저장 실패: 자식 역할의 권한은 상위 역할의 권한 범위를 초과할 수 없습니다.');
      } else {
        alert(err?.message || '저장 중 오류가 발생했습니다.');
      }
    }
  };

  // 역할 삭제
  const handleDeleteRole = async () => {
    if (!selectedRole) return;
    if (selectedRole.systemYn === 'Y') {
      alert('시스템 필수 역할은 삭제할 수 없습니다.');
      return;
    }
    if (!window.confirm(`'${selectedRole.roleName}' 역할을 삭제하시겠습니까?`)) return;

    try {
      await dispatch(deleteRole(selectedRole.id)).unwrap();
      alert('역할이 삭제되었습니다.');
      setSelectedRoleId(null);
      await reloadData();
    } catch (err) {
      alert(err?.message || '역할 삭제 중 오류가 발생했습니다.');
    }
  };

  // 권한 매핑 단독 저장
  const handleSaveActions = async () => {
    if (!selectedRole) return;
    if (!confirmCascadeRevocationIfNeeded()) return;
    try {
      await dispatch(
        updateRoleActions({
          roleId: selectedRole.id,
          actionIds: Array.from(selectedRoleActions),
        })
      ).unwrap();
      alert('기능 권한 매트릭스가 성공적으로 갱신되었습니다.');
      // 서버의 연쇄 회수(Cascade Revocation) 결과를 반영하기 위해 최신 액션 재조회
      const res = await roleApi.getRoleActionIds(selectedRole.id);
      const refreshed = new Set(res?.data || []);
      setSelectedRoleActions(refreshed);
      setInitialRoleActions(new Set(refreshed));
      dispatch(fetchMe());
    } catch (err) {
      if (err?.code === 'ROLE_PERMISSION_EXCEEDS_PARENT') {
        alert('권한 저장 실패: 상위 역할이 보유하지 않은 권한이 포함되어 있습니다.');
      } else {
        alert(err?.message || '권한 저장 중 오류가 발생했습니다.');
      }
    }
  };

  // 개별 액션 체크박스 토글
  const handleToggleAction = (actionId) => {
    if (isImmutableRole) return;
    setSelectedRoleActions((prev) => {
      const next = new Set(prev);
      if (next.has(actionId)) next.delete(actionId);
      else next.add(actionId);
      return next;
    });
  };

  // 도메인 카드 전체 선택/해제 (상위 역할이 허용한 액션만 대상)
  const handleToggleDomainGroup = (actions) => {
    if (isImmutableRole) return;
    const allowedIds = actions
      .filter((act) => parentRoleActions === null || parentRoleActions.has(act.id))
      .map((act) => act.id);
    if (allowedIds.length === 0) return;

    const allChecked = allowedIds.every((id) => selectedRoleActions.has(id));
    setSelectedRoleActions((prev) => {
      const next = new Set(prev);
      allowedIds.forEach((id) => {
        if (allChecked) next.delete(id);
        else next.add(id);
      });
      return next;
    });
  };

  // 리소스 뷰 / 메뉴 뷰 공통 액션 체크박스 아이템 렌더링
  const renderActionItem = (act) => {
    const isChecked = selectedRoleActions.has(act.id);
    const isParentAllowed = parentRoleActions === null || parentRoleActions.has(act.id);

    return (
      <label
        key={act.id}
        className={`${styles.actionItem} ${
          !isParentAllowed || isImmutableRole ? styles.actionItemDisabled : ''
        }`}
        title={
          !isParentAllowed
            ? '상위 역할이 보유하지 않은 권한이므로 부여할 수 없습니다.'
            : isImmutableRole
            ? '시스템 고유 역할의 권한 세트는 수정할 수 없습니다.'
            : act.description || act.actionCode
        }
      >
        <input
          type="checkbox"
          className={styles.actionCheckbox}
          checked={isChecked}
          disabled={!isParentAllowed || isImmutableRole}
          onChange={() => handleToggleAction(act.id)}
        />
        <span className={styles.actionName}>{act.actionName || act.actionCode}</span>
        <span
          className={`${styles.actionTypeBadge} ${
            act.actionType === 'EXEC' ? styles.badgeExec : styles.badgeRead
          }`}
        >
          {act.actionType || 'READ'}
        </span>
      </label>
    );
  };

  // 메뉴 노드 및 하위 메뉴의 모든 액션을 중복 없이 수집 (전체 토글용)
  const collectMenuActions = (node) => {
    const map = new Map();
    const walk = (item) => {
      (item.actions || []).forEach((act) => {
        if (!map.has(act.id)) map.set(act.id, act);
      });
      (item.children || []).forEach(walk);
    };
    walk(node);
    return Array.from(map.values());
  };

  // 메뉴 계층 뷰 재귀 렌더링
  const renderMenuNode = (node, depth = 0) => {
    const nodeActions = node.actions || [];
    const subTreeActions = collectMenuActions(node);
    const children = node.children || [];

    if (subTreeActions.length === 0) return null;

    if (depth === 0) {
      return (
        <div key={node.menuId} className={styles.domainCard}>
          <div className={styles.domainHeader}>
            <div className={styles.domainTitle}>
              <span>{node.menuName}</span>
              {node.menuUrl && <span className={styles.menuUrlTag}>{node.menuUrl}</span>}
              <span className={styles.panelBadge}>{subTreeActions.length}개 기능</span>
            </div>
            {!isImmutableRole && subTreeActions.length > 0 && (
              <button
                type="button"
                className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSmall}`}
                onClick={() => handleToggleDomainGroup(subTreeActions)}
              >
                전체 토글
              </button>
            )}
          </div>

          {nodeActions.length > 0 && (
            <div className={styles.domainActionsList}>
              {nodeActions.map(renderActionItem)}
            </div>
          )}

          {children.length > 0 && (
            <div className={styles.menuChildrenWrap}>
              {children.map((child) => renderMenuNode(child, depth + 1))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div key={node.menuId} className={styles.menuSubBlock}>
        <div className={styles.menuSubHeader}>
          <div className={styles.menuSubTitle}>
            <span>{node.menuName}</span>
            {node.menuUrl && <span className={styles.menuUrlTag}>{node.menuUrl}</span>}
            <span className={styles.panelBadge}>{subTreeActions.length}개 기능</span>
          </div>
          {!isImmutableRole && subTreeActions.length > 0 && (
            <button
              type="button"
              className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSmall}`}
              onClick={() => handleToggleDomainGroup(subTreeActions)}
            >
              전체 토글
            </button>
          )}
        </div>

        {nodeActions.length > 0 && (
          <div className={styles.menuSubActionsList}>
            {nodeActions.map(renderActionItem)}
          </div>
        )}

        {children.length > 0 && (
          <div>
            {children.map((child) => renderMenuNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  if (loading && roles.length === 0) {
    return <div className={styles.loadingOverlay}>데이터를 불러오는 중입니다...</div>;
  }

  return (
    <div className={styles.container}>
      {/* 상단 헤더 */}
      <div className={styles.headerRow}>
        <div className={styles.titleArea}>
          <h2>역할 및 권한 관리</h2>
          <p>역할 계층 구조를 관리하고 각 역할에 허용할 세부 기능 권한을 설정합니다.</p>
        </div>
        <div className={styles.viewModeToggle}>
          <button
            type="button"
            className={`${styles.toggleBtn} ${viewMode === 'RESOURCE' ? styles.toggleBtnActive : ''}`}
            onClick={() => setViewMode('RESOURCE')}
          >
            리소스 중심 뷰
          </button>
          <button
            type="button"
            className={`${styles.toggleBtn} ${viewMode === 'MENU' ? styles.toggleBtnActive : ''}`}
            onClick={() => setViewMode('MENU')}
          >
            메뉴 계층 뷰
          </button>
        </div>
      </div>

      {error && (
        <div className={styles.alertBanner}>
          <span>⚠️ {error.message || '오류가 발생했습니다.'}</span>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSmall}`}
            onClick={() => dispatch(clearRoleError())}
          >
            닫기
          </button>
        </div>
      )}

      {/* 3단 패널 레이아웃 */}
      <div className={styles.panelLayout}>
        {/* [1단] 좌측: 역할 계층 목록 */}
        <section className={styles.panelCol1}>
          <div className={styles.panelBox}>
            <div className={styles.panelHeader}>
              <div className={styles.panelTitle}>
                <span>역할 목록</span>
                <span className={styles.panelBadge}>{roles.length}</span>
              </div>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSmall}`}
                onClick={handleStartNewRole}
              >
                + 새 역할
              </button>
            </div>

            <div className={styles.panelBody}>
              <div className={styles.treeSearch}>
                <input
                  type="text"
                  className={styles.searchInput}
                  placeholder="역할명 또는 코드 검색..."
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                />
              </div>

              <div className={styles.treeList}>
                {visibleRoles.map((node) => {
                  const isSelected = node.id === selectedRoleId;
                  return (
                    <div
                      key={node.id}
                      className={`${styles.treeNode} ${isSelected ? styles.treeNodeSelected : ''}`}
                      style={{ paddingLeft: `${12 + node.depth * 18}px` }}
                      onClick={() => handleSelectRole(node.id)}
                    >
                      {node.depth > 0 && <span className={styles.treeIndentLine}>└</span>}
                      <div className={styles.roleLabelArea}>
                        <div className={styles.roleNameRow}>
                          <span className={styles.roleNameText}>{node.roleName}</span>
                          {node.systemYn === 'Y' && (
                            <span className={styles.systemBadge}>시스템</span>
                          )}
                        </div>
                        <span className={styles.roleCodeText}>{node.roleCode}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* [2단] 중앙: 역할 기본 정보 폼 + 저장/삭제 */}
        <section className={styles.panelCol2}>
          <div className={styles.panelBox}>
            <div className={styles.panelHeader}>
              <div className={styles.panelTitle}>
                <span>{selectedRole ? '역할 정보' : '새 역할 등록'}</span>
                {isImmutableRole && <span className={styles.systemBadge}>🔒 시스템 불변 역할</span>}
                {!isImmutableRole && selectedRole?.systemYn === 'Y' && (
                  <span className={styles.systemBadge}>시스템 필수 역할</span>
                )}
              </div>
            </div>

            <div className={styles.panelBody}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>
                  역할 코드 <span className={styles.formLabelReq}>*</span>
                </label>
                <div className={styles.inputPrefixGroup}>
                  <span className={styles.inputPrefix}>ROLE_</span>
                  <input
                    type="text"
                    className={`${styles.formInput} ${styles.inputWithPrefix}`}
                    value={formData.roleCode}
                    disabled={Boolean(selectedRole)}
                    onChange={(e) => setFormData((prev) => ({ ...prev, roleCode: e.target.value }))}
                    placeholder="예: MANAGER"
                  />
                </div>
                {!selectedRole && (
                  <span className={styles.helpText}>
                    ROLE_ 접두사는 자동 적용되며, 등록 시 대문자로 변환됩니다.
                  </span>
                )}
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>
                  역할명 <span className={styles.formLabelReq}>*</span>
                </label>
                <input
                  type="text"
                  className={styles.formInput}
                  value={formData.roleName}
                  onChange={(e) => setFormData((prev) => ({ ...prev, roleName: e.target.value }))}
                  placeholder="예: 운영 매니저"
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>상위 역할</label>
                <select
                  className={styles.formSelect}
                  value={formData.parentRoleId}
                  disabled={selectedRole?.systemYn === 'Y'}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, parentRoleId: e.target.value }))
                  }
                >
                  <option value="">최상위 (없음)</option>
                  {roles
                    .filter((r) => !excludedParentIds.has(r.id))
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.roleName} ({r.roleCode})
                      </option>
                    ))}
                </select>
                <span className={styles.helpText}>
                  상위 역할은 권한 자동 상속이 아닌 &apos;권한 상한선&apos;입니다. 상위 역할이 보유한 권한 범위 내에서만 부여할 수 있습니다.
                </span>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>설명</label>
                <textarea
                  className={styles.formTextarea}
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="역할에 대한 설명을 입력하세요."
                />
              </div>
            </div>

            <div className={styles.panelFooter}>
              {!isNewMode && selectedRole && selectedRole.systemYn !== 'Y' && (
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnDanger}`}
                  onClick={handleDeleteRole}
                  disabled={saving}
                >
                  역할 삭제
                </button>
              )}
              {isNewMode && (
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnSecondary}`}
                  onClick={() => {
                    if (roles.length > 0) handleSelectRole(roles[0].id);
                  }}
                  disabled={saving}
                >
                  취소
                </button>
              )}
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPrimary}`}
                onClick={handleSaveRole}
                disabled={saving}
              >
                {saving ? '저장중...' : selectedRole ? '정보 저장' : '역할 등록'}
              </button>
            </div>
          </div>
        </section>

        {/* [3단] 우측: 권한 매핑 (리소스 중심 뷰 / 메뉴 계층 뷰) */}
        <section className={styles.panelCol3}>
          <div className={styles.panelBox}>
            <div className={styles.panelHeader}>
              <div className={styles.panelTitle}>
                <span>
                  {viewMode === 'RESOURCE' ? '권한 매핑 (리소스 중심)' : '권한 매핑 (메뉴 계층)'}
                </span>
                <span className={styles.panelBadge}>{selectedRoleActions.size}개 선택</span>
              </div>
              <div className={styles.headerActions}>
                {!isImmutableRole && parentRoleActions !== null && (
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSmall}`}
                    onClick={handleCopyParentActions}
                    disabled={saving || parentRoleActions.size === 0}
                    title="선택한 상위 역할이 보유한 권한을 한 번에 복사합니다."
                  >
                    상위 역할 권한 복사
                  </button>
                )}
                {!isImmutableRole && (
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSmall}`}
                    onClick={handleClearAllActions}
                    disabled={saving || selectedRoleActions.size === 0}
                    title="선택된 권한을 모두 해제합니다."
                  >
                    전체 해제
                  </button>
                )}
                {selectedRole && !isImmutableRole && (
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSmall}`}
                    onClick={handleSaveActions}
                    disabled={saving}
                  >
                    {saving ? '저장중...' : '권한 저장'}
                  </button>
                )}
              </div>
            </div>

            <div className={styles.panelBody}>
              {parentRoleActions !== null && (
                <div className={styles.ceilingBanner}>
                  ℹ️ 상위 역할의 권한이 자동 상속되지 않습니다. 상위 역할이 보유한 권한 범위(상한선) 내에서 필요한 권한을 직접 선택해 부여하세요.
                </div>
              )}
              {!isImmutableRole && descendantRoles.length > 0 && (
                <div className={`${styles.ceilingBanner} ${styles.ceilingBannerWarning}`}>
                  ⚠️ 하위 역할({descendantRoles.map((r) => r.roleName).join(', ')})이 연결되어 있습니다. 이 역할에서 권한을 해제하면 하위 역할에서도 함께 연쇄 회수됩니다.
                </div>
              )}

              {viewMode === 'RESOURCE' && (
                <div className={styles.matrixGrid}>
                  {domainGroups.map(({ domain, actions }) => (
                    <div key={domain} className={styles.domainCard}>
                      <div className={styles.domainHeader}>
                        <div className={styles.domainTitle}>
                          <span>{domain}</span>
                          <span className={styles.panelBadge}>{actions.length}개 기능</span>
                        </div>
                        {!isImmutableRole && (
                          <button
                            type="button"
                            className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSmall}`}
                            onClick={() => handleToggleDomainGroup(actions)}
                          >
                            전체 토글
                          </button>
                        )}
                      </div>

                      <div className={styles.domainActionsList}>
                        {actions.map(renderActionItem)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {viewMode === 'MENU' && (
                menuTree.length === 0 ? (
                  <div className={styles.emptyState}>등록된 메뉴 계층 정보가 없습니다.</div>
                ) : (
                  <div className={styles.matrixGrid}>
                    {menuTree.map((rootNode) => renderMenuNode(rootNode, 0))}
                  </div>
                )
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
