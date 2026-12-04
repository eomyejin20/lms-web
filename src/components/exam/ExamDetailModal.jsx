import { useEffect, useId, useState } from 'react';
import { getExam } from '../../api/examApi';
import Modal from '../survey/Modal';
import { toErrorMessage } from '../question/questionModel';
import { formatPeriod } from './examModel';
import styles from './Exam.module.css';

// 객관식은 정답이 보기 번호("1,3")로 저장돼 있어서 번호로 보여 줌
const CHOICE_TYPES = new Set(['ANSWER_TYPE_SINGLE', 'ANSWER_TYPE_MULTI']);

const formatAnswer = (question) =>
  CHOICE_TYPES.has(question.answerTypeCd)
    ? `${question.correctAnswer?.split(',').join(', ')}번`
    : question.correctAnswer;

/**
 * 시험 상세 팝업 (시험 정보 + 포함된 문항과 정답)
 * @param {number} courseId
 * @param {number} examId
 * @param {Function} onClose
 */
export default function ExamDetailModal({ courseId, examId, onClose }) {
  const titleId = useId();
  const [exam, setExam] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    getExam(courseId, examId)
      .then((data) => {
        if (!ignore) setExam(data);
      })
      .catch((err) => {
        if (!ignore) setError(toErrorMessage(err));
      });
    return () => {
      ignore = true;
    };
  }, [courseId, examId]);

  return (
    <Modal className={styles.dialog} labelledBy={titleId} closeOnBackdrop onClose={onClose}>
      <h3 id={titleId} className={styles.dialogTitle}>
        {exam?.examName ?? '시험 상세'}
      </h3>

      <div className={styles.dialogBody}>
        {error ? (
          <p className={styles.error}>{error}</p>
        ) : !exam ? (
          <p className={styles.empty}>불러오는 중...</p>
        ) : (
          <>
            <dl className={styles.infoGrid}>
              <dt className={styles.infoLabel}>시험 유형</dt>
              <dd>{exam.examTypeName}</dd>
              <dt className={styles.infoLabel}>응시 기간</dt>
              <dd>{formatPeriod(exam.openDt, exam.closeDt)}</dd>
              <dt className={styles.infoLabel}>제한 시간</dt>
              <dd>{exam.timeLimitMin}분</dd>
              <dt className={styles.infoLabel}>문항 · 총점</dt>
              <dd>
                {exam.questionCount}문항 · {exam.totalPoint}점
              </dd>
              <dt className={styles.infoLabel}>공개 여부</dt>
              <dd>{exam.showYn === 'Y' ? '공개 (수정·삭제 불가)' : '비공개'}</dd>
            </dl>

            <ol className={styles.questionList}>
              {exam.questions.map((question, index) => (
                <li key={question.questionId} className={styles.questionItem}>
                  <p className={styles.questionHead}>
                    <span>{index + 1}번</span>
                    <span>
                      {question.subjectName} · {question.answerTypeName} · {question.point}점
                    </span>
                  </p>
                  <p className={styles.questionText}>{question.questionText}</p>
                  <p className={styles.answerText}>
                    <span className={styles.answerLabel}>
                      {question.answerTypeCd === 'ANSWER_TYPE_ESSAY' ? '모범답안' : '정답'}
                    </span>
                    {formatAnswer(question)}
                  </p>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>

      <div className={styles.dialogFooter}>
        <button type="button" className={styles.outlineButton} onClick={onClose}>
          닫기
        </button>
      </div>
    </Modal>
  );
}
