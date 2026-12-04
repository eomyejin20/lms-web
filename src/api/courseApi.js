import { http } from './httpClient';

// 성공 응답이 공통 형식 { status, success, data, ... }이라 data만 꺼낸다.
const unwrap = (response) => response?.data ?? null;

/**
 * 내 과정 목록 (상단 과정 배너)
 * 관리자: 전체 / 강사: 담당 과정 / 수강생: 수강 과정
 * 응답: [{ courseId, courseName, cohortNo, startDate, endDate }] — 날짜는 'YYYY.MM.DD'
 */
export const getMyCourses = () => http.get('/api/v1/courses/my').then(unwrap);

/**
 * 과정 수강생 목록 ([과정관리 > 수강생관리]) — 관리자: 모든 과정 / 강사: 담당 과정
 * 응답: [{ courseStudentId, loginId, memberName, pwdFailCnt, enrollDate }]
 * — enrollDate는 과정 배정일 'YYYY.MM.DD HH24:MI:SS'
 */
export const getCourseStudents = (courseId) =>
  http.get(`/api/v1/courses/${courseId}/students`).then(unwrap);

/**
 * 같은 과정 수강생 목록 (메인 화면 수강생 카드) — 수강생은 자기 수강 과정만
 * 응답: [{ courseStudentId, loginId, memberName, githubUrl, lastLoginIp }]
 */
export const getClassmates = (courseId) =>
  http.get(`/api/v1/courses/${courseId}/classmates`).then(unwrap);
