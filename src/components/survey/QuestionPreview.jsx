import { isChoiceType } from './surveyModel';
import styles from './QuestionPreview.module.css';

/** 문항 미리보기. 단일 선택은 ○, 다중 선택은 □로 보여준다. */
export default function QuestionPreview({ number, question }) {
  const { text, type, options } = question;

  return (
    <div className={styles.preview}>
      <p className={styles.heading}>미리보기</p>
      <p className={styles.question}>
        {number}. {text}
      </p>

      {isChoiceType(type) && (
        <ul className={styles.options}>
          {options.map((option) => (
            <li key={option.key} className={styles.option}>
              <span
                className={type === 'SINGLE' ? styles.radio : styles.checkbox}
                aria-hidden="true"
              />
              <span>{option.label}</span>
            </li>
          ))}
        </ul>
      )}

      {type === 'TEXT' && <div className={styles.textAnswer}>답변을 입력하는 칸입니다.</div>}
    </div>
  );
}
