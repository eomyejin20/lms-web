import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { deleteExam, getExam, getExams, showExam } from '../../api/examApi';
import examIcon from '../../assets/icons/menu-exam.svg';
import { isAdmin } from '../../router/roles';
import { selectCurrentCourse } from '../../store/slices/CourseSliceStore';
import DataTable from '../common_ui/DataTable';
import { toErrorMessage } from '../question/questionModel';
import ExamDetailModal from './ExamDetailModal';
import ExamFormModal from './ExamFormModal';
import { createEmptyForm, formatPeriod, toForm } from './examModel';
import styles from './Exam.module.css';

const COLUMNS = [
  { key: 'no', label: '번호' },
  { key: 'name', label: '시험명' },
  { key: 'examTypeName', label: '유형' },
  { key: 'period', label: '응시 기간' },
  { key: 'timeLimit', label: '제한 시간' },
  { key: 'questions', label: '문항 · 총점' },
  { key: 'status', label: '상태' },
  { key: 'actions', label: '관리' },
];

/**
 * [과정관리 > 시험] 화면 (강사·관리자·슈퍼관리자)
 * - 상단 과정 배너에서 고른 과정의 시험 목록
 * - 등록·수정·공개·삭제. 강사는 본인이 만든 시험만, 관리자는 모든 시험을 다룸
 * - 공개된 시험은 누구도 수정·삭제할 수 없음 (공개는 되돌릴 수 없음)
 * - 공개된 시험은 [결과·채점] 화면에서 채점하고 결과를 공개함
 */
export default function ExamManage() {
  const navigate = useNavigate();
  const member = useSelector((state) => state.auth.member);
  const course = useSelector(selectCurrentCourse);
  const courseStatus = useSelector((state) => state.course.status);
  const courseId = course?.courseId ?? null;

  // 목록을 다시 불러오고 싶을 때 1씩 올림 (등록·수정·공개·삭제 후)
  const [reloadKey, setReloadKey] = useState(0);
  // 불러온 목록 { key: '과정|reloadKey', list, error }
  const [loaded, setLoaded] = useState(null);

  // 팝업: 상세 { examId } / 등록·수정 { mode, examId, form }
  const [detail, setDetail] = useState(null);
  const [formModal, setFormModal] = useState(null);
  const [notice, setNotice] = useState('');

  const listKey = `${courseId}|${reloadKey}`;
  useEffect(() => {
    if (!courseId) return undefined;
    let ignore = false;
    getExams(courseId)
      .then((list) => {
        if (!ignore) setLoaded({ key: listKey, list: list ?? [], error: '' });
      })
      .catch((err) => {
        if (!ignore) setLoaded({ key: listKey, list: [], error: toErrorMessage(err) });
      });
    return () => {
      ignore = true; // 응답 전에 과정을 바꾸면 이전 응답은 버림
    };
  }, [courseId, listKey]);

  const current = loaded?.key === listKey ? loaded : null;
  const loading = Boolean(courseId) && !current;
  const exams = current?.list ?? [];

  const reload = () => setReloadKey((key) => key + 1);

  /** 강사는 본인 시험만, 관리자는 전체 (서버도 같은 규칙으로 막음) */
  const canChange = (exam) => isAdmin(member) || exam.crtrId === member?.id;

  const openCreate = () => {
    setNotice('');
    setFormModal({ mode: 'create', form: createEmptyForm() });
  };

  // 수정 화면에는 문항 목록이 필요해서 상세 조회 후 팝업을 엶
  const openEdit = async (exam) => {
    setNotice('');
    try {
      const data = await getExam(courseId, exam.id);
      setFormModal({ mode: 'edit', examId: exam.id, form: toForm(data) });
    } catch (err) {
      setNotice(toErrorMessage(err));
    }
  };

  const publish = async (exam) => {
    const ok = window.confirm(
      `"${exam.examName}" 시험을 공개할까요?\n\n` +
        '· 공개하면 수강생에게 보이고, 되돌리거나 수정·삭제할 수 없습니다.\n' +
        '· 응시 시작 일시가 비어 있으면 지금부터 응시할 수 있습니다.',
    );
    if (!ok) return;
    setNotice('');
    try {
      await showExam(courseId, exam.id);
      reload();
    } catch (err) {
      setNotice(toErrorMessage(err));
    }
  };

  const remove = async (exam) => {
    if (!window.confirm(`"${exam.examName}" 시험을 삭제할까요?`)) return;
    setNotice('');
    try {
      await deleteExam(courseId, exam.id);
      reload();
    } catch (err) {
      setNotice(toErrorMessage(err));
    }
  };

  const handleSaved = () => {
    setFormModal(null);
    reload();
  };

  /** 관리 칸: 공개된 시험 → 결과·채점 / 남의 시험 → 없음 / 그 외 → 수정·공개·삭제 */
  const renderActions = (exam) => {
    if (exam.showYn === 'Y') {
      return (
        <button
          type="button"
          className={styles.smallButtonPrimary}
          onClick={() => navigate(`/course/exam/${exam.id}/results`)}
        >
          결과·채점
        </button>
      );
    }
    if (!canChange(exam)) {
      return (
        <span className={styles.muted} title="다른 강사가 만든 시험입니다.">
          -
        </span>
      );
    }
    return (
      <span className={styles.rowActions}>
        <button type="button" className={styles.smallButton} onClick={() => openEdit(exam)}>
          수정
        </button>
        <button type="button" className={styles.smallButtonPrimary} onClick={() => publish(exam)}>
          공개
        </button>
        <button type="button" className={styles.smallButtonDanger} onClick={() => remove(exam)}>
          삭제
        </button>
      </span>
    );
  };

  const rows = exams.map((exam, index) => ({
    id: exam.id,
    no: exams.length - index,
    name: (
      <button
        type="button"
        className={styles.nameButton}
        title={exam.examName}
        onClick={() => setDetail({ examId: exam.id })}
      >
        {exam.examName}
      </button>
    ),
    examTypeName: exam.examTypeName,
    period: formatPeriod(exam.openDt, exam.closeDt),
    timeLimit: `${exam.timeLimitMin}분`,
    questions: `${exam.questionCount}문항 · ${exam.totalPoint}점`,
    status:
      exam.resultOpenYn === 'Y' ? (
        <span className={styles.badgeUpcoming}>결과 공개</span>
      ) : exam.showYn === 'Y' ? (
        <span className={styles.badgePublic}>공개</span>
      ) : (
        <span className={styles.badge}>비공개</span>
      ),
    actions: renderActions(exam),
  }));

  let content;
  if (courseStatus === 'idle' || courseStatus === 'loading') {
    content = <p className={styles.empty}>과정을 불러오는 중...</p>;
  } else if (!courseId) {
    content = <p className={styles.empty}>담당 과정이 없습니다.</p>;
  } else if (loading) {
    content = <p className={styles.empty}>불러오는 중...</p>;
  } else if (current?.error) {
    content = <p className={styles.error}>{current.error}</p>;
  } else {
    content = (
      <DataTable
        className={styles.manageTable}
        columns={COLUMNS}
        rows={rows}
        rowKey="id"
        emptyMessage="등록된 시험이 없습니다. [+ 시험 등록]으로 첫 시험을 만들어 보세요."
      />
    );
  }

  return (
    <section className={styles.card}>
      <header className={styles.header}>
        <span className={styles.headerIcon}>
          <img src={examIcon} alt="" />
        </span>
        <div>
          <h2 className={styles.title}>시험</h2>
          <p className={styles.desc}>
            문제은행의 문제로 과정 시험을 만들고 공개합니다. 과정은 상단 배너에서 바꿀 수 있습니다.
          </p>
        </div>
      </header>

      <div className={styles.toolbar}>
        <button
          type="button"
          className={styles.addButton}
          onClick={openCreate}
          disabled={!courseId}
        >
          + 시험 등록
        </button>
        {current && !current.error && <span className={styles.count}>총 {exams.length}개</span>}
      </div>

      {notice && (
        <p className={styles.error} role="alert">
          {notice}
        </p>
      )}

      {content}

      {detail && (
        <ExamDetailModal
          courseId={courseId}
          examId={detail.examId}
          onClose={() => setDetail(null)}
        />
      )}

      {formModal && (
        <ExamFormModal
          // 다른 시험을 열 때 폼을 새로 만들도록 key 지정
          key={formModal.examId ?? 'new'}
          mode={formModal.mode}
          courseId={courseId}
          examId={formModal.examId}
          initialForm={formModal.form}
          onClose={() => setFormModal(null)}
          onSaved={handleSaved}
        />
      )}
    </section>
  );
}
