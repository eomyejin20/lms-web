import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { downloadFile } from '../../api/fileApi';
import { getSubmission, gradeSubmission } from '../../api/homeworkApi';
import Modal from '../survey/Modal';
import styles from '../material/Material.module.css';
import hw from './Homework.module.css';

// 서버 에러 → 화면 문구
const toErrorMessage = (err) => {
  const reason = err?.data?.errors?.[0]?.reason;
  return reason ? `${err.message} (${reason})` : err?.message || '저장하지 못했습니다.';
};

/**
 * 채점 팝업: 학생 제출물(내용·파일) 보기 + 점수·피드백 입력
 */
export default function GradeModal({ submissionId, memberName, onClose, onSaved }) {
  // ① 제출물 상세 { data, error }
  const [loaded, setLoaded] = useState(null);
  const [serverError, setServerError] = useState('');
  const [fileError, setFileError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { score: '', feedback: '' } });

  // ② 팝업이 열리면 제출물 상세를 받아 오고, 기존 점수·피드백을 칸에 채움
  useEffect(() => {
    let ignore = false;
    getSubmission(submissionId)
      .then((data) => {
        if (ignore) return;
        setLoaded({ data, error: '' });
        reset({ score: data?.score ?? '', feedback: data?.feedback ?? '' });
      })
      .catch((err) => {
        if (!ignore) setLoaded({ data: null, error: err.message });
      });
    return () => {
      ignore = true;
    };
  }, [submissionId, reset]);

  // ③ [저장]
  const onSubmit = async (values) => {
    setServerError('');
    try {
      await gradeSubmission(submissionId, { score: values.score, feedback: values.feedback });
      onSaved();
    } catch (err) {
      setServerError(toErrorMessage(err));
    }
  };

  const submission = loaded?.data ?? null;

  return (
    <Modal className={styles.modal} labelledBy="grade-title" onClose={onClose}>
      <form className={styles.form} onSubmit={handleSubmit(onSubmit)}>
        <h3 id="grade-title" className={styles.modalTitle}>
          채점 — {memberName ?? '학생'}
        </h3>

        {!loaded && <p className={styles.noFile}>제출물을 불러오는 중...</p>}
        {loaded?.error && <p className={styles.fileError}>{loaded.error}</p>}

        {submission && (
          <>
            <div className={styles.field}>
              <span className={styles.label}>제출 내용</span>
              <p className={hw.submittedContent}>{submission.content}</p>
              {submission.files?.length > 0 && (
                <ul className={styles.fileList}>
                  {submission.files.map((file) => (
                    <li key={file.id}>
                      <button
                        type="button"
                        className={styles.fileButton}
                        onClick={() =>
                          downloadFile(file.id, file.fileName).catch((err) =>
                            setFileError(err.message),
                          )
                        }
                      >
                        📎 {file.fileName}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {fileError && <span className={styles.fieldError}>{fileError}</span>}
            </div>

            <label className={styles.field}>
              <span className={styles.label}>점수 (0~100)</span>
              <input
                type="number"
                className={`${styles.input} ${hw.scoreInput}`}
                {...register('score', {
                  required: '점수를 입력해주세요.',
                  valueAsNumber: true,
                  min: { value: 0, message: '점수는 0점 이상이어야 합니다.' },
                  max: { value: 100, message: '점수는 100점 이하여야 합니다.' },
                  validate: (value) => Number.isInteger(value) || '점수는 정수로 입력해주세요.',
                })}
              />
              {errors.score && <span className={styles.fieldError}>{errors.score.message}</span>}
            </label>

            <label className={styles.field}>
              <span className={styles.label}>피드백</span>
              <textarea
                className={styles.textarea}
                rows={4}
                placeholder="학생에게 보여 줄 피드백 (선택)"
                {...register('feedback')}
              />
            </label>
          </>
        )}

        {serverError && <p className={styles.fieldError}>{serverError}</p>}

        <div className={styles.modalButtons}>
          <button type="button" className={styles.secondaryButton} onClick={onClose}>
            취소
          </button>
          <button
            type="submit"
            className={styles.primaryButton}
            disabled={!submission || isSubmitting}
          >
            {isSubmitting ? '저장 중...' : '저장'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
