import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Outlet, useLocation } from 'react-router-dom';
import { fetchMyCourses } from '../store/slices/CourseSliceStore';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import CourseBanner from './CourseBanner';
import ChatbotWidget from '../components/chatbot/ChatbotWidget';
import styles from './MainLayout.module.css';

/** 과정 컨텍스트와 무관한 전역·개인 메뉴에서는 상단 과정 배너를 숨긴다 */
const HIDE_BANNER_PATHS = new Set([
  '/profile',
  '/courses',
  '/exam-questions',
  '/members',
  '/system/roles',
]);

/**
 * 공통 메인 레이아웃
 * - 사이드바 · 상단 브레드크럼은 고정, 과정 배너는 과정 단위 화면에서만 노출
 * - 그 아래 영역만 라우트에 따라 <Outlet />으로 교체됩니다.
 */
export default function MainLayout() {
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const memberId = useSelector((state) => state.auth.member?.id);
  const showCourseBanner = !HIDE_BANNER_PATHS.has(pathname);

  // 로그인한 회원이 정해지면(로그인·새로고침·계정 변경) 내 과정 목록을 불러옴 → 과정 배너
  useEffect(() => {
    if (memberId) dispatch(fetchMyCourses());
  }, [dispatch, memberId]);

  return (
    <div className={styles.layout}>
      <Sidebar />
      <div className={styles.body}>
        <TopBar />
        <main className={styles.main}>
          {showCourseBanner && <CourseBanner />}
          <Outlet />
        </main>
      </div>
      <ChatbotWidget />
    </div>
  );
}
