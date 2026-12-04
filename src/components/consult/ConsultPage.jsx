import ConsultTab from './ConsultTab';
import styles from './ConsultPage.module.css';

/** [과정관리 > 상담] 메뉴 화면 */
export default function ConsultPage() {
  return (
    <section className={styles.card}>
      <header>
        <h2 className={styles.title}>상담</h2>
        <p className={styles.desc}>수강생 면담일지를 확인하고 상담 내용을 기록할 수 있습니다.</p>
      </header>
      <ConsultTab />
    </section>
  );
}
