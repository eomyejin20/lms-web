import styles from './HomeCardTitle.module.css';

/** 홈 카드 공통 제목 (아이콘 + 제목). gap은 시안의 아이콘-텍스트 간격(px) */
export default function HomeCardTitle({ icon, iconWidth, iconHeight, gap = 15, children }) {
  return (
    <h2 className={styles.title} style={{ gap }}>
      <img src={icon} width={iconWidth} height={iconHeight} alt="" />
      <span>{children}</span>
    </h2>
  );
}
