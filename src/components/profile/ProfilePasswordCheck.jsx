import { useId, useState } from 'react';
import { verifyPassword } from '../../api/memberApi';
import shieldIcon from '../../assets/icons/shield-lock.svg';
import styles from './ProfilePasswordCheck.module.css';

/**
 * 내 정보 수정 진입 전 본인 확인 (로그인 비밀번호 재입력)
 * 비밀번호가 맞으면 onVerified를 호출한다.
 * (시험문항관리의 QuestionPasswordCheck와 같은 모양: 제목 카드 + 테두리 박스 안 입력창·확인 버튼)
 */
export default function ProfilePasswordCheck({ onVerified }) {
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
    <section className={styles.card}>
      <header className={styles.header}>
        <span className={styles.headerIcon}>
          <img src={shieldIcon} alt="" />
        </span>
        <div>
          <h2 className={styles.title}>내 정보 수정</h2>
          <p className={styles.headerDesc}>회원 정보와 비밀번호를 수정합니다.</p>
        </div>
      </header>

      <form className={styles.passwordCard} onSubmit={submit}>
        <h3 className={styles.passwordTitle}>비밀번호 확인</h3>
        <p className={styles.passwordDesc}>
          개인정보 보호를 위해 로그인 비밀번호를 한 번 더 입력해주세요.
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
            autoFocus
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
    </section>
  );
}
