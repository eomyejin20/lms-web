import { useEffect, useRef, useState } from 'react';
import styles from './MemberManage.module.css';

/**
 * 임시 비밀번호 발급 결과 안내 (확인 버튼 + 복사)
 * 임시 비밀번호는 서버에 해시로만 저장되어 이 창을 닫으면 다시 볼 수 없다.
 * @param {{ loginId: string, tempPwd: string }} result
 * @param {() => void} onClose
 */
export default function TempPasswordDialog({ result, onClose }) {
  const dialogRef = useRef(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(result.tempPwd);
      setCopied(true);
    } catch {
      setCopied(false); // 클립보드를 못 쓰는 환경이면 직접 선택해 복사
    }
  };

  const handleCancel = (e) => {
    e.preventDefault();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="temp-pwd-title"
      onCancel={handleCancel}
    >
      <h2 id="temp-pwd-title" className={styles.dialogTitle}>
        임시 비밀번호가 발급되었습니다
      </h2>
      <p className={styles.dialogDesc}>
        <strong>{result.loginId}</strong> 회원의 임시 비밀번호입니다.
        <br />이 창을 닫으면 다시 확인할 수 없으니 회원에게 전달해주세요.
      </p>
      <div className={styles.tempPwdBox}>
        <code className={styles.tempPwd}>{result.tempPwd}</code>
        <button type="button" className={styles.btnOutline} onClick={handleCopy}>
          {copied ? '복사됨' : '복사'}
        </button>
      </div>
      <p className={styles.dialogNote}>
        계정 잠금이 해제되고, 기존 로그인 세션은 모두 종료되었습니다.
      </p>
      <button type="button" className={styles.btnPrimary} onClick={onClose} autoFocus>
        확인
      </button>
    </dialog>
  );
}
