import boardIcon from '../../assets/icons/board.svg';
import DataTable from '../common_ui/DataTable';
import HomeCardTitle from './HomeCardTitle';
import styles from './BoardPreviewCard.module.css';

/** 게시판 미리보기 카드 (과제 · 교육자료 공용) */
export default function BoardPreviewCard({ title, columns, rows, rowKey = 'no' }) {
  return (
    <section className={styles.card}>
      <HomeCardTitle icon={boardIcon} iconWidth={24.134} iconHeight={24.134} gap={13.5}>
        {title}
      </HomeCardTitle>
      <DataTable className={styles.table} columns={columns} rows={rows} rowKey={rowKey} />
    </section>
  );
}
