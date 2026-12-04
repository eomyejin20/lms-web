import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { createMaterial, updateMaterial } from '../../api/materialApi';
import Modal from '../survey/Modal';
import styles from './Material.module.css';

// 서버 에러 → 화면 문구 (입력값 검사 실패면 이유까지)
const toErrorMessage = (err) => {
  const reason = err?.data?.errors?.[0]?.reason;
  return reason ? `${err.message} (${reason})` : err?.message || '저장하지 못했습니다.';
};

/**
 * 교육자료 등록·수정 팝업
 * @param {object|null} material  수정할 자료 (null이면 등록)
 * @param {number} courseId       등록할 과정
 * @param {Function} onClose      닫기
 * @param {Function} onSaved      저장 성공 시 (저장된 자료를 넘겨줌)
 */
export default function MaterialFormModal({ material, courseId, onClose, onSaved }) {
  const isEdit = Boolean(material);

  // ① 입력 칸 (수정이면 기존 값을 채워서 시작)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { title: material?.title ?? '', content: material?.content ?? '' },
  });

  // ② 새로 고른 첨부파일, 서버 에러 문구
  const [files, setFiles] = useState([]);
  const [serverError, setServerError] = useState('');

  // ③ [저장] — 검사를 통과했을 때만 실행됨
  const onSubmit = async (values) => {
    setServerError('');
    const payload = { title: values.title.trim(), content: values.content, files };
    try {
      const saved = isEdit
        ? await updateMaterial(material.id, payload)
        : await createMaterial({ ...payload, courseId });
      onSaved(saved);
    } catch (err) {
      setServerError(toErrorMessage(err));
    }
  };

  return (
    <Modal className={styles.modal} labelledBy="material-form-title" onClose={onClose}>
      <form className={styles.form} onSubmit={handleSubmit(onSubmit)}>
        <h3 id="material-form-title" className={styles.modalTitle}>
          {isEdit ? '자료 수정' : '새 자료 추가'}
        </h3>

        <label className={styles.field}>
          <span className={styles.label}>제목</span>
          <input
            className={styles.input}
            placeholder="자료 제목을 입력하세요"
            {...register('title', {
              required: '제목을 입력해주세요.',
              maxLength: { value: 200, message: '제목은 200자 이하로 입력해주세요.' },
              validate: (value) => value.trim() !== '' || '제목을 입력해주세요.',
            })}
          />
          {errors.title && <span className={styles.fieldError}>{errors.title.message}</span>}
        </label>

        <label className={styles.field}>
          <span className={styles.label}>내용</span>
          <textarea
            className={styles.textarea}
            rows={10}
            placeholder="자료 내용을 입력하세요"
            {...register('content', {
              required: '내용을 입력해주세요.',
              validate: (value) => value.trim() !== '' || '내용을 입력해주세요.',
            })}
          />
          {errors.content && <span className={styles.fieldError}>{errors.content.message}</span>}
        </label>

        <div className={styles.field}>
          <span className={styles.label}>첨부파일</span>
          <input type="file" multiple onChange={(e) => setFiles(Array.from(e.target.files))} />
          {isEdit && (
            <span className={styles.hint}>
              기존 첨부파일은 그대로 두고, 고른 파일이 추가됩니다.
            </span>
          )}
        </div>

        {serverError && <p className={styles.fieldError}>{serverError}</p>}

        <div className={styles.modalButtons}>
          <button type="button" className={styles.secondaryButton} onClick={onClose}>
            취소
          </button>
          <button type="submit" className={styles.primaryButton} disabled={isSubmitting}>
            {isSubmitting ? '저장 중...' : '저장'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
