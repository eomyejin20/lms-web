import { EditIcon } from './ConsultIcons';
import styles from './ConsultDetail.module.css';

export default function SectionHeader({ title, children }) {
  return (
    <div className={styles.sectionHeader}>
      <h4 className={styles.sectionTitle}>{title}</h4>
      {children}
    </div>
  );
}

/** 저장 중에는 [취소]·[저장] 둘 다 막는다. */
export function EditActions({ saving, saveLabel = '수정완료', saveDisabled, onCancel, onSave }) {
  return (
    <div className={styles.actions}>
      <button type="button" className={styles.ghostButton} disabled={saving} onClick={onCancel}>
        취소
      </button>
      <button
        type="button"
        className={styles.primaryButton}
        disabled={saving || saveDisabled}
        onClick={onSave}
      >
        {saving ? '저장 중...' : saveLabel}
      </button>
    </div>
  );
}

/** 수정 전에는 [✎ 수정] 버튼, 수정 중에는 [취소]·[수정완료]. edit은 useConsultEdit 결과 */
export function EditControls({ edit, label }) {
  if (edit.editing) {
    return <EditActions saving={edit.saving} onCancel={edit.cancel} onSave={edit.save} />;
  }
  return (
    <button type="button" className={styles.outlineButton} onClick={edit.start}>
      <EditIcon />
      {label}
    </button>
  );
}
