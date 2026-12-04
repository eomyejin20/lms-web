/** 시간표 화면에서 쓰는 날짜 계산·표시 도우미 */

// 표 머리 칸: 데이터가 없는 날에도 1~8교시 칸은 항상 그린다
// (서버 쿼리의 PERIOD_TIME과 같은 값. 시간이 바뀌면 둘 다 고쳐야 함)
export const PERIODS = [
  { periodNo: 1, time: '09:00~10:00' },
  { periodNo: 2, time: '10:00~11:00' },
  { periodNo: 3, time: '11:00~12:00' },
  { periodNo: 4, time: '13:00~14:00' },
  { periodNo: 5, time: '14:00~15:00' },
  { periodNo: 6, time: '15:00~16:00' },
  { periodNo: 7, time: '16:00~17:00' },
  { periodNo: 8, time: '17:00~18:00' },
];

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

// 숫자를 두 자리로: 5 → '05'
const pad = (number) => String(number).padStart(2, '0');

// Date → 'YYYY-MM-DD' (서버에 보낼 형식)
export const toYmd = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// 'YYYY-MM-DD' → 'YYYY.MM.DD (수)' (화면 표시 형식)
export const toDisplayDate = (ymd) => {
  const [year, month, day] = ymd.split('-').map(Number);
  const dayName = DAY_NAMES[new Date(year, month - 1, day).getDay()];
  return `${ymd.replaceAll('-', '.')} (${dayName})`;
};

// 기준 날짜가 속한 주의 월~금 5일 ('YYYY-MM-DD' 배열)
export const getWeekDates = (baseDate) => {
  const monday = new Date(baseDate);
  const day = monday.getDay(); // 0(일) ~ 6(토)
  monday.setDate(monday.getDate() - (day === 0 ? 6 : day - 1));

  return Array.from({ length: 5 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    return toYmd(date);
  });
};

// 과정 기간 'YYYY.MM.DD' → 'YYYY-MM-DD' (서버에 보낼 형식). 값이 없으면 null
export const fromDotDate = (value) => (value ? value.replaceAll('.', '-') : null);

// 시간표 목록에서 수업이 있는 날짜만 뽑아 순서대로 정렬 ('YYYY-MM-DD' 배열)
export const getLectureDates = (list) => [...new Set(list.map((item) => item.lectureDate))].sort();
