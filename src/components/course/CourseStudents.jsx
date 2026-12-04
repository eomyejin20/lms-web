import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { getCourseStudents } from '../../api/courseApi';
import studentsIcon from '../../assets/icons/course-students.svg';
import { selectCurrentCourse } from '../../store/slices/CourseSliceStore';
import DataTable from '../common_ui/DataTable';
import styles from './CourseStudents.module.css';

const COLUMNS = [
  { key: 'loginId', label: '아이디' },
  { key: 'memberName', label: '이름' },
  { key: 'pwdFailCnt', label: '로그인 실패 횟수' },
  { key: 'enrollDate', label: '등록일' },
];

/**
 * [과정관리 > 수강생관리] 화면 (강사·관리자·슈퍼관리자)
 * - 상단 과정 배너(GET /api/v1/courses/my)에서 고른 과정의 수강생 목록
 * - 등록일은 과정 배정일
 */
export default function CourseStudents() {
  const course = useSelector(selectCurrentCourse);
  const courseStatus = useSelector((state) => state.course.status);
  const courseId = course?.courseId ?? null;

  // 불러온 목록 { courseId, list, error } — 과정이 바뀌면 이전 결과는 무시
  const [loaded, setLoaded] = useState(null);

  useEffect(() => {
    if (!courseId) return undefined;
    let ignore = false;
    getCourseStudents(courseId)
      .then((list) => {
        if (!ignore) setLoaded({ courseId, list: list ?? [], error: '' });
      })
      .catch((err) => {
        if (!ignore) {
          setLoaded({
            courseId,
            list: [],
            error: err?.message || '수강생 목록을 불러오지 못했습니다.',
          });
        }
      });
    return () => {
      ignore = true; // 응답 전에 과정을 바꾸면 이전 응답은 버림
    };
  }, [courseId]);

  const current = loaded?.courseId === courseId ? loaded : null;

  const rows = (current?.list ?? []).map((student) => ({
    ...student,
    // 이름 복호화에 실패하면 서버가 null을 준다
    memberName: student.memberName || '(이름 없음)',
    pwdFailCnt: `${student.pwdFailCnt ?? 0}회`,
  }));

  let emptyMessage = '등록된 수강생이 없습니다.';
  if (!courseId) {
    emptyMessage =
      courseStatus === 'loading' || courseStatus === 'idle'
        ? '과정 정보를 불러오는 중입니다.'
        : '선택된 과정이 없습니다.';
  } else if (!current) {
    emptyMessage = '수강생 목록을 불러오는 중입니다.';
  } else if (current.error) {
    emptyMessage = current.error;
  }

  return (
    <section className={styles.card}>
      <header>
        <h2 className={styles.title}>
          <img className={styles.icon} src={studentsIcon} alt="" />
          수강생 목록
        </h2>
        <p className={styles.desc}>등록된 수강생 목록을 조회할 수 있습니다.</p>
      </header>

      <DataTable
        className={styles.table}
        columns={COLUMNS}
        rows={rows}
        rowKey="courseStudentId"
        emptyMessage={emptyMessage}
      />
    </section>
  );
}
