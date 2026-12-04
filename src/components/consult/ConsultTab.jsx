import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { getConsultStudents } from '../../api/consultApi';
import { selectCurrentCourse } from '../../store/slices/CourseSliceStore';
import ConsultDetail from './ConsultDetail';
import OpinionList from './OpinionList';
import PasswordCheck from './PasswordCheck';
import styles from './ConsultTab.module.css';

/**
 * [상담] 화면 내용 (CONSULT:VIEW가 있는 역할만)
 * 비밀번호 확인 → 상단에서 고른 과정의 종합 의견 표. 이름을 누르면 표 아래에 면담일지
 * 비밀번호 통과는 이 화면에 있는 동안만 유지된다. 다른 메뉴로 나갔다 오면 다시 묻는다.
 */
export default function ConsultTab() {
  const [verified, setVerified] = useState(false);
  const course = useSelector(selectCurrentCourse);
  const courseStatus = useSelector((state) => state.course.status);
  const courseId = course?.courseId ?? null;

  if (!verified) {
    return <PasswordCheck onVerified={() => setVerified(true)} />;
  }
  if (courseStatus === 'idle' || courseStatus === 'loading') {
    return <p className={styles.info}>과정을 불러오는 중...</p>;
  }
  if (!courseId) {
    return <p className={styles.info}>담당 과정이 없습니다.</p>;
  }
  // 과정을 바꾸면 고른 수강생과 목록을 처음부터 다시
  return <CourseConsult key={courseId} courseId={courseId} />;
}

function CourseConsult({ courseId }) {
  const [students, setStudents] = useState(null);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const detailRef = useRef(null);

  useEffect(() => {
    let ignore = false;
    getConsultStudents(courseId)
      .then((list) => {
        if (ignore) return;
        setStudents(list ?? []);
        setError('');
      })
      .catch((e) => {
        if (!ignore) setError(e.message);
      });
    return () => {
      ignore = true;
    };
  }, [courseId, reloadKey]);

  useEffect(() => {
    if (selectedId != null) detailRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedId]);

  const reloadStudents = useCallback(() => setReloadKey((key) => key + 1), []);

  if (error) {
    return (
      <div className={styles.errorBox}>
        <p>{error}</p>
        <button type="button" className={styles.outlineButton} onClick={reloadStudents}>
          다시 시도
        </button>
      </div>
    );
  }

  if (students == null) {
    return <p className={styles.info}>불러오는 중입니다...</p>;
  }

  return (
    <div className={styles.panel}>
      <OpinionList students={students} selectedId={selectedId} onSelect={setSelectedId} />
      {selectedId != null && (
        <div ref={detailRef}>
          <ConsultDetail
            key={selectedId}
            courseStudentId={selectedId}
            onOpinionSaved={reloadStudents}
          />
        </div>
      )}
    </div>
  );
}
