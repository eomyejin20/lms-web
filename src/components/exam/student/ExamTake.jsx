import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { getExamPaper, submitExamAnswers } from '../../../api/examApi';
import examIcon from '../../../assets/icons/menu-exam.svg';
import { selectCurrentCourse } from '../../../store/slices/CourseSliceStore';
import { toErrorMessage } from '../../question/questionModel';
import { formatDateTime } from '../examModel';
import styles from '../Exam.module.css';
import {
  ANSWER_MAX_LENGTH,
  ANSWER_TYPE,
  clearTakeStorage,
  formatRemaining,
  getClockOffset,
  getDeadline,
  isAnswered,
  loadDraft,
  loadStartedAt,
  saveDraft,
  saveStartedAt,
  toggleChoice,
  toSubmitAnswers,
} from './examTakeModel';

/** 남은 시간이 이보다 적으면 타이머를 빨갛게 (ms) */
const WARNING_MS = 5 * 60 * 1000;

/**
 * [MENU > 시험 > 응시] 화면 (수강생)
 * - 시작 버튼을 누른 시각부터 제한 시간이 흐름 (시작 시각은 브라우저에 저장 → 새로고침해도 이어짐)
 * - 마감 = min(시작 + 제한 시간, 시험 종료 일시). 시간이 끝나면 자동 제출
 * - 작성 중인 답도 브라우저에 저장해서 새로고침해도 남음
 * - 제출은 한 번만. 이미 제출한 시험이면(409) 결과 화면으로 보냄
 */
export default function ExamTake() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const memberId = useSelector((state) => state.auth.member?.id);
  const course = useSelector(selectCurrentCourse);
  const courseStatus = useSelector((state) => state.course.status);
  const courseId = course?.courseId ?? null;

  const [paper, setPaper] = useState(null);
  const [loadError, setLoadError] = useState('');
  // 서버 시각 - 내 컴퓨터 시각 (ms)
  const [offset, setOffset] = useState(0);
  const [startedAt, setStartedAt] = useState(null);
  const [answers, setAnswers] = useState({});
  const [now, setNow] = useState(() => Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // 타이머·자동 제출에서 최신 값을 읽으려고 ref에도 둠
  const answersRef = useRef({});
  const submittedRef = useRef(false);
  const submitRef = useRef(null);

  const resultPath = `/exam/${examId}/result`;

  // 시험지 불러오기 + 저장해 둔 시작 시각·답 복원
  useEffect(() => {
    if (!courseId || !memberId) return undefined;
    let ignore = false;
    getExamPaper(courseId, examId)
      .then((data) => {
        if (ignore) return;
        const draft = loadDraft(memberId, examId);
        answersRef.current = draft;
        setAnswers(draft);
        setOffset(getClockOffset(data.serverNow));
        setStartedAt(loadStartedAt(memberId, examId));
        setNow(Date.now());
        setPaper(data);
      })
      .catch((err) => {
        if (ignore) return;
        // 이미 제출한 시험 → 결과 화면으로
        if (err.status === 409) {
          clearTakeStorage(memberId, examId);
          navigate(resultPath, { replace: true });
          return;
        }
        setLoadError(toErrorMessage(err));
      });
    return () => {
      ignore = true;
    };
  }, [courseId, memberId, examId, navigate, resultPath]);

  const submit = useCallback(
    async (auto) => {
      if (!paper || submittedRef.current) return;
      if (!auto) {
        const unanswered = paper.questions.filter(
          (q) => !isAnswered(answersRef.current[q.questionId]),
        ).length;
        const message = unanswered
          ? `답하지 않은 문제가 ${unanswered}개 있습니다.\n그래도 제출할까요? 제출한 뒤에는 고칠 수 없습니다.`
          : '답안을 제출할까요? 제출한 뒤에는 고칠 수 없습니다.';
        if (!window.confirm(message)) return;
      }

      submittedRef.current = true;
      setSubmitting(true);
      setSubmitError('');
      try {
        await submitExamAnswers(
          courseId,
          examId,
          toSubmitAnswers(paper.questions, answersRef.current),
        );
        clearTakeStorage(memberId, examId);
        navigate(resultPath, { replace: true, state: { submitted: auto ? 'auto' : 'manual' } });
      } catch (err) {
        if (err.status === 409) {
          clearTakeStorage(memberId, examId);
          navigate(resultPath, { replace: true });
          return;
        }
        // 다시 제출할 수 있게 풀어 둠 (네트워크 오류 등)
        submittedRef.current = false;
        setSubmitting(false);
        setSubmitError(toErrorMessage(err));
      }
    },
    [paper, courseId, examId, memberId, navigate, resultPath],
  );

  // 타이머 안에서 항상 최신 submit을 부르도록
  useEffect(() => {
    submitRef.current = submit;
  }, [submit]);

  const deadline =
    paper && startedAt ? getDeadline(startedAt, paper.timeLimitMin, paper.closeDt) : null;

  // 1초마다 시계 갱신, 마감되면 자동 제출 (한 번만)
  useEffect(() => {
    if (deadline == null) return undefined;
    const timerId = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (deadline - (current + offset) <= 0) {
        clearInterval(timerId);
        submitRef.current?.(true);
      }
    }, 1000);
    return () => clearInterval(timerId);
  }, [deadline, offset]);

  // 응시 중에 창을 닫거나 새로고침하면 브라우저가 한 번 물어봄 (시간은 계속 흐름)
  useEffect(() => {
    if (!startedAt || submitting) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [startedAt, submitting]);

  const start = () => {
    const serverNow = Date.now() + offset;
    saveStartedAt(memberId, examId, serverNow);
    setStartedAt(serverNow);
    setNow(Date.now());
  };

  const updateAnswer = (questionId, value) => {
    const next = { ...answersRef.current, [questionId]: value };
    answersRef.current = next;
    setAnswers(next);
    saveDraft(memberId, examId, next);
  };

  /* ---------- 화면 ---------- */

  let content;
  if (courseStatus === 'idle' || courseStatus === 'loading') {
    content = <p className={styles.empty}>과정을 불러오는 중...</p>;
  } else if (!courseId) {
    content = <p className={styles.empty}>수강 중인 과정이 없습니다.</p>;
  } else if (loadError) {
    content = (
      <div className={styles.takeMessage}>
        <p className={styles.error}>{loadError}</p>
        <button type="button" className={styles.outlineButton} onClick={() => navigate('/exam')}>
          시험 목록으로
        </button>
      </div>
    );
  } else if (!paper) {
    content = <p className={styles.empty}>시험지를 불러오는 중...</p>;
  } else if (!startedAt) {
    content = <StartPanel paper={paper} onStart={start} onBack={() => navigate('/exam')} />;
  } else {
    const remaining = deadline - (now + offset);
    const answeredCount = paper.questions.filter((q) => isAnswered(answers[q.questionId])).length;
    content = (
      <>
        <div className={styles.takeBar}>
          <span className={styles.takeProgress}>
            답한 문제 <strong>{answeredCount}</strong> / {paper.questions.length}
          </span>
          <span
            className={remaining <= WARNING_MS ? styles.timerWarning : styles.timer}
            role="timer"
            aria-live="off"
          >
            남은 시간 {formatRemaining(remaining)}
          </span>
          <button
            type="button"
            className={styles.primaryButton}
            disabled={submitting}
            onClick={() => submit(false)}
          >
            {submitting ? '제출 중...' : '제출하기'}
          </button>
        </div>
        {submitError && <p className={styles.error}>{submitError}</p>}

        <ol className={styles.paper}>
          {paper.questions.map((question, index) => (
            <li key={question.questionId} className={styles.paperItem}>
              <QuestionHead number={index + 1} question={question} />
              <AnswerInput
                question={question}
                value={answers[question.questionId]}
                disabled={submitting}
                onChange={(value) => updateAnswer(question.questionId, value)}
              />
            </li>
          ))}
        </ol>

        <div className={styles.takeFooter}>
          <button
            type="button"
            className={styles.primaryButton}
            disabled={submitting}
            onClick={() => submit(false)}
          >
            {submitting ? '제출 중...' : '제출하기'}
          </button>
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
          <h2 className={styles.title}>{paper?.examName ?? '시험 응시'}</h2>
          <p className={styles.desc}>
            {paper
              ? `${paper.examTypeName} · ${paper.questions.length}문항 · 총 ${paper.totalPoint}점`
              : '시험지를 준비하고 있습니다.'}
          </p>
        </div>
      </header>

      {content}
    </section>
  );
}

/** 시작 전 안내 (시작 버튼을 눌러야 시간이 흐름) */
function StartPanel({ paper, onStart, onBack }) {
  return (
    <div className={styles.startPanel}>
      <dl className={styles.startInfo}>
        <dt>문항 수</dt>
        <dd>{paper.questions.length}문항</dd>
        <dt>총점</dt>
        <dd>{paper.totalPoint}점</dd>
        <dt>제한 시간</dt>
        <dd>{paper.timeLimitMin}분</dd>
        <dt>응시 마감</dt>
        <dd>{paper.closeDt ? formatDateTime(paper.closeDt) : '마감 없음'}</dd>
      </dl>
      <ul className={styles.startNotice}>
        <li>시작 버튼을 누르면 제한 시간이 흐르기 시작합니다.</li>
        <li>
          화면을 나가거나 새로고침해도 시간은 계속 흐릅니다. 작성한 답은 이 브라우저에 남습니다.
        </li>
        <li>제한 시간이 끝나거나 응시 마감 시각이 되면 작성한 답이 자동으로 제출됩니다.</li>
        <li>답안은 한 번만 제출할 수 있습니다.</li>
      </ul>
      <div className={styles.startActions}>
        <button type="button" className={styles.outlineButton} onClick={onBack}>
          시험 목록으로
        </button>
        <button type="button" className={styles.primaryButton} onClick={onStart}>
          시험 시작
        </button>
      </div>
    </div>
  );
}

/** 문제 번호·유형·배점·내용 (응시·결과 화면 같이 씀) */
export function QuestionHead({ number, question, extra }) {
  return (
    <>
      <div className={styles.paperMeta}>
        <span className={styles.paperNo}>{number}</span>
        <span className={styles.badge}>{question.answerTypeName}</span>
        <span className={styles.paperPoint}>{question.point}점</span>
        {extra}
      </div>
      <p className={styles.paperText}>{question.questionText}</p>
      {question.subQuestion && <p className={styles.paperSub}>{question.subQuestion}</p>}
    </>
  );
}

/** 문항 유형별 답 입력 */
function AnswerInput({ question, value, disabled, onChange }) {
  const name = `question-${question.questionId}`;

  if (question.answerTypeCd === ANSWER_TYPE.SINGLE || question.answerTypeCd === ANSWER_TYPE.MULTI) {
    const multi = question.answerTypeCd === ANSWER_TYPE.MULTI;
    return (
      <div className={styles.choiceList}>
        {multi && <p className={styles.fieldHint}>정답을 모두 고르세요.</p>}
        {question.choices.map((choice) => {
          const checked = multi
            ? Array.isArray(value) && value.includes(choice.choiceNo)
            : String(value ?? '') === String(choice.choiceNo);
          return (
            <label key={choice.choiceNo} className={checked ? styles.choiceChecked : styles.choice}>
              <input
                type={multi ? 'checkbox' : 'radio'}
                name={name}
                checked={checked}
                disabled={disabled}
                onChange={() =>
                  onChange(multi ? toggleChoice(value, choice.choiceNo) : String(choice.choiceNo))
                }
              />
              <span className={styles.choiceNo}>{choice.choiceNo}</span>
              <span>{choice.content}</span>
            </label>
          );
        })}
      </div>
    );
  }

  if (question.answerTypeCd === ANSWER_TYPE.ESSAY) {
    return (
      <textarea
        className={styles.answerTextarea}
        name={name}
        value={value ?? ''}
        maxLength={ANSWER_MAX_LENGTH}
        disabled={disabled}
        placeholder="답을 서술하세요."
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }

  // 단답형 (그 밖의 유형도 글로 받음)
  return (
    <input
      type="text"
      className={styles.input}
      name={name}
      value={value ?? ''}
      maxLength={ANSWER_MAX_LENGTH}
      disabled={disabled}
      placeholder="답을 입력하세요."
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
