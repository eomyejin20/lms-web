import { useCallback, useEffect, useState } from 'react';
import { getConsultDetail } from '../../api/consultApi';
import CapabilitySection from './CapabilitySection';
import ConsultLogSection from './ConsultLogSection';
import { DocumentIcon } from './ConsultIcons';
import OpinionSection from './OpinionSection';
import ScoreSection from './ScoreSection';
import { orEmpty } from './consultFormat';
import styles from './ConsultDetail.module.css';

// 수업 시각은 DB에 없어서 고정 문구
const CLASS_TIME = '09:00 ~ 18:00';

function InfoField({ label, children }) {
  return (
    <div className={styles.field}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export default function ConsultDetail({ courseStudentId, onOpinionSaved }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    getConsultDetail(courseStudentId)
      .then((data) => {
        if (ignore) return;
        setDetail(data);
        setError('');
      })
      .catch((e) => {
        if (!ignore) setError(e.message);
      });
    return () => {
      ignore = true;
    };
  }, [courseStudentId, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const handleOpinionSaved = useCallback(() => {
    reload();
    onOpinionSaved();
  }, [reload, onOpinionSaved]);

  if (error && !detail) return <p className={styles.loadError}>{error}</p>;
  if (!detail) return <p className={styles.info}>면담일지를 불러오는 중입니다...</p>;

  return <ConsultDetailView detail={detail} onSaved={reload} onOpinionSaved={handleOpinionSaved} />;
}

/** 불러온 면담일지를 그린다. 저장하면 onSaved로 다시 불러온다. */
export function ConsultDetailView({ detail, onSaved, onOpinionSaved }) {
  const id = detail.courseStudentId;
  return (
    <div className={styles.detail}>
      <section className={styles.summary}>
        <div className={styles.docTitle}>
          <span className={styles.docIcon}>
            <DocumentIcon />
          </span>
          <div>
            <h3>교육생 면담일지</h3>
            <p>
              {detail.cohortNo != null && `${detail.cohortNo}기 `}
              {detail.courseName}
            </p>
          </div>
        </div>

        <dl className={styles.infoGrid}>
          <div className={styles.infoRow}>
            <InfoField label="교육생명">{orEmpty(detail.memberName)}</InfoField>
            <InfoField label="생년월일">{orEmpty(detail.birthDt)}</InfoField>
          </div>
          <div className={styles.infoRow}>
            <InfoField label="교육기간">
              {orEmpty(detail.startDate)} ~ {orEmpty(detail.endDate)}
            </InfoField>
            <InfoField label="교육시간">{CLASS_TIME}</InfoField>
          </div>
        </dl>
      </section>

      <CapabilitySection
        courseStudentId={id}
        capabilities={detail.capabilities ?? []}
        onSaved={onSaved}
      />
      <ScoreSection examScores={detail.examScores ?? []} averageScore={detail.averageScore} />
      <ConsultLogSection courseStudentId={id} logs={detail.logs ?? []} onChanged={onSaved} />
      <OpinionSection courseStudentId={id} opinion={detail.opinion} onSaved={onOpinionSaved} />
    </div>
  );
}
