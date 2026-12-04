import { useEffect, useMemo, useRef, useState } from 'react';
import styles from './CoursePicker.module.css';

/** 드롭다운 항목 글자: 기수 (기간) */
const toOptionLabel = (course) =>
  `${course.cohortNo}기 (${course.startDate ?? '-'} ~ ${course.endDate ?? '-'})`;

/** 커리큘럼 단위로 묶고 각 커리큘럼 내 기수는 내림차순(최신 기수 → 과거 기수) 정렬 */
function groupCoursesByCurriculum(courses) {
  const groups = new Map();
  for (const course of courses) {
    const key = course.curriculumId ?? course.courseName;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(course);
  }
  for (const list of groups.values()) {
    list.sort((a, b) => (b.cohortNo ?? 0) - (a.cohortNo ?? 0));
  }
  return Array.from(groups.values()).flat();
}

/**
 * 과정 선택 드롭다운 (상단 과정 배너 오른쪽, 강사·관리자·슈퍼관리자용)
 * - 기본 <select>는 펼친 목록의 색을 바꿀 수 없어서 버튼 + 목록으로 직접 만든 것
 * - 키보드: ↑↓ 이동, Enter·Space 선택, Esc 닫기 / 바깥을 누르면 닫힘
 *
 * @param {{ courses: Array, selectedId: number, onSelect: (courseId: number) => void }} props
 */
export default function CoursePicker({ courses, selectedId, onSelect }) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1); // 키보드로 가리키는 항목
  const rootRef = useRef(null);

  const groupedCourses = useMemo(() => groupCoursesByCurriculum(courses), [courses]);

  const selectedIndex = groupedCourses.findIndex((course) => course.courseId === selectedId);
  const selected = groupedCourses[selectedIndex] ?? null;

  // 열려 있을 때 바깥을 누르면 닫기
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

  const choose = (course) => {
    if (course.courseId !== selectedId) onSelect(course.courseId);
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
        setActiveIndex((i) => Math.min(i + 1, groupedCourses.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, 0));
        break;
      case 'Enter':
      case ' ':
        e.preventDefault(); // 버튼 클릭(목록 다시 열기)으로 이어지지 않게
        if (groupedCourses[activeIndex]) choose(groupedCourses[activeIndex]);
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
        aria-label="과정 선택"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls="course-picker-list"
        aria-activedescendant={
          open && activeIndex >= 0 ? `course-option-${activeIndex}` : undefined
        }
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={handleKeyDown}
      >
        <span className={styles.triggerText}>
          {selected ? toOptionLabel(selected) : '과정 선택'}
        </span>
      </button>

      {open && (
        <ul id="course-picker-list" className={styles.list} role="listbox" aria-label="과정 목록">
          {groupedCourses.map((course, index) => {
            const prevCourse = index > 0 ? groupedCourses[index - 1] : null;
            const groupKey = course.curriculumId ?? course.courseName;
            const prevGroupKey = prevCourse ? (prevCourse.curriculumId ?? prevCourse.courseName) : null;
            const showGroupHeader = index === 0 || groupKey !== prevGroupKey;
            return (
              <li key={course.courseId} role="presentation">
                {showGroupHeader && (
                  <div className={styles.groupHeader} aria-hidden="true">
                    {course.courseName}
                  </div>
                )}
                <div
                  id={`course-option-${index}`}
                  role="option"
                  aria-selected={course.courseId === selectedId}
                  className={`${styles.option} ${index === activeIndex ? styles.active : ''}`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(course)}
                >
                  {toOptionLabel(course)}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
