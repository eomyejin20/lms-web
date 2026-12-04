import { useEffect, useId, useRef, useState } from 'react';
import styles from './CourseFilterSelect.module.css';

/**
 * 과정관리 목록용 커스텀 드롭다운 (CoursePicker와 동일한 UI/키보드 인터랙션, 가로 100%)
 *
 * @param {{
 *   options: Array<{ value: string, label: string }>,
 *   value: string,
 *   onChange: (value: string) => void,
 *   ariaLabel?: string,
 * }} props
 */
export default function CourseFilterSelect({
  options,
  value,
  onChange,
  ariaLabel = '선택',
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef(null);
  const listId = useId();

  const selectedIndex = options.findIndex((opt) => opt.value === value);
  const selected = options[selectedIndex] ?? options[0] ?? null;

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const openList = () => {
    setActiveIndex(Math.max(selectedIndex, 0));
    setOpen(true);
  };

  const choose = (opt) => {
    if (opt.value !== value) onChange(opt.value);
    setOpen(false);
  };

  const handleKeyDown = (e) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        openList();
      }
      return;
    }
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActiveIndex((i) => Math.min(i + 1, options.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, 0));
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (options[activeIndex]) choose(options[activeIndex]);
        break;
      case 'Escape':
      case 'Tab':
        setOpen(false);
        break;
      default:
        break;
    }
  };

  return (
    <div className={styles.picker} ref={rootRef}>
      <button
        type="button"
        className={styles.trigger}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={
          open && activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined
        }
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={handleKeyDown}
      >
        <span className={styles.triggerText}>{selected ? selected.label : '선택'}</span>
      </button>

      {open && (
        <ul id={listId} className={styles.list} role="listbox" aria-label={ariaLabel}>
          {options.map((opt, index) => (
            <li
              key={opt.value}
              id={`${listId}-option-${index}`}
              role="option"
              aria-selected={opt.value === value}
              className={`${styles.option} ${index === activeIndex ? styles.active : ''}`}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => choose(opt)}
            >
              {opt.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
