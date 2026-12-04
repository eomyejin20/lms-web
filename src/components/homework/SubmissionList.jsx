import { useEffect, useState } from 'react';
import { getSubmissions } from '../../api/homeworkApi';
import styles from '../material/Material.module.css';
import hw from './Homework.module.css';
import GradeModal from './GradeModal';

// 'YYYY-MM-DD HH:MI:SS' → 'MM.DD HH:MI'
const toShortDateTime = (value) => (value ? value.slice(5, 16).replace('-', '.') : '-');

/**
 * 강사·관리자: 한 과제의 제출 현황 + 채점 (과제 상세 카드 아래)
 * @param {number} homeworkId
 */
export default function SubmissionList({ homeworkId }) {
  // ① 불러온 제출 목록 { list, error }
  const [loaded, setLoaded] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  // ② 채점 팝업을 연 제출물 (null이면 닫힘)
  const [grading, setGrading] = useState(null);

  useEffect(() => {
    let ignore = false;
    getSubmissions(homeworkId)
      .then((data) => {
        if (!ignore) setLoaded({ list: data?.submissionList ?? [], error: '' });
      })
      .catch((err) => {
        if (!ignore) setLoaded({ list: [], error: err.message });
      });
    return () => {
      ignore = true;
    };
  }, [homeworkId, reloadKey]);

  // ③ 채점 저장 성공 → 팝업 닫고 목록 새로고침 (점수 칸 갱신)
  const handleGraded = () => {
    setGrading(null);
    setReloadKey((key) => key + 1);
  };

  if (!loaded) return <p className={styles.noFile}>제출 현황을 불러오는 중...</p>;
  if (loaded.error) return <p className={styles.fileError}>{loaded.error}</p>;

  const { list } = loaded;

  return (
    <div className={hw.subSection}>
      <h5 className={styles.sectionTitle}>제출 현황 ({list.length}명 제출)</h5>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.colNo}>번호</th>
              <th>학생</th>
              <th>제출일</th>
              <th>재제출일</th>
              <th className={hw.colScore}>점수</th>
              <th className={hw.colScore}>채점</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr>
                <td colSpan={6} className={styles.emptyRow}>
                  아직 제출한 학생이 없습니다.
                </td>
              </tr>
            ) : (
              list.map((submission, index) => (
                <tr key={submission.id}>
                  <td>{index + 1}</td>
                  <td>{submission.memberName ?? '-'}</td>
                  <td>{toShortDateTime(submission.crtDt)}</td>
                  <td>{toShortDateTime(submission.mdfyDt)}</td>
                  <td className={submission.gradedDt ? hw.scoreCell : undefined}>
                    {submission.gradedDt ? submission.score : '-'}
                  </td>
                  <td>
                    <button
                      type="button"
                      className={styles.linkButton}
                      onClick={() => setGrading(submission)}
                    >
                      {submission.gradedDt ? '다시 채점' : '채점'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {grading && (
        <GradeModal
          submissionId={grading.id}
          memberName={grading.memberName}
          onClose={() => setGrading(null)}
          onSaved={handleGraded}
        />
      )}
    </div>
  );
}
