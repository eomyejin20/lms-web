import { useState, useEffect } from 'react';
import Modal from '../survey/Modal';
import { courseAdminApi } from '../../api/course/courseAdminApi';
import { matchesAnyField } from '../../utils/searchMatch';
import styles from './AssignModal.module.css';

/**
 * 과정 강사 다중 배정 팝업 모달
 */
export default function AssignTutorModal({ course, onClose, onSuccess }) {
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [submitting, setSubmitting] = useState(false);

  // 배정 가능한 강사 목록 로드 (모달 열릴 때 1회)
  useEffect(() => {
    if (!course?.id) return;
    setLoading(true);
    courseAdminApi
      .getAvailableTutors(course.id)
      .then((res) => setCandidates(res?.data || []))
      .catch((err) => console.error('강사 후보 목록 조회 실패:', err))
      .finally(() => setLoading(false));
  }, [course?.id]);

  // 이름/아이디/생년월일 즉시 필터링 (공백 무시 매칭)
  const filteredCandidates = candidates.filter((t) =>
    matchesAnyField([t.memberName, t.loginId, t.birthDt], keyword),
  );

  // 체크박스 토글
  const handleToggleTutor = (memberId) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(memberId)) {
        next.delete(memberId);
      } else {
        next.add(memberId);
      }
      return next;
    });
  };

  // 전체 선택 / 해제 토글 (현재 필터링된 목록 기준)
  const isAllSelected =
    filteredCandidates.length > 0 &&
    filteredCandidates.every((c) => selectedIds.has(c.memberId));

  const handleToggleAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (isAllSelected) {
        filteredCandidates.forEach((c) => next.delete(c.memberId));
      } else {
        filteredCandidates.forEach((c) => next.add(c.memberId));
      }
      return next;
    });
  };

  // 배정 실행
  const handleAssign = async () => {
    if (selectedIds.size === 0) {
      alert('배정할 강사를 1명 이상 선택해 주세요.');
      return;
    }

    setSubmitting(true);
    try {
      await courseAdminApi.assignTutors(course.id, Array.from(selectedIds));
      alert(`${selectedIds.size}명의 강사가 과정에 배정되었습니다.`);
      onSuccess?.();
      onClose();
    } catch (err) {
      console.error('강사 배정 실패:', err);
      alert(err.message || '강사 배정 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal labelledBy="assign-tutor-title" onClose={onClose} closeOnBackdrop>
      <div className={`${styles.modalDialog} ${styles.modalDialogWide}`}>
        {/* 헤더 */}
        <div className={styles.modalHeader}>
          <div>
            <h3 id="assign-tutor-title" className={styles.headerTitle}>
              담당 강사 배정
            </h3>
            <p className={styles.headerSubtitle}>
              [{course?.courseName} {course?.cohortNo}기] 과정에 배정할 강사를 선택하세요.
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>

        {/* 검색창 */}
        <div className={styles.searchBar}>
          <input
            type="text"
            className={styles.searchInput}
            placeholder="강사명 또는 아이디 검색..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            autoFocus
          />
        </div>

        {/* 전체 선택 바 */}
        {filteredCandidates.length > 0 && (
          <div className={styles.selectionBar}>
            <label className={styles.selectAllLabel}>
              <input
                type="checkbox"
                className={styles.checkbox}
                checked={isAllSelected}
                onChange={handleToggleAll}
              />
              <span>전체 선택</span>
            </label>
            <span>
              선택 <strong>{selectedIds.size}</strong>명 / 전체 {candidates.length}명
            </span>
          </div>
        )}

        {/* 목록 */}
        <div className={styles.listContainer}>
          {loading ? (
            <div className={styles.emptyState}>강사 목록 불러오는 중...</div>
          ) : filteredCandidates.length === 0 ? (
            <div className={styles.emptyState}>
              {keyword ? '검색된 강사가 없습니다.' : '배정 가능한 강사가 없습니다.'}
            </div>
          ) : (
            <div className={styles.memberList}>
              {filteredCandidates.map((tutor) => {
                const isSelected = selectedIds.has(tutor.memberId);
                return (
                  <div
                    key={tutor.memberId}
                    className={`${styles.memberItem} ${isSelected ? styles.memberItemSelected : ''}`}
                    onClick={() => handleToggleTutor(tutor.memberId)}
                  >
                    <div className={styles.memberInfo}>
                      <input
                        type="checkbox"
                        className={styles.checkbox}
                        checked={isSelected}
                        onChange={() => handleToggleTutor(tutor.memberId)}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <span className={styles.memberName}>{tutor.memberName}</span>
                      <span className={styles.memberLoginId}>
                        ({tutor.loginId}
                        {tutor.birthDt ? ` · ${tutor.birthDt}` : ''})
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 푸터 */}
        <div className={styles.modalFooter}>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnSecondary}`}
            onClick={onClose}
            disabled={submitting}
          >
            취소
          </button>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={handleAssign}
            disabled={selectedIds.size === 0 || submitting}
          >
            {submitting ? '배정 중...' : `선택한 강사 (${selectedIds.size}명) 배정`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
