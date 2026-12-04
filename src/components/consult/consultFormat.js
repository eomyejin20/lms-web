export const EMPTY = '-';

// 서버 시각이 ISO 8601(2026-11-11T10:20:00+09:00)이라 앞 19자리만 잘라서 표시
export const formatDateTime = (iso) => (iso ? iso.slice(0, 19).replace('T', ' ') : '');

export const orEmpty = (value) =>
  value == null || String(value).trim() === '' ? EMPTY : String(value);

export const isBlank = (value) => !value || !value.trim();

// 이름 복호화에 실패하면 서버가 null을 준다.
export const studentName = (student) => student.memberName || '(이름 없음)';
