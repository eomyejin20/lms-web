import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { roleApi } from '../../api/role/roleApi';
import { permissionApi } from '../../api/role/permissionApi';

/**
 * fetchApi가 throw하는 에러에서 status / code / message만 추출해
 * Redux 상태에 안전하게 저장할 수 있는 일반 객체로 변환합니다.
 */
const normalizeError = (err) => ({
  status: err?.status,
  code: err?.data?.code,
  message: err?.message,
});

/** 페이지 진입 시 3종 서버 데이터(역할 목록 + 전체 액션 + 메뉴 트리) 병렬 조회 */
export const fetchRoleManageData = createAsyncThunk(
  'role/fetchRoleManageData',
  async (_, { rejectWithValue }) => {
    try {
      const [rolesRes, actionsRes, menuTreeRes] = await Promise.all([
        roleApi.getRoles(),
        permissionApi.getAllActions(),
        permissionApi.getMenuActionTree(),
      ]);
      return {
        roles: rolesRes?.data || [],
        allActions: actionsRes?.data || [],
        menuTree: menuTreeRes?.data || [],
      };
    } catch (err) {
      return rejectWithValue(normalizeError(err));
    }
  }
);

/** 신규 역할 등록 */
export const createRole = createAsyncThunk(
  'role/createRole',
  async (payload, { rejectWithValue }) => {
    try {
      const res = await roleApi.createRole(payload);
      return res?.data;
    } catch (err) {
      return rejectWithValue(normalizeError(err));
    }
  }
);

/** 역할 기본 정보 및 권한 수정 */
export const updateRole = createAsyncThunk(
  'role/updateRole',
  async ({ roleId, payload }, { rejectWithValue }) => {
    try {
      const res = await roleApi.updateRole(roleId, payload);
      return res?.data;
    } catch (err) {
      return rejectWithValue(normalizeError(err));
    }
  }
);

/** 역할 삭제 */
export const deleteRole = createAsyncThunk(
  'role/deleteRole',
  async (roleId, { rejectWithValue }) => {
    try {
      await roleApi.deleteRole(roleId);
      return roleId;
    } catch (err) {
      return rejectWithValue(normalizeError(err));
    }
  }
);

/** 역할별 액션 권한 매핑 단독 저장 */
export const updateRoleActions = createAsyncThunk(
  'role/updateRoleActions',
  async ({ roleId, actionIds }, { rejectWithValue }) => {
    try {
      await roleApi.updateRoleActions(roleId, actionIds);
      return { roleId, actionIds };
    } catch (err) {
      return rejectWithValue(normalizeError(err));
    }
  }
);

const roleSlice = createSlice({
  name: 'role',
  initialState: {
    roles: [],
    allActions: [],
    menuTree: [],
    loading: true,
    saving: false,
    error: null,
  },
  reducers: {
    /** 에러 배너 닫기 등 동기 상태 초기화 */
    clearRoleError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // 1) 전체 데이터 조회 생명주기 (pending -> fulfilled / rejected)
    builder
      .addCase(fetchRoleManageData.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchRoleManageData.fulfilled, (state, action) => {
        state.loading = false;
        state.roles = action.payload.roles;
        state.allActions = action.payload.allActions;
        state.menuTree = action.payload.menuTree;
      })
      .addCase(fetchRoleManageData.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    // 2) 생성/수정/삭제/권한저장 공통 처리:
    //    성공 후 목록을 직접 고치지 않고 컴포넌트가 fetchRoleManageData()를 다시 호출해 서버와 동기화
    [createRole, updateRole, deleteRole, updateRoleActions].forEach((thunk) => {
      builder
        .addCase(thunk.pending, (state) => {
          state.saving = true;
          state.error = null;
        })
        .addCase(thunk.fulfilled, (state) => {
          state.saving = false;
        })
        .addCase(thunk.rejected, (state, action) => {
          state.saving = false;
          state.error = action.payload;
        });
    });
  },
});

export const { clearRoleError } = roleSlice.actions;
export default roleSlice.reducer;
