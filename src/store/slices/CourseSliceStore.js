import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { getMyCourses } from '../../api/courseApi';
import { authActions } from './AuthSliceStore';

// 마지막으로 고른 과정을 기억하는 키 (새로고침해도 같은 과정 유지)
const SELECTED_COURSE_KEY = 'lms.selectedCourseId';

const loadSelectedId = () => {
  try {
    const saved = Number(localStorage.getItem(SELECTED_COURSE_KEY));
    return Number.isFinite(saved) && saved > 0 ? saved : null;
  } catch {
    return null; // 저장소를 못 쓰는 환경이면 기억 없이 동작
  }
};

const saveSelectedId = (courseId) => {
  try {
    if (courseId) localStorage.setItem(SELECTED_COURSE_KEY, String(courseId));
    else localStorage.removeItem(SELECTED_COURSE_KEY);
  } catch {
    // 무시
  }
};

/**
 * 내 과정 목록 조회 (GET /api/v1/courses/my)
 * 로그인 후 회원 정보(auth.member)가 들어오면 MainLayout에서 한 번 부른다.
 */
export const fetchMyCourses = createAsyncThunk(
  'course/fetchMyCourses',
  async (_, { rejectWithValue }) => {
    try {
      return (await getMyCourses()) ?? [];
    } catch (e) {
      return rejectWithValue(e.message);
    }
  },
);

/**
 * 현재 과정 상태 (상단 과정 배너에서 고르고, 과정 단위 화면이 읽음)
 * - 강사·관리자: 배너 드롭다운으로 바꿀 수 있음
 * - 수강생: 수강 과정 중 첫 번째(가장 최근 시작) 과정 고정
 */
export const courseSlice = createSlice({
  name: 'course',
  initialState: {
    list: [],
    selectedId: loadSelectedId(),
    status: 'idle', // idle | loading | succeeded | failed
    error: null,
  },
  reducers: {
    selectCourse: (s, a) => {
      s.selectedId = a.payload;
      saveSelectedId(a.payload);
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchMyCourses.pending, (s) => {
      s.status = 'loading';
      s.error = null;
    });
    b.addCase(fetchMyCourses.fulfilled, (s, a) => {
      s.status = 'succeeded';
      s.list = a.payload;
      // 단일 과정이거나 기억한 과정이 목록에 없으면 첫 번째 과정으로 고정
      if (a.payload.length === 1 || !a.payload.some((course) => course.courseId === s.selectedId)) {
        s.selectedId = a.payload[0]?.courseId ?? null;
        saveSelectedId(s.selectedId);
      }
    });
    b.addCase(fetchMyCourses.rejected, (s, a) => {
      s.status = 'failed';
      s.list = [];
      s.error = a.payload ?? a.error.message;
    });
    // 로그아웃·토큰 폐기 시 과정 정보도 비움
    b.addCase(authActions.reset, (s) => {
      s.list = [];
      s.selectedId = null;
      s.status = 'idle';
      s.error = null;
      saveSelectedId(null);
    });
  },
});

export const courseActions = courseSlice.actions;

/** 지금 고른 과정 (없으면 null) */
export const selectCurrentCourse = (state) =>
  state.course.list.find((course) => course.courseId === state.course.selectedId) ?? null;
