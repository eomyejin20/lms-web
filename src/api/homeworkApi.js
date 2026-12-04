import { http } from './httpClient';

// 성공 응답이 공통 형식 { status, success, data, ... }이라 data만 꺼낸다.
const unwrap = (response) => response?.data ?? null;

const BASE_PATH = '/api/v1/homeworks';

/* ---------- 과제 (교육자료와 같은 구조 + 제출 기한) ---------- */

/**
 * 과제 목록 (제목 검색)
 * 응답: { homeworkCount, homeworkList: [{ id, title, dueDt, crtrName, crtDt, mdfyDt }] }
 */
export const getHomeworks = (courseId, title) =>
  http.get(BASE_PATH, { params: { courseId, title: title || undefined } }).then(unwrap);

/**
 * 과제 상세
 * 응답: { id, courseId, title, content, dueDt('YYYY-MM-DD HH:MI'), crtrId, crtrName, crtDt, mdfyDt, files }
 */
export const getHomework = (id) => http.get(`${BASE_PATH}/${id}`).then(unwrap);

// 과제 등록·수정 공용 Multipart 폼
const toHomeworkForm = ({ courseId, title, content, dueDt, files }) => {
  const formData = new FormData();
  if (courseId != null) formData.append('courseId', courseId);
  formData.append('title', title);
  formData.append('content', content);
  formData.append('dueDt', dueDt); // 'YYYY-MM-DD HH:mm'
  (files ?? []).forEach((file) => formData.append('file', file));
  return formData;
};

// 과제 등록 (강사·관리자) — payload: { courseId, title, content, dueDt, files }
export const createHomework = (payload) =>
  http.post(BASE_PATH, toHomeworkForm(payload)).then(unwrap);

// 과제 수정 (작성자 또는 관리자) — payload: { title, content, dueDt, files }
export const updateHomework = (id, payload) =>
  http.put(`${BASE_PATH}/${id}`, toHomeworkForm(payload)).then(unwrap);

// 과제 삭제 (작성자 또는 관리자)
export const deleteHomework = (id) => http.del(`${BASE_PATH}/${id}`).then(unwrap);

/* ---------- 학생: 내 제출 ---------- */

/**
 * 내 제출물 (아직 안 냈으면 null)
 * 응답: { id, content, files, score, feedback, gradedDt, crtDt(최초 제출), mdfyDt(재제출) }
 */
export const getMySubmission = (homeworkId) =>
  http.get(`${BASE_PATH}/${homeworkId}/my-submission`).then(unwrap);

/**
 * 제출·재제출 (마감 지나면 400, 재제출하면 채점 결과 초기화)
 * payload: { content, files } — 새 파일을 고르면 기존 제출 파일은 교체됨
 */
export const submitHomework = (homeworkId, { content, files }) => {
  const formData = new FormData();
  formData.append('content', content);
  (files ?? []).forEach((file) => formData.append('file', file));
  return http.put(`${BASE_PATH}/${homeworkId}/my-submission`, formData).then(unwrap);
};

/* ---------- 강사·관리자: 제출 현황, 채점 ---------- */

/**
 * 제출 현황 (제출한 학생 목록, 내용은 빠짐)
 * 응답: { submissionCount, submissionList: [{ id, memberName, crtDt, mdfyDt, score, gradedDt }] }
 */
export const getSubmissions = (homeworkId) =>
  http.get(`${BASE_PATH}/${homeworkId}/submissions`).then(unwrap);

// 제출물 상세 (내용·첨부파일 포함)
export const getSubmission = (submissionId) =>
  http.get(`/api/v1/submissions/${submissionId}`).then(unwrap);

// 채점 — score: 0~100, feedback: 선택 (JSON)
export const gradeSubmission = (submissionId, { score, feedback }) =>
  http.put(`/api/v1/submissions/${submissionId}/grade`, { score, feedback }).then(unwrap);
