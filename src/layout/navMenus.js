import homeIcon from '../assets/icons/menu-home.svg';
import profileIcon from '../assets/icons/menu-profile.svg';
import timetableIcon from '../assets/icons/menu-timetable.svg';
import assignmentIcon from '../assets/icons/menu-assignment.svg';
import examIcon from '../assets/icons/menu-exam.svg';
import materialIcon from '../assets/icons/menu-material.svg';
import surveyIcon from '../assets/icons/menu-survey.svg';
import courseIcon from '../assets/icons/menu-course.svg';
import materialBookIcon from '../assets/icons/menu-material-book.svg';
import examQuestionIcon from '../assets/icons/menu-exam-question.svg';
import surveyManageIcon from '../assets/icons/menu-survey-manage.svg';
import studentsIcon from '../assets/icons/menu-students.svg';
import systemIcon from '../assets/icons/menu-system.svg';
import consultIcon from '../assets/icons/menu-consult.svg';
import scoreIcon from '../assets/icons/menu-score.svg';

/**
 * 사이드바 메뉴 정의 (라우터와 사이드바가 같은 목록을 공유) — 시안: Leaning_Works_Main 사이드바
 * - label: 사이드바 표시명
 * - title: 상단 브레드크럼(섹션 > title)에 표시되는 페이지 이름
 * - children: 드롭다운 하위 메뉴. 그룹 자체는 path 없이 펼치기/접기만 합니다.
 */

/** 프로필 영역 바로 아래 메뉴 (홈, 내 정보 수정) — 모든 사용자 */
export const ACCOUNT_MENUS = [
  { path: '/', label: '홈', title: '메인페이지', icon: homeIcon, end: true },
  { path: '/profile', label: '내 정보 수정', title: '내 정보 수정', icon: profileIcon },
];

/** "MENU" 섹션 — 수강생 화면 (수강생·강사 모두) */
export const MAIN_MENUS = [
  { path: '/timetable', label: '시간표', title: '시간표', icon: timetableIcon },
  {
    path: '/assignment',
    label: '과제',
    title: '과제',
    icon: assignmentIcon,
    requiredActions: ['HW:SUBMIT', 'HW:VIEW_OWN', 'HW:VIEW_ALL', 'HW:CREATE'],
  },
  {
    path: '/exam',
    label: '시험',
    title: '시험',
    icon: examIcon,
    requiredActions: ['EXAM:SUBMIT', 'EXAM:VIEW_OWN', 'EXAM:VIEW_ALL', 'EXAM:CREATE'],
  },
  // 내 시험 성적 (수강생 전용, 결과가 공개된 시험만)
  {
    path: '/exam-score',
    label: '성적',
    title: '성적',
    icon: scoreIcon,
    requiredActions: ['EXAM:SUBMIT'],
  },
  {
    path: '/material',
    label: '교육자료',
    title: '교육자료',
    icon: materialIcon,
    requiredActions: ['MATERIAL:DOWNLOAD', 'MATERIAL:VIEW_OWN', 'MATERIAL:VIEW_ALL', 'MATERIAL:CREATE'],
  },
  {
    path: '/survey',
    label: '설문',
    title: '설문',
    icon: surveyIcon,
    requiredActions: ['SURVEY:SUBMIT', 'SURVEY:VIEW_OWN', 'SURVEY:VIEW_ALL', 'SURVEY:CREATE'],
  },
];

/** "SYSTEM MENU" 섹션 — 관리 화면 (강사/관리자) */
export const SYSTEM_MENUS = [
  // 담당 과정 (현재 배정/선택된 과정 내 수업 및 학사 운영 - 강사 관점)
  {
    label: '담당 과정',
    icon: courseIcon,
    children: [
      {
        path: '/course/timetable',
        label: '시간표',
        title: '담당 과정 > 시간표',
        icon: timetableIcon,
        requiredActions: ['TIMETABLE:VIEW_OWN', 'TIMETABLE:VIEW_ALL', 'TIMETABLE:EDIT'],
      },
      {
        path: '/course/material',
        label: '교육자료',
        title: '담당 과정 > 교육자료',
        icon: materialBookIcon,
        requiredActions: ['MATERIAL:VIEW_OWN', 'MATERIAL:VIEW_ALL', 'MATERIAL:CREATE'],
      },
      {
        path: '/course/assignment',
        label: '과제',
        title: '담당 과정 > 과제',
        icon: assignmentIcon,
        requiredActions: ['HW:VIEW_OWN', 'HW:VIEW_ALL', 'HW:CREATE'],
      },
      {
        path: '/course/exam',
        label: '시험',
        title: '담당 과정 > 시험',
        icon: examIcon,
        requiredActions: ['EXAM:VIEW_OWN', 'EXAM:VIEW_ALL', 'EXAM:CREATE'],
      },
      // 기수 시험 성적표 (채점 권한이 있는 강사·관리자)
      {
        path: '/course/exam-score',
        label: '성적',
        title: '담당 과정 > 성적',
        icon: scoreIcon,
        requiredActions: ['EXAM:GRADE'],
      },
      {
        path: '/course/survey',
        label: '설문',
        title: '담당 과정 > 설문',
        icon: surveyManageIcon,
        requiredActions: ['SURVEY:VIEW_OWN', 'SURVEY:VIEW_ALL', 'SURVEY:CREATE'],
      },
      {
        path: '/course/consult',
        label: '상담',
        title: '담당 과정 > 상담',
        icon: consultIcon,
        requiredActions: ['CONSULT:VIEW', 'CONSULT:VIEW_ALL', 'CONSULT:CREATE'],
      },
      {
        path: '/course/students',
        label: '수강생',
        title: '담당 과정 > 수강생',
        icon: studentsIcon,
        requiredActions: ['STUDENT:VIEW', 'STUDENT:VIEW_ALL', 'STUDENT:ASSIGN'],
      },
    ],
  },
  // 과정 관리 (전체 과정 개설/목록/기수/강사 배정 - 관리자 전용)
  // { path: '/courses', label: '과정 관리', title: '과정 관리', icon: courseIcon, minRole: 'ADMIN' },
  {
    path: '/courses',
    label: '과정 관리',
    title: '과정 관리',
    icon: courseIcon,
    requiredActions: ['COURSE:VIEW_ALL', 'COURSE:CREATE', 'COURSE:EDIT', 'COURSE:DELETE'],
  },
  // 문제은행은 특정 과정에 속하지 않고 여러 과정의 시험에서 재사용하므로 과정 밖에 둠
  // { path: '/exam-questions', label: '시험 문항 관리', title: '시험 문항 관리', icon: examQuestionIcon },
  {
    path: '/exam-questions',
    label: '시험 문항 관리',
    title: '시험 문항 관리',
    icon: examQuestionIcon,
    requiredActions: ['QUESTION:VIEW', 'QUESTION:CREATE'],
  },
  // { path: '/members', label: '회원 관리', title: '회원 관리', icon: studentsIcon, minRole: 'ADMIN' },
  {
    path: '/members',
    label: '회원 관리',
    title: '회원 관리',
    icon: studentsIcon,
    requiredActions: ['MEMBER:VIEW', 'MEMBER:CREATE', 'MEMBER:DELETE'],
  },
  {
    path: '/system/roles',
    label: '역할/권한 관리',
    title: '역할/권한 관리',
    icon: systemIcon,
    minRole: 'SUPER',
  },
];

/** 드롭다운 하위 메뉴까지 펼친 페이지 목록 */
const flatten = (menus, section) =>
  menus.flatMap((menu) => menu.children ?? [menu]).map((menu) => ({ ...menu, section }));

/** 라우트용 전체 페이지 목록 (section: 브레드크럼 첫 단어) */
export const getPageMenus = () => [
  ...flatten(ACCOUNT_MENUS, 'MENU'),
  ...flatten(MAIN_MENUS, 'MENU'),
  ...flatten(SYSTEM_MENUS, 'SYSTEM MENU'),
];
