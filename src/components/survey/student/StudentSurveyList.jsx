import { useCallback, useEffect, useState } from 'react';
import { getMySurveys } from '../../../api/surveyApi';
import DataTable from '../../common_ui/DataTable';
import NoticeDialog from './NoticeDialog';
import SurveyAnswerModal from './SurveyAnswerModal';
import { formatParticipation } from './studentSurveyModel';
import styles from './StudentSurveyList.module.css';

const ALREADY_ANSWERED = { message: '이미 참여한 설문입니다.', icon: 'check' };
const NOT_ENROLLED = { message: '수강 중인 과정의 설문만 참여할 수 있습니다.', icon: 'info' };
const SUBMITTED = { message: '설문이 제출되었습니다.', icon: 'check' };

const COLUMNS = [
  { key: 'no', label: '번호' },
  { key: 'title', label: '설문 명' },
  { key: 'surveyGroupName', label: '과목 명' },
  { key: 'surveyTypeName', label: '설문 유형' },
  { key: 'questionCnt', label: '항목 수' },
  { key: 'participation', label: '참여 수' },
  { key: 'status', label: '참여 상태' },
];

/**
 * 과정 하나의 설문 목록 표. 참여 완료한 설문은 다시 열 수 없다.
 */
export default function StudentSurveyList({ courseId, preview = false }) {
  const [surveys, setSurveys] = useState(null);
  const [error, setError] = useState('');
  const [opened, setOpened] = useState(null);
  const [notice, setNotice] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    getMySurveys(courseId)
      .then((list) => {
        if (ignore) return;
        setSurveys(list ?? []);
        setError('');
      })
      .catch((e) => {
        if (!ignore) setError(e.message);
      });
    return () => {
      ignore = true;
    };
  }, [courseId, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const retry = () => {
    setError('');
    setSurveys(null);
    reload();
  };

  const closeAnswer = useCallback(() => setOpened(null), []);
  const closeNotice = useCallback(() => setNotice(null), []);

  const showAlreadyAnswered = useCallback(() => {
    setOpened(null);
    setNotice(ALREADY_ANSWERED);
    reload();
  }, [reload]);

  const handleSubmitted = useCallback(() => {
    setOpened(null);
    setNotice(SUBMITTED);
    reload();
  }, [reload]);

  const statusCell = (survey) => {
    if (preview) {
      return (
        <button
          type="button"
          className={styles.doneButton}
          onClick={() => setOpened(survey.courseSurveyId)}
        >
          미리보기
        </button>
      );
    }
    if (survey.answered) {
      return (
        <button
          type="button"
          className={styles.doneButton}
          onClick={() => setNotice(ALREADY_ANSWERED)}
        >
          참여 완료
        </button>
      );
    }
    return (
      <button
        type="button"
        className={styles.joinButton}
        onClick={() =>
          survey.enrolled ? setOpened(survey.courseSurveyId) : setNotice(NOT_ENROLLED)
        }
      >
        참여하기
      </button>
    );
  };

  const list = surveys ?? [];
  const rows = list.map((survey, index) => ({
    ...survey,
    no: list.length - index,
    participation: formatParticipation(survey),
    status: statusCell(survey),
  }));

  if (error) {
    return (
      <div className={styles.error}>
        <p>{error}</p>
        <button type="button" className={styles.retryButton} onClick={retry}>
          다시 시도
        </button>
      </div>
    );
  }

  return (
    <>
      <DataTable
        className={styles.table}
        columns={COLUMNS}
        rows={rows}
        rowKey="courseSurveyId"
        emptyMessage={surveys == null ? '불러오는 중입니다...' : '배포된 설문이 없습니다.'}
      />

      {opened != null && (
        <SurveyAnswerModal
          courseSurveyId={opened}
          preview={preview}
          onClose={closeAnswer}
          onSubmitted={handleSubmitted}
          onAlreadyAnswered={showAlreadyAnswered}
        />
      )}
      {notice && <NoticeDialog message={notice.message} icon={notice.icon} onClose={closeNotice} />}
    </>
  );
}
