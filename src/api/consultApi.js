import { http } from './httpClient';

// 성공 응답이 공통 형식 { status, success, data, ... }이라 data만 꺼낸다.
const unwrap = (response) => response?.data ?? null;

// 과정 수강생과 종합 의견. 강사는 담당 과정만
export const getConsultStudents = (courseId) =>
  http.get(`/api/v1/courses/${courseId}/consults`).then(unwrap);

export const getConsultDetail = (courseStudentId) =>
  http.get(`/api/v1/consults/${courseStudentId}`).then(unwrap);

// payload: { startDesc, midDesc, endDesc }
export const updateCapability = (courseStudentId, payload) =>
  http.put(`/api/v1/consults/${courseStudentId}/capability`, payload);

export const updateOpinion = (courseStudentId, opinion) =>
  http.put(`/api/v1/consults/${courseStudentId}/opinion`, { opinion });

// 새 상담 ID 반환
export const createConsultLog = (courseStudentId, consultDesc) =>
  http.post(`/api/v1/consults/${courseStudentId}/logs`, { consultDesc }).then(unwrap);

export const updateConsultLog = (consultLogId, consultDesc) =>
  http.put(`/api/v1/consult-logs/${consultLogId}`, { consultDesc });

export const deleteConsultLog = (consultLogId) => http.del(`/api/v1/consult-logs/${consultLogId}`);
