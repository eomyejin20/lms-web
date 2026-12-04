import { useId, useState } from 'react';
import { createSurveyGroup } from '../../api/surveyApi';
import Modal from './Modal';
import styles from './SurveyDeployDialog.module.css';

export default function SurveyGroupDialog({ onClose, onAdded }) {
  const titleId = useId();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const requestClose = () => {
    if (!saving) onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('과목 이름을 입력해주세요.');
      return;
    }
    setSaving(true);
    try {
      onAdded(await createSurveyGroup(name.trim()));
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <Modal className={styles.dialog} labelledBy={titleId} onClose={requestClose}>
      <form className={styles.form} onSubmit={submit}>
        <h2 id={titleId} className={styles.title}>
          설문 과목 추가
        </h2>
        <label className={styles.field}>
          <span className={styles.label}>과목 이름</span>
          <input
            className={styles.input}
            value={name}
            maxLength={33}
            placeholder="예) React"
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
          />
        </label>
        {error && <p className={styles.error}>{error}</p>}
        <div className={styles.buttons}>
          <button
            type="button"
            className={styles.cancelButton}
            disabled={saving}
            onClick={requestClose}
          >
            취소
          </button>
          <button type="submit" className={styles.deployButton} disabled={saving}>
            {saving ? '등록 중...' : '등록'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
