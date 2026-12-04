import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { getCourseSurveys, getSurveyRespondents } from '../../api/surveyApi';
import { selectCurrentCourse } from '../../store/slices/CourseSliceStore';
import DataTable from '../common_ui/DataTable';
import SurveyAnswerSheetModal from './SurveyAnswerSheetModal';
import { formatParticipation } from './student/studentSurveyModel';
import styles from './SurveyResult.module.css';

const SURVEY_COLUMNS = [
  { key: 'no', label: '번호' },
  { key: 'surveyGroupName', label: '과목' },
  { key: 'surveyTypeName', label: '설문 유형' },
  { key: 'titleCell', label: '설문명' },
  { key: 'participation', label: '참여 수' },
];

const RESPONDENT_COLUMNS = [
  { key: 'titleCell', label: '제목' },
  { key: 'submittedDt', label: '제출일' },
];

/** 설문관리 [설문 결과] 탭. 설문 목록 → 응답 목록 → 답안지 팝업. 응답은 익명이라 누가 냈는지 보이지 않는다. */
export default function SurveyResult() {
  const course = useSelector(selectCurrentCourse);
  const courseStatus = useSelector((state) => state.course.status);
  const courseId = course?.courseId ?? null;

  // { courseId, list, error }
  const [surveys, setSurveys] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  // { courseSurveyId, list, error }
  const [respondents, setRespondents] = useState(null);
  const [opened, setOpened] = useState(null);

  useEffect(() => {
    if (!courseId) return undefined;
    let ignore = false;
    getCourseSurveys(courseId)
      .then((list) => {
        if (!ignore) setSurveys({ courseId, list: list ?? [], error: '' });
      })
      .catch((e) => {
        if (!ignore) setSurveys({ courseId, list: [], error: e.message });
      });
    return () => {
      ignore = true;
    };
  }, [courseId]);

  const currentSurveys = surveys?.courseId === courseId ? surveys : null;
  const surveyList = currentSurveys?.list ?? [];
  // 상단에서 과정을 바꾸면 고른 설문이 목록에 없으므로 설문 목록으로 돌아간다.
  const selected = surveyList.find((s) => s.courseSurveyId === selectedId) ?? null;
  const activeId = selected?.courseSurveyId ?? null;

  useEffect(() => {
    if (!activeId) return undefined;
    let ignore = false;
    getSurveyRespondents(activeId)
      .then((list) => {
        if (!ignore) setRespondents({ courseSurveyId: activeId, list: list ?? [], error: '' });
      })
      .catch((e) => {
        if (!ignore) setRespondents({ courseSurveyId: activeId, list: [], error: e.message });
      });
    return () => {
      ignore = true;
    };
  }, [activeId]);

  const closeSheet = useCallback(() => setOpened(null), []);

  if (courseStatus === 'idle' || courseStatus === 'loading') {
    return <p className={styles.info}>과정을 불러오는 중...</p>;
  }
  if (!courseId) return <p className={styles.info}>담당 과정이 없습니다.</p>;
  if (!currentSurveys) return <p className={styles.info}>불러오는 중...</p>;
  if (currentSurveys.error) return <p className={styles.error}>{currentSurveys.error}</p>;

  if (!selected) {
    const rows = surveyList.map((survey, index) => ({
      ...survey,
      no: surveyList.length - index,
      participation: formatParticipation(survey),
      titleCell: (
        <button
          type="button"
          className={styles.linkButton}
          onClick={() => setSelectedId(survey.courseSurveyId)}
        >
          {survey.title}
        </button>
      ),
    }));
    return (
      <div className={styles.wrap}>
        <p className={styles.hint}>설문명을 누르면 제출된 응답을 볼 수 있습니다.</p>
        <DataTable
          className={styles.surveyTable}
          columns={SURVEY_COLUMNS}
          rows={rows}
          rowKey="courseSurveyId"
          emptyMessage="이 과정에 배포된 설문이 없습니다."
        />
      </div>
    );
  }

  const currentRespondents = respondents?.courseSurveyId === activeId ? respondents : null;
  const respondentList = currentRespondents?.list ?? [];
  const rows = respondentList.map((respondent) => ({
    ...respondent,
    titleCell: (
      <button
        type="button"
        className={styles.linkButton}
        onClick={() => setOpened(respondent.answerId)}
      >
        응답 {respondent.responseNo}
      </button>
    ),
  }));

  let respondentContent;
  if (!currentRespondents) {
    respondentContent = <p className={styles.info}>불러오는 중...</p>;
  } else if (currentRespondents.error) {
    respondentContent = <p className={styles.error}>{currentRespondents.error}</p>;
  } else {
    respondentContent = (
      <DataTable
        className={styles.respondentTable}
        columns={RESPONDENT_COLUMNS}
        rows={rows}
        rowKey="answerId"
        emptyMessage="아직 제출된 응답이 없습니다."
      />
    );
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.titleBar}>
        <button type="button" className={styles.backButton} onClick={() => setSelectedId(null)}>
          ← 설문 목록
        </button>
        <p className={styles.surveyName}>
          {selected.surveyGroupName} · {selected.surveyTypeName} · {selected.title}
          <span className={styles.count}>참여 {formatParticipation(selected)}</span>
        </p>
      </div>
      <p className={styles.hint}>
        제목을 누르면 제출된 답안지를 볼 수 있습니다. 설문은 익명이라 누가 제출했는지는 표시되지
        않습니다.
      </p>
      {respondentContent}

      {opened != null && (
        <SurveyAnswerSheetModal courseSurveyId={activeId} answerId={opened} onClose={closeSheet} />
      )}
    </div>
  );
}
