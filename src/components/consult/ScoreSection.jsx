import SectionHeader from './SectionHeader';
import { EMPTY } from './consultFormat';
import styles from './ConsultDetail.module.css';

/** 시험 탭에서 입력한 점수를 보여주기만 함. 미응시·채점 중은 "-" */
export default function ScoreSection({ examScores, averageScore }) {
  return (
    <section className={styles.section}>
      <SectionHeader title="성적" />
      <ul className={styles.scores}>
        <li className={styles.scoreTileStrong}>
          <span>교육생 평균 점수</span>
          <strong>{averageScore ?? EMPTY}</strong>
        </li>
        {examScores.map((exam) => (
          <li key={exam.examId} className={styles.scoreTile}>
            <span title={exam.examTypeName ?? undefined}>{exam.examName}</span>
            <strong>{exam.score ?? EMPTY}</strong>
          </li>
        ))}
      </ul>
      {examScores.length === 0 && <p className={styles.emptyText}>등록된 시험이 없습니다.</p>}
    </section>
  );
}
