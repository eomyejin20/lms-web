import { useEffect, useState } from 'react';
import { deleteQuestion, getQuestion, getQuestions, getSubjects } from '../../api/questionApi';
import examQuestionIcon from '../../assets/icons/menu-exam-question.svg';
import QuestionFormModal from './QuestionFormModal';
import QuestionItem from './QuestionItem';
import QuestionPasswordCheck from './QuestionPasswordCheck';
import { createEmptyForm, toErrorMessage, toForm } from './questionModel';
import styles from './QuestionBank.module.css';

/**
 * 시험문항관리 (문제은행) 화면
 * 1. 비밀번호 확인 → 2. 과목 탭 → 3. 과목별 문제 목록 (추가·수정·삭제, 내용보기)
 * 강사는 본인이 작성한 문제만, 관리자는 전체 문제가 보입니다 (서버에서 걸러서 내려줌).
 */
export default function QuestionBank() {
  const [verified, setVerified] = useState(false);

  const [subjects, setSubjects] = useState([]);
  const [subjectError, setSubjectError] = useState('');
  const [activeSubject, setActiveSubject] = useState(null);

  // 목록을 다시 불러오고 싶을 때 1씩 올림 (등록·수정·삭제 후)
  const [reloadKey, setReloadKey] = useState(0);
  // 불러온 목록 { key: '과목|reloadKey', list, error }
  const [loaded, setLoaded] = useState(null);

  // 등록·수정 팝업 { mode, questionId, form } (닫혀 있으면 null)
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState('');

  // 비밀번호 확인 후 과목 목록 조회
  useEffect(() => {
    if (!verified) return undefined;
    let ignore = false;
    getSubjects()
      .then((res) => {
        if (ignore) return;
        setSubjects(res.data);
        setActiveSubject(res.data[0]?.subjectCd ?? null);
      })
      .catch((err) => {
        if (!ignore) setSubjectError(toErrorMessage(err));
      });
    return () => {
      ignore = true;
    };
  }, [verified]);

  // 과목을 바꾸거나 reloadKey가 바뀌면 문제 목록 조회
  const listKey = `${activeSubject}|${reloadKey}`;
  useEffect(() => {
    if (!activeSubject) return undefined;
    let ignore = false;
    getQuestions(activeSubject)
      .then((res) => {
        if (!ignore) setLoaded({ key: listKey, list: res.data, error: '' });
      })
      .catch((err) => {
        if (!ignore) setLoaded({ key: listKey, list: [], error: toErrorMessage(err) });
      });
    return () => {
      ignore = true; // 응답이 오기 전에 다른 과목을 누르면 이전 응답은 버림
    };
  }, [activeSubject, listKey]);

  // 지금 고른 과목의 응답이 도착했는지 (도착 전이면 불러오는 중)
  const current = loaded?.key === listKey ? loaded : null;
  const loading = Boolean(activeSubject) && !current;
  const questions = current?.list ?? [];

  const reload = () => setReloadKey((key) => key + 1);

  const openCreate = () => {
    setNotice('');
    setModal({ mode: 'create', form: createEmptyForm(activeSubject) });
  };

  // 수정 화면에는 보기·보조 지문이 필요해서 단건 조회 후 팝업을 엶
  const openEdit = async (question) => {
    setNotice('');
    try {
      const res = await getQuestion(question.id);
      setModal({ mode: 'edit', questionId: question.id, form: toForm(res.data) });
    } catch (err) {
      setNotice(toErrorMessage(err));
    }
  };

  const remove = async (question) => {
    const ok = window.confirm(
      `"${question.questionText}" 문제를 삭제할까요?\n\n` +
        '· 이 문제가 들어 있는 비공개 시험에서도 빠집니다. (총점이 100점이 되도록 다시 맞춰야 공개할 수 있습니다)\n' +
        '· 이미 공개된 시험에는 그대로 남습니다.',
    );
    if (!ok) return;
    setNotice('');
    try {
      await deleteQuestion(question.id);
      reload();
    } catch (err) {
      setNotice(toErrorMessage(err));
    }
  };

  // 저장한 문제의 과목 탭으로 이동해서 목록 다시 조회
  const handleSaved = (subjectCd) => {
    setModal(null);
    setActiveSubject(subjectCd);
    reload();
  };

  return (
    <section className={styles.card}>
      <header className={styles.header}>
        <span className={styles.headerIcon}>
          <img src={examQuestionIcon} alt="" />
        </span>
        <div>
          <h2 className={styles.title}>시험문항관리</h2>
          <p className={styles.desc}>과목별로 시험 문제를 등록하고 관리합니다.</p>
        </div>
      </header>

      {!verified ? (
        <QuestionPasswordCheck onVerified={() => setVerified(true)} />
      ) : (
        <>
          {subjectError && <p className={styles.error}>{subjectError}</p>}

          <nav className={styles.tabs} aria-label="과목">
            {subjects.map((subject) => (
              <button
                key={subject.subjectCd}
                type="button"
                className={subject.subjectCd === activeSubject ? styles.tabActive : styles.tab}
                aria-pressed={subject.subjectCd === activeSubject}
                onClick={() => {
                  setNotice('');
                  setActiveSubject(subject.subjectCd);
                }}
              >
                {subject.subjectName}
              </button>
            ))}
          </nav>

          <div className={styles.toolbar}>
            <button
              type="button"
              className={styles.addButton}
              onClick={openCreate}
              disabled={!activeSubject}
            >
              + 문제 추가
            </button>
            {!loading && <span className={styles.count}>총 {questions.length}문제</span>}
          </div>

          {notice && (
            <p className={styles.error} role="alert">
              {notice}
            </p>
          )}

          {loading ? (
            <p className={styles.empty}>불러오는 중...</p>
          ) : current?.error ? (
            <p className={styles.error}>{current.error}</p>
          ) : questions.length === 0 ? (
            <p className={styles.empty}>등록된 문제가 없습니다.</p>
          ) : (
            <ul className={styles.list}>
              {questions.map((question) => (
                <QuestionItem key={question.id} question={question} onEdit={openEdit} onDelete={remove} />
              ))}
            </ul>
          )}
        </>
      )}

      {modal && (
        <QuestionFormModal
          // 다른 문제를 열 때 폼을 새로 만들도록 key 지정
          key={modal.questionId ?? 'new'}
          mode={modal.mode}
          questionId={modal.questionId}
          initialForm={modal.form}
          subjects={subjects}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
    </section>
  );
}
