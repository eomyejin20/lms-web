/**
 * 회원 관리 화면 공통 상수·변환 함수
 */

/**
 * 역할 목록 (ROLE 테이블 ID 기준)
 * 역할 조회 API(/api/v1/roles)는 최고 관리자 전용이라 학사 관리자도 쓸 수 있도록 상수로 둔다.
 * ROLE 테이블에 역할이 추가·변경되면 여기도 맞춰야 한다.
 */
export const ROLE_OPTIONS = [
  { id: 4, code: 'ROLE_STUDENT', name: '수강생' },
  { id: 3, code: 'ROLE_TUTOR', name: '강사' },
  { id: 5, code: 'ROLE_NO_EXAM_TUTOR', name: '보조 강사(시험제외)' },
  { id: 2, code: 'ROLE_ADMIN', name: '학사 관리자' },
  { id: 1, code: 'ROLE_SUPER', name: '최고 관리자' },
];

/** 부여할 수 있는 역할 — 최고 관리자(ROLE_SUPER)는 시스템에 단 1명만 존재하므로 신규 부여·변경 불가 */
export const getAssignableRoles = () =>
  ROLE_OPTIONS.filter((role) => role.code !== 'ROLE_SUPER');

/** 페이지당 항목 개수 선택지 */
export const PAGE_SIZE_OPTIONS = [10, 20, 50];

/** 'yyyy-MM-dd' 또는 'yyyy-MM-dd HH:mm:ss' → 'yyyy.MM.dd' (없으면 '-') */
export const toDotDate = (value) => (value ? value.slice(0, 10).replaceAll('-', '.') : '-');

/** 'yyyy-MM-dd HH:mm:ss' → 'yyyy-MM-dd' (없으면 '-') */
export const toDashDate = (value) => (value ? value.slice(0, 10) : '-');

/** 비밀번호 5회 실패 잠금 기준 (서버 LoginUserDetailsService 와 동일) */
export const LOCK_FAIL_COUNT = 5;

/**
 * 이름 앞뒤의 공백·보이지 않는 문자 (서버 MemberModifyVO 등의 이름 @Pattern과 같은 문자 집합)
 * JS trim()이 지우지 못하는 U+3164(한글 채움 문자), U+200B(폭 없는 공백) 등도 포함한다.
 */
const NAME_EDGE_INVISIBLE =
  /^[\s\p{Z}\p{Cc}\p{Cf}ᅟᅠㅤﾠ⠀]+|[\s\p{Z}\p{Cc}\p{Cf}ᅟᅠㅤﾠ⠀]+$/gu;

/** 이름 정리 — 앞뒤의 공백·보이지 않는 문자를 제거한다. 결과가 빈 문자열이면 미입력으로 본다. */
export const normalizeMemberName = (value) => (value ?? '').replace(NAME_EDGE_INVISIBLE, '');
