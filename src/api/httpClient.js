/**
 * 공통 fetch wrapper (hello-react/src/api 패턴을 리팩터링한 버전)
 *
 * 도메인 API 모듈은 fetch를 직접 쓰지 않고 이 http 객체만 사용합니다.
 * 공통사(base URL, JWT 주입, ok 체크, json 파싱, 에러 처리)는 여기 한 곳에만 둡니다.
 */

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';

/** 액세스 토큰 localStorage 키 — 저장 위치/키 변경 시 이 상수만 수정 */
const TOKEN_KEY = '_jwt_';

/**
 * 정규화된 API 에러를 만드는 함수 (status와 서버 메시지를 함께 보존).
 * 일반 Error 객체에 status/data 프로퍼티만 추가해서 돌려줍니다.
 */
function createApiError(status, message, data) {
  const error = new Error(message || '잘못된 요청입니다.');
  error.status = status; // 예: 401, 404, 500 (네트워크 오류는 0)
  error.data = data; // 서버가 내려준 에러 본문(있으면)
  return error;
}

/**
 * 이 탭이 마지막으로 저장한(또는 시작 시 읽은) 토큰 — 변조 감지용 원본.
 * localStorage 값이 이것과 달라지면 개발자도구 수정·다른 탭 재발급 중 하나이므로 서버로 확인한다.
 * 시작 시 읽은 값은 restoreSession → fetchMe 가 서버에서 검증한다.
 */
let issuedToken = localStorage.getItem(TOKEN_KEY);

/**
 * 토큰의 회원 ID(memberId 클레임). 서명 검증 없이 payload만 읽는다 (계정 비교용, 판단은 서버가 한다).
 * 토큰이 없거나 형식이 다르면 null
 */
function getTokenMemberId(token) {
  if (!token) return null;
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64)).memberId ?? null;
  } catch {
    return null;
  }
}

/**
 * 이 탭이 로그인한 회원 ID.
 * 토큰(localStorage)과 리프레시 쿠키는 브라우저 전체가 같이 쓰므로, 다른 탭에서 다른 계정으로 로그인하면 덮어써진다.
 * 그때 이 값과 저장된 토큰의 회원 ID가 달라진다 → 브라우저당 한 계정 정책에 따라 이 탭을 새 계정으로 다시 불러온다.
 */
let issuedMemberId = getTokenMemberId(issuedToken);

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => {
    issuedToken = token;
    issuedMemberId = getTokenMemberId(token);
    localStorage.setItem(TOKEN_KEY, token);
  },
  clear: () => {
    issuedToken = null;
    issuedMemberId = null;
    localStorage.removeItem(TOKEN_KEY);
  },
};

/** 다른 탭에서 다른 계정으로 로그인해 저장된 토큰의 주인이 바뀌었는지 */
function isAccountSwitched(token = tokenStore.get()) {
  if (issuedMemberId == null) return false;
  const storedMemberId = getTokenMemberId(token);
  return storedMemberId != null && storedMemberId !== issuedMemberId;
}

/** 계정 전환 처리 중인지 (안내·새로고침을 한 번만 하기 위해) */
let switching = false;

/**
 * 계정이 바뀌었으면 이 탭을 새 계정으로 다시 불러온다.
 * - 저장된 토큰·쿠키는 새로 로그인한 계정의 것이므로 지우거나 /logout 하지 않는다 (그 계정 세션이 끊김)
 * - 이 탭의 화면(state)은 이전 계정 기준이라 첫 화면으로 다시 불러온다
 * @returns {boolean} 바뀌었으면 true (호출한 쪽은 요청을 보내지 않는다)
 */
export function handleAccountSwitch() {
  if (!isAccountSwitched()) return false;
  if (!switching) {
    switching = true;
    window.alert('다른 계정으로 로그인되어 화면을 다시 불러옵니다.');
    window.location.replace('/');
  }
  return true;
}

const REFRESH_PATH = '/api/v1/auth/refresh';
const LOGOUT_PATH = '/api/v1/auth/logout';
/** 토큰 검증용 조회 API (Bearer 필요, 가벼운 단건 조회) */
const VERIFY_PATH = '/api/v1/members/me';

/** 액세스 토큰 재발급 후 원래 요청을 재시도하는 401 code (백엔드 ErrorCode) */
const RETRY_AFTER_REFRESH_CODES = new Set(['TOKEN_EXPIRED', 'TOKEN_IP_MISMATCH']);
/** 재발급해도 소용없어 바로 로그인 화면으로 보내는 401 code
 *  (ACCOUNT_LOCKED: 로그인 상태에서 비밀번호 재인증 5회 실패로 잠김. 로그인 API는 auth:false라 해당 없음) */
const FORCE_LOGOUT_CODES = new Set([
  'TOKEN_INVALID',
  'TOKEN_REVOKED',
  'UNAUTHORIZED',
  'ACCOUNT_LOCKED',
]);

/**
 * 인증이 끊겼을 때(재발급 실패, 토큰 폐기 등) 호출할 콜백.
 * httpClient가 store를 직접 import하면 순환 참조가 생기므로 store.js에서 등록한다.
 */
let onAuthFailure = () => {};
export const setAuthFailureHandler = (handler) => {
  onAuthFailure = handler;
};

/**
 * @param {{ code?: string, message?: string }} [reason] 로그인 화면에 안내할 사유 (예: ACCOUNT_LOCKED)
 */
async function handleAuthFailure(reason) {
  // 그사이 다른 계정이 로그인했으면 토큰·쿠키는 그 계정 것 → 지우지 않고 새 계정으로 다시 불러온다
  if (handleAccountSwitch()) return;
  tokenStore.clear();
  // 리프레시 쿠키(HttpOnly, Path=/api/v1/auth)는 JS로 지울 수 없고 일반 API 요청에는 실리지 않으므로
  // /logout 으로 서버 세션 폐기 + 쿠키 삭제를 요청한다. 끝난 뒤 상태를 초기화해야 F5 시 세션이 복구되지 않는다.
  await revokeServerSession();
  onAuthFailure(reason);
}

/** 진행 중인 로그아웃 요청. 동시에 여러 요청이 401을 받아도 /logout은 한 번만 보낸다. */
let logoutPromise = null;

/** 현재 기기의 리프레시 세션 폐기 (서버는 쿠키가 없거나 이미 폐기돼도 200). 실패해도 무시한다. */
function revokeServerSession() {
  if (!logoutPromise) {
    logoutPromise = request(LOGOUT_PATH, { method: 'POST', auth: false })
      .catch(() => {})
      .finally(() => {
        logoutPromise = null;
      });
  }
  return logoutPromise;
}

/** 진행 중인 토큰 검증. 화면 이동·storage 이벤트가 겹쳐도 검증 요청은 한 번만 보낸다. */
let verifyPromise = null;

/** 토큰이 그대로여도 서버에 다시 확인하는 간격 (역할 변경·잠금 등으로 서버에서 폐기됐는지) */
const SERVER_CHECK_INTERVAL_MS = 30 * 1000;
/** 서버가 마지막으로 이 탭의 토큰을 받아준 시각 (인증 요청이 성공할 때마다 갱신) */
let lastServerCheckAt = 0;

/**
 * 저장된 액세스 토큰을 쓸 수 있는지 확인 (RequireAuth가 화면 이동·탭 복귀 시 호출).
 * - 다른 계정 토큰으로 바뀌었으면 → 이 탭을 새 계정으로 다시 불러옴 (브라우저당 한 계정)
 * - 토큰이 사라졌으면 → 강제 로그아웃
 * - localStorage 값이 이 탭의 원본(issuedToken)과 같으면
 *     · 마지막 서버 확인 후 30초가 안 지났으면 통과
 *     · 지났으면 서버로 확인 → 서버에서 폐기(역할 변경 등)됐으면 401 TOKEN_REVOKED → 강제 로그아웃
 *       (초기 API 호출이 없는 메뉴도 다음 요청을 기다리지 않고 로그아웃되도록)
 * - 값이 다르면(개발자도구 변조 또는 같은 계정의 다른 탭 재발급) → 서버로 검증
 *     · 401 TOKEN_INVALID 등 → request 내부에서 강제 로그아웃 처리됨
 *     · 성공 → 다른 탭이 재발급한 정상 토큰이므로 원본으로 채택
 * 네트워크 오류 등은 판단을 미루고 다음 API 호출에 맡긴다.
 */
export function verifyStoredToken() {
  const current = tokenStore.get();
  if (handleAccountSwitch()) return Promise.resolve();
  if (current && current === issuedToken && Date.now() - lastServerCheckAt < SERVER_CHECK_INTERVAL_MS) {
    return Promise.resolve();
  }

  if (!verifyPromise) {
    verifyPromise = (async () => {
      if (!current) {
        await handleAuthFailure();
        return;
      }
      try {
        await request(VERIFY_PATH, { method: 'GET' });
        // 검증 중 TOKEN_EXPIRED → 재발급됐을 수 있으므로 최신 값을 원본으로 삼는다
        issuedToken = tokenStore.get();
        lastServerCheckAt = Date.now();
      } catch {
        // 401은 request가 이미 처리, 그 밖의 오류는 무시
      }
    })().finally(() => {
      verifyPromise = null;
    });
  }
  return verifyPromise;
}

/** 진행 중인 재발급 요청. 동시에 여러 요청이 401을 받아도 /refresh는 한 번만 보낸다. */
let refreshPromise = null;

/**
 * 리프레시 쿠키로 액세스 토큰 재발급 (POST /api/v1/auth/refresh).
 * 성공하면 새 토큰을 저장하고 반환, 실패하면 ApiError를 던진다.
 * (실패 시 인증 끊김 처리는 호출한 쪽이 결정한다)
 */
export function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = request(REFRESH_PATH, { method: 'POST', auth: false })
      .then((responseJson) => {
        const token = responseJson?.data?.accessToken;
        if (!token) throw createApiError(0, '재발급 응답에 토큰이 없습니다.', responseJson);
        // 리프레시 쿠키는 브라우저 공용 → 다른 탭에서 로그인한 계정 토큰이 올 수 있다.
        // 그 경우 저장만 하고(브라우저의 현재 계정) 이 탭은 새 계정으로 다시 불러온다.
        if (isAccountSwitched(token)) {
          localStorage.setItem(TOKEN_KEY, token);
          handleAccountSwitch();
          throw createApiError(401, '다른 계정으로 로그인되었습니다.', { code: 'ACCOUNT_SWITCHED' });
        }
        tokenStore.set(token);
        return token;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

/** 쿼리 파라미터 객체를 ?a=1&b=2 형태로 조립 (null/undefined는 생략) */
function buildQuery(params) {
  if (!params) return '';
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value != null) search.append(key, value);
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}

/**
 * 모든 요청의 단일 진입점.
 * @param {string} path            '/api/sample' 처럼 BASE_URL 뒤에 붙는 경로
 * @param {object} options
 * @param {string} options.method  GET/POST/PUT/PATCH/DELETE
 * @param {object} options.body    JSON 직렬화할 객체 (FormData면 그대로 전송)
 * @param {object} options.params  쿼리스트링으로 변환할 객체
 * @param {object} options.headers 추가 헤더
 * @param {boolean} options.auth   JWT Authorization 헤더 주입 여부 (기본 true)
 *                                 true인 요청만 401 시 재발급/재시도/로그아웃 처리를 한다.
 * @param {boolean} options._retried 내부용: 재발급 후 재시도한 요청인지 (무한 재시도 방지)
 */
async function request(path, options = {}) {
  const { method = 'GET', body, params, headers, auth = true, _retried = false } = options;
  const isFormData = body instanceof FormData;

  // FormData는 Content-Type을 브라우저가 boundary와 함께 자동 설정하므로 지정하지 않음
  const finalHeaders = {
    ...(isFormData ? {} : body != null && { 'Content-Type': 'application/json' }),
    ...headers,
  };

  let sentToken = null;
  if (auth) {
    // 다른 계정 토큰으로 바뀌었으면 그 계정 권한으로 요청하지 않는다 (이 탭은 새 계정으로 다시 불러옴)
    if (handleAccountSwitch()) {
      throw createApiError(401, '다른 계정으로 로그인되었습니다.', { code: 'ACCOUNT_SWITCHED' });
    }
    sentToken = tokenStore.get();
    // 백엔드 ValidateJwtAuthenticationFilter는 'Bearer ' 접두어가 있어야 토큰으로 인정한다
    if (sentToken) finalHeaders.Authorization = `Bearer ${sentToken}`;
  }

  let fetchResult;
  try {
    fetchResult = await fetch(`${BASE_URL}${path}${buildQuery(params)}`, {
      method,
      headers: finalHeaders,
      body: isFormData ? body : body != null ? JSON.stringify(body) : undefined,
      // 리프레시 토큰(HttpOnly 쿠키)을 받고 보내기 위해 필요 (백엔드 CORS allowCredentials=true)
      credentials: 'include',
    });
  } catch (networkError) {
    // 네트워크 단절·CORS 등 fetch 자체 실패
    throw createApiError(0, '네트워크 오류가 발생했습니다.', networkError);
  }

  if (!fetchResult.ok) {
    const errData = await fetchResult.json().catch(() => null);
    const error = createApiError(fetchResult.status, errData?.message, errData);

    if (auth && fetchResult.status === 401) {
      const code = errData?.code;

      // 만료/IP 변경 → 재발급 후 원래 요청을 한 번만 재시도
      if (RETRY_AFTER_REFRESH_CODES.has(code) && !_retried) {
        try {
          await refreshAccessToken();
        } catch {
          // 리프레시 토큰도 만료/폐기(REFRESH_TOKEN_INVALID·REUSED) → 로그인 화면으로
          await handleAuthFailure();
          throw error;
        }
        return request(path, { ...options, _retried: true });
      }

      // 폐기된 토큰, 재시도 후에도 401 등 → 로그인 화면으로
      if (FORCE_LOGOUT_CODES.has(code) || RETRY_AFTER_REFRESH_CODES.has(code)) {
        await handleAuthFailure({ code, message: error.message });
      }
    }

    throw error;
  }

  // 서버가 이 탭의 토큰을 받아줬으므로 화면 이동 시 서버 확인을 30초 동안 생략한다
  if (sentToken && sentToken === issuedToken) lastServerCheckAt = Date.now();

  // 204 No Content 또는 빈 바디 대응
  if (fetchResult.status === 204) return null;
  const text = await fetchResult.text();
  // 공통 응답 ApiResponse({ status, success, code, message, data, ... })를 그대로 반환한다.
  //   실제 데이터는 호출하는 쪽에서 .data로 꺼낸다 (여기서 벗기면 기존 도메인 API가 깨짐)
  return text ? JSON.parse(text) : null;
}

/** 도메인 API 모듈이 사용할 편의 메서드 */
export const http = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  del: (path, options) => request(path, { ...options, method: 'DELETE' }),
};
