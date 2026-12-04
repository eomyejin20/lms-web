import { useSelector } from 'react-redux';
import surveyIcon from '../../../assets/icons/menu-survey.svg';
import { isStaff } from '../../../router/roles';
import { selectCurrentCourse } from '../../../store/slices/CourseSliceStore';
import StudentSurveyList from './StudentSurveyList';
import styles from './StudentSurvey.module.css';

/** [설문] 메뉴 페이지. 강사·관리자는 미리보기만 */
export default function StudentSurvey() {
  const member = useSelector((state) => state.auth.member);
  const course = useSelector(selectCurrentCourse);
  const courseStatus = useSelector((state) => state.course.status);
  const courseId = course?.courseId ?? null;
  const preview = isStaff(member);

  let content;
  if (courseStatus === 'idle' || courseStatus === 'loading') {
    content = <p className={styles.info}>과정을 불러오는 중...</p>;
  } else if (!courseId) {
    content = <p className={styles.info}>수강 중인 과정이 없습니다.</p>;
  } else {
    content = <StudentSurveyList key={courseId} courseId={courseId} preview={preview} />;
  }

  return (
    <section className={styles.card}>
      <header className={styles.header}>
        <span className={styles.headerIcon}>
          <img src={surveyIcon} alt="" />
        </span>
        <div>
          <h2 className={styles.title}>설문</h2>
          <p className={styles.desc}>
            배포된 설문을 확인하고, 수강 중인 과정의 설문에 참여할 수 있습니다.
          </p>
        </div>
      </header>

      {preview && <p className={styles.notice}>설문은 수강생만 제출 할 수 있습니다.</p>}

      {content}
    </section>
  );
}
