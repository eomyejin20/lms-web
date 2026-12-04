import { useState } from 'react';
import eyeIcon from '../../assets/icons/login-eye.svg';
import eyeOffIcon from '../../assets/icons/login-eye-off.svg';
import styles from './PasswordInput.module.css';

/**
 * 보기/숨기기 토글이 있는 비밀번호 입력창
 * @param {object} registration  react-hook-form register(...) 결과 (name, onChange, onBlur, ref)
 * @param {boolean} invalid      오류 표시 여부 (테두리 빨간색)
 * @param {string} describedBy   오류 메시지 요소 id (스크린리더 연결)
 */
export default function PasswordInput({
  id,
  placeholder,
  autoComplete,
  registration,
  invalid,
  describedBy,
}) {
  const [show, setShow] = useState(false);

  return (
    <div className={`${styles.wrap} ${invalid ? styles.invalid : ''}`}>
      <input
        id={id}
        className={styles.input}
        type={show ? 'text' : 'password'}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={invalid ? 'true' : 'false'}
        aria-describedby={describedBy}
        {...registration}
      />
      <button
        type="button"
        className={styles.eyeButton}
        onClick={() => setShow((prev) => !prev)}
        aria-label={show ? '비밀번호 숨기기' : '비밀번호 보기'}
        aria-pressed={show}
      >
        <img className={styles.eyeIcon} src={show ? eyeIcon : eyeOffIcon} alt="" />
      </button>
    </div>
  );
}
