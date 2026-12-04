import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  getExam,
  getExamAnswerSheet,
  getExamResults,
  openExamResult,
  saveExamGrades,
} from '../../../api/examApi';
import examIcon from '../../../assets/icons/menu-exam.svg';
import { selectCurrentCourse } from '../../../store/slices/CourseSliceStore';
import { toErrorMessage } from '../../question/questionModel';
import { formatDateTime, formatPeriod } from '../examModel';
import { QuestionHead } from '../student/ExamTake';
import {
  ANSWER_TYPE,
  formatScore,
  GRADE_STATUS_LABEL,
  parseChoiceNos,
} from '../student/examTakeModel';
import styles from '../Exam.module.css';
import {
  getGradeProgress,
  GRADE_MEMO_MAX_LENGTH,
  filterQuestions,
  filterStudents,
  hasInvalidScore,
  isManualGradable,
  QUESTION_FILTERS,
  STUDENT_FILTERS,
  toChangedGrades,
  toEdits,
  validateScore,
} from './examGradeModel';

const GRADE_CLASS = {
  Y: styles.gradeCorrect,
  N: styles.gradeWrong,
  H: styles.gradePartial,
  R: styles.gradePending,
};

const PROGRESS_CLASS = {
  none: styles.badge,
  pending: styles.badgeUpcoming,
  done: styles.badgeOpen,
};

/**
 * [과정관리 > 시험 > 결과·채점] 화면 (강사·관리자·슈퍼관리자)
 * - 왼쪽: 수강생별 제출·점수·채점 상태 / 오른쪽: 고른 학생의 답안지와 채점 입력
 * - 단답·서술만 점수를 고칠 수 있음 (객관식은 자동 채점 결과 그대로). 바뀐 문항만 저장
 * - 채점 중 답안이 없으면 결과 공개 (되돌릴 수 없음, 공개 후 채점 불가)
 */
export default function ExamGrade() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const course = useSelector(selectCurrentCourse);
  const courseStatus = useSelector((state) => state.course.status);
  const courseId = course?.courseId ?? null;

  /* ---------- 시험 정보 + 수강생별 결과 ---------- */
  // baseKey가 같으면 다시 불러오는 동안에도 이전 목록을 그대로 보여 줌 (깜빡임 방지)
  const baseKey = `${courseId}|${examId}`;
  const [reloadKey, setReloadKey] = useState(0);
  const [page, setPage] = useState(null); // { baseKey, exam, results, error }

  useEffect(() => {
    if (!courseId) return undefined;
    let ignore = false;
    Promise.all([getExam(courseId, examId), getExamResults(courseId, examId)])
      .then(([exam, results]) => {
        if (!ignore) setPage({ baseKey, exam, results: results ?? [], error: '' });
      })
      .catch((err) => {
        if (!ignore) setPage({ baseKey, exam: null, results: [], error: toErrorMessage(err) });
      });
    return () => {
      ignore = true;
    };
  }, [courseId, examId, baseKey, reloadKey]);

  const current = page?.baseKey === baseKey ? page : null;
  const exam = current?.exam;
  const results = current?.results ?? [];
  const resultOpened = exam?.resultOpenYn === 'Y';
  const reload = () => setReloadKey((key) => key + 1);

  /* ---------- 고른 학생의 답안지 ---------- */
  // 성적표에서 점수 칸을 누르고 들어오면 그 학생의 답안지를 바로 엶
  const [selectedId, setSelectedId] = useState(() => location.state?.courseStudentId ?? null);
  const [sheetState, setSheetState] = useState(null); // { key, sheet, edits, error }
  const sheetKey = `${baseKey}|${selectedId}`;

  useEffect(() => {
    if (!courseId || selectedId == null) return undefined;
    let ignore = false;
    getExamAnswerSheet(courseId, examId, selectedId)
      .then((sheet) => {
        if (!ignore) setSheetState({ key: sheetKey, sheet, edits: toEdits(sheet), error: '' });
      })
      .catch((err) => {
        if (!ignore)
          setSheetState({ key: sheetKey, sheet: null, edits: {}, error: toErrorMessage(err) });
      });
    return () => {
      ignore = true;
    };
  }, [courseId, examId, selectedId, sheetKey]);

  const sheetCurrent = sheetState?.key === sheetKey ? sheetState : null;
  const sheet = sheetCurrent?.sheet;
  const edits = sheetCurrent?.edits ?? {};
  const changedGrades = sheet ? toChangedGrades(sheet, edits) : [];

  // 필터 (학생 목록 / 답안지 문항). 학생을 바꿔도 유지
  const [studentFilter, setStudentFilter] = useState('all');
  const [questionFilter, setQuestionFilter] = useState('all');

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null); // { type: 'ok' | 'error', text }

  const selectStudent = (result) => {
    if (result.submittedYn !== 'Y' || result.courseStudentId === selectedId) return;
    if (
      changedGrades.length > 0 &&
      !window.confirm('저장하지 않은 채점이 있습니다. 저장하지 않고 다른 학생으로 이동할까요?')
    ) {
      return;
    }
    setMessage(null);
    setSelectedId(result.courseStudentId);
  };

  const updateEdit = (questionId, field, value) => {
    setSheetState((prev) => ({
      ...prev,
      edits: { ...prev.edits, [questionId]: { ...prev.edits[questionId], [field]: value } },
    }));
  };

  const save = async () => {
    if (hasInvalidScore(sheet, edits)) {
      setMessage({ type: 'error', text: '점수를 확인해주세요. (0점 ~ 배점, 소수 첫째 자리까지)' });
      return;
    }
    if (changedGrades.length === 0) {
      setMessage({ type: 'error', text: '바뀐 채점이 없습니다.' });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const saved = await saveExamGrades(courseId, examId, selectedId, changedGrades);
      setSheetState({ key: sheetKey, sheet: saved, edits: toEdits(saved), error: '' });
      setMessage({ type: 'ok', text: `${changedGrades.length}개 문항의 채점을 저장했습니다.` });
      reload(); // 왼쪽 목록의 점수·채점 상태 갱신
    } catch (err) {
      setMessage({ type: 'error', text: toErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  /* ---------- 결과 공개 ---------- */
  const submittedCount = results.filter((r) => r.submittedYn === 'Y').length;
  const pendingStudents = results.filter((r) => r.pendingCount > 0).length;
  const [openError, setOpenError] = useState('');

  const openResult = async () => {
    const ok = window.confirm(
      `"${exam.examName}" 시험 결과를 공개할까요?\n\n` +
        '· 수강생에게 점수와 문항별 정답이 보입니다.\n' +
        '· 공개하면 되돌릴 수 없고, 더 이상 채점할 수 없습니다.\n' +
        `· 아직 응시하지 않은 수강생(${results.length - submittedCount}명)은 응시할 수 없게 됩니다.`,
    );
    if (!ok) return;
    setOpenError('');
    try {
      await openExamResult(courseId, examId);
      reload();
    } catch (err) {
      setOpenError(toErrorMessage(err));
    }
  };

  /* ---------- 화면 ---------- */
  const backButton = (
    <button type="button" className={styles.outlineButton} onClick={() => navigate('/course/exam')}>
      시험 목록으로
    </button>
  );

  let content;
  if (courseStatus === 'idle' || courseStatus === 'loading') {
    content = <p className={styles.empty}>과정을 불러오는 중...</p>;
  } else if (!courseId) {
    content = <p className={styles.empty}>담당 과정이 없습니다.</p>;
  } else if (!current) {
    content = <p className={styles.empty}>불러오는 중...</p>;
  } else if (current.error) {
    content = (
      <div className={styles.takeMessage}>
        <p className={styles.error}>{current.error}</p>
        {backButton}
      </div>
    );
  } else {
    content = (
      <>
        <div className={styles.toolbar}>
          <span className={styles.count}>
            응시 {submittedCount} / {results.length}명
            {!resultOpened && pendingStudents > 0 && ` · 채점이 남은 학생 ${pendingStudents}명`}
          </span>
          <span className={styles.rowActions}>
            {backButton}
            {resultOpened ? (
              <span className={styles.statusLabel}>결과 공개됨</span>
            ) : (
              <button
                type="button"
                className={styles.primaryButton}
                disabled={pendingStudents > 0}
                title={
                  pendingStudents > 0 ? '채점 중인 답안을 모두 채점해야 공개할 수 있습니다.' : ''
                }
                onClick={openResult}
              >
                결과 공개
              </button>
            )}
          </span>
        </div>
        {openError && (
          <p className={styles.error} role="alert">
            {openError}
          </p>
        )}
        {resultOpened && (
          <p className={styles.notice}>결과가 공개된 시험입니다. 채점 내용은 볼 수만 있습니다.</p>
        )}

        <div className={styles.gradeLayout}>
          <StudentList
            results={results}
            filter={studentFilter}
            onFilter={setStudentFilter}
            selectedId={selectedId}
            onSelect={selectStudent}
          />

          <div className={styles.gradePanel}>
            {selectedId == null ? (
              <p className={styles.empty}>왼쪽에서 채점할 수강생을 고르세요.</p>
            ) : !sheetCurrent ? (
              <p className={styles.empty}>답안지를 불러오는 중...</p>
            ) : sheetCurrent.error ? (
              <p className={styles.error}>{sheetCurrent.error}</p>
            ) : (
              <AnswerSheet
                sheet={sheet}
                edits={edits}
                filter={questionFilter}
                onFilter={setQuestionFilter}
                readOnly={resultOpened}
                saving={saving}
                changedCount={changedGrades.length}
                message={message}
                onEdit={updateEdit}
                onSave={save}
              />
            )}
          </div>
        </div>
      </>
    );
  }

  return (
    <section className={styles.card}>
      <header className={styles.header}>
        <span className={styles.headerIcon}>
          <img src={examIcon} alt="" />
        </span>
        <div>
          <h2 className={styles.title}>
            {exam ? `${exam.examName} · 결과·채점` : '시험 결과·채점'}
          </h2>
          <p className={styles.desc}>
            {exam
              ? `${exam.examTypeName} · ${formatPeriod(exam.openDt, exam.closeDt)} · 총 ${exam.totalPoint}점`
              : '수강생 답안을 채점하고 결과를 공개합니다.'}
          </p>
        </div>
      </header>

      {content}
    </section>
  );
}

/** 필터 버튼 묶음 (선택된 버튼만 강조) */
function FilterBar({ options, value, onChange }) {
  return (
    <div className={styles.filterBar} role="group" aria-label="필터">
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          className={value === option.key ? styles.smallButtonPrimary : styles.smallButton}
          aria-pressed={value === option.key}
          onClick={() => onChange(option.key)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** 왼쪽: 수강생 목록 (응시한 학생만 고를 수 있음) + 채점 남은 학생 필터 */
function StudentList({ results, filter, onFilter, selectedId, onSelect }) {
  if (results.length === 0) {
    return <p className={styles.empty}>이 과정에 수강생이 없습니다.</p>;
  }
  const visible = filterStudents(results, filter);
  return (
    <div className={styles.studentColumn}>
      <FilterBar options={STUDENT_FILTERS} value={filter} onChange={onFilter} />
      {visible.length === 0 ? (
        <p className={styles.empty}>채점이 남은 학생이 없습니다.</p>
      ) : (
        <StudentItems results={visible} selectedId={selectedId} onSelect={onSelect} />
      )}
    </div>
  );
}

function StudentItems({ results, selectedId, onSelect }) {
  return (
    <ul className={styles.studentList}>
      {results.map((result) => {
        const progress = getGradeProgress(result);
        const submitted = result.submittedYn === 'Y';
        return (
          <li key={result.courseStudentId}>
            <button
              type="button"
              className={
                result.courseStudentId === selectedId
                  ? styles.studentItemActive
                  : styles.studentItem
              }
              disabled={!submitted}
              onClick={() => onSelect(result)}
            >
              <span className={styles.studentName}>
                {result.memberName ?? '(이름 없음)'}
                <small>{result.loginId}</small>
              </span>
              <span className={styles.studentMeta}>
                <span className={PROGRESS_CLASS[progress.key]}>{progress.label}</span>
                {submitted && (
                  <span className={styles.studentScore}>{formatScore(result.score)}점</span>
                )}
              </span>
              {submitted && (
                <span className={styles.studentDate}>
                  제출 {formatDateTime(result.submittedDt)}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** 오른쪽: 한 학생의 답안지 + 채점 입력 (문항 필터) */
function AnswerSheet({
  sheet,
  edits,
  filter,
  onFilter,
  readOnly,
  saving,
  changedCount,
  message,
  onEdit,
  onSave,
}) {
  const visible = filterQuestions(sheet.questions, filter);
  return (
    <>
      <div className={styles.sheetHead}>
        <div>
          <strong>{sheet.memberName ?? '(이름 없음)'}</strong>
          <span className={styles.muted}> {sheet.loginId}</span>
        </div>
        <span className={styles.sheetScore}>
          {formatScore(sheet.score)} <small>/ {sheet.totalPoint}점</small>
          {sheet.pendingCount > 0 && (
            <span className={styles.fieldHint}> · 채점 중 {sheet.pendingCount}문항</span>
          )}
        </span>
      </div>

      <FilterBar options={QUESTION_FILTERS} value={filter} onChange={onFilter} />
      {visible.length === 0 && (
        <p className={styles.empty}>
          {filter === 'pending' ? '채점할 문항이 없습니다.' : '해당하는 문항이 없습니다.'}
        </p>
      )}

      <ol className={styles.paper}>
        {visible.map(({ question, number }) => (
          <li key={question.questionId} className={styles.paperItem}>
            <QuestionHead
              number={number}
              question={question}
              extra={
                <span className={GRADE_CLASS[question.gradeStatus] ?? styles.badge}>
                  {GRADE_STATUS_LABEL[question.gradeStatus] ?? '-'}
                </span>
              }
            />
            <StudentAnswer question={question} />
            <GradeInput
              question={question}
              edit={edits[question.questionId] ?? { score: '', memo: '' }}
              readOnly={readOnly}
              onEdit={(field, value) => onEdit(question.questionId, field, value)}
            />
          </li>
        ))}
      </ol>

      {!readOnly && (
        <div className={styles.sheetFooter}>
          {message && (
            <p className={message.type === 'ok' ? styles.okText : styles.error} role="status">
              {message.text}
            </p>
          )}
          <button
            type="button"
            className={styles.primaryButton}
            disabled={saving || changedCount === 0}
            onClick={onSave}
          >
            {saving ? '저장 중...' : `채점 저장${changedCount ? ` (${changedCount})` : ''}`}
          </button>
        </div>
      )}
    </>
  );
}

/** 학생 답과 정답 (객관식은 보기에 표시, 주관식은 글로) */
function StudentAnswer({ question }) {
  const isChoice =
    question.answerTypeCd === ANSWER_TYPE.SINGLE || question.answerTypeCd === ANSWER_TYPE.MULTI;

  if (isChoice) {
    const mine = parseChoiceNos(question.answerText);
    const correct = parseChoiceNos(question.correctAnswer);
    return (
      <div className={styles.choiceList}>
        {question.choices.map((choice) => {
          const isMine = mine.includes(choice.choiceNo);
          const isCorrect = correct.includes(choice.choiceNo);
          return (
            <div
              key={choice.choiceNo}
              className={
                isCorrect ? styles.choiceCorrect : isMine ? styles.choiceWrong : styles.choice
              }
            >
              <span className={styles.choiceNo}>{choice.choiceNo}</span>
              <span>{choice.content}</span>
              <span className={styles.choiceMarks}>
                {isMine && <span className={styles.markMine}>학생 답</span>}
                {isCorrect && <span className={styles.markCorrect}>정답</span>}
              </span>
            </div>
          );
        })}
        {mine.length === 0 && <p className={styles.fieldHint}>답하지 않은 문제입니다.</p>}
      </div>
    );
  }

  return (
    <dl className={styles.answerCompare}>
      <dt>학생 답</dt>
      <dd>{question.answerText || <span className={styles.muted}>(답하지 않음)</span>}</dd>
      <dt>{question.answerTypeCd === ANSWER_TYPE.ESSAY ? '모범답안' : '정답'}</dt>
      <dd>{question.correctAnswer}</dd>
    </dl>
  );
}

/** 점수·메모 입력 (만점 / 0점 빠른 입력). 객관식은 자동 채점 점수만 보여 주고 입력 불가 */
function GradeInput({ question, edit, readOnly, onEdit }) {
  if (!isManualGradable(question)) {
    return (
      <div className={styles.gradeRow}>
        <span className={styles.scoreField}>
          <span className={styles.fieldLabel}>점수</span>
          <strong>{formatScore(question.score)}</strong>
          <span className={styles.muted}>/ {question.point}</span>
        </span>
        <span className={styles.graderText}>
          자동 채점 · 객관식은 정답이 정해져 있어 점수를 바꿀 수 없습니다.
        </span>
      </div>
    );
  }

  const scoreError = validateScore(edit.score, question.point);
  const grader =
    question.gradeStatus === 'R'
      ? '채점 전'
      : question.graderName
        ? `채점: ${question.graderName}`
        : '자동 채점';

  return (
    <div className={styles.gradeRow}>
      <label className={styles.scoreField}>
        <span className={styles.fieldLabel}>점수</span>
        <input
          type="number"
          className={scoreError ? styles.scoreInputError : styles.scoreInput}
          min={0}
          max={question.point}
          step={0.1}
          value={edit.score}
          disabled={readOnly}
          placeholder="-"
          onChange={(e) => onEdit('score', e.target.value)}
        />
        <span className={styles.muted}>/ {question.point}</span>
      </label>
      {!readOnly && (
        <span className={styles.rowActions}>
          <button
            type="button"
            className={styles.smallButton}
            onClick={() => onEdit('score', String(question.point))}
          >
            만점
          </button>
          <button type="button" className={styles.smallButton} onClick={() => onEdit('score', '0')}>
            0점
          </button>
        </span>
      )}
      <input
        type="text"
        className={styles.memoInput}
        value={edit.memo}
        maxLength={GRADE_MEMO_MAX_LENGTH}
        disabled={readOnly}
        placeholder="채점 메모 (선택, 수강생에게 보임)"
        onChange={(e) => onEdit('memo', e.target.value)}
      />
      <span className={scoreError ? styles.graderTextError : styles.graderText}>
        {scoreError || grader}
      </span>
    </div>
  );
}
