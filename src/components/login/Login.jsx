import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate } from 'react-router-dom';
import { fetchLogin } from '../../store/slices/AuthSliceStore';
import userIcon from '../../assets/icons/login-user.svg';
import lockIcon from '../../assets/icons/login-lock.svg';
import eyeIcon from '../../assets/icons/login-eye.svg';
import eyeOffIcon from '../../assets/icons/login-eye-off.svg';
import styles from './Login.module.css';

// 로그인 실패 문구는 서버 메시지 대신 프론트에서 errorCode로 정한다.
// 백엔드 잠금 정책(비밀번호 5회 불일치 → 1시간 잠금)과 맞춰야 한다.
const LOGIN_FAILED_MESSAGE = '아이디 또는 비밀번호가 잘못되었습니다.';
const ACCOUNT_LOCKED_MESSAGE =
  '계정이 잠겼습니다. 1시간 후 다시 시도하거나 관리자에게 문의해주세요.';
// 잠긴 계정이 아닐 때(LOGIN_FAILED)만 공통 문구 아래에 붙인다.
const LOCK_POLICY_NOTICE = '비밀번호를 5회 연속 잘못 입력하면 계정이 1시간 동안 잠깁니다.';

/**
 * 로그인 실패 문구 결정
 * - ACCOUNT_LOCKED(잠긴 계정) → 잠금 문구
 * - LOGIN_FAILED(없는 아이디·비밀번호 불일치 등) → 공통 문구
 * - 그 외(네트워크 오류·500 등) → 서버/클라이언트 메시지 그대로
 */
function getLoginErrorMessage(errorCode, error) {
  if (errorCode === 'ACCOUNT_LOCKED') return ACCOUNT_LOCKED_MESSAGE;
  if (errorCode === 'LOGIN_FAILED') return LOGIN_FAILED_MESSAGE;
  return error;
}

/** 로그인 화면 (/login) — 성공하면 메인(/)으로 이동 */
export default function Login() {
  const dispatch = useDispatch();
  const { isAuthenticated, initialized, status, error, errorCode } = useSelector(
    (state) => state.auth,
  );
  const [showPwd, setShowPwd] = useState(false);

  // 빈 값이면 로그인 버튼이 비활성화되므로 필드별 required 검증 문구는 두지 않는다
  const { register, handleSubmit, control } = useForm({ defaultValues: { id: '', pwd: '' } });

  const [id, pwd] = useWatch({ control, name: ['id', 'pwd'] });
  const isLoading = status === 'loading';
  // 시안: 입력이 비어 있으면 회색(비활성) 버튼
  const canSubmit = id.trim() !== '' && pwd !== '' && !isLoading;

  // 세션 복구(/refresh) 중이면 폼을 그리지 않는다 (복구되면 바로 메인으로 감)
  if (!initialized) return null;
  // 로그인 성공(또는 이미 로그인된 상태)이면 메인으로
  if (isAuthenticated) return <Navigate to="/" replace />;

  const onSubmit = (values) => {
    dispatch(fetchLogin({ id: values.id.trim(), pwd: values.pwd }));
  };

  return (
    <main className={styles.page}>
      <h1 className={styles.brand}>Learning Works</h1>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>로그인</h2>

        <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="login-id">
              아이디
            </label>
            <div className={styles.inputWrap}>
              <img className={styles.icon} src={userIcon} alt="" aria-hidden="true" />
              <input
                id="login-id"
                className={styles.input}
                type="text"
                autoComplete="username"
                placeholder="아이디를 입력해주세요."
                {...register('id')}
              />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="login-pwd">
              비밀번호
            </label>
            <div className={styles.inputWrap}>
              <img className={styles.icon} src={lockIcon} alt="" aria-hidden="true" />
              <input
                id="login-pwd"
                className={styles.input}
                type={showPwd ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                {...register('pwd')}
              />
              <button
                type="button"
                className={styles.eyeButton}
                onClick={() => setShowPwd((prev) => !prev)}
                aria-label={showPwd ? '비밀번호 숨기기' : '비밀번호 보기'}
                aria-pressed={showPwd}
              >
                <img className={styles.icon} src={showPwd ? eyeIcon : eyeOffIcon} alt="" />
              </button>
            </div>
          </div>

          {error && (
            <div className={styles.serverError} role="alert">
              <p>{getLoginErrorMessage(errorCode, error)}</p>
              {errorCode === 'LOGIN_FAILED' && (
                <p className={styles.lockNotice}>{LOCK_POLICY_NOTICE}</p>
              )}
            </div>
          )}

          <button type="submit" className={styles.submit} disabled={!canSubmit}>
            {isLoading ? '로그인 중...' : '로그인'}
          </button>
        </form>
      </section>
    </main>
  );
}
