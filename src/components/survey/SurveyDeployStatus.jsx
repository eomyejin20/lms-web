import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { cancelCourseSurvey, getCourseSurveys } from '../../api/surveyApi';
import { selectCurrentCourse } from '../../store/slices/CourseSliceStore';
import DataTable from '../common_ui/DataTable';
import NoticeDialog from './student/NoticeDialog';
import { formatParticipation } from './student/studentSurveyModel';
import styles from './SurveyDeployStatus.module.css';

const HAS_RESPONSE = '응답이 있는 설문은 배포를 취소할 수 없습니다.';
const CANCEL_CONFIRM = '배포를 취소할까요? 수강생 설문 목록에서 사라집니다.';

const COLUMNS = [
  { key: 'no', label: '번호' },
  { key: 'title', label: '설문 명' },
  { key: 'surveyGroupName', label: '과목 명' },
  { key: 'surveyTypeName', label: '설문 유형' },
  { key: 'questionCnt', label: '항목 수' },
  { key: 'participation', label: '참여 수' },
  { key: 'manage', label: '관리' },
];

/** 설문관리 [배포 현황] 탭 */
export default function SurveyDeployStatus() {
  const course = useSelector(selectCurrentCourse);
  const courseStatus = useSelector((state) => state.course.status);
  const courseId = course?.courseId ?? null;

  // { courseId, list, error }
  const [loaded, setLoaded] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [cancelingId, setCancelingId] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!courseId) return undefined;
    let ignore = false;
    getCourseSurveys(courseId)
      .then((list) => {
        if (!ignore) setLoaded({ courseId, list: list ?? [], error: '' });
      })
      .catch((e) => {
        if (!ignore) setLoaded({ courseId, list: [], error: e.message });
      });
    return () => {
      ignore = true;
    };
  }, [courseId, reloadKey]);

  const closeNotice = useCallback(() => setNotice(null), []);

  const cancel = async (survey) => {
    if (survey.responseCnt > 0) {
      setNotice({ message: HAS_RESPONSE, icon: 'info' });
      return;
    }
    if (!window.confirm(CANCEL_CONFIRM)) return;
    setCancelingId(survey.courseSurveyId);
    try {
      await cancelCourseSurvey(survey.courseSurveyId);
      setNotice({ message: '배포를 취소했습니다.', icon: 'check' });
    } catch (e) {
      setNotice({ message: e.message, icon: 'info' });
    } finally {
      setCancelingId(null);
      setReloadKey((key) => key + 1);
    }
  };

  const current = loaded?.courseId === courseId ? loaded : null;
  const surveys = current?.list ?? [];

  const rows = surveys.map((survey, index) => {
    const locked = survey.responseCnt > 0;
    return {
      ...survey,
      no: surveys.length - index,
      participation: formatParticipation(survey),
      manage: (
        <button
          type="button"
          className={locked ? styles.cancelButtonOff : styles.cancelButton}
          aria-disabled={locked}
          title={locked ? HAS_RESPONSE : undefined}
          disabled={cancelingId === survey.courseSurveyId}
          onClick={() => cancel(survey)}
        >
          {cancelingId === survey.courseSurveyId ? '취소 중...' : '배포 취소'}
        </button>
      ),
    };
  });

  let content;
  if (courseStatus === 'idle' || courseStatus === 'loading') {
    content = <p className={styles.info}>과정을 불러오는 중...</p>;
  } else if (!courseId) {
    content = <p className={styles.info}>담당 과정이 없습니다.</p>;
  } else if (!current) {
    content = <p className={styles.info}>불러오는 중...</p>;
  } else if (current.error) {
    content = <p className={styles.error}>{current.error}</p>;
  } else {
    content = (
      <DataTable
        className={styles.table}
        columns={COLUMNS}
        rows={rows}
        rowKey="courseSurveyId"
        emptyMessage="이 과정에 배포된 설문이 없습니다."
      />
    );
  }

  return (
    <div className={styles.wrap}>
      <p className={styles.hint}>
        상단에서 고른 과정에 배포된 설문입니다. 응답이 있는 설문은 배포를 취소할 수 없습니다.
      </p>
      {content}
      {notice && <NoticeDialog message={notice.message} icon={notice.icon} onClose={closeNotice} />}
    </div>
  );
}
