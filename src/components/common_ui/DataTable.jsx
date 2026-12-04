import styles from './DataTable.module.css';

/**
 * 공통 테이블
 * @param {{ key: string, label: string }[]} columns  컬럼 정의 (key = row 객체의 필드명)
 * @param {object[]} rows                            표시할 데이터
 * @param {string} rowKey                            각 row의 고유 키 필드명
 * @param {string} emptyMessage                      데이터가 없을 때 문구
 */
export default function DataTable({ columns, rows, rowKey, emptyMessage = '데이터가 없습니다.', className }) {
  return (
    <div className={[styles.wrapper, className].filter(Boolean).join(' ')}>
      <table className={styles.table}>
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key} scope="col">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className={styles.empty}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row[rowKey]}>
                {columns.map((col) => (
                  <td key={col.key}>{row[col.key]}</td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
