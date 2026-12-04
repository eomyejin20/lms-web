import { useState } from 'react';
import { getQuestion } from '../../api/questionApi';
import { ANSWER_TYPE, isChoiceType, toAnswerNumbers, toErrorMessage } from './questionModel';
import styles from './QuestionBank.module.css';

/**
 * 문제 목록의 한 행
 * - 위: 수정·삭제 버튼, [유형], 문제 내용(배점), 작성 정보
 * - "내용보기"를 누르면 보기와 정답을 펼침 (처음 펼칠 때 단건 조회 API로 보기를 불러옴)
 */
export default function QuestionItem({ question, onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailError, setDetailError] = useState('');

  const toggle = async () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (!nextOpen || detail) return; // 접을 때, 이미 불러온 경우는 다시 부르지 않음

    try {
      const res = await getQuestion(question.id);
      setDetail(res.data);
      setDetailError('');
    } catch (err) {
      setDetailError(toErrorMessage(err));
    }
  };

  return (
    <li className={styles.item}>
      <div className={styles.itemActions}>
        <button type="button" className={styles.smallButton} onClick={() => onEdit(question)}>
          수정
        </button>
        <button type="button" className={styles.smallButtonDanger} onClick={() => onDelete(question)}>
          삭제
        </button>
      </div>

      <p className={styles.typeLabel}>[{question.answerTypeName}]</p>
      <h4 className={styles.questionText}>
        {question.questionText} <span className={styles.point}>({question.point}점)</span>
      </h4>
      <p className={styles.meta}>
        {question.crtDt} · {question.crtrName}에 의해 생성됨
      </p>

      <button type="button" className={styles.toggleButton} onClick={toggle} aria-expanded={open}>
        {open ? '내용접기 ▲' : '내용보기 ▼'}
      </button>

      {open && (
        <div className={styles.detail}>
          {detailError && <p className={styles.error}>{detailError}</p>}
          {!detail && !detailError && <p className={styles.meta}>불러오는 중...</p>}
          {detail && <QuestionDetail detail={detail} />}
        </div>
      )}
    </li>
  );
}

/** 펼친 내용: 보조 지문, 보기(정답 표시) 또는 주관식 정답 */
function QuestionDetail({ detail }) {
  const answerNumbers = toAnswerNumbers(detail.correctAnswer);

  return (
    <>
      {detail.subQuestion && <p className={styles.subQuestion}>{detail.subQuestion}</p>}

      {isChoiceType(detail.answerTypeCd) ? (
        <ol className={styles.choiceList}>
          {detail.choices.map((choice) => {
            const correct = answerNumbers.includes(choice.choiceNo);
            return (
              <li key={choice.choiceNo} className={correct ? styles.choiceCorrect : styles.choice}>
                <span className={styles.choiceNo}>{choice.choiceNo}</span>
                {choice.content}
                {correct && <span className={styles.correctBadge}>정답</span>}
              </li>
            );
          })}
        </ol>
      ) : (
        <div className={styles.answerBox}>
          <p className={styles.answerLabel}>
            {detail.answerTypeCd === ANSWER_TYPE.ESSAY ? '모범답안 (자동 채점 제외)' : '정답'}
          </p>
          <p className={styles.answerText}>{detail.correctAnswer}</p>
        </div>
      )}
    </>
  );
}
