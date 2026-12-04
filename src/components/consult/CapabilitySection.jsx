import { updateCapability } from '../../api/consultApi';
import SectionHeader, { EditControls } from './SectionHeader';
import useConsultEdit from './useConsultEdit';
import styles from './ConsultDetail.module.css';

// 서버 응답의 stage 값과 요청 필드 이름
const FIELD_BY_STAGE = { START: 'startDesc', MID: 'midDesc', END: 'endDesc' };

export default function CapabilitySection({ courseStudentId, capabilities, onSaved }) {
  const edit = useConsultEdit({
    onSaved,
    toDraft: () => Object.fromEntries(capabilities.map((c) => [c.stage, c.desc ?? ''])),
    saveDraft: (drafts) =>
      updateCapability(
        courseStudentId,
        Object.fromEntries(
          Object.entries(FIELD_BY_STAGE).map(([stage, field]) => [field, drafts[stage] ?? '']),
        ),
      ),
  });

  return (
    <section className={styles.section}>
      <SectionHeader title="역량 수준 진단">
        <EditControls edit={edit} label="역량 수준 진단 수정" />
      </SectionHeader>

      <div className={styles.stages}>
        {capabilities.map((c) => (
          <div key={c.stage} className={styles.stage}>
            <strong className={styles.stageName}>{c.stageName}</strong>
            <span className={styles.fieldLabel}>내용</span>
            {edit.editing ? (
              <textarea
                className={styles.stageInput}
                value={edit.draft[c.stage] ?? ''}
                aria-label={`${c.stageName} 내용`}
                onChange={(e) => edit.setDraft((prev) => ({ ...prev, [c.stage]: e.target.value }))}
              />
            ) : (
              <p className={c.desc ? styles.stageText : styles.stageTextEmpty}>
                {c.desc || '등록된 내용이 없습니다.'}
              </p>
            )}
          </div>
        ))}
      </div>
      {edit.error && <p className={styles.error}>{edit.error}</p>}
    </section>
  );
}
