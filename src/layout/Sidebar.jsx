import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, NavLink, matchPath, useLocation } from 'react-router-dom';
import { logout } from '../store/slices/AuthSliceStore';
import avatarIcon from '../assets/icons/avatar.svg';
import logoutIcon from '../assets/icons/logout.svg';
import chevronIcon from '../assets/icons/chevron-down.svg';
// import { isStaff, isAdmin, isSuper } from '../router/roles';
import { isStaff, isAdmin, isSuper, hasAnyPermission } from '../router/roles';
import { ACCOUNT_MENUS, MAIN_MENUS, SYSTEM_MENUS } from './navMenus';
import styles from './Sidebar.module.css';

const cx = (...classNames) => classNames.filter(Boolean).join(' ');

/** 시안 SVG를 mask로 그려 글자색(currentColor)을 그대로 따르는 아이콘 */
function MaskIcon({ src, className = styles.icon }) {
  return <span className={className} style={{ '--icon-url': `url("${src}")` }} aria-hidden />;
}

/** 단일 메뉴. 활성 경로면 흰색 pill + 파란 글씨 */
function SidebarItem({ menu, variant }) {
  return (
    <li className={variant === 'sub' ? styles.subItem : undefined}>
      <NavLink
        to={menu.path}
        end={menu.end}
        className={({ isActive }) => cx(styles.item, styles[variant], isActive && styles.active)}
      >
        <MaskIcon src={menu.icon} />
        <span>{menu.label}</span>
      </NavLink>
    </li>
  );
}

/** 드롭다운 그룹 (예: 과정관리). 하위 메뉴 페이지에 있으면 자동으로 펼쳐짐 */
// function SidebarGroup({ menu }) {
function SidebarGroup({ menu, member }) {
  const { pathname } = useLocation();
  const visibleChildren = menu.children.filter((child) => canAccessMenu(child, member));
  const hasActiveChild = visibleChildren.some((child) => matchPath(child.path, pathname));

  const [open, setOpen] = useState(hasActiveChild);
  // 다른 메뉴에서 하위 메뉴로 이동해 들어오면 펼침 (렌더 중 상태 보정 패턴)
  const [prevHasActiveChild, setPrevHasActiveChild] = useState(hasActiveChild);
  if (hasActiveChild !== prevHasActiveChild) {
    setPrevHasActiveChild(hasActiveChild);
    if (hasActiveChild) setOpen(true);
  }

  if (visibleChildren.length === 0) return null;

  return (
    <li>
      <button
        type="button"
        className={cx(styles.item, styles.main, styles.groupToggle, open && styles.groupOpen)}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <MaskIcon src={menu.icon} />
        <span>{menu.label}</span>
        <MaskIcon src={chevronIcon} className={cx(styles.chevron, open && styles.chevronOpen)} />
      </button>

      {open && (
        <ul className={styles.subMenus}>
          {/* {menu.children.map((child) => ( */}
          {visibleChildren.map((child) => (
            <SidebarItem key={child.path} menu={child} variant="sub" />
          ))}
        </ul>
      )}
    </li>
  );
}

/** 메뉴의 최소 요구 역할(minRole) 및 보유 권한(requiredActions)에 따른 노출 여부 판별 */
// function canAccessMenu(menu, member) {
//   if (menu.minRole === 'SUPER') return isSuper(member);
//   if (menu.minRole === 'ADMIN') return isAdmin(member);
//   return true;
// }
function canAccessMenu(menu, member) {
  if (menu.minRole === 'SUPER') return isSuper(member);
  if (menu.minRole === 'ADMIN') return isAdmin(member);
  if (menu.requiredActions) return hasAnyPermission(member, menu.requiredActions);
  if (menu.children) return menu.children.some((child) => canAccessMenu(child, member));
  return true;
}

/** 섹션 메뉴 목록 (일반 메뉴 + 드롭다운 그룹) */
function MenuList({ menus, className, member }) {
  const visibleMenus = menus.filter((menu) => canAccessMenu(menu, member));
  return (
    <ul className={cx(styles.mainMenus, className)}>
      {visibleMenus.map((menu) =>
        menu.children ? (
          // <SidebarGroup key={menu.label} menu={menu} />
          <SidebarGroup key={menu.label} menu={menu} member={member} />
        ) : (
          <SidebarItem key={menu.path} menu={menu} variant="main" />
        ),
      )}
    </ul>
  );
}

export default function Sidebar() {
  const dispatch = useDispatch();
  // 로그인한 회원 정보 (GET /api/v1/members/me). 조회 전·실패 시 null
  const member = useSelector((state) => state.auth.member);
  // SYSTEM MENU는 강사·관리자·슈퍼관리자만 (수강생은 섹션 자체를 숨김)
  // const canSeeSystemMenu = isStaff(member);
  const canSeeSystemMenu =
    member &&
    member.roleCode !== 'ROLE_STUDENT' &&
    (isStaff(member) || SYSTEM_MENUS.some((menu) => canAccessMenu(menu, member)));
  // 서버 세션 폐기 + 토큰 삭제 + 상태 초기화 → RequireAuth가 /login으로 이동
  const handleLogout = () => {
    dispatch(logout());
  };

  return (
    <aside className={styles.sidebar}>
      <Link to="/" className={styles.logo}>
        Learning Works
      </Link>

      <div className={styles.profile}>
        <img src={avatarIcon} width={48} height={48} alt="" />
        <p className={styles.role}>{member?.roleName}</p>
        <p className={styles.name}>{member?.memberName}</p>
      </div>

      <nav className={styles.nav} aria-label="주 메뉴">
        <ul className={styles.accountMenus}>
          {ACCOUNT_MENUS.map((menu) => (
            <SidebarItem key={menu.path} menu={menu} variant="account" />
          ))}
        </ul>

        <p className={styles.sectionLabel}>MENU</p>
        <MenuList menus={MAIN_MENUS} member={member} />

        {/* 강사·관리자는 수강생 화면(MENU) + 관리 화면(SYSTEM MENU) 모두 사용 */}
        {canSeeSystemMenu && (
          <>
            <p className={cx(styles.sectionLabel, styles.systemLabel)}>SYSTEM MENU</p>
            <MenuList menus={SYSTEM_MENUS} className={styles.systemMenus} member={member} />
          </>
        )}
      </nav>

      <button type="button" className={styles.logout} onClick={handleLogout}>
        <img src={logoutIcon} width={18} height={18} alt="" />
        <span>로그아웃</span>
      </button>
    </aside>
  );
}
