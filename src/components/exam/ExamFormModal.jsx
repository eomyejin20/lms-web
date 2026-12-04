import { useEffect, useId, useState } from 'react';
import { createExam, updateExam } from '../../api/examApi';
import { getQuestions, getSubjects } from '../../api/questionApi';
import Modal from '../survey/Modal';
import { toErrorMessage } from '../question/questionModel';
import {
  EXAM_NAME_MAX_LENGTH,
  EXAM_TOTAL_POINT,
  EXAM_TYPE_OPTIONS,
  pickRandomQuestions,
  TIME_LIMIT_MAX,
  sumPoint,
  toPayload,
  validateForm,
} from './examModel';
import styles from './Exam.module.css';

/**
 * 시험 등록·수정 팝업
 * - 위: 시험 정보 (유형, 이름, 제한 시간, 응시 기간)
 * - 아래 왼쪽: 문제은행 (과목 탭 → 문제 목록, 강사는 본인 문제만 보임)
 * - 아래 오른쪽: 고른 문제 (순서 = 문항 순서, 배점 합이 100점이어야 저장 가능)
 * - [랜덤 출제]: 고른 과목(1개·여러 개·전체) 안에서 배점 합 100점이 되게 무작위로 채움
 *

 * @param {'create'|'edit'} mode
 * @param {number} courseId
 * @param {number} examId       수정할 시험 ID (등록이면 없음)
 * @param {object} initialForm  폼 처음 값 (examModel의 createEmptyForm / toForm)
 * @param {Function} onClose
 * @param {Function} onSaved    저장 성공 후 (목록 다시 조회)
 */
export default function ExamFormModal({ mode, courseId, examId, initialForm, onClose, onSaved }) {
  const titleId = useId();
  const isEdit = mode === 'edit';

  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // 문제은행: 과목 탭과 과목별 문제 목록
  const [subjects, setSubjects] = useState([]);
  const [activeSubject, setActiveSubject] = useState(null);
  const [bank, setBank] = useState(null); // { subjectCd, list, error }

  useEffect(() => {
    let ignore = false;
    getSubjects()
      .then((res) => {
        if (ignore) return;
        setSubjects(res.data);
        setActiveSubject(res.data[0]?.subjectCd ?? null);
      })
      .catch((err) => {
        if (!ignore) setBank({ subjectCd: null, list: [], error: toErrorMessage(err) });
      });
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    if (!activeSubject) return undefined;
    let ignore = false;
    getQuestions(activeSubject)
      .then((res) => {
        if (!ignore) setBank({ subjectCd: activeSubject, list: res.data, error: '' });
      })
      .catch((err) => {
        if (!ignore) setBank({ subjectCd: activeSubject, list: [], error: toErrorMessage(err) });
      });
    return () => {
      ignore = true; // 응답 전에 다른 과목을 누르면 이전 응답은 버림
    };
  }, [activeSubject]);

  const bankLoading = Boolean(activeSubject) && bank?.subjectCd !== activeSubject;
  const bankList = bankLoading ? [] : (bank?.list ?? []);
  const activeSubjectName = subjects.find((s) => s.subjectCd === activeSubject)?.subjectName ?? '';

  const selectedIds = new Set(form.questions.map((q) => q.questionId));
  const total = sumPoint(form.questions);
  const totalClass =
    total === EXAM_TOTAL_POINT
      ? styles.totalOk
      : total > EXAM_TOTAL_POINT
        ? styles.totalOver
        : styles.total;

  /** 입력 칸 하나 바꾸기 */
  const change = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setError('');
  };

  const changeQuestions = (updater) => {
    setForm((prev) => ({ ...prev, questions: updater(prev.questions) }));
    setError('');
  };

  /** 문제은행 → 고른 문제 맨 뒤에 추가 */
  const addQuestion = (question) => {
    changeQuestions((questions) => [
      ...questions,
      {
        questionId: question.id,
        subjectName: activeSubjectName,
        answerTypeName: question.answerTypeName,
        questionText: question.questionText,
        point: question.point,
      },
    ]);
  };

  /* ---------- 랜덤 출제 (고른 과목 안에서 100점이 되게) ---------- */
  const [randomOpen, setRandomOpen] = useState(false);
  const [randomSubjects, setRandomSubjects] = useState([]); // 고른 과목 코드
  const [randomError, setRandomError] = useState('');
  const [randomLoading, setRandomLoading] = useState(false);
  const allSubjectsChecked = subjects.length > 0 && randomSubjects.length === subjects.length;

  const toggleRandomSubject = (subjectCd) => {
    setRandomError('');
    setRandomSubjects((prev) =>
      prev.includes(subjectCd) ? prev.filter((cd) => cd !== subjectCd) : [...prev, subjectCd],
    );
  };

  const toggleAllSubjects = () => {
    setRandomError('');
    setRandomSubjects(allSubjectsChecked ? [] : subjects.map((s) => s.subjectCd));
  };

  const pickRandom = async () => {
    if (randomSubjects.length === 0) {
      setRandomError('출제할 과목을 1개 이상 선택해주세요.');
      return;
    }
    if (
      form.questions.length > 0 &&
      !window.confirm('고른 문제를 모두 지우고 랜덤으로 다시 출제할까요?')
    ) {
      return;
    }
    setRandomLoading(true);
    setRandomError('');
    try {
      // 고른 과목의 문제를 모두 모음 (강사는 본인 문제만 - 서버가 거름)
      const lists = await Promise.all(randomSubjects.map((cd) => getQuestions(cd)));
      const pool = lists.flatMap((res, i) => {
        const subjectName =
          subjects.find((s) => s.subjectCd === randomSubjects[i])?.subjectName ?? '';
        return (res.data ?? []).map((question) => ({
          questionId: question.id,
          subjectName,
          answerTypeName: question.answerTypeName,
          questionText: question.questionText,
          point: question.point,
        }));
      });
      const picked = pickRandomQuestions(pool);
      if (!picked) {
        setRandomError(
          `선택한 과목의 문제로는 ${EXAM_TOTAL_POINT}점을 맞출 수 없습니다. ` +
            `(문제 ${pool.length}개, 배점 합 ${sumPoint(pool)}점)`,
        );
        return;
      }
      changeQuestions(() => picked);
      setRandomOpen(false);
    } catch (err) {
      setRandomError(toErrorMessage(err));
    } finally {
      setRandomLoading(false);
    }
  };

  const removeQuestion = (index) => {
    changeQuestions((questions) => questions.filter((_, i) => i !== index));
  };

  /** 문항 순서 바꾸기 (direction: -1 위로, 1 아래로) */
  const moveQuestion = (index, direction) => {
    changeQuestions((questions) => {
      const next = [...questions];
      const target = index + direction;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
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
        await updateExam(courseId, examId, payload);
      } else {
        await createExam(courseId, payload);
      }
      onSaved();
    } catch (err) {
      setError(toErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal className={styles.dialogWide} labelledBy={titleId} onClose={onClose}>
      {/* form은 레이아웃에 끼지 않게(display: contents) 해서 제목·본문·버튼줄이 팝업 틀의 flex 배치를 그대로 따름 */}
      <form className={styles.formContents} onSubmit={submit}>
        <h3 id={titleId} className={styles.dialogTitle}>
          {isEdit ? '시험 수정' : '시험 등록'}
        </h3>

        <div className={styles.dialogBody}>
          {!isEdit && (
            <p className={styles.notice}>
              시험은 비공개로 등록됩니다. 문제를 확인한 뒤 목록에서 [공개]를 누르면 수강생에게
              보입니다.
            </p>
          )}

          <div className={styles.fieldRow}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>시험 유형</span>
              <select
                className={styles.input}
                value={form.examTypeCd}
                onChange={(e) => change('examTypeCd', e.target.value)}
              >
                {EXAM_TYPE_OPTIONS.map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.name}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.fieldGrow}>
              <span className={styles.fieldLabel}>
                시험 이름{' '}
                <span className={styles.fieldHint}>
                  ({form.examName.length}/{EXAM_NAME_MAX_LENGTH})
                </span>
              </span>
              <input
                className={styles.input}
                value={form.examName}
                maxLength={EXAM_NAME_MAX_LENGTH}
                placeholder="예) Java 기초 정규시험"
                onChange={(e) => change('examName', e.target.value)}
              />
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>제한 시간 (분)</span>
              <input
                className={styles.input}
                type="number"
                min={1}
                max={TIME_LIMIT_MAX}
                value={form.timeLimitMin}
                onChange={(e) => change('timeLimitMin', e.target.value)}
              />
            </label>
          </div>

          <div className={styles.fieldRow}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>
                응시 시작 <span className={styles.fieldHint}>비우면 공개하는 순간부터</span>
              </span>
              <input
                className={styles.input}
                type="datetime-local"
                value={form.openDt}
                onChange={(e) => change('openDt', e.target.value)}
              />
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>
                응시 종료 <span className={styles.fieldHint}>비우면 마감 없음</span>
              </span>
              <input
                className={styles.input}
                type="datetime-local"
                value={form.closeDt}
                min={form.openDt || undefined}
                onChange={(e) => change('closeDt', e.target.value)}
              />
            </label>
          </div>

          <div className={styles.picker}>
            {/* 왼쪽: 문제은행 */}
            <section className={styles.pickerPanel} aria-label="문제은행">
              <header className={styles.pickerHeader}>
                <span>문제은행</span>
                <button
                  type="button"
                  className={randomOpen ? styles.smallButtonPrimary : styles.smallButton}
                  aria-expanded={randomOpen}
                  onClick={() => {
                    setRandomOpen((open) => !open);
                    setRandomError('');
                  }}
                >
                  랜덤 출제
                </button>
              </header>
              {randomOpen && (
                <div className={styles.randomPanel}>
                  <span className={styles.fieldHint}>
                    고른 과목의 문제 중에서 총 {EXAM_TOTAL_POINT}점이 되도록 무작위로 출제합니다.
                  </span>
                  <div className={styles.randomSubjects}>
                    <label>
                      <input
                        type="checkbox"
                        checked={allSubjectsChecked}
                        onChange={toggleAllSubjects}
                      />
                      전체
                    </label>
                    {subjects.map((subject) => (
                      <label key={subject.subjectCd}>
                        <input
                          type="checkbox"
                          checked={randomSubjects.includes(subject.subjectCd)}
                          onChange={() => toggleRandomSubject(subject.subjectCd)}
                        />
                        {subject.subjectName}
                      </label>
                    ))}
                  </div>
                  {randomError && (
                    <p className={styles.error} role="alert">
                      {randomError}
                    </p>
                  )}
                  <div className={styles.randomActions}>
                    <button
                      type="button"
                      className={styles.smallButton}
                      onClick={() => setRandomOpen(false)}
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      className={styles.smallButtonPrimary}
                      disabled={randomLoading}
                      onClick={pickRandom}
                    >
                      {randomLoading ? '출제 중...' : '출제하기'}
                    </button>
                  </div>
                </div>
              )}
              <nav className={styles.tabs} aria-label="과목">
                {subjects.map((subject) => (
                  <button
                    key={subject.subjectCd}
                    type="button"
                    className={subject.subjectCd === activeSubject ? styles.tabActive : styles.tab}
                    aria-pressed={subject.subjectCd === activeSubject}
                    onClick={() => setActiveSubject(subject.subjectCd)}
                  >
                    {subject.subjectName}
                  </button>
                ))}
              </nav>
              <ul className={styles.pickerList}>
                {bankLoading ? (
                  <li className={styles.empty}>불러오는 중...</li>
                ) : bank?.error ? (
                  <li className={styles.empty}>{bank.error}</li>
                ) : bankList.length === 0 ? (
                  <li className={styles.empty}>이 과목에 등록된 문제가 없습니다.</li>
                ) : (
                  bankList.map((question) => {
                    const added = selectedIds.has(question.id);
                    return (
                      <li key={question.id} className={styles.pickerItem}>
                        <div className={styles.pickerText}>
                          <span className={styles.pickerMeta}>{question.answerTypeName}</span>
                          <span className={styles.pickerQuestion} title={question.questionText}>
                            {question.questionText}
                          </span>
                        </div>
                        <span className={styles.pickerPoint}>{question.point}점</span>
                        <button
                          type="button"
                          className={styles.smallButtonPrimary}
                          disabled={added}
                          onClick={() => addQuestion(question)}
                        >
                          {added ? '추가됨' : '추가'}
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </section>

            {/* 오른쪽: 고른 문제 */}
            <section className={styles.pickerPanel} aria-label="고른 문제">
              <header className={styles.pickerHeader}>
                <span>고른 문제 {form.questions.length}개</span>
                <span className={totalClass} aria-live="polite">
                  {total} / {EXAM_TOTAL_POINT}점
                </span>
              </header>
              <ol className={styles.pickerList}>
                {form.questions.length === 0 ? (
                  <li className={styles.empty}>왼쪽 문제은행에서 문제를 추가하세요.</li>
                ) : (
                  form.questions.map((question, index) => (
                    <li key={question.questionId} className={styles.pickerItem}>
                      <span className={styles.pickerNo}>{index + 1}</span>
                      <div className={styles.pickerText}>
                        <span className={styles.pickerMeta}>
                          {question.subjectName} · {question.answerTypeName}
                        </span>
                        <span className={styles.pickerQuestion} title={question.questionText}>
                          {question.questionText}
                        </span>
                      </div>
                      <span className={styles.pickerPoint}>{question.point}점</span>
                      <span className={styles.pickerButtons}>
                        <button
                          type="button"
                          className={styles.iconButton}
                          aria-label={`${index + 1}번 문제 위로`}
                          disabled={index === 0}
                          onClick={() => moveQuestion(index, -1)}
                        >
                          ▲
                        </button>
                        <button
                          type="button"
                          className={styles.iconButton}
                          aria-label={`${index + 1}번 문제 아래로`}
                          disabled={index === form.questions.length - 1}
                          onClick={() => moveQuestion(index, 1)}
                        >
                          ▼
                        </button>
                        <button
                          type="button"
                          className={styles.iconButton}
                          aria-label={`${index + 1}번 문제 빼기`}
                          onClick={() => removeQuestion(index)}
                        >
                          ✕
                        </button>
                      </span>
                    </li>
                  ))
                )}
              </ol>
            </section>
          </div>
        </div>

        <div className={styles.dialogFooter}>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <button type="button" className={styles.outlineButton} onClick={onClose}>
            취소
          </button>
          <button type="submit" className={styles.primaryButton} disabled={saving}>
            {saving ? '저장 중...' : isEdit ? '수정' : '등록'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
