import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { downloadFile } from '../../api/fileApi';
import { getMySubmission, submitHomework } from '../../api/homeworkApi';
import styles from '../material/Material.module.css';
import hw from './Homework.module.css';

// 'YYYY-MM-DD HH:MI:SS' → 'YYYY.MM.DD HH:MI'
const toDateTime = (value) => (value ? value.slice(0, 16).replaceAll('-', '.') : '-');

// 서버 에러 → 화면 문구
const toErrorMessage = (err) => {
  const reason = err?.data?.errors?.[0]?.reason;
  return reason ? `${err.message} (${reason})` : err?.message || '제출하지 못했습니다.';
};

/**
 * 학생: 내 제출 + 채점 결과 (과제 상세 카드 아래)
 * @param {object} homework  고른 과제 (id 사용)
 * @param {boolean} closed   제출 기한이 지났는지
 */
export default function MySubmission({ homework, closed }) {
  // ① 불러온 내 제출물 { data, error } (안 냈으면 data가 null)
  const [loaded, setLoaded] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  // ② 입력 칸을 열었는지, 고른 파일, 에러 문구
  const [editing, setEditing] = useState(false);
  const [files, setFiles] = useState([]);
  const [serverError, setServerError] = useState('');
  const [fileError, setFileError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { content: '' } });

  // ③ 내 제출물 불러오기
  useEffect(() => {
    let ignore = false;
    getMySubmission(homework.id)
      .then((data) => {
        if (!ignore) setLoaded({ data, error: '' });
      })
      .catch((err) => {
        if (!ignore) setLoaded({ data: null, error: err.message });
      });
    return () => {
      ignore = true;
    };
  }, [homework.id, reloadKey]);

  const submission = loaded?.data ?? null;

  // ④ [제출하기]/[다시 제출] → 입력 칸 열기 (다시 제출이면 기존 내용을 채움)
  const openForm = () => {
    reset({ content: submission?.content ?? '' });
    setFiles([]);
    setServerError('');
    setEditing(true);
  };

  // ⑤ [제출]
  const onSubmit = async (values) => {
    setServerError('');
    try {
      await submitHomework(homework.id, { content: values.content, files });
      setEditing(false);
      setReloadKey((key) => key + 1); // 내 제출물 다시 불러오기
    } catch (err) {
      setServerError(toErrorMessage(err));
    }
  };

  const handleDownload = (file) => {
    setFileError('');
    downloadFile(file.id, file.fileName).catch((err) => setFileError(err.message));
  };

  if (!loaded) return <p className={styles.noFile}>내 제출을 불러오는 중...</p>;
  if (loaded.error) return <p className={styles.fileError}>{loaded.error}</p>;

  return (
    <>
      {/* ---------- 내 제출 ---------- */}
      <div className={hw.subSection}>
        <h5 className={styles.sectionTitle}>내 제출</h5>

        {submission ? (
          <>
            <p className={hw.subMeta}>
              제출일 {toDateTime(submission.crtDt)} · 재제출일 {toDateTime(submission.mdfyDt)}
            </p>
            <p className={styles.content}>{submission.content}</p>
            {submission.files?.length > 0 && (
              <ul className={styles.fileList}>
                {submission.files.map((file) => (
                  <li key={file.id}>
                    <button
                      type="button"
                      className={styles.fileButton}
                      onClick={() => handleDownload(file)}
                    >
                      📎 {file.fileName}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {fileError && <p className={styles.fileError}>{fileError}</p>}
          </>
        ) : (
          <p className={styles.noFile}>아직 제출하지 않았습니다.</p>
        )}

        {closed && !editing && <p className={hw.closedNotice}>제출 기한이 지났습니다.</p>}

        {!closed && !editing && (
          <div>
            <button type="button" className={styles.primaryButton} onClick={openForm}>
              {submission ? '다시 제출' : '제출하기'}
            </button>
          </div>
        )}

        {editing && (
          <form className={hw.submitForm} onSubmit={handleSubmit(onSubmit)}>
            <textarea
              className={styles.textarea}
              rows={6}
              placeholder="제출 내용을 입력하세요"
              {...register('content', {
                validate: (value) => value.trim() !== '' || '제출 내용을 입력해주세요.',
              })}
            />
            {errors.content && <span className={styles.fieldError}>{errors.content.message}</span>}

            <input type="file" multiple onChange={(e) => setFiles(Array.from(e.target.files))} />

            {submission && (
              <span className={styles.hint}>
                다시 제출하면 기존 채점 결과가 초기화됩니다. 새 파일을 고르면 기존 제출 파일은
                교체됩니다.
              </span>
            )}
            {serverError && <p className={styles.fieldError}>{serverError}</p>}

            <div className={styles.modalButtons}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => setEditing(false)}
              >
                취소
              </button>
              <button type="submit" className={styles.primaryButton} disabled={isSubmitting}>
                {isSubmitting ? '제출 중...' : '제출'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* ---------- 채점 결과 (제출했을 때만) ---------- */}
      {submission && (
        <div className={hw.subSection}>
          <h5 className={styles.sectionTitle}>✔ 채점 결과</h5>
          {submission.gradedDt ? (
            <dl className={hw.gradeRow}>
              <dt>점수</dt>
              <dd>
                <strong className={hw.score}>{submission.score}</strong> / 100
              </dd>
              <dt>피드백</dt>
              <dd>{submission.feedback || '-'}</dd>
              <dt>채점일자</dt>
              <dd>{toDateTime(submission.gradedDt)}</dd>
            </dl>
          ) : (
            <p className={styles.noFile}>아직 채점되지 않았습니다.</p>
          )}
        </div>
      )}
    </>
  );
}
