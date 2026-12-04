import { useId } from 'react';
import Modal from '../Modal';
import styles from './NoticeDialog.module.css';

/**
 * 확인 버튼 하나만 있는 안내 팝업
 * @param {'check'|'info'} [icon] check는 완료 안내, info는 할 수 없다는 안내
 */
export default function NoticeDialog({ message, icon = 'check', onClose }) {
  const messageId = useId();

  return (
    <Modal
      className={styles.dialog}
      role="alertdialog"
      labelledBy={messageId}
      closeOnBackdrop
      onClose={onClose}
    >
      <svg className={styles.icon} viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="13" />
        {icon === 'check' ? <path d="M10.5 16.5l4 4 7-8" /> : <path d="M16 9.5v8M16 22v.5" />}
      </svg>
      <p id={messageId} className={styles.message}>
        {message}
      </p>
      <button type="button" className={styles.confirm} onClick={onClose}>
        확인
      </button>
    </Modal>
  );
}
