import { useId, useState } from 'react';
import { verifyPassword } from '../../api/memberApi';
import styles from './ConsultTab.module.css';

/** 로그인 비밀번호로 본인 확인 (내 정보 수정과 같은 API). 5회 틀리면 계정이 잠긴다. */
export default function PasswordCheck({ onVerified }) {
  const inputId = useId();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!password) {
      setError('비밀번호를 입력해주세요.');
      return;
    }
    setChecking(true);
    try {
      await verifyPassword(password);
      onVerified();
    } catch (err) {
      setError(err.message);
      setChecking(false);
    }
  };

  return (
    <form className={styles.passwordCard} onSubmit={submit}>
      <h3 className={styles.passwordTitle}>비밀번호 확인</h3>
      <p className={styles.passwordDesc}>
        로그인 비밀번호를 한 번 더 입력하면 수강생들의 상담 내용을 볼 수 있습니다.
      </p>
      <div className={styles.passwordForm}>
        <label htmlFor={inputId} className={styles.srOnly}>
          비밀번호
        </label>
        <input
          id={inputId}
          type="password"
          className={styles.passwordInput}
          value={password}
          placeholder="로그인 비밀번호를 입력해주세요"
          autoComplete="current-password"
          onChange={(e) => {
            setPassword(e.target.value);
            setError('');
          }}
        />
        <button type="submit" className={styles.primaryButton} disabled={checking}>
          {checking ? '확인 중...' : '검증'}
        </button>
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
