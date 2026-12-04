import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { getTimeTables, uploadTimeTables } from '../../api/timetableApi';
import timetableIcon from '../../assets/icons/timetable.svg';
import { selectCurrentCourse } from '../../store/slices/CourseSliceStore';
import {
  PERIODS,
  fromDotDate,
  getLectureDates,
  getWeekDates,
  toDisplayDate,
  toYmd,
} from './timetableModel'; // [2단계] fromDotDate, getLectureDates 추가
import styles from './Timetable.module.css';

/**
 * 시간표 화면
 * - MENU > 시간표: 조회만
 * - SYSTEM MENU > 담당 과정 > 시간표: 조회 + 엑셀 업로드 (manage = true)
 */
export default function Timetable({ manage = false }) {
  // ① 배너에서 고른 과정
  const course = useSelector(selectCurrentCourse);
  const courseStatus = useSelector((state) => state.course.status);
  const courseId = course?.courseId ?? null;

  // ② 오늘, 이번 주 월~금
  const today = toYmd(new Date());
  const weekDates = getWeekDates(new Date());
  const startDate = weekDates[0];
  const endDate = weekDates[4];

  // ③ 불러온 이번 주 결과 { courseId, list, error }
  const [loaded, setLoaded] = useState(null);

  // 업로드 관련
  const [reloadKey, setReloadKey] = useState(0); // 1씩 올리면 표를 다시 불러옴
  const [selectedFile, setSelectedFile] = useState(null); // 고른 엑셀 파일
  const [uploading, setUploading] = useState(false); // 업로드 중인지
  const [uploadResult, setUploadResult] = useState(null); // { type: 'success' | 'error', text }

  // [2단계] 전체 일정: 펼침 여부, 과정 기간, 불러온 전체 시간표 { courseId, list, error }
  const [expanded, setExpanded] = useState(false);
  const courseStart = fromDotDate(course?.startDate);
  const courseEnd = fromDotDate(course?.endDate);
  const [allLoaded, setAllLoaded] = useState(null);
  // [5단계] 전체 일정 스크롤 상자 손잡이
  const scrollRef = useRef(null);

  // ④ 과정이 바뀌거나 업로드가 끝나면 이번 주 시간표 다시 불러오기
  useEffect(() => {
    if (!courseId) return undefined;
    let ignore = false;

    getTimeTables(courseId, startDate, endDate)
      .then((data) => {
        if (!ignore) setLoaded({ courseId, list: data?.timeTableList ?? [], error: '' });
      })
      .catch((err) => {
        if (!ignore) setLoaded({ courseId, list: [], error: err.message });
      });

    return () => {
      ignore = true;
    };
  }, [courseId, startDate, endDate, reloadKey]);

  // [2단계] 펼쳤을 때만 과정 전체 기간 시간표 불러오기
  useEffect(() => {
    if (!expanded || !courseId || !courseStart || !courseEnd) return undefined;
    let ignore = false;

    getTimeTables(courseId, courseStart, courseEnd)
      .then((data) => {
        if (!ignore) setAllLoaded({ courseId, list: data?.timeTableList ?? [], error: '' });
      })
      .catch((err) => {
        if (!ignore) setAllLoaded({ courseId, list: [], error: err.message });
      });

    return () => {
      ignore = true;
    };
  }, [expanded, courseId, courseStart, courseEnd, reloadKey]);

  // 파일을 고르면 기억해 둠
  const handleFileChange = (e) => {
    setSelectedFile(e.target.files[0] ?? null);
    setUploadResult(null);
    e.target.value = ''; // 같은 파일을 다시 골라도 동작하도록 비움
  };

  // 등록 버튼
  const handleUpload = async () => {
    if (!selectedFile || !courseId) return;
    setUploading(true);
    setUploadResult(null);
    try {
      const count = await uploadTimeTables(courseId, selectedFile);
      setUploadResult({ type: 'success', text: `시간표 ${count}칸이 등록되었습니다.` });
      setSelectedFile(null);
      setReloadKey((key) => key + 1); // 위의 표 새로고침
    } catch (err) {
      const hint =
        err.status === 400
          ? ' 엑셀 양식과 날짜·교시(1~8) 값, 중복된 칸이 없는지 확인해주세요.'
          : '';
      setUploadResult({ type: 'error', text: `${err.message}${hint}` });
    } finally {
      setUploading(false);
    }
  };

  // ⑤ 지금 과정의 이번 주 결과만 사용
  const current = loaded?.courseId === courseId ? loaded : null;

  // [2단계] 전체 일정: 지금 과정의 결과만 사용, 수업 있는 날짜만 뽑기
  const allCurrent = allLoaded?.courseId === courseId ? allLoaded : null;
  // [5단계] 전체 일정이 그려지면 오늘 줄로 스크롤 (오늘 수업이 없으면 그대로)
  useEffect(() => {
    if (!expanded || !allCurrent) return;
    const box = scrollRef.current;
    const todayRow = box?.querySelector('[data-today="true"]');
    if (!box || !todayRow) return;
    const headerHeight = box.querySelector('thead')?.offsetHeight ?? 0;
    box.scrollTop = todayRow.offsetTop - headerHeight;
  }, [expanded, allCurrent]);
  const allDates = getLectureDates(allCurrent?.list ?? []);

  let allMessage = null;
  if (!allCurrent) allMessage = '전체 일정을 불러오는 중...';
  else if (allCurrent.error) allMessage = allCurrent.error;
  else if (allDates.length === 0) allMessage = '등록된 시간표가 없습니다.';

  // ⑥ 표 대신 보여 줄 안내 문구 (정상이면 null)
  let message = null;
  if (courseStatus === 'idle' || courseStatus === 'loading') message = '과정을 불러오는 중...';
  else if (!courseId) message = '배정된 과정이 없습니다.';
  else if (!current) message = '시간표를 불러오는 중...';
  else if (current.error) message = current.error;

  // [3단계] ⑦ 시간표 목록 → '날짜-교시' 사전 (표를 그릴 때 빨리 찾으려고)
  const toCellMap = (list) =>
    new Map(list.map((item) => [`${item.lectureDate}-${item.periodNo}`, item]));

  // [3단계] ⑧ 날짜 목록 + 데이터를 받아 시간표 표를 그림 (scroll이면 표 안에서 스크롤)
  const renderTable = (dates, list, scroll = false) => {
    const cellMap = toCellMap(list);
    return (
      <div
        ref={scroll ? scrollRef : undefined}
        className={scroll ? `${styles.tableWrap} ${styles.scrollWrap}` : styles.tableWrap}
      >
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.dateHead}>날짜</th>
              {PERIODS.map(({ periodNo, time }) => (
                <th key={periodNo}>
                  {periodNo}교시
                  <span className={styles.time}>{time}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dates.map((date) => (
              <tr
                key={date}
                className={date === today ? styles.today : undefined}
                data-today={date === today ? 'true' : undefined}
              >
                <th scope="row" className={styles.dateCell}>
                  {toDisplayDate(date)}
                </th>
                {PERIODS.map(({ periodNo }) => {
                  const cell = cellMap.get(`${date}-${periodNo}`);
                  return (
                    <td key={periodNo}>
                      {cell ? (
                        <>
                          <strong className={styles.subject}>{cell.subjectName ?? '-'}</strong>
                          <span className={styles.agenda}>{cell.agenda ?? ''}</span>
                        </>
                      ) : (
                        <span className={styles.empty}>—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <h2 className={styles.pageTitle}>시간표</h2>
          <p className={styles.pageDesc}>오늘의 수업과 전체 교육 일정을 확인하세요.</p>
        </div>
        <p className={styles.todayLabel}>{toDisplayDate(today)}</p>
      </header>

      <section className={styles.card}>
        <h3 className={styles.cardTitle}>
          <span className={styles.cardIcon}>
            <img src={timetableIcon} alt="" />
          </span>
          오늘의 수업 일정
        </h3>
        {/* [3단계] current.list 를 넘김 */}
        {message ? <p className={styles.message}>{message}</p> : renderTable([today], current.list)}
      </section>

      <section className={styles.card}>
        <h3 className={styles.cardTitle}>
          <span className={styles.cardIcon}>
            <img src={timetableIcon} alt="" />
          </span>
          전체 시간표
        </h3>

        {/* [2단계] 주간 ↔ 전체 일정 전환 */}
        <div className={styles.weekInfo}>
          <span>{expanded ? '전체 일정' : '주간 일정'}</span>
          <div className={styles.weekInfoRight}>
            <span>
              {expanded
                ? `${course?.startDate ?? '-'} ~ ${course?.endDate ?? '-'}`
                : `${startDate.replaceAll('-', '.')} ~ ${endDate.replaceAll('-', '.')}`}
            </span>
            {courseStart && courseEnd && (
              <button
                type="button"
                className={styles.toggleButton}
                onClick={() => setExpanded((value) => !value)}
              >
                {expanded ? '이번 주만 보기' : '전체 일정 펼치기'}
              </button>
            )}
          </div>
        </div>

        {/* [3단계] 펼쳤으면 전체 일정 표(스크롤), 아니면 이번 주 표 */}
        {message ? (
          <p className={styles.message}>{message}</p>
        ) : expanded ? (
          allMessage ? (
            <p className={styles.message}>{allMessage}</p>
          ) : (
            renderTable(allDates, allCurrent.list, true)
          )
        ) : (
          renderTable(weekDates, current.list)
        )}

        <p className={styles.legend}>
          <span className={styles.legendDot} />
          오늘 날짜 강조
        </p>
      </section>

      {/* 관리 화면에서만: 시간표 파일 등록 */}
      {manage && (
        <section className={styles.card}>
          <h3 className={styles.cardTitle}>
            <span className={styles.cardIcon}>
              <img src={timetableIcon} alt="" />
            </span>
            시간표 파일 등록
          </h3>

          <div className={styles.uploadBox}>
            <span className={selectedFile ? styles.fileName : styles.filePlaceholder}>
              {selectedFile ? selectedFile.name : '파일을 선택해주세요. (.xlsx)'}
            </span>
            <label className={styles.fileButton}>
              파일 선택
              <input type="file" accept=".xlsx" hidden onChange={handleFileChange} />
            </label>
            <button
              type="button"
              className={styles.uploadButton}
              disabled={!selectedFile || uploading || !courseId}
              onClick={handleUpload}
            >
              {uploading ? '등록 중...' : '등록'}
            </button>
          </div>

          <p className={styles.uploadHint}>
            등록하면 이 과정의 기존 시간표가 모두 새 파일 내용으로 바뀝니다. 양식: A 수업일자 / B
            교시(1~8) / C 과목명 / D 수업내용 (1행은 제목)
          </p>

          {uploadResult && (
            <p className={uploadResult.type === 'success' ? styles.success : styles.error}>
              {uploadResult.text}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
