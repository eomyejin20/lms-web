import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { getMyExamScores } from '../../../api/examApi';
import scoreIcon from '../../../assets/icons/menu-score.svg';
import { isStaff } from '../../../router/roles';
import { selectCurrentCourse } from '../../../store/slices/CourseSliceStore';
import DataTable from '../../common_ui/DataTable';
import { toErrorMessage } from '../../question/questionModel';
import examStyles from '../Exam.module.css';
import styles from './ExamScore.module.css';
import { formatRank, formatScore, formatScoreOf } from './examScoreModel';

const COLUMNS = [
  { key: 'no', label: '번호' },
  { key: 'examName', label: '시험명' },
  { key: 'examTypeName', label: '유형' },
  { key: 'openDt', label: '응시일' },
  { key: 'myScore', label: '내 점수' },
  { key: 'myRank', label: '내 등수' },
  { key: 'averageScore', label: '반 평균' },
  { key: 'maxScore', label: '최고 점수' },
  { key: 'detail', label: '결과' },
];

/**
 * [MENU > 성적] 내 성적 (수강생)
 * - 결과가 공개된 시험만 보여 줌 (공개 전 시험은 점수가 확정되지 않음)
 * - 미응시는 0점으로 평균에 들어감, 가중치 없음
 * - 다른 수강생의 점수·등수는 없고 반 평균·최고 점수와 내 등수(시험별·종합)만 보여 줌
 */
export default function MyExamScore() {
  const navigate = useNavigate();
  const member = useSelector((state) => state.auth.member);
  const staff = isStaff(member);
  const course = useSelector(selectCurrentCourse);
  const courseStatus = useSelector((state) => state.course.status);
  const courseId = course?.courseId ?? null;

  // 불러온 성적 { courseId, data, error }
  const [loaded, setLoaded] = useState(null);

  useEffect(() => {
    // 강사·관리자는 수강생이 아니라서 부르지 않음 (서버도 403)
    if (!courseId || staff) return undefined;
    let ignore = false;
    getMyExamScores(courseId)
      .then((data) => {
        if (!ignore) setLoaded({ courseId, data, error: '' });
      })
      .catch((err) => {
        if (!ignore) setLoaded({ courseId, data: null, error: toErrorMessage(err) });
      });
    return () => {
      ignore = true;
    };
  }, [courseId, staff]);

  const current = loaded?.courseId === courseId ? loaded : null;
  const exams = current?.data?.exams ?? [];

  // 번호는 서버가 매긴 시험 번호 (MENU > 시험 목록의 번호와 같음)
  const rows = exams.map((exam) => ({
    id: exam.examId,
    no: exam.examNo,
    // 시험명을 눌러도 결과 화면으로 이동
    examName: (
      <button
        type="button"
        className={examStyles.nameLink}
        title={exam.examName}
        onClick={() => navigate(`/exam/${exam.examId}/result`)}
      >
        {exam.examName}
      </button>
    ),
    examTypeName: exam.examTypeName,
    openDt: exam.openDt,
    myScore:
      exam.submittedYn === 'Y' ? (
        <strong>{formatScoreOf(exam.myScore, exam.totalPoint)}</strong>
      ) : (
        <span className={examStyles.muted} title="응시하지 않아 0점으로 계산됩니다.">
          미응시 (0점)
        </span>
      ),
    myRank: formatRank(exam.myRank, current?.data?.studentCount),
    averageScore: formatScore(exam.averageScore),
    maxScore: formatScore(exam.maxScore),
    // 결과가 공개된 시험만 있으므로 미응시여도 결과(0점, 정답 확인)를 볼 수 있음
    detail: (
      <button
        type="button"
        className={
          exam.submittedYn === 'Y' ? examStyles.smallButtonPrimary : examStyles.smallButton
        }
        onClick={() => navigate(`/exam/${exam.examId}/result`)}
      >
        결과 보기
      </button>
    ),
  }));

  let content;
  if (staff) {
    content = (
      <p className={examStyles.empty}>
        수강생 전용 화면입니다. 수강생 성적은 [담당 과정 &gt; 성적]에서 확인하세요.
      </p>
    );
  } else if (courseStatus === 'idle' || courseStatus === 'loading') {
    content = <p className={examStyles.empty}>과정을 불러오는 중...</p>;
  } else if (!courseId) {
    content = <p className={examStyles.empty}>수강 중인 과정이 없습니다.</p>;
  } else if (!current) {
    content = <p className={examStyles.empty}>불러오는 중...</p>;
  } else if (current.error) {
    content = <p className={examStyles.error}>{current.error}</p>;
  } else {
    content = (
      <>
        <div className={styles.summary}>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>내 평균</span>
            <span className={styles.summaryValueAccent}>
              {formatScore(current.data.myAverage)}
              <span className={styles.summaryUnit}>점</span>
            </span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>종합 등수 (평균 기준)</span>
            <span className={styles.summaryValueAccent}>
              {current.data.myRank ?? '-'}
              <span className={styles.summaryUnit}>
                {current.data.myRank != null && ` / ${current.data.studentCount}등`}
              </span>
            </span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>반 평균</span>
            <span className={styles.summaryValue}>
              {formatScore(current.data.classAverage)}
              <span className={styles.summaryUnit}>점</span>
            </span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>성적이 나온 시험</span>
            <span className={styles.summaryValue}>
              {exams.length}
              <span className={styles.summaryUnit}>개</span>
            </span>
          </div>
        </div>

        <DataTable
          className={styles.myTable}
          columns={COLUMNS}
          rows={rows}
          rowKey="id"
          emptyMessage="아직 결과가 공개된 시험이 없습니다."
        />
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
            결과가 공개된 시험의 내 점수입니다. 응시하지 않은 시험은 0점으로 평균에 들어갑니다.
          </p>
        </div>
      </header>

      {content}
    </section>
  );
}
