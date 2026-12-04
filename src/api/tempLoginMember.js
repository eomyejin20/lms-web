// 로그인 기능이 붙기 전까지 쓰는 임시 회원 ID.
// frontend/.env.local에 VITE_TEMP_MEMBER_ID=회원ID를 넣으면 X-Member-Id 헤더로 보낸다.
// TODO(auth): 로그인 완성 후 이 파일과 tempLoginHeaders() 호출을 지우기
const TEMP_MEMBER_ID = import.meta.env.VITE_TEMP_MEMBER_ID;

export const tempLoginHeaders = () => (TEMP_MEMBER_ID ? { 'X-Member-Id': TEMP_MEMBER_ID } : {});
