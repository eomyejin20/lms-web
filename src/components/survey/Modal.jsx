import { useEffect, useRef } from 'react';
import styles from './Modal.module.css';

/**
 * 설문 화면에서 쓰는 팝업 틀.
 * 열리면 안쪽 첫 버튼이나 입력 칸으로 포커스를 옮기고, 닫히면 원래 위치로 돌려준다.
 * ESC는 포커스가 있는 팝업만 닫으므로 팝업이 겹쳐도 하나씩 닫힌다.
 */
export default function Modal({
  className,
  labelledBy,
  role = 'dialog',
  closeOnBackdrop = false,
  onClose,
  children,
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const dialog = dialogRef.current;
    const first = dialog?.querySelector('button, input, select, textarea');
    (first ?? dialog)?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, []);

  return (
    <div
      className={styles.backdrop}
      onMouseDown={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={[styles.dialog, className].filter(Boolean).join(' ')}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return;
          e.stopPropagation();
          onClose();
        }}
      >
        {children}
      </div>
    </div>
  );
}
