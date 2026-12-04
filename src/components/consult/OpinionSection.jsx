import { updateOpinion } from '../../api/consultApi';
import SectionHeader, { EditControls } from './SectionHeader';
import useConsultEdit from './useConsultEdit';
import styles from './ConsultDetail.module.css';

/** 저장하면 [종합 의견] 탭 표에도 바로 반영. 빈 값으로 저장하면 삭제 */
export default function OpinionSection({ courseStudentId, opinion, onSaved }) {
  const edit = useConsultEdit({
    onSaved,
    toDraft: () => opinion ?? '',
    saveDraft: (draft) => updateOpinion(courseStudentId, draft),
  });

  return (
    <section className={styles.section}>
      <SectionHeader title="종합의견">
        <EditControls edit={edit} label="종합의견 수정" />
      </SectionHeader>

      {edit.editing ? (
        <textarea
          className={styles.opinionInput}
          value={edit.draft}
          aria-label="종합 의견"
          onChange={(e) => edit.setDraft(e.target.value)}
        />
      ) : (
        <p className={opinion ? styles.opinionText : styles.opinionTextEmpty}>
          {opinion || '등록된 종합 의견이 없습니다.'}
        </p>
      )}
      {edit.error && <p className={styles.error}>{edit.error}</p>}
    </section>
  );
}
