import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { downloadFile } from '../../api/fileApi'; // [추가]
import { deleteHomework, getHomework, getHomeworks } from '../../api/homeworkApi';
import { isAdmin, isStaff } from '../../router/roles'; // 기존 줄에 isStaff 추가
import HomeworkFormModal from './HomeworkFormModal';
import boardIcon from '../../assets/icons/board.svg';
import { selectCurrentCourse } from '../../store/slices/CourseSliceStore';
import styles from '../material/Material.module.css'; // 교육자료와 같은 모양 (카드·검색·표·페이지)
import hw from './Homework.module.css'; // 과제에만 있는 모양
import MySubmission from './MySubmission';
import SubmissionList from './SubmissionList';

// 한 페이지에 보여 줄 개수
const PAGE_SIZE = 5;

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

// 'YYYY-MM-DD HH:MI:SS' → 'YYYY.MM.DD'
const toDate = (value) => (value ? value.slice(0, 10).replaceAll('-', '.') : '-');

// 제출 기한 'YYYY-MM-DD HH:MI' → 'YYYY.MM.DD HH:MI'
const toDueDate = (value) => (value ? value.replaceAll('-', '.') : '-');

// [추가] 제출 기한 'YYYY-MM-DD HH:MI' → 'YYYY.MM.DD (토) HH:MI' (상세용)
const toDueDateWithDay = (value) => {
  if (!value) return '-';
  const [date, time] = value.split(' ');
  const [year, month, day] = date.split('-').map(Number);
  const dayName = DAY_NAMES[new Date(year, month - 1, day).getDay()];
  return `${date.replaceAll('-', '.')} (${dayName}) ${time}`;
};

// 제출 기한이 지났는지
const isClosed = (dueDt) => (dueDt ? new Date(dueDt.replace(' ', 'T')) < new Date() : false);

/**
 * 과제 화면
 * - MENU > 과제: 과제 조회 + 내 제출 + 채점 결과
 * - SYSTEM MENU > 담당 과정 > 과제: 과제 등록·수정·삭제 + 제출 현황·채점 (manage = true)
 */
export default function Homework({ manage = false }) {
  // ① 배너에서 고른 과정
  const course = useSelector(selectCurrentCourse);
  const courseStatus = useSelector((state) => state.course.status);
  const courseId = course?.courseId ?? null;
  const member = useSelector((state) => state.auth.member);

  // ② 검색어: 입력 중인 값 / [검색]으로 확정된 값
  const [keyword, setKeyword] = useState('');
  const [searchTitle, setSearchTitle] = useState('');

  // ③ 불러온 결과 { key, list, error }
  const [loaded, setLoaded] = useState(null);
  const loadKey = `${courseId}|${searchTitle}`;

  // ④ 페이지 번호 (과정·검색어가 바뀌면 자동으로 1페이지)
  const [pageState, setPageState] = useState({ key: '', page: 1 });
  const savedPage = pageState.key === loadKey ? pageState.page : 1;

  // ⑤ 1씩 올리면 목록·상세를 다시 불러옴 (등록·수정·삭제 후)
  const [reloadKey, setReloadKey] = useState(0);

  // [추가] 고른 과제 (과정이 바뀌면 자동으로 선택 해제)
  const [selection, setSelection] = useState({ courseId: null, id: null });
  const selectedId = selection.courseId === courseId ? selection.id : null;

  // [추가] 불러온 상세 { id, data, error }, 다운로드 실패 문구 { id, text }
  const [detail, setDetail] = useState(null);
  const [fileError, setFileError] = useState({ id: null, text: '' });
  // 열린 팝업: null(닫힘) / { homework: null }(등록) / { homework: 상세 }(수정)
  const [form, setForm] = useState(null);
  // 삭제 실패 문구 { id, text }
  const [deleteError, setDeleteError] = useState({ id: null, text: '' });
  // 제출 현황을 펼친 과제 ID (다른 과제를 고르면 자동으로 접힘)
  const [gradingFor, setGradingFor] = useState(null);

  // ⑥ 과정·검색어가 바뀌면 목록 다시 불러오기
  useEffect(() => {
    if (!courseId) return undefined;
    let ignore = false;
    const key = `${courseId}|${searchTitle}`;

    getHomeworks(courseId, searchTitle)
      .then((data) => {
        if (!ignore) setLoaded({ key, list: data?.homeworkList ?? [], error: '' });
      })
      .catch((err) => {
        if (!ignore) setLoaded({ key, list: [], error: err.message });
      });

    return () => {
      ignore = true;
    };
  }, [courseId, searchTitle, reloadKey]);

  // [추가] 고른 과제가 바뀌면 상세 불러오기
  useEffect(() => {
    if (!selectedId) return undefined;
    let ignore = false;

    getHomework(selectedId)
      .then((data) => {
        if (!ignore) setDetail({ id: selectedId, data, error: '' });
      })
      .catch((err) => {
        if (!ignore) setDetail({ id: selectedId, data: null, error: err.message });
      });

    return () => {
      ignore = true;
    };
  }, [selectedId, reloadKey]);

  // [검색] 버튼 (Enter 키도 같이 동작)
  const handleSearch = (e) => {
    e.preventDefault();
    setSearchTitle(keyword.trim());
  };

  // [추가] 줄이나 "상세보기"를 누르면 그 과제를 고름
  const selectHomework = (id) => setSelection({ courseId, id });

  // [추가] 첨부파일 이름을 누르면 내려받기
  const handleDownload = (file) => {
    setFileError({ id: null, text: '' });
    downloadFile(file.id, file.fileName).catch((err) =>
      setFileError({ id: selectedId, text: err.message }),
    );
  };

  // 지금 과정·검색어의 결과만 사용
  const current = loaded?.key === loadKey ? loaded : null;
  const list = current?.list ?? [];

  // 지금 페이지에 보여 줄 5개 자르기
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const page = Math.min(savedPage, totalPages);
  const pageList = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const goPage = (nextPage) => setPageState({ key: loadKey, page: nextPage });

  // [추가] 지금 고른 과제의 상세만 사용
  const currentDetail = detail?.id === selectedId ? detail : null;
  const homework = currentDetail?.data ?? null;
  // 수정·삭제 버튼을 보여 줄지: 관리 화면 + 작성자 본인 또는 관리자
  const canEdit = manage && homework != null && (isAdmin(member) || homework.crtrId === member?.id);
  const showSubmissions = manage && gradingFor === selectedId;

  // 팝업에서 저장 성공
  const handleSaved = (saved) => {
    const isCreate = !form?.homework;
    setForm(null);
    setSelection({ courseId, id: saved.id });
    if (isCreate) goPage(1);
    setReloadKey((key) => key + 1);
  };

  // [삭제] 버튼
  const handleDelete = async () => {
    const ok = window.confirm(
      `'${homework.title}' 과제를 삭제하시겠습니까?\n첨부파일도 함께 삭제되며 되돌릴 수 없습니다.`,
    );
    if (!ok) return;

    setDeleteError({ id: null, text: '' });
    try {
      await deleteHomework(homework.id);
      setSelection({ courseId, id: null });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setDeleteError({ id: selectedId, text: err.message });
    }
  };

  let message = null;
  if (courseStatus === 'idle' || courseStatus === 'loading') message = '과정을 불러오는 중...';
  else if (!courseId) message = '배정된 과정이 없습니다.';
  else if (!current) message = '과제를 불러오는 중...';
  else if (current.error) message = current.error;

  // [추가] 상세 카드 안내 문구
  let detailMessage = null;
  if (!selectedId) detailMessage = '목록에서 과제를 선택하세요.';
  else if (!currentDetail) detailMessage = '과제를 불러오는 중...';
  else if (currentDetail.error) detailMessage = currentDetail.error;

  return (
    <div className={styles.page}>
      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <span className={styles.cardIcon}>
            <img src={boardIcon} alt="" />
          </span>
          <div>
            <h3 className={styles.cardTitle}>{manage ? '과제 관리' : '과제'}</h3>
            {manage && (
              <p className={styles.cardDesc}>등록된 과제를 확인하고, 관리할 수 있습니다.</p>
            )}
          </div>
          {manage && courseId && (
            <div className={styles.headerActions}>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => setForm({ homework: null })}
              >
                + 과제 등록
              </button>
            </div>
          )}
        </div>

        <form className={styles.searchBar} onSubmit={handleSearch}>
          <input
            className={styles.searchInput}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="과제명을 입력하세요"
          />
          <button type="submit" className={styles.primaryButton}>
            검색
          </button>
        </form>

        {message ? (
          <p className={styles.message}>{message}</p>
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th className={styles.colNo}>번호</th>
                    <th>과제 제목</th>
                    <th className={hw.colDue}>제출 기한</th>
                    <th className={styles.colDate}>등록일자</th>
                    <th className={styles.colAction}>상세보기</th>
                  </tr>
                </thead>
                <tbody>
                  {pageList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className={styles.emptyRow}>
                        등록된 과제가 없습니다.
                      </td>
                    </tr>
                  ) : (
                    pageList.map((item, index) => (
                      // [추가] 줄 클릭으로 선택, 고른 줄은 강조
                      <tr
                        key={item.id}
                        className={item.id === selectedId ? styles.selectedRow : styles.row}
                        onClick={() => selectHomework(item.id)}
                      >
                        <td>{(page - 1) * PAGE_SIZE + index + 1}</td>
                        <td className={styles.titleCell}>{item.title}</td>
                        <td className={isClosed(item.dueDt) ? hw.closed : undefined}>
                          {toDueDate(item.dueDt)}
                          {isClosed(item.dueDt) && <span className={hw.closedBadge}>마감</span>}
                        </td>
                        <td>{toDate(item.crtDt)}</td>
                        <td>
                          <button type="button" className={styles.linkButton}>
                            상세보기
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className={styles.listFooter}>
              <p className={styles.total}>총 {list.length}건</p>
              <nav className={styles.pager} aria-label="페이지">
                <button
                  type="button"
                  className={styles.pageButton}
                  disabled={page === 1}
                  onClick={() => goPage(page - 1)}
                >
                  ‹
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((number) => (
                  <button
                    key={number}
                    type="button"
                    className={number === page ? styles.pageButtonActive : styles.pageButton}
                    onClick={() => goPage(number)}
                  >
                    {number}
                  </button>
                ))}
                <button
                  type="button"
                  className={styles.pageButton}
                  disabled={page === totalPages}
                  onClick={() => goPage(page + 1)}
                >
                  ›
                </button>
              </nav>
            </div>
          </>
        )}
      </section>

      {/* [추가] 과제 상세 카드 */}
      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <span className={styles.cardIcon}>
            <img src={boardIcon} alt="" />
          </span>
          <h3 className={styles.cardTitle}>과제 상세</h3>
          {manage && homework && (
            <div className={styles.headerActions}>
              {canEdit && (
                <>
                  <button
                    type="button"
                    className={styles.outlineButton}
                    onClick={() => setForm({ homework })}
                  >
                    수정
                  </button>
                  <button type="button" className={styles.dangerButton} onClick={handleDelete}>
                    삭제
                  </button>
                </>
              )}
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => setGradingFor(showSubmissions ? null : selectedId)}
              >
                {showSubmissions ? '채점 닫기' : '채점하기'}
              </button>
            </div>
          )}
        </div>

        {detailMessage ? (
          <p className={styles.message}>{detailMessage}</p>
        ) : (
          <article className={styles.detail}>
            <h4 className={styles.detailTitle}>{homework.title}</h4>
            <dl className={styles.detailMeta}>
              <dt>제출 기한</dt>
              <dd className={isClosed(homework.dueDt) ? hw.closed : undefined}>
                {toDueDateWithDay(homework.dueDt)}
                {isClosed(homework.dueDt) && <span className={hw.closedBadge}>마감</span>}
              </dd>
              <dt>출제자</dt>
              <dd>{homework.crtrName ?? '-'}</dd>
              <dt>수정일자</dt>
              <dd>{toDate(homework.mdfyDt ?? homework.crtDt)}</dd>
            </dl>

            <h5 className={styles.sectionTitle}>과제 내용</h5>
            <p className={styles.content}>{homework.content}</p>

            <h5 className={styles.sectionTitle}>첨부파일</h5>
            {homework.files?.length ? (
              <ul className={styles.fileList}>
                {homework.files.map((file) => (
                  <li key={file.id}>
                    <button
                      type="button"
                      className={styles.fileButton}
                      onClick={() => handleDownload(file)}
                    >
                      📎 {file.fileName}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.noFile}>첨부파일이 없습니다.</p>
            )}
            {fileError.id === selectedId && fileError.text && (
              <p className={styles.fileError}>{fileError.text}</p>
            )}
            {deleteError.id === selectedId && deleteError.text && (
              <p className={styles.fileError}>{deleteError.text}</p>
            )}
            {/* 학생 화면: 내 제출 + 채점 결과 */}
            {!manage && !isStaff(member) && (
              <MySubmission
                key={homework.id}
                homework={homework}
                closed={isClosed(homework.dueDt)}
              />
            )}
            {/* 관리 화면: 제출 현황 + 채점 */}
            {showSubmissions && <SubmissionList key={homework.id} homeworkId={homework.id} />}
          </article>
        )}
      </section>
      {form && (
        <HomeworkFormModal
          homework={form.homework}
          courseId={courseId}
          onClose={() => setForm(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
