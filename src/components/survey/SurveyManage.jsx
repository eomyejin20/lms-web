import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  getSurveyGroups,
  getSurveyTemplates,
  saveSurveyTemplate,
  saveSurveyTitle,
} from '../../api/surveyApi';
import surveyManageIcon from '../../assets/icons/menu-survey-manage.svg';
import { isAdmin } from '../../router/roles';
import { selectCurrentCourse } from '../../store/slices/CourseSliceStore';
import QuestionEditor from './QuestionEditor';
import SurveyDeployDialog from './SurveyDeployDialog';
import SurveyDeployStatus from './SurveyDeployStatus';
import SurveyGroupDialog from './SurveyGroupDialog';
import SurveyResult from './SurveyResult';
import NoticeDialog from './student/NoticeDialog';
import {
  SURVEY_TYPES,
  TITLE_MAX_LENGTH,
  createQuestion,
  toSavePayload,
  toTemplatesByType,
  validateQuestions,
} from './surveyModel';
import styles from './SurveyManage.module.css';

const NEED_GROUP = '설문과목을 입력해주세요.';

const VIEWS = [
  { key: 'edit', label: '설문 편집' },
  { key: 'status', label: '배포 현황' },
  { key: 'result', label: '설문 결과' },
];

const LEAVE_MESSAGE = '저장하지 않은 수정 내용이 있습니다. 이동하면 사라집니다. 이동할까요?';

const tabKey = (group, type) => `${group}|${type}`;

/**
 * 설문 관리 화면. [저장]은 저장만 하고, [배포]는 저장한 뒤 배포 창을 연다.
 * 문항에 빈 칸이 있으면 저장하지 않고 빈 칸을 표시한다.
 */
export default function SurveyManage() {
  const [view, setView] = useState(VIEWS[0].key);
  const member = useSelector((state) => state.auth.member);
  const courseStatus = useSelector((state) => state.course.status);
  const selectedCourseId = useSelector(selectCurrentCourse)?.courseId ?? null;
  const courseReady = courseStatus !== 'idle' && courseStatus !== 'loading';
  // 관리자는 과정과 상관없이 편집하고, 강사는 담당 과정이 있어야 편집한다.
  const canEdit = isAdmin(member) || Boolean(selectedCourseId);
  // null이면 아직 불러오는 중
  const [groups, setGroups] = useState(null);
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [needGroupOpen, setNeedGroupOpen] = useState(false);
  const [groupError, setGroupError] = useState('');
  const [activeGroup, setActiveGroup] = useState(null);
  const [activeType, setActiveType] = useState(SURVEY_TYPES[0].code);
  // { group, byType: { [typeCd]: { surveyId, title, deployed, questions } }, error }
  const [loaded, setLoaded] = useState(null);
  // 탭별로 배포 전에 고친 부분 { [tabKey]: { title, questions } }
  const [dirty, setDirty] = useState({});
  // 빈 칸 때문에 배포하지 못한 탭의 안내 문구
  const [invalids, setInvalids] = useState({});
  // 'save' | 'deploy' | null
  const [saving, setSaving] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [deployOpen, setDeployOpen] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState(null);

  useEffect(() => {
    if (!canEdit) return undefined;
    let ignore = false;
    getSurveyGroups()
      .then((list) => {
        if (ignore) return;
        setGroups(list);
        setActiveGroup(list[0]?.code ?? null);
      })
      .catch((error) => {
        if (!ignore) setGroupError(error.message);
      });
    return () => {
      ignore = true;
    };
  }, [canEdit]);

  useEffect(() => {
    if (!activeGroup) return undefined;
    let ignore = false;
    getSurveyTemplates(activeGroup)
      .then((templates) => {
        if (!ignore) setLoaded({ group: activeGroup, byType: toTemplatesByType(templates) });
      })
      .catch((error) => {
        if (!ignore) setLoaded({ group: activeGroup, byType: null, error: error.message });
      });
    return () => {
      ignore = true;
    };
  }, [activeGroup]);

  const isLoading = Boolean(activeGroup) && loaded?.group !== activeGroup;
  const current = !isLoading ? loaded?.byType?.[activeType] : null;
  const currentKey = tabKey(activeGroup, activeType);
  const currentDirty = dirty[currentKey];
  const currentInvalid = invalids[currentKey];

  const patchCurrent = (patch) =>
    setLoaded((prev) => {
      if (prev?.group !== activeGroup || !prev.byType) return prev;
      const target = prev.byType[activeType];
      return { ...prev, byType: { ...prev.byType, [activeType]: { ...target, ...patch } } };
    });

  const markDirty = (part) => {
    setDirty((prev) => ({ ...prev, [currentKey]: { ...prev[currentKey], [part]: true } }));
    setSaveError(null);
  };

  const updateQuestions = (update) => {
    const next = update(current.questions);
    patchCurrent({ questions: next });
    markDirty('questions');
    // 빈 칸을 채우는 중이면 안내를 바로 갱신한다.
    if (currentInvalid) {
      setInvalids((prev) => ({ ...prev, [currentKey]: validateQuestions(next) }));
    }
  };

  const changeGroup = (code) => {
    if (code === activeGroup) return;
    const tabKeys = SURVEY_TYPES.map(({ code: type }) => tabKey(activeGroup, type));
    const hasUnsaved = tabKeys.some((key) => dirty[key]?.title || dirty[key]?.questions);
    if (hasUnsaved && !window.confirm(LEAVE_MESSAGE)) return;
    // 다시 불러오면 서버에 저장된 내용으로 돌아간다.
    setDirty((prev) => ({ ...prev, ...Object.fromEntries(tabKeys.map((key) => [key, null])) }));
    setInvalids((prev) => ({ ...prev, ...Object.fromEntries(tabKeys.map((key) => [key, null])) }));
    setActiveType(SURVEY_TYPES[0].code);
    setActiveGroup(code);
  };

  const deleteQuestion = (key) => {
    if (!window.confirm('이 문항을 삭제할까요?')) return;
    updateQuestions((questions) => questions.filter((q) => q.key !== key));
  };

  const handleGroupAdded = (group) => {
    setGroupDialogOpen(false);
    setGroups((prev) => [...(prev ?? []), group]);
    changeGroup(group.code);
  };

  // 빈 칸이 있거나 저장에 실패하면 false
  const saveCurrent = async (action) => {
    const message = validateQuestions(current.questions);
    setInvalids((prev) => ({ ...prev, [currentKey]: message }));
    if (message) return false;

    const key = currentKey;
    setSaving(action);
    try {
      if (!current.surveyId || currentDirty?.questions) {
        // 배포된 템플릿이면 서버가 새 템플릿으로 저장하므로 고친 게 없으면 다시 저장하지 않는다.
        const surveyId = await saveSurveyTemplate(
          toSavePayload({ group: activeGroup, type: activeType, ...current }),
        );
        patchCurrent({ surveyId, deployed: false });
      } else if (currentDirty?.title) {
        await saveSurveyTitle({
          surveyGroupCd: activeGroup,
          surveyTypeCd: activeType,
          title: current.title.trim(),
        });
      }
      setDirty((prev) => ({ ...prev, [key]: null }));
      return true;
    } catch (error) {
      setSaveError({ key, message: error.message });
      return false;
    } finally {
      setSaving(null);
    }
  };

  const save = async () => {
    if (await saveCurrent('save')) setNoticeMessage('저장되었습니다.');
  };

  // 배포는 서버에 저장된 템플릿으로 하므로 고친 부분을 먼저 저장한다.
  const startDeploy = async () => {
    if (await saveCurrent('deploy')) setDeployOpen(true);
  };

  const canSave = Boolean(current) && current.questions.length > 0 && !saving;

  const handleDeployed = (courseName) => {
    setDeployOpen(false);
    patchCurrent({ deployed: true });
    setNoticeMessage(`'${courseName}' 과정에 배포되었습니다.`);
  };

  let statusText = null;
  let statusClass = styles.status;
  if (saveError?.key === currentKey) {
    statusText = `저장에 실패했습니다 — ${saveError.message}`;
    statusClass = styles.statusError;
  } else if (currentInvalid) {
    statusText = `저장할 수 없습니다 — ${currentInvalid}`;
    statusClass = styles.statusError;
  } else if (currentDirty?.title || currentDirty?.questions) {
    statusText = '저장하지 않은 수정 내용이 있습니다.';
  }

  return (
    <section className={styles.card}>
      <header className={styles.header}>
        <span className={styles.headerIcon}>
          <img src={surveyManageIcon} alt="" />
        </span>
        <div>
          <h2 className={styles.title}>설문 관리</h2>
          <p className={styles.desc}>과목별 사전·사후 설문 문항을 등록하고 관리할 수 있습니다.</p>
        </div>
      </header>

      <nav className={styles.viewTabs} aria-label="설문 관리 메뉴">
        {VIEWS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={item.key === view ? styles.viewTabActive : styles.viewTab}
            aria-pressed={item.key === view}
            onClick={() => setView(item.key)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {view === 'status' && <SurveyDeployStatus />}
      {view === 'result' && <SurveyResult />}

      {view === 'edit' && !canEdit && (
        <p className={styles.empty}>
          {courseReady ? '담당 과정이 없습니다.' : '과정을 불러오는 중...'}
        </p>
      )}
      {view === 'edit' && canEdit && groupError && (
        <p className={styles.error}>과목 목록을 불러오지 못했습니다. ({groupError})</p>
      )}
      {view === 'edit' && canEdit && !groupError && groups == null && (
        <p className={styles.empty}>불러오는 중...</p>
      )}

      {view === 'edit' && canEdit && groups && (
        <>
          <div className={styles.groupBar}>
            <nav className={styles.groupTabs} aria-label="과목">
              {groups.map((group) => (
                <button
                  key={group.code}
                  type="button"
                  className={group.code === activeGroup ? styles.groupTabActive : styles.groupTab}
                  onClick={() => changeGroup(group.code)}
                >
                  {group.name}
                </button>
              ))}
            </nav>
            <button
              type="button"
              className={styles.addGroupButton}
              onClick={() => setGroupDialogOpen(true)}
            >
              + 설문 과목 추가
            </button>
          </div>
          {groups.length === 0 && <p className={styles.groupHint}>과목을 입력해주세요.</p>}

          <div className={styles.panel}>
            <div className={styles.typeBar}>
              <nav className={styles.typeTabs} aria-label="사전/사후 설문">
                {SURVEY_TYPES.map((type) => (
                  <button
                    key={type.code}
                    type="button"
                    className={type.code === activeType ? styles.typeTabActive : styles.typeTab}
                    disabled={!activeGroup}
                    onClick={() => setActiveType(type.code)}
                  >
                    {type.label}
                  </button>
                ))}
              </nav>
              {statusText && (
                <p className={statusClass} role="status">
                  {statusText}
                </p>
              )}
            </div>

            {!activeGroup && (
              <button
                type="button"
                className={styles.lockedArea}
                onClick={() => setNeedGroupOpen(true)}
              >
                <span className={styles.titleRow}>
                  <span className={styles.titleLabel}>설문 제목</span>
                  <span className={styles.lockedInput}>과목을 먼저 추가해주세요</span>
                </span>
                <span className={styles.lockedAdd}>+ 문항 추가</span>
              </button>
            )}

            {isLoading && <p className={styles.empty}>불러오는 중...</p>}
            {!isLoading && loaded?.error && (
              <p className={styles.error}>문항을 불러오지 못했습니다. ({loaded.error})</p>
            )}

            {current && (
              <>
                <div className={styles.titleRow}>
                  <label htmlFor="survey-title" className={styles.titleLabel}>
                    설문 제목
                  </label>
                  <input
                    id="survey-title"
                    className={styles.titleInput}
                    value={current.title}
                    maxLength={TITLE_MAX_LENGTH}
                    placeholder="비워 두면 '과목명 교육 전/후 설문 조사'로 저장됩니다"
                    onChange={(e) => {
                      patchCurrent({ title: e.target.value });
                      markDirty('title');
                    }}
                  />
                </div>

                {current.questions.map((question, index) => (
                  <QuestionEditor
                    key={question.key}
                    number={index + 1}
                    question={question}
                    showErrors={Boolean(currentInvalid)}
                    onChange={(next) =>
                      updateQuestions((questions) =>
                        questions.map((q) => (q.key === question.key ? next : q)),
                      )
                    }
                    onDelete={() => deleteQuestion(question.key)}
                  />
                ))}

                <div className={styles.actions}>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => updateQuestions((questions) => [...questions, createQuestion()])}
                  >
                    + 문항 추가
                  </button>
                  <div className={styles.actionGroup}>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      disabled={!canSave}
                      title={canSave || saving ? undefined : '문항을 추가한 뒤 저장할 수 있습니다.'}
                      onClick={save}
                    >
                      {saving === 'save' ? '저장 중...' : '저장'}
                    </button>
                    <button
                      type="button"
                      className={styles.primaryButton}
                      disabled={!canSave}
                      title={canSave || saving ? undefined : '문항을 추가한 뒤 배포할 수 있습니다.'}
                      onClick={startDeploy}
                    >
                      {saving === 'deploy' ? '저장 중...' : '배포'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {deployOpen && current && (
        <SurveyDeployDialog
          surveyId={current.surveyId}
          defaultTitle={current.title}
          defaultCourseId={selectedCourseId}
          onClose={() => setDeployOpen(false)}
          onDeployed={handleDeployed}
        />
      )}
      {groupDialogOpen && (
        <SurveyGroupDialog onClose={() => setGroupDialogOpen(false)} onAdded={handleGroupAdded} />
      )}
      {noticeMessage && (
        <NoticeDialog message={noticeMessage} icon="check" onClose={() => setNoticeMessage(null)} />
      )}
      {needGroupOpen && (
        <NoticeDialog message={NEED_GROUP} icon="info" onClose={() => setNeedGroupOpen(false)} />
      )}
    </section>
  );
}
