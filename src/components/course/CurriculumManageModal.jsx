import { useState } from 'react';
import Modal from '../survey/Modal';
import { courseAdminApi } from '../../api/course/courseAdminApi';
import styles from './CurriculumManageModal.module.css';

/**
 * 커리큘럼(과정 마스터) 등록 / 이름 변경 / 삭제 관리 모달
 */
export default function CurriculumManageModal({
  curriculums,
  autoSelectOnCreate = false,
  initialEditCurriculumId = null,
  onClose,
  onRefresh,
  onCreated,
}) {
  const initialTarget = initialEditCurriculumId
    ? curriculums.find((c) => c.id === initialEditCurriculumId)
    : null;

  const [newName, setNewName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // 인라인 수정 상태
  const [editingId, setEditingId] = useState(initialTarget ? initialTarget.id : null);
  const [editingName, setEditingName] = useState(
    initialTarget ? initialTarget.curriculumName || '' : '',
  );

  // 신규 커리큘럼 등록
  const handleCreate = async (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      alert('커리큘럼명을 입력해 주세요.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await courseAdminApi.createCurriculum({ curriculumName: trimmed });
      const createdId = res?.data;
      setNewName('');
      await onRefresh?.();

      if (autoSelectOnCreate && createdId) {
        onCreated?.(createdId, trimmed);
        onClose();
        return;
      }
      alert('커리큘럼이 등록되었습니다.');
    } catch (err) {
      console.error('커리큘럼 등록 실패:', err);
      alert(err.message || '커리큘럼 등록 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  // 인라인 수정 시작
  const startEdit = (cr) => {
    setEditingId(cr.id);
    setEditingName(cr.curriculumName || '');
  };

  // 인라인 수정 취소
  const cancelEdit = () => {
    setEditingId(null);
    setEditingName('');
  };

  // 인라인 수정 저장
  const handleSaveEdit = async (cr) => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      alert('커리큘럼명을 입력해 주세요.');
      return;
    }
    if (trimmed === cr.curriculumName) {
      cancelEdit();
      return;
    }

    setSubmitting(true);
    try {
      await courseAdminApi.updateCurriculum(cr.id, { curriculumName: trimmed });
      cancelEdit();
      await onRefresh?.();
    } catch (err) {
      console.error('커리큘럼 수정 실패:', err);
      alert(err.message || '커리큘럼 수정 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  // 커리큘럼 삭제 (0기수만 삭제 가능)
  const handleDelete = async (cr) => {
    if ((cr.cohortCount ?? 0) > 0) {
      alert('개설된 기수가 존재하는 커리큘럼은 삭제할 수 없습니다.');
      return;
    }
    if (!window.confirm(`'${cr.curriculumName}' 커리큘럼을 삭제하시겠습니까?`)) {
      return;
    }

    setSubmitting(true);
    try {
      await courseAdminApi.removeCurriculum(cr.id);
      await onRefresh?.(cr.id);
    } catch (err) {
      console.error('커리큘럼 삭제 실패:', err);
      alert(err.message || '커리큘럼 삭제 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal labelledBy="curriculum-manage-title" onClose={onClose} closeOnBackdrop>
      <div className={styles.modalDialog}>
        <div className={styles.modalHeader}>
          <div>
            <h3 id="curriculum-manage-title" className={styles.headerTitle}>
              커리큘럼 관리
            </h3>
            <p className={styles.headerSubtitle}>
              과정 개설의 기준이 되는 커리큘럼을 등록·수정하거나, 기수가 없는 커리큘럼을 삭제합니다.
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>

        {/* 신규 커리큘럼 등록 */}
        <form onSubmit={handleCreate} className={styles.createSection}>
          <label htmlFor="new-curriculum-name" className={styles.sectionLabel}>
            새 커리큘럼 등록
          </label>
          <div className={styles.createRow}>
            <input
              id="new-curriculum-name"
              type="text"
              className={styles.textInput}
              placeholder="예: 클라우드 기반 풀스택 개발자 과정"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              disabled={submitting}
              autoFocus={autoSelectOnCreate}
            />
            <button type="submit" className={styles.primaryBtn} disabled={submitting}>
              {submitting ? '처리 중...' : '+ 등록'}
            </button>
          </div>
        </form>

        {/* 기존 커리큘럼 목록 */}
        <div className={styles.listSection}>
          {curriculums.length === 0 ? (
            <div className={styles.emptyText}>등록된 커리큘럼이 없습니다.</div>
          ) : (
            <div className={styles.list}>
              {curriculums.map((cr) => {
                const isEditing = editingId === cr.id;
                const cohortCount = cr.cohortCount ?? 0;
                return (
                  <div key={cr.id} className={styles.itemRow}>
                    <div className={styles.itemInfo}>
                      {isEditing ? (
                        <input
                          type="text"
                          className={styles.editInput}
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          disabled={submitting}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveEdit(cr);
                            } else if (e.key === 'Escape') {
                              cancelEdit();
                            }
                          }}
                          autoFocus
                        />
                      ) : (
                        <>
                          <span className={styles.itemName} title={cr.curriculumName}>
                            {cr.curriculumName}
                          </span>
                          <span
                            className={`${styles.cohortBadge} ${
                              cohortCount === 0 ? styles.cohortBadgeEmpty : ''
                            }`}
                          >
                            {cohortCount}기수
                          </span>
                        </>
                      )}
                    </div>

                    <div className={styles.itemActions}>
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            className={`${styles.smallBtn} ${styles.smallSaveBtn}`}
                            onClick={() => handleSaveEdit(cr)}
                            disabled={submitting}
                          >
                            저장
                          </button>
                          <button
                            type="button"
                            className={styles.smallBtn}
                            onClick={cancelEdit}
                            disabled={submitting}
                          >
                            취소
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className={styles.smallBtn}
                            onClick={() => startEdit(cr)}
                            disabled={submitting}
                          >
                            이름 변경
                          </button>
                          <button
                            type="button"
                            className={`${styles.smallBtn} ${styles.smallDangerBtn}`}
                            onClick={() => handleDelete(cr)}
                            disabled={submitting || cohortCount > 0}
                            title={
                              cohortCount > 0
                                ? '개설된 기수가 있어 삭제할 수 없습니다.'
                                : '커리큘럼 삭제'
                            }
                          >
                            삭제
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className={styles.modalFooter}>
          <button type="button" className={styles.closeFooterBtn} onClick={onClose}>
            닫기
          </button>
        </div>
      </div>
    </Modal>
  );
}
