import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { getMyExamResult } from '../../../api/examApi';
import examIcon from '../../../assets/icons/menu-exam.svg';
import { selectCurrentCourse } from '../../../store/slices/CourseSliceStore';
import { toErrorMessage } from '../../question/questionModel';
import styles from '../Exam.module.css';
import { QuestionHead } from './ExamTake';
import { ANSWER_TYPE, formatScore, GRADE_STATUS_LABEL, parseChoiceNos } from './examTakeModel';

const GRADE_CLASS = {
  Y: styles.gradeCorrect,
  N: styles.gradeWrong,
  H: styles.gradePartial,
  R: styles.gradePending,
};

/** 제출 직후 들어왔을 때 위에 띄우는 문구 */
const SUBMITTED_MESSAGE = {
  manual: '답안을 제출했습니다.',
  auto: '제한 시간이 끝나 작성한 답안이 자동으로 제출되었습니다.',
};

/**
 * [MENU > 시험 > 결과] 화면 (수강생)
 * - 결과 공개 전: "채점 중입니다" (서버가 점수·정답을 내려주지 않음)
 * - 결과 공개 후: 내 점수, 문항별 내 답·정답·득점
 * - 미응시: 응시가 마감된 뒤 들어올 수 있음 → 결과 공개 전 "채점 중입니다", 공개 후 0점·정답 확인
 */
export default function ExamResult() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const course = useSelector(selectCurrentCourse);
  const courseStatus = useSelector((s) => s.course.status);
  const courseId = course?.courseId ?? null;

  // 불러온 결과 { courseId, result, error }
  const [loaded, setLoaded] = useState(null);

  useEffect(() => {
    if (!courseId) return undefined;
    let ignore = false;
    getMyExamResult(courseId, examId)
      .then((result) => {
        if (!ignore) setLoaded({ courseId, result, error: '' });
      })
      .catch((err) => {
        if (!ignore) setLoaded({ courseId, result: null, error: toErrorMessage(err) });
      });
    return () => {
      ignore = true;
    };
  }, [courseId, examId]);

  const current = loaded?.courseId === courseId ? loaded : null;
  const result = current?.result;
  const submittedMessage = SUBMITTED_MESSAGE[state?.submitted];

  const backButton = (
    <button type="button" className={styles.outlineButton} onClick={() => navigate('/exam')}>
      시험 목록으로
    </button>
  );

  let content;
  if (courseStatus === 'idle' || courseStatus === 'loading') {
    content = <p className={styles.empty}>과정을 불러오는 중...</p>;
  } else if (!courseId) {
    content = <p className={styles.empty}>수강 중인 과정이 없습니다.</p>;
  } else if (!current) {
    content = <p className={styles.empty}>결과를 불러오는 중...</p>;
  } else if (current.error) {
    content = (
      <div className={styles.takeMessage}>
        <p className={styles.error}>{current.error}</p>
        {backButton}
      </div>
    );
  } else if (result.resultOpenYn !== 'Y') {
    content = (
      <div className={styles.takeMessage}>
        <p className={styles.pendingTitle}>채점 중입니다</p>
        <p className={styles.desc}>강사가 결과를 공개하면 점수와 문항별 결과를 볼 수 있습니다.</p>
        {result.submittedYn === 'N' && (
          <p className={styles.desc}>응시하지 않은 시험은 결과가 공개되면 0점으로 처리됩니다.</p>
        )}
        {backButton}
      </div>
    );
  } else {
    const unsubmitted = result.submittedYn === 'N';
    content = (
      <>
        {unsubmitted && (
          <p className={styles.notice}>
            응시하지 않은 시험이라 0점으로 처리되었습니다. 문항별 정답은 확인할 수 있습니다.
          </p>
        )}
        <div className={styles.scoreBox}>
          <span className={styles.scoreLabel}>내 점수</span>
          <span className={styles.scoreValue}>
            {formatScore(result.score)}
            <small> / {result.totalPoint}점</small>
          </span>
          {result.gradedYn !== 'Y' && (
            <span className={styles.fieldHint}>
              아직 채점하지 않은 문제가 있어 점수가 바뀔 수 있습니다.
            </span>
          )}
        </div>

        <ol className={styles.paper}>
          {(result.questions ?? []).map((question, index) => (
            <li key={question.questionId} className={styles.paperItem}>
              <QuestionHead
                number={index + 1}
                question={question}
                extra={
                  <span className={styles.gradeInfo}>
                    {unsubmitted ? (
                      <span className={styles.gradeWrong}>미응시</span>
                    ) : (
                      <span className={GRADE_CLASS[question.gradeStatus] ?? styles.badge}>
                        {GRADE_STATUS_LABEL[question.gradeStatus] ?? '-'}
                      </span>
                    )}
                    {formatScore(unsubmitted ? 0 : question.score)} / {question.point}점
                  </span>
                }
              />
              <ResultAnswer question={question} unsubmitted={unsubmitted} />
              {question.gradeMemo && (
                <p className={styles.gradeMemo}>강사 메모: {question.gradeMemo}</p>
              )}
            </li>
          ))}
        </ol>

        <div className={styles.takeFooter}>{backButton}</div>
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
          <h2 className={styles.title}>{result?.examName ?? '시험 결과'}</h2>
          <p className={styles.desc}>내 답안과 채점 결과입니다.</p>
        </div>
      </header>

      {submittedMessage && <p className={styles.notice}>{submittedMessage}</p>}
      {content}
    </section>
  );
}

/** 문항별 내 답과 정답 (객관식은 보기에 표시, 주관식은 글로) */
function ResultAnswer({ question, unsubmitted }) {
  const noAnswerText = unsubmitted ? '응시하지 않은 시험입니다.' : '답하지 않은 문제입니다.';
  const isChoice =
    question.answerTypeCd === ANSWER_TYPE.SINGLE || question.answerTypeCd === ANSWER_TYPE.MULTI;

  if (isChoice) {
    const mine = parseChoiceNos(question.myAnswer);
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
                {isMine && <span className={styles.markMine}>내 답</span>}
                {isCorrect && <span className={styles.markCorrect}>정답</span>}
              </span>
            </div>
          );
        })}
        {mine.length === 0 && <p className={styles.fieldHint}>{noAnswerText}</p>}
      </div>
    );
  }

  return (
    <dl className={styles.answerCompare}>
      <dt>내 답</dt>
      <dd>
        {question.myAnswer || (
          <span className={styles.muted}>{unsubmitted ? '(미응시)' : '(답하지 않음)'}</span>
        )}
      </dd>
      <dt>{question.answerTypeCd === ANSWER_TYPE.ESSAY ? '모범답안' : '정답'}</dt>
      <dd>{question.correctAnswer}</dd>
    </dl>
  );
}
