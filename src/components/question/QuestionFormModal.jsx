import { useEffect, useId, useRef, useState } from 'react';
import { createQuestion, updateQuestion } from '../../api/questionApi';
import {
  ANSWER_MAX_LENGTH,
  ANSWER_TYPE,
  ANSWER_TYPE_OPTIONS,
  CHOICE_MAX_LENGTH,
  isChoiceType,
  toErrorMessage,
  toPayload,
  validateForm,
} from './questionModel';
import styles from './QuestionBank.module.css';

/**
 * 문제 등록·수정 팝업
 * @param {'create'|'edit'} mode
 * @param {number} questionId   수정할 문제 ID (등록이면 없음)
 * @param {object} initialForm  폼 처음 값 (questionModel의 createEmptyForm / toForm)
 * @param {object[]} subjects   과목 목록 [{ subjectCd, subjectName }]
 * @param {Function} onClose    닫기
 * @param {Function} onSaved    저장 성공 후 (목록 다시 조회)
 */
export default function QuestionFormModal({ mode, questionId, initialForm, subjects, onClose, onSaved }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const isEdit = mode === 'edit';
  const choiceType = isChoiceType(form.answerTypeCd);

  // 열리는 동안 뒤 화면 스크롤 막기 + 첫 입력 칸으로 포커스
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.querySelector('select, input, textarea')?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  /** 입력 칸 하나 바꾸기 */
  const change = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setError('');
  };

  /** 유형을 바꾸면 이전 유형의 정답은 맞지 않으니 비움 (등록에서만 가능) */
  const changeType = (answerTypeCd) => {
    setForm((prev) => ({ ...prev, answerTypeCd, answerNumbers: [], answerText: '' }));
    setError('');
  };

  const changeChoice = (index, value) => {
    setForm((prev) => ({
      ...prev,
      choices: prev.choices.map((choice, i) => (i === index ? value : choice)),
    }));
    setError('');
  };

  /** 정답 보기 선택 (단일선택: 하나만, 복수선택: 켜고 끄기) */
  const toggleAnswer = (choiceNo) => {
    setForm((prev) => {
      if (prev.answerTypeCd === ANSWER_TYPE.SINGLE) {
        return { ...prev, answerNumbers: [choiceNo] };
      }
      const selected = prev.answerNumbers.includes(choiceNo);
      return {
        ...prev,
        answerNumbers: selected
          ? prev.answerNumbers.filter((no) => no !== choiceNo)
          : [...prev.answerNumbers, choiceNo],
      };
    });
    setError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    const message = validateForm(form);
    if (message) {
      setError(message);
      return;
    }

    setSaving(true);
    try {
      const payload = toPayload(form);
      if (isEdit) {
        await updateQuestion(questionId, payload);
      } else {
        await createQuestion(payload);
      }
      onSaved(form.subjectCd);
    } catch (err) {
      setError(toErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <div className={styles.backdrop}>
      <form
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onSubmit={submit}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      >
        <h3 id={titleId} className={styles.dialogTitle}>
          {isEdit ? '문제 수정' : '문제 추가'}
        </h3>

        <div className={styles.dialogBody}>
          <div className={styles.fieldRow}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>과목</span>
              <select
                className={styles.input}
                value={form.subjectCd}
                onChange={(e) => change('subjectCd', e.target.value)}
              >
                <option value="">선택</option>
                {subjects.map((subject) => (
                  <option key={subject.subjectCd} value={subject.subjectCd}>
                    {subject.subjectName}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>문항 유형</span>
              {/* 유형은 수정 불가 (백엔드에서도 다른 유형이면 400) */}
              <select
                className={styles.input}
                value={form.answerTypeCd}
                disabled={isEdit}
                onChange={(e) => changeType(e.target.value)}
              >
                {ANSWER_TYPE_OPTIONS.map((type) => (
                  <option key={type.code} value={type.code}>
                    {type.name}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.fieldSmall}>
              <span className={styles.fieldLabel}>배점</span>
              <input
                type="number"
                min="1"
                className={styles.input}
                value={form.point}
                onChange={(e) => change('point', e.target.value)}
              />
            </label>
          </div>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>문제</span>
            <textarea
              rows={3}
              className={styles.textarea}
              value={form.questionText}
              onChange={(e) => change('questionText', e.target.value)}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>보조 지문 (선택)</span>
            <textarea
              rows={2}
              className={styles.textarea}
              value={form.subQuestion}
              placeholder="코드나 표 등 문제에 덧붙일 내용"
              onChange={(e) => change('subQuestion', e.target.value)}
            />
          </label>

          {choiceType ? (
            <fieldset className={styles.fieldset}>
              <legend className={styles.fieldLabel}>
                보기 · 정답 ({form.answerTypeCd === ANSWER_TYPE.SINGLE ? '1개 선택' : '여러 개 선택'})
              </legend>
              {form.choices.map((choice, index) => {
                const choiceNo = index + 1;
                return (
                  <div key={choiceNo} className={styles.choiceInputRow}>
                    <input
                      type={form.answerTypeCd === ANSWER_TYPE.SINGLE ? 'radio' : 'checkbox'}
                      name="answer"
                      aria-label={`${choiceNo}번 정답`}
                      checked={form.answerNumbers.includes(choiceNo)}
                      onChange={() => toggleAnswer(choiceNo)}
                    />
                    <span className={styles.choiceNo}>{choiceNo}</span>
                    <input
                      className={styles.input}
                      value={choice}
                      maxLength={CHOICE_MAX_LENGTH}
                      placeholder={`${choiceNo}번 보기`}
                      onChange={(e) => changeChoice(index, e.target.value)}
                    />
                  </div>
                );
              })}
            </fieldset>
          ) : (
            <label className={styles.field}>
              <span className={styles.fieldLabel}>
                {form.answerTypeCd === ANSWER_TYPE.ESSAY ? '모범답안 (자동 채점 제외)' : '정답'}
              </span>
              <textarea
                rows={form.answerTypeCd === ANSWER_TYPE.ESSAY ? 4 : 2}
                className={styles.textarea}
                value={form.answerText}
                maxLength={ANSWER_MAX_LENGTH}
                onChange={(e) => change('answerText', e.target.value)}
              />
              <span className={styles.counter}>
                {form.answerText.length} / {ANSWER_MAX_LENGTH}
              </span>
            </label>
          )}

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
        </div>

        <div className={styles.dialogFooter}>
          <button type="button" className={styles.outlineButton} onClick={onClose}>
            취소
          </button>
          <button type="submit" className={styles.primaryButton} disabled={saving}>
            {saving ? '저장 중...' : '저장'}
          </button>
        </div>
      </form>
    </div>
  );
}
