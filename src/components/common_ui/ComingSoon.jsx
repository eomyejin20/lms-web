import styles from './ComingSoon.module.css';

/** 아직 구현되지 않은 메뉴용 임시 페이지 */
export default function ComingSoon({ title }) {
  return (
    <section className={styles.box}>
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.desc}>준비 중인 페이지입니다.</p>
    </section>
  );
}
