import { configureStore } from '@reduxjs/toolkit';
import sampleReducer from './slices/sampleSlice';
import roleReducer from './slices/roleSlice';
import { authSlice, authActions } from './slices/AuthSliceStore';
import { courseSlice } from './slices/CourseSliceStore';
import { setAuthFailureHandler } from '../api/httpClient';

/**
 * Redux 전역 스토어 설정
 * - 새 도메인 개발 시 slices/ 하위에 슬라이스를 추가하고 이곳 reducer 객체에 등록합니다.
 */
export const store = configureStore({
  reducer: {
    sample: sampleReducer,
    role: roleReducer,
    auth: authSlice.reducer,
    course: courseSlice.reducer,
  },
});

// 재발급 실패·토큰 폐기·계정 잠금 시 httpClient가 호출 → 로그인 상태 초기화 (RequireAuth가 /login으로 보냄)
// 계정 잠금(ACCOUNT_LOCKED)이면 로그인 화면에 잠금 안내를 띄우도록 사유를 함께 넘긴다
setAuthFailureHandler((reason) => store.dispatch(authActions.authFailed(reason)));
