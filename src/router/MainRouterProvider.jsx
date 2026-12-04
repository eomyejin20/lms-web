import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { useSelector } from 'react-redux';
import MainLayout from '../layout/MainLayout';
import RequireAuth from './RequireAuth';
import Login from '../components/login/Login';
import { getPageMenus } from '../layout/navMenus';
import { isAdmin, isSuper, hasAnyPermission } from './roles';
import Home from '../components/home/Home';
import RoleManagePage from '../components/role/RoleManagePage';
import CourseManagePage from '../components/course/CourseManagePage';
import ComingSoon from '../components/common_ui/ComingSoon';
import SurveyManage from '../components/survey/SurveyManage';
import StudentSurvey from '../components/survey/student/StudentSurvey';
import QuestionBank from '../components/question/QuestionBank';
import ConsultPage from '../components/consult/ConsultPage';
import Profile from '../components/profile/Profile';
import ExamManage from '../components/exam/ExamManage';
import StudentExam from '../components/exam/student/StudentExam';
import ExamTake from '../components/exam/student/ExamTake';
import ExamResult from '../components/exam/student/ExamResult';
import ExamGrade from '../components/exam/grade/ExamGrade';
import ExamScoreBoard from '../components/exam/score/ExamScoreBoard';
import MyExamScore from '../components/exam/score/MyExamScore';
import RequireStaff from './RequireStaff';
import CourseStudents from '../components/course/CourseStudents';
import Timetable from '../components/timetable/Timetable';
import Material from '../components/material/Material';
import Homework from '../components/homework/Homework';
import MemberManage from '../components/member/MemberManage';

/**
 * 관리자(ROLE_ADMIN, ROLE_SUPER) 전용 라우트 가드
 */
function RequireAdmin({ children }) {
  const member = useSelector((state) => state.auth.member);
  if (!member) return null;
  if (!isAdmin(member)) {
    return <ComingSoon title="접근 권한이 없습니다 (관리자 전용)" />;
  }
  return children;
}

/**
 * 최고 관리자(ROLE_SUPER) 전용 라우트 가드
 */
function SuperRoleGuard({ children }) {
  const member = useSelector((state) => state.auth.member);
  if (!member) return null;
  if (!isSuper(member)) {
    return <ComingSoon title="접근 권한이 없습니다 (최고 관리자 전용)" />;
  }
  return children;
}

/**
 * 세부 기능 권한(requiredActions) 가드 — 보유한 권한이 없으면 접근 차단
 */
function RequireMenuPermission({ requiredActions, children }) {
  const member = useSelector((state) => state.auth.member);
  if (!member) return null;
  if (requiredActions && !hasAnyPermission(member, requiredActions)) {
    return <ComingSoon title="접근 권한이 없습니다" />;
  }
  return children;
}

/**
 * React Router 설정 (URL 경로별 컴포넌트 매핑)
 * - handle.title: 상단 브레드크럼(MENU > title)에 표시
 * - 아직 구현 전인 메뉴는 ComingSoon 페이지로 연결 → 도메인 개발 시 element만 교체
 */
const PAGE_ELEMENTS = {
  '/': <Home />,
  '/system/roles': (
    <SuperRoleGuard>
      <RoleManagePage />
    </SuperRoleGuard>
  ),
  '/courses': (
    <RequireAdmin>
      <CourseManagePage />
    </RequireAdmin>
  ),
  '/members': (
    <RequireAdmin>
      <MemberManage />
    </RequireAdmin>
  ),
  '/survey': <StudentSurvey />,
  '/course/survey': <SurveyManage />,
  '/survey-manage': <SurveyManage />,
  '/exam-questions': <QuestionBank />,
  '/course/consult': <ConsultPage />,
  '/profile': <Profile />,
  '/exam': <StudentExam />,
  '/course/exam': <ExamManage />,
  '/exam-score': <MyExamScore />,
  '/course/exam-score': <ExamScoreBoard />,
  '/course/students': <CourseStudents />,
  '/timetable': <Timetable />,
  '/course/timetable': <Timetable manage />,
  '/material': <Material />,
  '/course/material': <Material manage />,
  '/assignment': <Homework />,
  '/course/assignment': <Homework manage />,
};

const menuRoutes = getPageMenus().map((menu) => {
  const rawPage = PAGE_ELEMENTS[menu.path] ?? <ComingSoon title={menu.title} />;
  const page = menu.requiredActions ? (
    <RequireMenuPermission requiredActions={menu.requiredActions}>{rawPage}</RequireMenuPermission>
  ) : (
    rawPage
  );
  // SYSTEM MENU 화면은 강사·관리자·슈퍼관리자만 (수강생이 주소창으로 들어와도 막음)
  const element = menu.section === 'SYSTEM MENU' ? <RequireStaff>{page}</RequireStaff> : page;
  const handle = { section: menu.section, title: menu.title };
  return menu.path === '/'
    ? { index: true, element, handle }
    : { path: menu.path.slice(1), element, handle };
});

const router = createBrowserRouter([
  // 로그인 화면은 MainLayout(사이드바 등) 밖에 둔다
  { path: '/login', element: <Login /> },
  // 로그인하지 않으면 /login 으로 보내는 가드
  {
    element: <RequireAuth />,
    children: [
      {
        path: '/',
        element: <MainLayout />,
        children: [
          ...menuRoutes,
          // 메뉴에 없는 하위 화면 (MENU > 시험 목록에서 들어감)
          {
            path: 'exam/:examId/take',
            element: (
              <RequireMenuPermission
                requiredActions={['EXAM:SUBMIT', 'EXAM:VIEW_OWN', 'EXAM:VIEW_ALL', 'EXAM:CREATE']}
              >
                <ExamTake />
              </RequireMenuPermission>
            ),
            handle: { section: 'MENU', title: '시험 응시' },
          },
          {
            path: 'exam/:examId/result',
            element: (
              <RequireMenuPermission
                requiredActions={['EXAM:SUBMIT', 'EXAM:VIEW_OWN', 'EXAM:VIEW_ALL', 'EXAM:CREATE']}
              >
                <ExamResult />
              </RequireMenuPermission>
            ),
            handle: { section: 'MENU', title: '시험 결과' },
          },
          // 과정관리 > 시험 목록에서 들어가는 결과·채점 화면 (강사·관리자만)
          {
            path: 'course/exam/:examId/results',
            element: (
              <RequireStaff>
                <RequireMenuPermission
                  requiredActions={['EXAM:VIEW_OWN', 'EXAM:VIEW_ALL', 'EXAM:CREATE', 'EXAM:GRADE']}
                >
                  <ExamGrade />
                </RequireMenuPermission>
              </RequireStaff>
            ),
            handle: { section: 'SYSTEM MENU', title: '시험 결과·채점' },
          },
          {
            path: '*',
            element: <ComingSoon title="페이지를 찾을 수 없습니다" />,
            handle: { title: 'Not Found' },
          },
        ],
      },
    ],
  },
]);

/** 라우터 제공자 — main.jsx에서 앱 최상단에 렌더링 */
export default function MainRouterProvider() {
  return <RouterProvider router={router} />;
}
