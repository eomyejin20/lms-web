import { http } from './httpClient';

// 회원(내 정보) API

// 비밀번호 재인증 — 내 정보 수정 진입 전 본인 확인 (Bearer 토큰 필요)
// 요청 필드: { pwd }. 불일치 시 400 PASSWORD_MISMATCH ("비밀번호가 일치하지 않습니다.")
// 5회 이상 틀리면 계정이 잠기고 401 ACCOUNT_LOCKED → httpClient가 로그인 화면으로 보낸다
export const verifyPassword = (pwd) => http.post('/api/v1/auth/verify-password', { pwd });

// 내 정보 수정 — 요청 필드: { memberName(필수, 30자), birthDt(yyyy-MM-dd 또는 null), githubUrl(250자) }
// 응답 data: 수정된 MemberVO
export const updateMyInfo = (body) => http.put('/api/v1/members/me', body);

// 내 비밀번호 변경 — 요청 필드: { currentPwd, newPwd, newPwdConfirm }
// 서버가 currentPwd로 본인 확인 (불일치 400 PASSWORD_MISMATCH, 5회 이상 틀리면 401 ACCOUNT_LOCKED)
export const updateMyPassword = ({ currentPwd, newPwd, newPwdConfirm }) =>
  http.put('/api/v1/members/me/password', { currentPwd, newPwd, newPwdConfirm });

// ---------- 회원 관리 (관리자) ----------

// 성공 응답이 공통 형식 { status, success, data, ... }이라 data만 꺼낸다.
const unwrap = (response) => response?.data ?? null;

// 회원 목록 (MEMBER:VIEW) — params: { roleCode?, courseId? }
// 응답 data: { memberCount, memberList: MemberVO[] } — MemberVO.courseNames: "과정명 N기, ..."
// 이름은 서버에 암호화 저장되어 서버 검색이 안 되므로 이름 검색은 화면에서 한다
export const getMembers = ({ roleCode, courseId } = {}) => {
  const params = {};
  if (roleCode) params.roleCode = roleCode;
  if (courseId) params.courseId = courseId;
  return http.get('/api/v1/members', { params }).then(unwrap);
};

// 회원 등록 (MEMBER:CREATE) — 요청 필드: { roleId, loginId, pwd, memberName }
// 아이디 중복 409 USER_ID_DUPLICATED, 최고 관리자 역할은 최고 관리자만 부여 가능(403)
export const createMember = (body) => http.post('/api/v1/members', body).then(unwrap);

// 회원 정보·상태 수정 (MEMBER:EDIT)
// 요청 필드: { memberName, githubUrl, birthDt(yyyy-MM-dd|null), roleId, accountLockYn('Y'|'N') }
export const updateMember = (memberId, body) =>
  http.put(`/api/v1/members/${memberId}`, body).then(unwrap);

// 임시 비밀번호 발급 (MEMBER:RESET_PWD) — 응답 data: { memberId, loginId, tempPwd } (한 번만 확인 가능)
export const resetMemberPassword = (memberId) =>
  http.post(`/api/v1/members/${memberId}/password/reset`).then(unwrap);

// 회원 삭제 (MEMBER:DELETE, 논리 삭제) — 본인 삭제 불가
export const deleteMember = (memberId) => http.del(`/api/v1/members/${memberId}`);
