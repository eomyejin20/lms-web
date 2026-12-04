import DataTable from '../common_ui/DataTable';
import { studentName } from './consultFormat';
import styles from './ConsultTab.module.css';

const COLUMNS = [
  { key: 'no', label: '번호' },
  { key: 'name', label: '수강생' },
  { key: 'opinionText', label: '종합 의견' },
];

/** 긴 종합 의견은 한 줄로 자르고(...), 마우스를 올리면 전체가 보인다. 이름을 누르면 면담일지 */
export default function OpinionList({ students, selectedId, onSelect }) {
  const rows = students.map((student, index) => ({
    courseStudentId: student.courseStudentId,
    no: index + 1,
    name: (
      <button
        type="button"
        className={student.courseStudentId === selectedId ? styles.nameLinkActive : styles.nameLink}
        aria-pressed={student.courseStudentId === selectedId}
        onClick={() => onSelect(student.courseStudentId)}
      >
        {studentName(student)}
      </button>
    ),
    opinionText: student.opinion ? (
      <span title={student.opinion}>{student.opinion}</span>
    ) : (
      <span className={styles.muted}>등록된 종합 의견이 없습니다.</span>
    ),
  }));

  return (
    <DataTable
      className={styles.opinionTable}
      columns={COLUMNS}
      rows={rows}
      rowKey="courseStudentId"
      emptyMessage="이 과정에 수강생이 없습니다."
    />
  );
}
