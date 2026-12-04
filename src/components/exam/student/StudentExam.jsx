import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { getPublishedExams } from '../../../api/examApi';
import examIcon from '../../../assets/icons/menu-exam.svg';
import { isStaff } from '../../../router/roles';
import { selectCurrentCourse } from '../../../store/slices/CourseSliceStore';
import DataTable from '../../common_ui/DataTable';
import { toErrorMessage } from '../../question/questionModel';
import { formatPeriod, getExamStatus } from '../examModel';
import styles from '../Exam.module.css';

const COLUMNS = [
  { key: 'no', label: '번호' },
  { key: 'examName', label: '시험명' },
  { key: 'examTypeName', label: '유형' },
  { key: 'period', label: '응시 기간' },
  { key: 'timeLimit', label: '제한 시간' },
  { key: 'questionCount', label: '문항 수' },
  { key: 'status', label: '상태' },
  { key: 'take', label: '응시' },
];

const STATUS_CLASS = {
  open: styles.badgeOpen,
  upcoming: styles.badgeUpcoming,
  closed: styles.badgeClosed,
};

/**
 * [MENU > 시험] 화면
 * - 수강생: 수강 과정의 공개된 시험 목록
 * - 강사·관리자: 상단 배너에서 고른 과정의 공개된 시험 목록 (수강생에게 어떻게 보이는지 확인용)
 * - 수강생: 응시하기 → 응시 화면, 제출한 시험은 결과 화면
 */
export default function StudentExam() {
  const navigate = useNavigate();
  const member = useSelector((state) => state.auth.member);
  const staff = isStaff(member);
  const course = useSelector(selectCurrentCourse);
  const courseStatus = useSelector((state) => state.course.status);
  const courseId = course?.courseId ?? null;

  // 불러온 목록 { courseId, list, error }
  const [loaded, setLoaded] = useState(null);

  useEffect(() => {
    if (!courseId) return undefined;
    let ignore = false;
    getPublishedExams(courseId)
      .then((list) => {
        if (!ignore) setLoaded({ courseId, list: list ?? [], error: '' });
      })
      .catch((err) => {
        if (!ignore) setLoaded({ courseId, list: [], error: toErrorMessage(err) });
      });
    return () => {
      ignore = true;
    };
  }, [courseId]);

  const current = loaded?.courseId === courseId ? loaded : null;
  const exams = current?.list ?? [];
  const now = new Date();

  const rows = exams.map((exam, index) => {
    const status = getExamStatus(exam, now);
    const target = getTakeTarget(exam, status.key);
    return {
      id: exam.id,
      no: exams.length - index,
      // 시험명을 눌러도 응시 칸 버튼과 같은 화면으로 이동 (갈 곳이 없으면 글자만)
      examName: target ? (
        <button
          type="button"
          className={styles.nameLink}
          title={exam.examName}
          onClick={() => navigate(target)}
        >
          {exam.examName}
        </button>
      ) : (
        exam.examName
      ),
      examTypeName: exam.examTypeName,
      period: formatPeriod(exam.openDt, exam.closeDt),
      timeLimit: `${exam.timeLimitMin}분`,
      questionCount: `${exam.questionCount}문항`,
      status: <span className={STATUS_CLASS[status.key]}>{status.label}</span>,
      take: renderTakeButton(exam, status.key),
    };
  });

  /**
   * 시험명·응시 칸 버튼을 눌렀을 때 갈 주소 (없으면 null)
   * - 강사·관리자: 미리보기라 없음
   * - 제출함 / 마감(미응시 포함): 결과 화면 (결과 공개 전이면 "채점 중입니다")
   * - 응시 가능 + 미제출: 응시 화면
   * - 예정: 없음
   */
  function getTakeTarget(exam, statusKey) {
    if (staff) return null;
    if (exam.submittedYn === 'Y' || statusKey === 'closed') return `/exam/${exam.id}/result`;
    if (statusKey === 'open') return `/exam/${exam.id}/take`;
    return null;
  }

  /**
   * 응시 칸 버튼
   * - 강사·관리자: 미리보기라 비활성
   * - 제출함: 결과 보기 (결과 공개 전이면 결과 화면에 "채점 중입니다")
   * - 마감인데 미제출: 미응시 결과 보기 (결과 공개 전 "채점 중입니다", 공개 후 0점 처리)
   * - 응시 가능 + 미제출: 응시하기
   * - 예정: 비활성
   */
  function renderTakeButton(exam, statusKey) {
    if (staff) {
      return (
        <button
          type="button"
          className={styles.takeButton}
          disabled
          title="수강생만 응시할 수 있습니다."
        >
          응시하기
        </button>
      );
    }
    if (exam.submittedYn === 'Y') {
      return (
        <button
          type="button"
          className={styles.smallButtonPrimary}
          onClick={() => navigate(`/exam/${exam.id}/result`)}
        >
          제출완료 · 결과
        </button>
      );
    }
    // 마감된 시험은 미응시여도 결과 화면으로 (결과 공개 전 "채점 중입니다", 공개 후 0점 처리)
    if (statusKey === 'closed') {
      return (
        <button
          type="button"
          className={styles.smallButton}
          onClick={() => navigate(`/exam/${exam.id}/result`)}
        >
          미응시 · 결과
        </button>
      );
    }
    if (statusKey === 'open') {
      return (
        <button
          type="button"
          className={styles.takeButtonActive}
          onClick={() => navigate(`/exam/${exam.id}/take`)}
        >
          응시하기
        </button>
      );
    }
    return (
      <button type="button" className={styles.takeButton} disabled>
        응시 전
      </button>
    );
  }

  let content;
  if (courseStatus === 'idle' || courseStatus === 'loading') {
    content = <p className={styles.empty}>과정을 불러오는 중...</p>;
  } else if (!courseId) {
    content = <p className={styles.empty}>수강 중인 과정이 없습니다.</p>;
  } else if (!current) {
    content = <p className={styles.empty}>불러오는 중...</p>;
  } else if (current.error) {
    content = <p className={styles.error}>{current.error}</p>;
  } else {
    content = (
      <DataTable
        className={styles.studentTable}
        columns={COLUMNS}
        rows={rows}
        rowKey="id"
        emptyMessage="공개된 시험이 없습니다."
      />
    );
  }

  return (
    <section className={styles.card}>
      <header className={styles.header}>
        <span className={styles.headerIcon}>
          <img src={examIcon} alt="" />
        </span>
        <div>
          <h2 className={styles.title}>시험</h2>
          <p className={styles.desc}>
            {staff
              ? '선택한 과정에서 수강생에게 공개된 시험입니다. (수강생 화면 미리보기)'
              : '응시할 수 있는 시험 목록입니다. 응시 기간 안에 시험을 볼 수 있습니다.'}
          </p>
        </div>
      </header>

      {content}
    </section>
  );
}
