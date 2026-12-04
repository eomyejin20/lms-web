import { http } from '../httpClient';

/**
 * 역할(Role) 관리 API
 */
export const roleApi = {
  /** 전체 역할 목록 조회 */
  getRoles: () => http.get('/api/v1/roles'),

  /**
   * 회원 관리 검색 조건용 역할 목록 (MEMBER:VIEW — 학사 관리자도 사용 가능)
   * 최고 관리자 항목은 최고 관리자로 로그인한 경우에만 내려온다
   */
  getRoleOptions: () => http.get('/api/v1/roles/options'),

  /** 역할 단건 상세 조회 */
  getRoleById: (roleId) => http.get(`/api/v1/roles/${roleId}`),

  /** 신규 역할 등록 (기본 정보 + 선택적 actionIds) */
  createRole: (data) => http.post('/api/v1/roles', data),

  /** 역할 정보 및 권한 수정 */
  updateRole: (roleId, data) => http.put(`/api/v1/roles/${roleId}`, data),

  /** 역할 삭제 (소프트 딜리트) */
  deleteRole: (roleId) => http.del(`/api/v1/roles/${roleId}`),

  /** 특정 역할에 부여된 액션 ID 목록 조회 */
  getRoleActionIds: (roleId) => http.get(`/api/v1/roles/${roleId}/actions`),

  /** 역할별 액션 권한 매핑 수정 (단독) */
  updateRoleActions: (roleId, actionIds) =>
    http.put(`/api/v1/roles/${roleId}/actions`, { actionIds }),
};
