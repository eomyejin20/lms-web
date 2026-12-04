// 내 정보 수정 화면에서 쓰는 날짜 표시 함수 모음
// 서버 응답 형식: crtDt / lastLoginDt = 'YYYY-MM-DD HH24:MI:SS', birthDt = 'YYYY-MM-DD'

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const pad = (n) => String(n).padStart(2, '0');

/** 오늘 날짜 'YYYY-MM-DD' (로컬 시간 기준, 생년월일 입력 max 값으로 사용) */
export function todayIso(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 오늘 날짜 'YYYY.MM.DD (요일)' — 화면 우측 상단 표시용 */
export function formatToday(date = new Date()) {
  return `${todayIso(date).replaceAll('-', '.')} (${WEEKDAYS[date.getDay()]})`;
}

/** 'YYYY-MM-DD ...' → 'YY.MM.DD' (값이 없으면 '-') */
export function formatShortDate(value) {
  if (!value) return '-';
  const [y, m, d] = value.split(' ')[0].split('-');
  if (!y || !m || !d) return value;
  return `${y.slice(2)}.${m}.${d}`;
}

/** 'YYYY-MM-DD HH:mm:ss' → 'YY.MM.DD HH:mm:ss' (값이 없으면 '-') */
export function formatShortDateTime(value) {
  if (!value) return '-';
  const [datePart, timePart] = value.split(' ');
  const date = formatShortDate(datePart);
  return timePart ? `${date} ${timePart}` : date;
}
