import { useMatches } from 'react-router-dom';
import styles from './TopBar.module.css';

/**
 * 상단 바: "섹션 > 현재 페이지" 브레드크럼 (예: MENU > 시간표, SYSTEM MENU > 설문관리)
 * 라우트 정의의 handle.section / handle.title 에서 읽습니다.
 */
export default function TopBar() {
  const matches = useMatches();
  const handle = matches.findLast((match) => match.handle?.title)?.handle;
  const section = handle?.section ?? 'MENU';
  const title = handle?.title ?? '';

  return (
    <header className={styles.topBar}>
      <p className={styles.breadcrumb}>
        <span className={styles.menu}>{section}</span>
        <span className={styles.separator} aria-hidden>
          &gt;
        </span>
        <span className={styles.current}>{title}</span>
      </p>
    </header>
  );
}
