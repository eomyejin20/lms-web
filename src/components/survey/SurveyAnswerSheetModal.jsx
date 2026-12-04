import { useEffect, useId, useState } from 'react';
import { getSurveyAnswerSheet } from '../../api/surveyApi';
import Modal from './Modal';
import { isChoiceType } from './surveyModel';
import styles from './student/SurveyAnswerModal.module.css';
import sheetStyles from './SurveyAnswerSheetModal.module.css';

const EMPTY_ANSWER = { choiceNos: [], answerText: '' };

/** 제출된 답안지 (읽기 전용, 익명) */
export default function SurveyAnswerSheetModal({ courseSurveyId, answerId, onClose }) {
  const titleId = useId();
  const [sheet, setSheet] = useState(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let ignore = false;
    getSurveyAnswerSheet(courseSurveyId, answerId)
      .then((data) => {
        if (!ignore) setSheet(data);
      })
      .catch((error) => {
        if (!ignore) setLoadError(error.message);
      });
    return () => {
      ignore = true;
    };
  }, [courseSurveyId, answerId]);

  const answerByQuestionId = Object.fromEntries(
    (sheet?.items ?? []).map((item) => [item.questionId, item]),
  );

  return (
    <Modal className={styles.dialog} labelledBy={titleId} closeOnBackdrop onClose={onClose}>
      <header className={styles.header}>
        <div>
          <h2 id={titleId} className={styles.title}>
            {sheet?.title ?? '답안지'}
          </h2>
          {sheet && (
            <p className={sheetStyles.meta}>
              응답 {sheet.responseNo} · 제출 {sheet.submittedDt}
            </p>
          )}
        </div>
        <button type="button" className={styles.close} aria-label="닫기" onClick={onClose}>
          ✕
        </button>
      </header>

      <div className={styles.body}>
        {!sheet && !loadError && <p className={styles.info}>답안지를 불러오는 중입니다...</p>}
        {loadError && <p className={styles.loadError}>{loadError}</p>}

        {sheet && (
          <ol className={styles.questions}>
            {sheet.questions.map(({ questionId, question }, index) => {
              const answer = answerByQuestionId[questionId] ?? EMPTY_ANSWER;
              return (
                <li key={questionId} className={styles.item}>
                  <fieldset className={styles.fieldset} disabled>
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
                                checked={answer.choiceNos.includes(option.no)}
                                readOnly
                              />
                              <span>{option.label}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}

                    {question.type === 'TEXT' && (
                      <p className={sheetStyles.textAnswer}>{answer.answerText || '(응답 없음)'}</p>
                    )}
                  </fieldset>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <footer className={styles.footer}>
        <button type="button" className={styles.cancelButton} onClick={onClose}>
          닫기
        </button>
      </footer>
    </Modal>
  );
}
