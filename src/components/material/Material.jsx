import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { downloadFile } from '../../api/fileApi';
import { deleteMaterial, getMaterial, getMaterials } from '../../api/materialApi';
import boardIcon from '../../assets/icons/board.svg';
import { isAdmin } from '../../router/roles';
import { selectCurrentCourse } from '../../store/slices/CourseSliceStore';
import MaterialFormModal from './MaterialFormModal';
import styles from './Material.module.css';

// 한 페이지에 보여 줄 개수 (피그마 기준 5개)
const PAGE_SIZE = 5;

// 'YYYY-MM-DD HH:MI:SS' → 'YYYY.MM.DD'
const toDate = (value) => (value ? value.slice(0, 10).replaceAll('-', '.') : '-');

/**
 * 교육자료 화면
 * - MENU > 교육자료: 조회만
 * - SYSTEM MENU > 담당 과정 > 교육자료: 조회 + 등록·수정·삭제 (manage = true)
 */
export default function Material({ manage = false }) {
  // ① 배너에서 고른 과정, [추가] 로그인한 회원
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

  // 페이지 번호 (과정·검색어가 바뀌면 자동으로 1페이지)
  const [pageState, setPageState] = useState({ key: '', page: 1 });
  const savedPage = pageState.key === loadKey ? pageState.page : 1;

  // 고른 자료 (과정이 바뀌면 자동으로 선택 해제)
  const [selection, setSelection] = useState({ courseId: null, id: null });
  const selectedId = selection.courseId === courseId ? selection.id : null;

  // 불러온 상세 { id, data, error }
  const [detail, setDetail] = useState(null);

  // 다운로드 실패 문구 { id, text } (고른 자료가 바뀌면 안 보임)
  const [fileError, setFileError] = useState({ id: null, text: '' });

  // [추가] 1씩 올리면 목록·상세를 다시 불러옴
  const [reloadKey, setReloadKey] = useState(0);

  // [추가] 열린 팝업: null(닫힘) / { material: null }(등록) / { material: 상세 }(수정)
  const [form, setForm] = useState(null);

  // 삭제 실패 문구 { id, text }
  const [deleteError, setDeleteError] = useState({ id: null, text: '' });

  // ④ 과정이나 검색어가 바뀌면 목록 다시 불러오기
  useEffect(() => {
    if (!courseId) return undefined;
    let ignore = false;
    const key = `${courseId}|${searchTitle}`;

    getMaterials(courseId, searchTitle)
      .then((data) => {
        if (!ignore) setLoaded({ key, list: data?.materialList ?? [], error: '' });
      })
      .catch((err) => {
        if (!ignore) setLoaded({ key, list: [], error: err.message });
      });

    return () => {
      ignore = true;
    };
  }, [courseId, searchTitle, reloadKey]); // [변경] reloadKey 추가

  // 고른 자료가 바뀌면 상세 불러오기
  useEffect(() => {
    if (!selectedId) return undefined;
    let ignore = false;

    getMaterial(selectedId)
      .then((data) => {
        if (!ignore) setDetail({ id: selectedId, data, error: '' });
      })
      .catch((err) => {
        if (!ignore) setDetail({ id: selectedId, data: null, error: err.message });
      });

    return () => {
      ignore = true;
    };
  }, [selectedId, reloadKey]); // [변경] reloadKey 추가

  // ⑤ [검색] 버튼 (Enter 키도 같이 동작)
  const handleSearch = (e) => {
    e.preventDefault();
    setSearchTitle(keyword.trim());
  };

  // 줄이나 "상세보기"를 누르면 그 자료를 고름
  const selectMaterial = (id) => setSelection({ courseId, id });

  // 첨부파일 이름을 누르면 내려받기
  const handleDownload = (file) => {
    setFileError({ id: null, text: '' });
    downloadFile(file.id, file.fileName).catch((err) =>
      setFileError({ id: selectedId, text: err.message }),
    );
  };

  // ⑥ 지금 과정·검색어의 결과만 사용
  const current = loaded?.key === loadKey ? loaded : null;
  const list = current?.list ?? [];

  // 지금 페이지에 보여 줄 5개 자르기
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const page = Math.min(savedPage, totalPages); // 삭제로 페이지가 줄어도 빈 화면이 안 되게
  const pageList = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const goPage = (nextPage) => setPageState({ key: loadKey, page: nextPage });

  // 지금 고른 자료의 상세만 사용
  const currentDetail = detail?.id === selectedId ? detail : null;
  const material = currentDetail?.data ?? null;

  // [추가] 수정 버튼을 보여 줄지: 관리 화면 + 작성자 본인 또는 관리자
  const canEdit = manage && material != null && (isAdmin(member) || material.crtrId === member?.id);

  // [추가] 팝업에서 저장 성공
  const handleSaved = (saved) => {
    const isCreate = !form?.material;
    setForm(null);
    setSelection({ courseId, id: saved.id });
    if (isCreate) goPage(1); // 새 자료는 목록 맨 위에 있음
    setReloadKey((key) => key + 1);
  };
  // [삭제] 버튼
  const handleDelete = async () => {
    const ok = window.confirm(
      `'${material.title}' 자료를 삭제하시겠습니까?\n첨부파일도 함께 삭제되며 되돌릴 수 없습니다.`,
    );
    if (!ok) return;

    setDeleteError({ id: null, text: '' });
    try {
      await deleteMaterial(material.id);
      setSelection({ courseId, id: null }); // 선택 해제
      setReloadKey((key) => key + 1); // 목록 새로고침
    } catch (err) {
      setDeleteError({ id: selectedId, text: err.message });
    }
  };
  let message = null;
  if (courseStatus === 'idle' || courseStatus === 'loading') message = '과정을 불러오는 중...';
  else if (!courseId) message = '배정된 과정이 없습니다.';
  else if (!current) message = '교육자료를 불러오는 중...';
  else if (current.error) message = current.error;

  // 상세 카드 안내 문구
  let detailMessage = null;
  if (!selectedId) detailMessage = '목록에서 자료를 선택하세요.';
  else if (!currentDetail) detailMessage = '자료를 불러오는 중...';
  else if (currentDetail.error) detailMessage = currentDetail.error;

  return (
    <div className={styles.page}>
      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <span className={styles.cardIcon}>
            <img src={boardIcon} alt="" />
          </span>
          <div>
            <h3 className={styles.cardTitle}>{manage ? '교육자료 관리' : '교육자료'}</h3>
            {manage && <p className={styles.cardDesc}>교육 자료를 등록하고 관리할 수 있습니다.</p>}
          </div>
          {/* [추가] 새 자료 추가 버튼 */}
          {manage && courseId && (
            <div className={styles.headerActions}>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => setForm({ material: null })}
              >
                + 새 자료 추가
              </button>
            </div>
          )}
        </div>

        <form className={styles.searchBar} onSubmit={handleSearch}>
          <input
            className={styles.searchInput}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="자료명을 입력하세요"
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
                    <th>자료명</th>
                    <th className={styles.colDate}>등록일자</th>
                    <th className={styles.colAction}>상세보기</th>
                  </tr>
                </thead>
                <tbody>
                  {pageList.length === 0 ? (
                    <tr>
                      <td colSpan={4} className={styles.emptyRow}>
                        등록된 자료가 없습니다.
                      </td>
                    </tr>
                  ) : (
                    pageList.map((item, index) => (
                      <tr
                        key={item.id}
                        className={item.id === selectedId ? styles.selectedRow : styles.row}
                        onClick={() => selectMaterial(item.id)}
                      >
                        <td>{(page - 1) * PAGE_SIZE + index + 1}</td>
                        <td className={styles.titleCell}>{item.title}</td>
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

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <span className={styles.cardIcon}>
            <img src={boardIcon} alt="" />
          </span>
          <h3 className={styles.cardTitle}>자료 상세</h3>
          {/* [추가] 자료 수정 버튼 */}
          {canEdit && (
            <div className={styles.headerActions}>
              <button
                type="button"
                className={styles.outlineButton}
                onClick={() => setForm({ material })}
              >
                자료 수정
              </button>
              <button type="button" className={styles.dangerButton} onClick={handleDelete}>
                삭제
              </button>
            </div>
          )}
        </div>

        {detailMessage ? (
          <p className={styles.message}>{detailMessage}</p>
        ) : (
          <article className={styles.detail}>
            <h4 className={styles.detailTitle}>{material.title}</h4>
            <dl className={styles.detailMeta}>
              <dt>등록일</dt>
              <dd>{toDate(material.crtDt)}</dd>
              <dt>등록자</dt>
              <dd>{material.crtrName ?? '-'}</dd>
            </dl>

            <h5 className={styles.sectionTitle}>자료 내용</h5>
            <p className={styles.content}>{material.content}</p>

            <h5 className={styles.sectionTitle}>첨부파일</h5>
            {material.files?.length ? (
              <ul className={styles.fileList}>
                {material.files.map((file) => (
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
          </article>
        )}
      </section>

      {/* [추가] 등록·수정 팝업 */}
      {form && (
        <MaterialFormModal
          material={form.material}
          courseId={courseId}
          onClose={() => setForm(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
