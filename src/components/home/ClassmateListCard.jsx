import studentsIcon from '../../assets/icons/students.svg';
import HomeCardTitle from './HomeCardTitle';
import styles from './ClassmateListCard.module.css';

/** 같은 과정 수강생 목록 카드 (목록 영역 세로 스크롤) */
export default function ClassmateListCard({ classmates }) {
  return (
    <section className={styles.card}>
      <HomeCardTitle icon={studentsIcon} iconWidth={20} iconHeight={20}>
        수강생
      </HomeCardTitle>
      <p className={styles.total}>전체 {classmates.length}명</p>

      <ul className={styles.list}>
        {classmates.map((mate) => (
          <li key={mate.key ?? mate.id} className={styles.item}>
            <h3 className={styles.name}>{mate.name}</h3>
            <dl className={styles.info}>
              <dt>ID</dt>
              <dd>{mate.id}</dd>
              <dt>GitHub</dt>
              <dd>{mate.github}</dd>
              <dt>PC IP</dt>
              <dd>{mate.pcIp}</dd>
            </dl>
          </li>
        ))}
      </ul>
    </section>
  );
}
