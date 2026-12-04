import { Link } from 'react-router-dom';
import styles from './ProfileCard.module.css';

/** 내 정보 요약 카드 (파란 카드) */
export default function ProfileCard({ profile }) {
  return (
    <section className={styles.card} aria-label="내 정보">
      <div className={styles.head}>
        <div>
          <h2 className={styles.name}>{profile.name} 님</h2>
          <p className={styles.memberNo}>{profile.memberNo}</p>
        </div>
        <Link to="/profile" className={styles.badge}>
          정보수정
        </Link>
      </div>
      <p className={styles.lastLogin}>최근 접속 | {profile.lastLoginAt}</p>

      <hr className={styles.divider} />

      <dl className={styles.details}>
        {profile.details.map(({ label, value }) => (
          <div key={label} className={styles.row}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
