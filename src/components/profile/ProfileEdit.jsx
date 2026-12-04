import { useDispatch, useSelector } from 'react-redux';
import { fetchMe } from '../../store/slices/AuthSliceStore';
import calendarIcon from '../../assets/icons/profile-calendar.svg';
import ProfileInfoForm from './ProfileInfoForm';
import ProfilePasswordForm from './ProfilePasswordForm';
import { formatToday } from './profileFormat';
import styles from './ProfileEdit.module.css';

/**
 * 내 정보 수정 화면 (비밀번호 재확인 통과 후 Profile.jsx에서 렌더링)
 * 회원 정보는 로그인/세션 복구 때 받아 둔 auth.member(GET /api/v1/members/me)를 사용한다.
 */
export default function ProfileEdit() {
  const dispatch = useDispatch();
  const member = useSelector((state) => state.auth.member);

  // fetchMe 실패(네트워크·500 등) 시 member가 null로 남을 수 있다
  if (!member) {
    return (
      <section className={styles.card}>
        <div className={styles.empty} role="alert">
          <p>회원 정보를 불러오지 못했습니다.</p>
          <button type="button" className={styles.retry} onClick={() => dispatch(fetchMe())}>
            다시 시도
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className={styles.page}>
      <section className={styles.card} aria-labelledby="profile-edit-title">
        <header className={styles.header}>
          <div>
            <h2 id="profile-edit-title" className={styles.title}>
              내 정보 수정
            </h2>
            <p className={styles.desc}>{member.memberName}님의 정보를 수정할 수 있습니다.</p>
          </div>
          <p className={styles.today}>
            <img className={styles.todayIcon} src={calendarIcon} alt="" aria-hidden="true" />
            {formatToday()}
          </p>
        </header>

        <ProfileInfoForm member={member} />
      </section>

      <ProfilePasswordForm />
    </div>
  );
}
