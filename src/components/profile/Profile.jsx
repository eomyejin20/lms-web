import { useState } from 'react';
import ProfileEdit from './ProfileEdit';
import ProfilePasswordCheck from './ProfilePasswordCheck';

/**
 * 내 정보 수정 페이지 (/profile)
 * 진입할 때마다 비밀번호 재확인을 거친다 (인증 상태는 이 화면에서만 유지, 벗어나면 초기화).
 */
export default function Profile() {
  const [verified, setVerified] = useState(false);

  if (!verified) return <ProfilePasswordCheck onVerified={() => setVerified(true)} />;

  return <ProfileEdit />;
}
