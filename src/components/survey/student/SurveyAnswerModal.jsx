import { useEffect, useId, useState } from 'react';
import { getSurveyDetail, submitSurveyAnswer } from '../../../api/surveyApi';
import Modal from '../Modal';
import { isChoiceType } from '../surveyModel';
import {
  createAnswers,
  findUnansweredIds,
  toSubmitPayload,
  toggleChoice,
} from './studentSurveyModel';
import styles from './SurveyAnswerModal.module.css';

const UNANSWERED_MESSAGE = '응답하지 않은 문항이 있습니다.';
const LEAVE_MESSAGE = '작성 중인 응답은 저장되지 않습니다. 닫을까요?';

/**
 * 설문 응답 팝업. 모든 문항에 답해야 제출할 수 있다.
 * 이미 참여한 설문이면(409) onAlreadyAnswered를 부른다.
 * preview면 입력과 제출을 막는다.
 */
export default function SurveyAnswerModal({
  courseSurveyId,
  preview = false,
  onClose,
  onSubmitted,
  onAlreadyAnswered,
}) {
  const titleId = useId();
  const [detail, setDetail] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [answers, setAnswers] = useState({});
  const [touched, setTouched] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let ignore = false;
    getSurveyDetail(courseSurveyId)
      .then((data) => {
        if (ignore) return;
        setDetail(data);
        setAnswers(createAnswers(data.questions));
      })
      .catch((error) => {
        if (ignore) return;
        if (error.status === 409) onAlreadyAnswered();
        else setLoadError(error.message);
      });
    return () => {
      ignore = true;
    };
  }, [courseSurveyId, onAlreadyAnswered]);

  const requestClose = () => {
    if (submitting) return;
    if (touched && !window.confirm(LEAVE_MESSAGE)) return;
    onClose();
  };

  const updateAnswer = (questionId, next) => {
    setAnswers((prev) => ({ ...prev, [questionId]: next }));
    setTouched(true);
    setSubmitError('');
  };

  const questions = detail?.questions ?? [];
  const unansweredIds = showErrors ? findUnansweredIds(questions, answers) : [];

  const submit = async () => {
    if (findUnansweredIds(questions, answers).length > 0) {
      setShowErrors(true);
      setSubmitError(UNANSWERED_MESSAGE);
      return;
    }
    setSubmitting(true);
    try {
      await submitSurveyAnswer(courseSurveyId, toSubmitPayload(questions, answers));
      onSubmitted();
    } catch (error) {
      if (error.status === 409) onAlreadyAnswered();
      else setSubmitError(error.message);
      setSubmitting(false);
    }
  };

  return (
    <Modal className={styles.dialog} labelledBy={titleId} closeOnBackdrop onClose={requestClose}>
      <header className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          {detail?.title ?? '설문'}
        </h2>
        <button type="button" className={styles.close} aria-label="닫기" onClick={requestClose}>
          ✕
        </button>
      </header>

      <div className={styles.body}>
        {!detail && !loadError && <p className={styles.info}>설문을 불러오는 중입니다...</p>}
        {loadError && <p className={styles.loadError}>{loadError}</p>}

        {detail && (
          <ol className={styles.questions}>
            {questions.map(({ questionId, question }, index) => {
              const answer = answers[questionId];
              const invalid = unansweredIds.includes(questionId);
              return (
                <li key={questionId} className={invalid ? styles.itemInvalid : styles.item}>
                  <fieldset className={styles.fieldset}>
                    <legend className={styles.questionText}>
                      {index + 1}. {question.text}
                      {question.type === 'MULTIPLE' && (
                        <span className={styles.multiHint}> (여러 개 선택 가능)</span>
                      )}
                    </legend>

                    {isChoiceType(question.type) && (
                      <ul className={styles.options}>
                        {question.options.map((option) => (
                          <li key={option.no}>
                            <label className={styles.option}>
                              <input
                                type={question.type === 'SINGLE' ? 'radio' : 'checkbox'}
                                name={`question-${questionId}`}
                                disabled={preview}
                                checked={answer.choiceNos.includes(option.no)}
                                onChange={() =>
                                  updateAnswer(
                                    questionId,
                                    toggleChoice(answer, question.type, option.no),
                                  )
                                }
                              />
                              <span>{option.label}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}

                    {question.type === 'TEXT' && (
                      <textarea
                        className={styles.textAnswer}
                        value={answer.answerText}
                        disabled={preview}
                        placeholder={
                          preview ? '수강생이 답변을 입력하는 칸입니다.' : '답변을 입력해주세요.'
                        }
                        aria-label={`${index + 1}번 문항 답변`}
                        onChange={(e) =>
                          updateAnswer(questionId, { ...answer, answerText: e.target.value })
                        }
                      />
                    )}

                    {invalid && <p className={styles.itemError}>응답해주세요.</p>}
                  </fieldset>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <footer className={styles.footer}>
        {preview ? (
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            닫기
          </button>
        ) : (
          <>
            {submitError && <p className={styles.submitError}>{submitError}</p>}
            <button
              type="button"
              className={styles.cancelButton}
              disabled={submitting}
              onClick={requestClose}
            >
              취소
            </button>
            <button
              type="button"
              className={styles.submitButton}
              disabled={!detail || submitting}
              onClick={submit}
            >
              {submitting ? '제출 중...' : '제출하기'}
            </button>
          </>
        )}
      </footer>
    </Modal>
  );
}
