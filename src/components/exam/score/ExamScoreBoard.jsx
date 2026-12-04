import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { getExamScoreBoard } from '../../../api/examApi';
import scoreIcon from '../../../assets/icons/menu-score.svg';
import { selectCurrentCourse } from '../../../store/slices/CourseSliceStore';
import { toErrorMessage } from '../../question/questionModel';
import examStyles from '../Exam.module.css';
import styles from './ExamScore.module.css';
import {
  formatRank,
  formatScore,
  formatSubmitted,
  getCellView,
  isResultOpen,
  SCORE_CELL,
  sortByRank,
} from './examScoreModel';

const CELL_CLASS = {
  none: styles.cellNone,
  pending: styles.cellPending,
  done: '',
};

/**
 * [담당 과정 > 성적] 기수 성적표 (강사·관리자·슈퍼관리자)
 * - 행: 수강생(이름순) / 열: 공개된 시험(응시 시작일 순) / 마지막 열: 평균
 * - 결과가 공개된 시험만 성적 확정 → 평균·최고·최저·등수에 들어감 (미응시 0점, 가중치 없음)
 * - 등수: 칸마다 시험별 등수, 마지막 열에 종합 등수(평균 기준). 같은 점수는 공동 등수
 * - 점수 칸을 누르면 결과·채점 화면에서 그 학생의 답안지를 바로 엶
 */
export default function ExamScoreBoard() {
  const navigate = useNavigate();
  const course = useSelector(selectCurrentCourse);
  const courseStatus = useSelector((state) => state.course.status);
  const courseId = course?.courseId ?? null;

  // 불러온 성적표 { courseId, board, error }
  const [loaded, setLoaded] = useState(null);

  useEffect(() => {
    if (!courseId) return undefined;
    let ignore = false;
    getExamScoreBoard(courseId)
      .then((board) => {
        if (!ignore) setLoaded({ courseId, board, error: '' });
      })
      .catch((err) => {
        if (!ignore) setLoaded({ courseId, board: null, error: toErrorMessage(err) });
      });
    return () => {
      ignore = true; // 응답 전에 과정을 바꾸면 이전 응답은 버림
    };
  }, [courseId]);

  // 정렬: 'name' 이름순(서버 순서) / 'rank' 종합 등수순
  const [sortBy, setSortBy] = useState('name');

  const current = loaded?.courseId === courseId ? loaded : null;
  const exams = current?.board?.exams ?? [];
  const nameOrdered = current?.board?.students ?? [];
  const students = sortBy === 'rank' ? sortByRank(nameOrdered) : nameOrdered;
  const openedCount = exams.filter(isResultOpen).length;

  const openAnswerSheet = (examId, courseStudentId) =>
    navigate(`/course/exam/${examId}/results`, { state: { courseStudentId } });

  const renderCell = (cell, exam, student) => {
    const view = getCellView(cell, exam);
    const text = (
      <>
        <span>{view.label}</span>
        {view.sub && <span className={styles.cellSub}>{view.sub}</span>}
      </>
    );
    if (!cell || cell.status === SCORE_CELL.NONE) {
      return <span className={`${styles.cellButton} ${CELL_CLASS[view.key]}`}>{text}</span>;
    }
    return (
      <button
        type="button"
        className={`${styles.cellButton} ${CELL_CLASS[view.key]}`}
        title={`${student.memberName ?? ''} 답안지 보기`}
        onClick={() => openAnswerSheet(exam.examId, student.courseStudentId)}
      >
        {text}
      </button>
    );
  };

  /** 아래쪽 통계 줄 (결과 공개 전 시험은 '-') */
  const renderStatRow = (label, pick) => (
    <tr>
      <th scope="row">{label}</th>
      {exams.map((exam) => (
        <td key={exam.examId}>{pick(exam)}</td>
      ))}
      <td colSpan={2} />
    </tr>
  );

  let content;
  if (courseStatus === 'idle' || courseStatus === 'loading') {
    content = <p className={examStyles.empty}>과정을 불러오는 중...</p>;
  } else if (!courseId) {
    content = <p className={examStyles.empty}>담당 과정이 없습니다.</p>;
  } else if (!current) {
    content = <p className={examStyles.empty}>불러오는 중...</p>;
  } else if (current.error) {
    content = <p className={examStyles.error}>{current.error}</p>;
  } else if (exams.length === 0) {
    content = (
      <p className={examStyles.empty}>
        공개된 시험이 없습니다. 시험을 공개하면 이곳에 성적이 모입니다.
      </p>
    );
  } else if (students.length === 0) {
    content = <p className={examStyles.empty}>이 과정에 배정된 수강생이 없습니다.</p>;
  } else {
    content = (
      <>
        <div className={examStyles.toolbar}>
          <span className={examStyles.count}>
            수강생 {students.length}명 · 시험 {exams.length}개 (결과 공개 {openedCount}개)
          </span>
          <span className={examStyles.rowActions}>
            <button
              type="button"
              className={sortBy === 'name' ? examStyles.smallButtonPrimary : examStyles.smallButton}
              onClick={() => setSortBy('name')}
            >
              이름순
            </button>
            <button
              type="button"
              className={sortBy === 'rank' ? examStyles.smallButtonPrimary : examStyles.smallButton}
              onClick={() => setSortBy('rank')}
            >
              등수순
            </button>
          </span>
        </div>

        {openedCount < exams.length && (
          <p className={examStyles.notice}>
            결과를 공개하지 않은 시험은 점수가 확정되지 않아 평균에서 빠집니다. 결과를 공개하면
            미응시는 0점으로 계산됩니다.
          </p>
        )}

        <div className={styles.boardWrap}>
          <table className={styles.board}>
            <thead>
              <tr>
                <th scope="col">수강생</th>
                {exams.map((exam) => (
                  <th key={exam.examId} scope="col">
                    <span className={styles.examHead}>
                      <span className={styles.examName} title={exam.examName}>
                        {exam.examName}
                      </span>
                      <span className={styles.examMeta}>
                        {exam.examNo}번 · {exam.examTypeName} · {exam.openDt}
                      </span>
                      {isResultOpen(exam) ? (
                        <span className={examStyles.badgeOpen}>결과 공개</span>
                      ) : (
                        <span className={examStyles.badge}>공개 전</span>
                      )}
                    </span>
                  </th>
                ))}
                <th scope="col">평균</th>
                <th scope="col">종합 등수</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.courseStudentId}>
                  <td>
                    <span className={styles.studentName}>
                      {student.memberName ?? '(이름 없음)'}
                    </span>
                    <span className={styles.loginId}>{student.loginId}</span>
                  </td>
                  {exams.map((exam, index) => (
                    <td key={exam.examId}>{renderCell(student.scores[index], exam, student)}</td>
                  ))}
                  <td className={styles.average}>{formatScore(student.averageScore)}</td>
                  <td className={styles.average}>{formatRank(student.rank)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              {renderStatRow('평균', (exam) => formatScore(exam.averageScore))}
              {renderStatRow('최고', (exam) => formatScore(exam.maxScore))}
              {renderStatRow('최저', (exam) => formatScore(exam.minScore))}
              {renderStatRow('응시', formatSubmitted)}
            </tfoot>
          </table>
        </div>
      </>
    );
  }

  return (
    <section className={examStyles.card}>
      <header className={examStyles.header}>
        <span className={examStyles.headerIcon}>
          <img src={scoreIcon} alt="" />
        </span>
        <div>
          <h2 className={examStyles.title}>성적</h2>
          <p className={examStyles.desc}>
            공개된 시험의 수강생별 점수입니다. 점수를 누르면 그 학생의 답안지로 이동합니다.
          </p>
        </div>
      </header>

      {content}
    </section>
  );
}
