import { useEffect, useId, useState } from 'react';
import { deployCourseSurvey, getDeployCourses } from '../../api/surveyApi';
import Modal from './Modal';
import { TITLE_MAX_LENGTH } from './surveyModel';
import styles from './SurveyDeployDialog.module.css';

/**
 * 설문 배포 팝업. 과정을 고르고 배포 제목(기본은 설문 제목)을 정해 배포한다.
 * 같은 과정에 같은 설문이 이미 있으면 서버가 409로 막는다.
 * 상단에서 고른 과정(defaultCourseId)이 목록에 있으면 미리 골라 둔다.
 */
export default function SurveyDeployDialog({
  surveyId,
  defaultTitle,
  defaultCourseId,
  onClose,
  onDeployed,
}) {
  const [courses, setCourses] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState(defaultTitle ?? '');
  const [error, setError] = useState('');
  const [deploying, setDeploying] = useState(false);
  const titleId = useId();

  useEffect(() => {
    let ignore = false;
    getDeployCourses()
      .then((list) => {
        if (ignore) return;
        setCourses(list);
        if (list.some((c) => c.courseId === defaultCourseId)) setCourseId(String(defaultCourseId));
      })
      .catch((e) => {
        if (!ignore) setLoadError(e.message);
      });
    return () => {
      ignore = true;
    };
  }, [defaultCourseId]);

  const requestClose = () => {
    if (!deploying) onClose();
  };

  const deploy = async () => {
    if (!courseId) {
      setError('배포할 과정을 선택해주세요.');
      return;
    }
    setDeploying(true);
    setError('');
    try {
      await deployCourseSurvey(Number(courseId), { surveyId, title: title.trim() });
      const course = courses.find((c) => String(c.courseId) === courseId);
      onDeployed(course?.courseName ?? '');
    } catch (e) {
      setError(e.message);
      setDeploying(false);
    }
  };

  return (
    <Modal className={styles.dialog} labelledBy={titleId} onClose={requestClose}>
      <h2 id={titleId} className={styles.title}>
        설문 배포
      </h2>

      {loadError && <p className={styles.error}>과정 목록을 불러오지 못했습니다. ({loadError})</p>}

      {!loadError && (
        <>
          <label className={styles.field}>
            <span className={styles.label}>배포할 과정</span>
            <select
              className={styles.input}
              value={courseId}
              disabled={courses == null}
              onChange={(e) => {
                setCourseId(e.target.value);
                setError('');
              }}
            >
              <option value="">{courses == null ? '불러오는 중...' : '과정을 선택해주세요'}</option>
              {(courses ?? []).map((course) => (
                <option key={course.courseId} value={course.courseId}>
                  {course.courseName}
                </option>
              ))}
            </select>
          </label>
          {courses?.length === 0 && <p className={styles.hint}>등록된 과정이 없습니다.</p>}

          <label className={styles.field}>
            <span className={styles.label}>배포 제목</span>
            <input
              className={styles.input}
              value={title}
              maxLength={TITLE_MAX_LENGTH}
              placeholder="비워 두면 설문 제목으로 배포됩니다"
              onChange={(e) => setTitle(e.target.value)}
            />
            <span className={styles.hint}>수강생 설문 목록에 이 제목으로 보입니다.</span>
          </label>
        </>
      )}

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.buttons}>
        <button
          type="button"
          className={styles.cancelButton}
          disabled={deploying}
          onClick={requestClose}
        >
          취소
        </button>
        <button
          type="button"
          className={styles.deployButton}
          disabled={Boolean(loadError) || courses == null || deploying}
          onClick={deploy}
        >
          {deploying ? '배포 중...' : '배포'}
        </button>
      </div>
    </Modal>
  );
}
