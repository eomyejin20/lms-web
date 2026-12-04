import { http, refreshAccessToken } from './httpClient';

// 인증 API (백엔드 Auth API 문서 기준)
const BASE_PATH = '/api/v1/auth';

// 로그인 — 요청 필드: { loginId, password }
// 로그인 전이라 JWT 헤더는 붙이지 않는다 (auth: false)
export const login = ({ id, pwd }) =>
  http.post(`${BASE_PATH}/login`, { loginId: id, password: pwd }, { auth: false });

// 로그아웃 — 리프레시 쿠키로 현재 기기 세션만 폐기 (Bearer 불필요, 항상 200)
// auth: false → 액세스 토큰이 만료돼 있어도 401 재발급 처리를 타지 않는다
export const logout = () => http.post(`${BASE_PATH}/logout`, null, { auth: false });

// 액세스 토큰 재발급 — 리프레시 쿠키 사용. 성공 시 새 토큰을 저장하고 반환
// (401 자동 재발급과 같은 함수라 동시 호출돼도 /refresh는 한 번만 나간다)
export const refresh = () => refreshAccessToken();

// 내 정보 조회 — Bearer 토큰 필요. 응답 data: MemberVO
// (id, loginId, memberName, birthDt, githubUrl, roleId, roleCode, roleName, lastLoginDt 등. pwd/salt 제외)
export const getMyInfo = () => http.get('/api/v1/members/me');
