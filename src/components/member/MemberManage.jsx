import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { deleteMember, getMembers, resetMemberPassword } from '../../api/memberApi';
import { roleApi } from '../../api/role/roleApi';
import { isSuper } from '../../router/roles';
import { matchesKeyword } from '../../utils/searchMatch';
import MemberForm from './MemberForm';
import TempPasswordDialog from './TempPasswordDialog';
import {
  getAssignableRoles,
  LOCK_FAIL_COUNT,
  PAGE_SIZE_OPTIONS,
  toDashDate,
  toDotDate,
} from './memberModel';
import styles from './MemberManage.module.css';

const EMPTY_FILTER = { courseId: '', roleCode: '', keyword: '' };

/** 돋보기 아이콘 (조회 버튼) */
function SearchIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2.2" />
      <path d="M20 20L16.5 16.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/** 회원 등록 아이콘 (사람 두 명) */
function MembersIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 19.5c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6v.5h-13v-.5Z" />
      <circle cx="17" cy="9" r="2.8" />
      <path d="M16.6 13.6c3 .1 5 2.2 5 5.4v1h-4.4v-.5c0-2.4-.8-4.4-2.3-5.6.5-.2 1.1-.3 1.7-.3Z" />
    </svg>
  );
}

/**
 * [SYSTEM MENU > 회원 관리] 화면 (학사 관리자·최고 관리자 — 라우터 RequireAdmin)
 * - 검색: 과정(서버 courseId) · 역할(서버 roleCode) · 이름(화면 필터 — 이름은 서버에 암호화 저장되어 서버 검색 불가)
 * - 목록: 서버가 전체를 주므로 페이지 나누기는 화면에서 한다
 * - 버튼: 회원 등록(아래에 폼 펼침) · 임시 비밀번호 발급 · 삭제 · 수정
 */
export default function MemberManage() {
  const loginMember = useSelector((state) => state.auth.member);
  const courses = useSelector((state) => state.course.list);
  const isSuperUser = isSuper(loginMember);

  // 검색 입력값(draft)과 [조회]로 적용된 값(query)을 나눈다
  const [draft, setDraft] = useState(EMPTY_FILTER);
  const [query, setQuery] = useState({ ...EMPTY_FILTER, seq: 0 });

  // 불러온 목록 { seq, list, error } — 조회 조건이 바뀌면 이전 결과는 무시
  const [loaded, setLoaded] = useState(null);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);
  const [page, setPage] = useState(1);
  const [checkedIds, setCheckedIds] = useState(() => new Set());

  // 아래 폼: null | { mode: 'create' } | { mode: 'edit', member }
  const [form, setForm] = useState(null);
  const [tempResult, setTempResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  // 역할 검색 조건 — 역할/권한 관리에서 등록한 역할까지 서버에서 받는다
  // (최고 관리자 항목은 최고 관리자로 로그인한 경우에만 서버가 내려준다)
  // 불러오지 못하면 기본 역할 상수로 대신한다
  const [roleFilterOptions, setRoleFilterOptions] = useState(() =>
    getAssignableRoles(isSuperUser),
  );
  useEffect(() => {
    let ignore = false;
    roleApi
      .getRoleOptions()
      .then((res) => {
        const roles = res?.data;
        if (!ignore && Array.isArray(roles)) {
          // setRoleFilterOptions(roles.map((role) => ({ code: role.roleCode, name: role.roleName })));
          setRoleFilterOptions(
            roles.map((role) => ({ id: role.id, code: role.roleCode, name: role.roleName })),
          );
        }
      })
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;
    const { seq, courseId, roleCode } = query;
    getMembers({ courseId, roleCode })
      .then((data) => {
        if (!ignore) setLoaded({ seq, list: data?.memberList ?? [], error: '' });
      })
      .catch((err) => {
        if (!ignore) {
          setLoaded({ seq, list: [], error: err?.message || '회원 목록을 불러오지 못했습니다.' });
        }
      });
    return () => {
      ignore = true;
    };
  }, [query]);

  const current = loaded?.seq === query.seq ? loaded : null;

  // 이름 검색은 화면에서 (공백 무시·부분 일치, 대소문자 무시)
  const filtered = useMemo(() => {
    const list = current?.list ?? [];
    if (!query.keyword.trim()) return list;
    return list.filter((m) => matchesKeyword(m.memberName, query.keyword));
  }, [current, query.keyword]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const checkedMembers = filtered.filter((m) => checkedIds.has(m.id));
  const allPageChecked = pageRows.length > 0 && pageRows.every((m) => checkedIds.has(m.id));

  /** 목록 다시 불러오기 (조회 조건 유지) */
  const reload = () => setQuery((prev) => ({ ...prev, seq: prev.seq + 1 }));

  const handleSearch = (e) => {
    e.preventDefault();
    setQuery((prev) => ({ ...draft, seq: prev.seq + 1 }));
    setPage(1);
    setCheckedIds(new Set());
    setNotice('');
  };

  const handleDraftChange = (e) => {
    const { name, value } = e.target;
    setDraft((prev) => ({ ...prev, [name]: value }));
  };

  const toggleOne = (id) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllOnPage = () => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      pageRows.forEach((m) => (allPageChecked ? next.delete(m.id) : next.add(m.id)));
      return next;
    });
  };

  /** 수정·임시 비밀번호는 한 명만 선택했을 때 */
  const requireSingle = (action) => {
    if (checkedMembers.length !== 1) {
      window.alert(`${action}할 회원을 한 명만 선택하세요.`);
      return null;
    }
    return checkedMembers[0];
  };

  const handleOpenCreate = () => {
    setNotice('');
    setForm((prev) => (prev?.mode === 'create' ? null : { mode: 'create' }));
  };

  const handleOpenEdit = () => {
    const member = requireSingle('수정');
    if (!member) return;
    setNotice('');
    setForm({ mode: 'edit', member });
  };

  const handleSaved = (saved) => {
    const wasEdit = form?.mode === 'edit';
    setForm(null);
    setCheckedIds(new Set());
    setNotice(
      wasEdit
        ? `${saved?.loginId ?? ''} 회원 정보가 수정되었습니다.`
        : `${saved?.loginId ?? ''} 회원이 등록되었습니다.`,
    );
    reload();
  };

  const handleResetPassword = async () => {
    const member = requireSingle('임시 비밀번호를 발급');
    if (!member) return;
    if (
      !window.confirm(
        `${member.loginId} 회원에게 임시 비밀번호를 발급하시겠습니까?\n기존 비밀번호는 더 이상 사용할 수 없습니다.`,
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const result = await resetMemberPassword(member.id);
      setTempResult(result);
      reload(); // 실패 횟수·잠금이 초기화되므로 목록 갱신
    } catch (err) {
      window.alert(err?.message || '임시 비밀번호를 발급하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (checkedMembers.length === 0) {
      window.alert('삭제할 회원을 선택하세요.');
      return;
    }
    if (checkedMembers.some((m) => m.id === loginMember?.id)) {
      window.alert('본인 계정은 삭제할 수 없습니다.');
      return;
    }
    const names = checkedMembers.map((m) => m.loginId).join(', ');
    if (!window.confirm(`선택한 회원 ${checkedMembers.length}명을 삭제하시겠습니까?\n(${names})`)) {
      return;
    }

    setBusy(true);
    const failed = [];
    for (const member of checkedMembers) {
      try {
        await deleteMember(member.id);
      } catch (err) {
        failed.push(`${member.loginId}: ${err?.message || '삭제 실패'}`);
      }
    }
    setBusy(false);

    // 삭제한 회원이 수정 폼에 열려 있으면 닫는다
    if (form?.mode === 'edit' && checkedMembers.some((m) => m.id === form.member.id)) setForm(null);
    setCheckedIds(new Set());
    const deletedCount = checkedMembers.length - failed.length;
    setNotice(deletedCount > 0 ? `회원 ${deletedCount}명이 삭제되었습니다.` : '');
    if (failed.length > 0) window.alert(`일부 회원을 삭제하지 못했습니다.\n${failed.join('\n')}`);
    reload();
  };

  let emptyMessage = '조회된 회원이 없습니다.';
  if (!current) emptyMessage = '회원 목록을 불러오는 중입니다.';
  else if (current.error) emptyMessage = current.error;

  return (
    <div className={styles.page}>
      <h1 className={styles.pageTitle}>회원 관리</h1>

      {/* 검색 블럭 */}
      <form className={styles.searchCard} onSubmit={handleSearch}>
        <div className={styles.searchGrid}>
          <label className={styles.searchLabel} htmlFor="member-filter-course">
            과정 선택
          </label>
          <div className={styles.searchField}>
            <select
              id="member-filter-course"
              name="courseId"
              className={styles.select}
              value={draft.courseId}
              onChange={handleDraftChange}
            >
              <option value="">전체 과정</option>
              {courses.map((course) => (
                <option key={course.courseId} value={course.courseId}>
                  {course.courseName} {course.cohortNo}기
                </option>
              ))}
            </select>
          </div>

          <label className={styles.searchLabel} htmlFor="member-filter-role">
            역할
          </label>
          <div className={styles.searchField}>
            <select
              id="member-filter-role"
              name="roleCode"
              className={styles.select}
              value={draft.roleCode}
              onChange={handleDraftChange}
            >
              <option value="">전체</option>
              {roleFilterOptions.map((role) => (
                <option key={role.code} value={role.code}>
                  {role.name}
                </option>
              ))}
            </select>
          </div>

          <label className={styles.searchLabel} htmlFor="member-filter-keyword">
            이름 검색
          </label>
          <div className={styles.searchField}>
            <input
              id="member-filter-keyword"
              name="keyword"
              className={[styles.input, styles.keywordInput].join(' ')}
              value={draft.keyword}
              onChange={handleDraftChange}
              placeholder="이름을 입력하세요."
              autoComplete="off"
            />
          </div>
        </div>

        <button type="submit" className={styles.searchButton}>
          <SearchIcon />
          조회
        </button>
      </form>

      {/* 조회 결과 블럭 */}
      <section className={styles.resultCard} aria-label="회원 목록">
        <div className={styles.resultHeader}>
          <p className={styles.total}>
            총 <strong>{filtered.length}</strong>건
            {notice && <span className={styles.notice}>{notice}</span>}
          </p>
          <label className={styles.pageSizeLabel}>
            페이지당 항목 개수 :
            <select
              className={[styles.select, styles.pageSizeSelect].join(' ')}
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <colgroup>
              <col style={{ width: '48px' }} />
              <col style={{ width: '64px' }} />
              <col />
              <col style={{ width: '8%' }} />
              <col style={{ width: '13%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '22%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '10%' }} />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">
                  <input
                    type="checkbox"
                    className={styles.checkbox}
                    checked={allPageChecked}
                    onChange={toggleAllOnPage}
                    disabled={pageRows.length === 0}
                    aria-label="현재 페이지 전체 선택"
                  />
                </th>
                <th scope="col">번호</th>
                <th scope="col">아이디</th>
                <th scope="col">이름</th>
                <th scope="col">역할</th>
                <th scope="col">생일</th>
                <th scope="col">담당/수강 과정</th>
                <th scope="col">로그인 실패 횟수</th>
                <th scope="col">등록일</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className={styles.empty}>
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                pageRows.map((member, index) => {
                  const checked = checkedIds.has(member.id);
                  const locked = member.accountLockYn === 'Y';
                  return (
                    <tr
                      key={member.id}
                      className={checked ? styles.rowChecked : undefined}
                      onClick={() => toggleOne(member.id)}
                    >
                      <td onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          className={styles.checkbox}
                          checked={checked}
                          onChange={() => toggleOne(member.id)}
                          aria-label={`${member.loginId} 선택`}
                        />
                      </td>
                      <td>{(safePage - 1) * pageSize + index + 1}</td>
                      <td title={member.loginId}>{member.loginId}</td>
                      {/* 이름 복호화에 실패하면 서버가 null을 준다 */}
                      <td>{member.memberName || '(이름 없음)'}</td>
                      <td>{member.roleName ?? '-'}</td>
                      <td>{toDotDate(member.birthDt)}</td>
                      <td className={styles.courseCell} title={member.courseNames ?? ''}>
                        {member.courseNames || '-'}
                      </td>
                      <td>
                        <span
                          className={
                            member.pwdFailCnt >= LOCK_FAIL_COUNT ? styles.failHigh : undefined
                          }
                        >
                          {member.pwdFailCnt ?? 0}
                        </span>
                        {locked && <span className={styles.lockBadge}>잠금</span>}
                      </td>
                      <td>{toDashDate(member.crtDt)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <nav className={styles.pagination} aria-label="페이지">
            <button
              type="button"
              className={styles.pageButton}
              onClick={() => setPage(safePage - 1)}
              disabled={safePage <= 1}
              aria-label="이전 페이지"
            >
              ‹
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                className={[styles.pageButton, n === safePage && styles.pageButtonActive]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => setPage(n)}
                aria-current={n === safePage ? 'page' : undefined}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              className={styles.pageButton}
              onClick={() => setPage(safePage + 1)}
              disabled={safePage >= totalPages}
              aria-label="다음 페이지"
            >
              ›
            </button>
          </nav>
        )}
      </section>

      {/* 버튼 줄 */}
      <div className={styles.actionBar}>
        <button
          type="button"
          className={[styles.btnPrimary, styles.btnIcon].join(' ')}
          onClick={handleOpenCreate}
          aria-expanded={form?.mode === 'create'}
        >
          <MembersIcon />
          회원 등록
        </button>
        <div className={styles.actionRight}>
          <button
            type="button"
            className={styles.btnOutline}
            onClick={handleResetPassword}
            disabled={busy}
          >
            임시 비밀번호 발급
          </button>
          <button
            type="button"
            className={styles.btnOutline}
            onClick={handleDelete}
            disabled={busy}
          >
            삭제
          </button>
          <button
            type="button"
            className={styles.btnOutline}
            onClick={handleOpenEdit}
            disabled={busy}
          >
            수정
          </button>
        </div>
      </div>

      {form && (
        <MemberForm
          // 대상이 바뀌면 폼을 새로 그려 입력값을 초기화
          key={form.mode === 'edit' ? `edit-${form.member.id}` : 'create'}
          mode={form.mode}
          member={form.member}
          isSuperUser={isSuperUser}
          isSelf={form.mode === 'edit' && form.member.id === loginMember?.id}
          availableRoles={roleFilterOptions}
          onCancel={() => setForm(null)}
          onSaved={handleSaved}
        />
      )}

      {tempResult && <TempPasswordDialog result={tempResult} onClose={() => setTempResult(null)} />}
    </div>
  );
}
