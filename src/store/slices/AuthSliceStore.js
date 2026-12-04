import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { login, logout as logoutApi, refresh, getMyInfo } from '../../api/AuthApi';
import { tokenStore } from '../../api/httpClient';

// 백엔드 ErrorCode.LOGIN_FAILED 메시지와 동일 (서버 메시지가 없을 때의 대비용)
const DEFAULT_LOGIN_ERROR = '아이디 또는 비밀번호가 잘못되었습니다.';

/** ApiError → rejectWithValue payload (createAsyncThunk 기본 error는 status/code가 사라지므로) */
const toRejectPayload = (e) => ({ status: e.status ?? 0, code: e.data?.code, message: e.message });

/**
 * 내 정보 조회 (GET /api/v1/members/me) → state.member
 * 로그인 성공·세션 복구 직후에 호출한다.
 * - 토큰 만료/폐기 401은 httpClient가 재발급 또는 로그아웃 처리한다.
 * - 그 밖의 실패(네트워크·500 등)는 로그인 상태를 유지하고 member만 null로 둔다.
 */
export const fetchMe = createAsyncThunk('auth/fetchMe', async (_, { rejectWithValue }) => {
  try {
    const responseJson = await getMyInfo();
    return responseJson?.data ?? null;
  } catch (e) {
    return rejectWithValue(toRejectPayload(e));
  }
});

/**
 * 로그인 (POST /api/v1/auth/login)
 * 응답 data: { accessToken, expiresIn } — 리프레시 토큰은 HttpOnly 쿠키로 따로 온다.
 * 성공: 액세스 토큰을 tokenStore(localStorage)에 저장하고, 회원 정보(fetchMe)까지 받은 뒤 로그인 완료 처리.
 * 실패: 잠긴 계정이면 401 ACCOUNT_LOCKED, 그 외(없는 아이디·비밀번호 불일치 등)는 401 LOGIN_FAILED로 온다.
 */
export const fetchLogin = createAsyncThunk(
  'auth/login',
  async (credentials, { dispatch, rejectWithValue }) => {
    let responseJson;
    try {
      responseJson = await login(credentials);
    } catch (e) {
      return rejectWithValue(toRejectPayload(e));
    }
    const token = responseJson?.data?.accessToken;
    if (!token) {
      return rejectWithValue({ status: 0, message: '로그인 응답에 토큰이 없습니다.' });
    }
    tokenStore.set(token);

    // 로그인 응답에는 회원 정보가 없으므로 /members/me 로 받아온다 (화면 이동 전에 member를 채우기 위해 await)
    await dispatch(fetchMe());
    return null;
  },
);

/**
 * 저장된 토큰이 아직 쓸 수 있는지 확인 (서버 호출 없이 JWT의 exp만 검사).
 * - 토큰 없음 → false
 * - exp가 지났음 → 토큰을 지우고 false
 * - JWT 형식이 아니거나 exp가 없으면 판단할 수 없으므로 true (서버가 401로 최종 판단)
 */
function hasValidToken() {
  const token = tokenStore.get();
  if (!token) return false;

  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(base64));
    if (exp && exp * 1000 <= Date.now()) {
      tokenStore.clear(); // 만료된 토큰은 정리
      return false;
    }
  } catch {
    // 디코딩 실패 → 위 설명대로 유효한 것으로 간주
  }
  return true;
}

/**
 * 세션 복구 (앱 시작 시 main.jsx에서 1회 dispatch)
 * - 유효한 액세스 토큰이 있으면: 재발급 없이 회원 정보만 조회
 * - 없거나 만료됐으면: 리프레시 쿠키(7일)로 재발급 후 회원 정보 조회
 */
export const restoreSession = createAsyncThunk(
  'auth/restoreSession',
  async (_, { getState, dispatch, rejectWithValue }) => {
    if (!getState().auth.isAuthenticated) {
      try {
        await refresh(); // 성공 시 새 토큰은 refresh 내부에서 tokenStore에 저장
      } catch (e) {
        // 401 REFRESH_TOKEN_INVALID(쿠키 없음/만료/폐기) 또는 REFRESH_TOKEN_REUSED → 비로그인 상태
        return rejectWithValue(toRejectPayload(e));
      }
    }
    const result = await dispatch(fetchMe());
    // 저장된 토큰이 변조·폐기돼 401이면 httpClient가 이미 authFailed(로그아웃)를 처리했다.
    // 여기서 fulfilled로 끝나면 isAuthenticated=true로 다시 덮어쓰므로 reject한다.
    if (fetchMe.rejected.match(result) && result.payload?.status === 401) {
      return rejectWithValue(result.payload);
    }
    return null;
  },
);

const hasTokenOnStart = hasValidToken();

export const authSlice = createSlice({
  name: 'auth',
  initialState: {
    // 새로고침해도 유효한 토큰이 남아 있으면 로그인 상태로 간주 (member는 restoreSession → fetchMe가 채움)
    isAuthenticated: hasTokenOnStart,
    // 로그인 여부 판단이 끝났는지. false인 동안(세션 복구 중) RequireAuth는 리다이렉트하지 않는다
    initialized: hasTokenOnStart,
    member: null,
    status: 'idle', // idle | loading | succeeded | failed
    error: null,
    // 서버 ErrorCode (예: 'LOGIN_FAILED'). 네트워크 오류 등 서버 응답이 없으면 null
    errorCode: null,
  },
  reducers: {
    clearError: (s) => {
      s.error = null;
      s.errorCode = null;
    },
    reset: (s) => {
      s.isAuthenticated = false;
      s.initialized = true;
      s.member = null;
      s.status = 'idle';
      s.error = null;
      s.errorCode = null;
    },
    /**
     * 사용 중 인증이 끊김 (httpClient → store.js에서 dispatch)
     * - reset과 같지만, 계정 잠금(ACCOUNT_LOCKED)이면 로그인 화면에 안내하도록 error/errorCode를 남긴다.
     *   (토큰 만료·폐기 등 그 밖의 사유는 안내 없이 로그인 화면으로)
     */
    authFailed: (s, a) => {
      s.isAuthenticated = false;
      s.initialized = true;
      s.member = null;
      s.status = 'idle';
      const reason = a.payload;
      const locked = reason?.code === 'ACCOUNT_LOCKED';
      s.error = locked ? reason.message : null;
      s.errorCode = locked ? reason.code : null;
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchLogin.pending, (s) => {
      s.status = 'loading';
      s.error = null;
      s.errorCode = null;
    });
    b.addCase(fetchLogin.fulfilled, (s) => {
      s.status = 'succeeded';
      s.isAuthenticated = true;
      s.initialized = true;
    });
    b.addCase(fetchMe.fulfilled, (s, a) => {
      s.member = a.payload;
    });
    b.addCase(fetchMe.rejected, (s) => {
      s.member = null;
    });
    b.addCase(restoreSession.fulfilled, (s) => {
      s.isAuthenticated = true;
      s.initialized = true;
    });
    b.addCase(restoreSession.rejected, (s) => {
      s.isAuthenticated = false;
      s.initialized = true;
    });
    b.addCase(fetchLogin.rejected, (s, a) => {
      s.status = 'failed';
      s.isAuthenticated = false;
      s.initialized = true;
      // 401 LOGIN_FAILED는 서버 메시지 사용, 그 외(네트워크 0·500 등)도 서버/클라이언트 메시지 사용
      s.error = a.payload?.message ?? a.error.message ?? DEFAULT_LOGIN_ERROR;
      s.errorCode = a.payload?.code ?? null;
    });
  },
});

export const authActions = authSlice.actions;

/**
 * 로그아웃 (POST /api/v1/auth/logout): 리프레시 쿠키로 현재 기기 세션 폐기 후 토큰 삭제 + 상태 초기화
 * 서버는 쿠키가 없거나 이미 폐기돼도 200이지만, 네트워크 오류 등으로 실패해도 화면에서는 로그아웃 처리한다.
 * 사용: Sidebar 로그아웃 버튼에서 dispatch(logout())
 */
export const logout = () => async (dispatch) => {
  try {
    await logoutApi();
  } catch {
    // 네트워크 오류 등 — 무시하고 클라이언트 상태만 정리
  }
  tokenStore.clear();
  dispatch(authActions.reset());
};
