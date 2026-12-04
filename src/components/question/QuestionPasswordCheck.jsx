import { useId, useState } from 'react';
import { verifyPassword } from '../../api/questionApi';
import styles from './QuestionBank.module.css';

/**
 * 문제은행 진입 전 비밀번호 재확인
 * 로그인한 본인의 비밀번호가 맞으면 onVerified를 불러 문제 목록을 보여 줍니다.
 * (상담 화면의 PasswordCheck를 참고, 상담 전용 비밀번호가 아니라 로그인 비밀번호로 확인)
 */
export default function QuestionPasswordCheck({ onVerified }) {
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
      setError(err.message); // 예: 비밀번호가 일치하지 않습니다.
      setChecking(false);
    }
  };

  return (
    <form className={styles.passwordCard} onSubmit={submit}>
      <h3 className={styles.passwordTitle}>비밀번호 확인</h3>
      <p className={styles.passwordDesc}>
        문제은행은 시험 문제와 정답이 공개되는 화면입니다. 로그인 비밀번호를 한 번 더 입력해주세요.
      </p>
      <div className={styles.passwordForm}>
        <label htmlFor={inputId} className={styles.srOnly}>
          비밀번호
        </label>
        <input
          id={inputId}
          type="password"
          className={styles.input}
          value={password}
          placeholder="비밀번호를 입력해주세요"
          autoComplete="current-password"
          onChange={(e) => {
            setPassword(e.target.value);
            setError('');
          }}
        />
        <button type="submit" className={styles.primaryButton} disabled={checking}>
          {checking ? '확인 중...' : '확인'}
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
