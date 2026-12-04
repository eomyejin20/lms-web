import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { verifyStoredToken } from '../api/httpClient';

/**
 * 로그인하지 않았으면 /login 으로 보내는 보호 라우트 (MainLayout 라우트를 감싼다)
 * - 화면 이동마다 저장된 토큰의 변조 여부를 확인하고, 30초가 지났으면 서버에서 폐기됐는지도 확인한다.
 *   (초기 API 호출이 없는 메뉴(/profile 등)도 진입 시점에 차단하기 위해. 역할 변경·잠금 시 서버가 세션을 폐기함)
 * - 브라우저당 한 계정: 다른 탭에서 다른 계정으로 로그인하면 이 탭은 안내 후 새 계정으로 다시 불러온다.
 * - 다른 탭에서 토큰이 바뀐 경우(storage 이벤트)도 같은 방식으로 확인한다.
 * - 변조로 판단되면 httpClient가 서버 세션 폐기 + 상태 초기화 → 아래 !isAuthenticated 분기로 /login 이동
 */
export default function RequireAuth() {
  const { isAuthenticated, initialized } = useSelector((state) => state.auth);
  const { pathname } = useLocation();
  const active = initialized && isAuthenticated;

  // 화면 이동 시 검사 (같은 탭에서 개발자도구로 수정한 경우는 storage 이벤트가 발생하지 않음)
  useEffect(() => {
    if (active) verifyStoredToken();
  }, [active, pathname]);

  // 다른 탭에서 localStorage가 바뀐 경우 (다른 계정 로그인이면 이 탭을 새 계정으로 다시 불러옴)
  // 탭으로 돌아온 경우도 확인 (다른 탭에서 작업하는 사이 역할 변경 등으로 세션이 폐기됐을 수 있음, 30초 간격)
  useEffect(() => {
    if (!active) return undefined;
    const onStorage = () => verifyStoredToken();
    const onVisible = () => {
      if (document.visibilityState === 'visible') verifyStoredToken();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [active]);

  // 세션 복구(/refresh) 중에는 판단을 미룬다 → 새로고침 시 로그인 화면이 잠깐 보이는 것 방지
  if (!initialized) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Outlet />;
}
