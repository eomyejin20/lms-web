import QuestionPreview from './QuestionPreview';
import {
  MIN_OPTIONS,
  QUESTION_TYPES,
  canDeleteOption,
  createInitialOptions,
  getQuestionErrors,
  insertOption,
  isBlankText,
  isChoiceType,
} from './surveyModel';
import styles from './QuestionEditor.module.css';

/**
 * 문항 하나를 편집하는 블록
 *
 * @param {boolean} showErrors 배포하지 못했을 때 빈 칸을 빨갛게 표시
 */
export default function QuestionEditor({ number, question, showErrors, onChange, onDelete }) {
  const choice = isChoiceType(question.type);
  const inputId = `question-${question.key}`;
  const deletable = canDeleteOption(question.options);
  const { blankText, blankType, blankOption, fewOptions } = getQuestionErrors(question);

  const inputClass = (blank) =>
    [styles.input, showErrors && blank && styles.invalid].filter(Boolean).join(' ');

  const updateOption = (key, label) =>
    onChange({
      ...question,
      options: question.options.map((option) =>
        option.key === key ? { ...option, label } : option,
      ),
    });

  const addOption = (afterKey) =>
    onChange({ ...question, options: insertOption(question.options, afterKey) });

  const deleteOption = (key) => {
    const options = question.options.filter((option) => option.key !== key);
    onChange({ ...question, options });
  };

  return (
    <article className={styles.block}>
      <div className={styles.titleRow}>
        <label htmlFor={inputId} className={styles.number}>
          {number}.
        </label>
        <input
          id={inputId}
          className={inputClass(blankText)}
          value={question.text}
          placeholder="설문 문항을 입력하세요"
          onChange={(e) => onChange({ ...question, text: e.target.value })}
        />
        <button type="button" className={styles.deleteButton} onClick={onDelete}>
          삭제
        </button>
      </div>

      <div className={styles.fieldRow}>
        <label htmlFor={`${inputId}-type`} className={styles.label}>
          설문종류
        </label>
        <select
          id={`${inputId}-type`}
          className={[styles.select, showErrors && blankType && styles.invalid]
            .filter(Boolean)
            .join(' ')}
          value={question.type}
          onChange={(e) => onChange({ ...question, type: e.target.value })}
        >
          <option value="">선택</option>
          {QUESTION_TYPES.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.fieldRow}>
        <span className={styles.label}>응답 종류</span>
        {choice && question.options.length === 0 && (
          <button
            type="button"
            className={styles.addButton}
            onClick={() => onChange({ ...question, options: createInitialOptions() })}
          >
            추가
          </button>
        )}
        {choice && question.options.length > 0 && (
          <ul className={styles.options}>
            {question.options.map((option, index) => (
              <li key={option.key} className={styles.optionRow}>
                <span
                  className={question.type === 'SINGLE' ? styles.radio : styles.checkbox}
                  aria-hidden="true"
                />
                <input
                  className={inputClass(isBlankText(option.label))}
                  value={option.label}
                  placeholder={`선택지 ${index + 1}`}
                  aria-label={`${number}번 문항 선택지 ${index + 1}`}
                  onChange={(e) => updateOption(option.key, e.target.value)}
                />
                <button
                  type="button"
                  className={styles.deleteButton}
                  disabled={!deletable}
                  title={deletable ? undefined : `선택지는 ${MIN_OPTIONS}개 이상 있어야 합니다.`}
                  onClick={() => deleteOption(option.key)}
                >
                  삭제
                </button>
                <button
                  type="button"
                  className={styles.addButton}
                  onClick={() => addOption(option.key)}
                >
                  추가
                </button>
              </li>
            ))}
          </ul>
        )}
        {question.type === 'TEXT' && (
          <span className={styles.hint}>수강생이 답변을 직접 입력합니다.</span>
        )}
        {!question.type && <span className={styles.hint}>설문 종류를 먼저 선택하세요.</span>}
      </div>

      {showErrors && (blankText || blankOption) && (
        <p className={styles.errorText}>빈 칸을 입력해주세요.</p>
      )}
      {showErrors && blankType && <p className={styles.errorText}>설문 종류를 선택해주세요.</p>}
      {showErrors && !blankOption && fewOptions && (
        <p className={styles.errorText}>선택지는 {MIN_OPTIONS}개 이상이어야 합니다.</p>
      )}

      <QuestionPreview number={number} question={question} />
    </article>
  );
}
