import { createSlice } from '@reduxjs/toolkit';

/**
 * 샘플 Redux Toolkit Slice (도메인별 상태 관리 시 복사하여 사용할 템플릿)
 */
const sampleSlice = createSlice({
  name: 'sample',
  initialState: {
    message: 'Hello from Redux Store!',
    count: 0,
  },
  reducers: {
    increment: (state) => {
      state.count += 1;
    },
    reset: (state) => {
      state.count = 0;
    },
  },
});

export const { increment, reset } = sampleSlice.actions;
export default sampleSlice.reducer;
