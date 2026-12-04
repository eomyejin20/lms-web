import { useSelector } from 'react-redux';
import ComingSoon from '../components/common_ui/ComingSoon';
import { isStaff } from './roles';

/**
 * SYSTEM MENU 화면 가드 — 강사·관리자·슈퍼관리자만 통과
 * 사이드바에서 메뉴를 숨겨도 주소창에 직접 입력하면 들어올 수 있어서 화면에서도 막습니다.
 * (실제 데이터는 서버 권한 검사가 막지만, 빈 관리 화면이 보이지 않게 하기 위함)
 */
export default function RequireStaff({ children }) {
  const member = useSelector((state) => state.auth.member);

  // 회원 정보를 받아오는 중에는 판단을 미룸 (새로고침 직후 잠깐 권한 없음이 보이는 것 방지)
  if (!member) return null;
  if (!isStaff(member)) return <ComingSoon title="접근 권한이 없습니다" />;
  return children;
}
