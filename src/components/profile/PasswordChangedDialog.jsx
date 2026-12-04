import { useEffect, useRef } from 'react';
import styles from './PasswordChangedDialog.module.css';

/**
 * 비밀번호 변경 완료 안내 (확인 버튼만 있는 모달)
 * 서버가 모든 세션(현재 기기 포함)을 폐기하므로 확인을 누르면 onConfirm에서 로그아웃 처리한다.
 * ESC로 닫아도 같은 처리를 하도록 cancel 이벤트를 onConfirm으로 연결한다.
 */
export default function PasswordChangedDialog({ onConfirm }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const handleCancel = (e) => {
    e.preventDefault();
    onConfirm();
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="pwd-changed-title"
      aria-describedby="pwd-changed-desc"
      onCancel={handleCancel}
    >
      <h2 id="pwd-changed-title" className={styles.title}>
        비밀번호가 변경되었습니다
      </h2>
      <p id="pwd-changed-desc" className={styles.desc}>
        보안을 위해 모든 기기에서 로그아웃됩니다.
        <br />새 비밀번호로 다시 로그인해주세요.
      </p>
      <button type="button" className={styles.confirm} onClick={onConfirm} autoFocus>
        확인
      </button>
    </dialog>
  );
}
