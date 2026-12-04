import { useDispatch, useSelector } from 'react-redux';
import { courseActions, selectCurrentCourse } from '../store/slices/CourseSliceStore';
import { isStaff } from '../router/roles';
import CoursePicker from './CoursePicker';
import styles from './CourseBanner.module.css';

/** 배너 제목에 쓰는 과정 이름 (기수 포함) */
const toCourseTitle = (course) => `${course.courseName} ${course.cohortNo}기`;

/** course.startDate ~ course.endDate('YYYY.MM.DD')와 오늘 날짜를 비교해 진행 상태 반환 */
function getCourseStatus(course) {
  if (!course?.startDate || !course?.endDate) return null;
  const now = new Date();
  const today = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
  if (today < course.startDate) return { key: 'READY', label: '시작전' };
  if (today > course.endDate) return { key: 'FINISHED', label: '종료' };
  return { key: 'RUNNING', label: '진행중' };
}

const STATUS_CLASS_MAP = {
  READY: styles.statusReady,
  RUNNING: styles.statusRunning,
  FINISHED: styles.statusFinished,
};

/**
 * 모든 페이지 상단에 고정으로 노출되는 과정 배너
 * - 왼쪽: 지금 고른 과정 이름 + 기간
 * - 오른쪽: 강사·관리자·슈퍼관리자만 과정 선택 드롭다운 (과정이 1개여도 표시)
 *   고른 과정이 과정 단위 화면(시험·수강생관리 등)의 기준
 * - 수강생: 드롭다운 없음
 */
export default function CourseBanner() {
  const dispatch = useDispatch();
  const member = useSelector((state) => state.auth.member);
  const { list, status } = useSelector((state) => state.course);
  const course = useSelector(selectCurrentCourse);

  const canChoose = isStaff(member) && list.length > 0 && course;

  let title;
  if (status === 'idle' || status === 'loading') {
    title = '과정을 불러오는 중...';
  } else if (status === 'failed') {
    title = '과정을 불러오지 못했습니다.';
  } else if (!course) {
    title = '배정된 과정이 없습니다.';
  } else {
    title = toCourseTitle(course);
  }

  const statusInfo = getCourseStatus(course);

  return (
    <section className={styles.banner} aria-label="과정">
      <div className={styles.info}>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{title}</h1>
          {statusInfo && (
            <span className={`${styles.statusBadge} ${STATUS_CLASS_MAP[statusInfo.key]}`}>
              {statusInfo.label}
            </span>
          )}
        </div>
        {course && (
          <p className={styles.period}>
            {course.startDate ?? '-'} ~ {course.endDate ?? '-'}
          </p>
        )}
      </div>

      {canChoose && (
        <CoursePicker
          courses={list}
          selectedId={course.courseId}
          onSelect={(courseId) => dispatch(courseActions.selectCourse(courseId))}
        />
      )}
    </section>
  );
}
