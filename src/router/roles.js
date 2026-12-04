/**
 * 역할 판단 (화면 표시용 — 실제 권한 검사는 서버의 @PreAuthorize·CourseAccessChecker가 합니다)
 */

/** SYSTEM MENU(관리 화면)를 쓰는 역할 — 수강생(ROLE_STUDENT)을 제외한 역할 */
export const STAFF_ROLES = new Set(['ROLE_TUTOR', 'ROLE_ADMIN', 'ROLE_SUPER']);

/** 강사·관리자·슈퍼관리자인지 (커스텀 하위 역할 포함, 수강생 제외) */
// export const isStaff = (member) => STAFF_ROLES.has(member?.roleCode);
export const isStaff = (member) => Boolean(member?.roleCode && member.roleCode !== 'ROLE_STUDENT');

/** 관리자·슈퍼관리자인지 (모든 과정·시험을 다룰 수 있음) */
export const isAdmin = (member) =>
  member?.roleCode === 'ROLE_ADMIN' || member?.roleCode === 'ROLE_SUPER';

/** 최고 관리자(ROLE_SUPER)인지 */
export const isSuper = (member) => member?.roleCode === 'ROLE_SUPER';

/**
 * 보유 권한(RoleActionCache 기반 member.permissions) 중 하나라도 보유했는지 확인
 * - ROLE_SUPER는 모든 세부 권한을 자동 보유한 것으로 간주
 */
export const hasAnyPermission = (member, requiredActions) => {
  if (!requiredActions || requiredActions.length === 0) return true;
  if (isSuper(member)) return true;
  const perms = member?.permissions;
  if (!Array.isArray(perms) || perms.length === 0) return false;
  return requiredActions.some((code) => perms.includes(code));
};
