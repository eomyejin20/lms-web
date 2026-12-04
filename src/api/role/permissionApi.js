import { http } from '../httpClient';

/**
 * 권한(Permission) 및 액션 메타데이터 API
 */
export const permissionApi = {
  /** 전체 액션 목록 조회 (도메인 리소스 독립 뷰용) */
  getAllActions: () => http.get('/api/v1/permissions/actions'),

  /** 메뉴 및 액션 계층 트리 조회 */
  getMenuActionTree: () => http.get('/api/v1/permissions/menu-tree'),

  /** 특정 메뉴에 매핑된 액션 목록 조회 */
  getActionsByMenuId: (menuId) => http.get(`/api/v1/permissions/menus/${menuId}/actions`),
};
