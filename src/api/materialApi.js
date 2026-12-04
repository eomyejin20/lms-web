import { http } from './httpClient';

// 성공 응답이 공통 형식 { status, success, data, ... }이라 data만 꺼낸다.
const unwrap = (response) => response?.data ?? null;

const BASE_PATH = '/api/v1/materials';

/**
 * 교육자료 목록 (제목 검색)
 * 응답: { materialCount, materialList: [{ id, title, crtrId, crtrName, crtDt, mdfyDt }] }
 */
export const getMaterials = (courseId, title) =>
  http.get(BASE_PATH, { params: { courseId, title: title || undefined } }).then(unwrap);

/**
 * 교육자료 상세
 * 응답: { id, courseId, title, content, crtrId, crtrName, crtDt, mdfyDt, files: [{ id, fileName, fileSize }] }
 */
export const getMaterial = (id) => http.get(`${BASE_PATH}/${id}`).then(unwrap);

// 제목·내용·첨부파일을 Multipart 폼으로 만든다 (등록·수정 공용)
const toFormData = ({ courseId, title, content, files }) => {
  const formData = new FormData();
  if (courseId != null) formData.append('courseId', courseId);
  formData.append('title', title);
  formData.append('content', content);
  (files ?? []).forEach((file) => formData.append('file', file));
  return formData;
};

/**
 * 교육자료 등록 (강사·관리자)
 * payload: { courseId, title, content, files(File 배열) }
 * 응답: 등록된 교육자료 상세
 */
export const createMaterial = (payload) => http.post(BASE_PATH, toFormData(payload)).then(unwrap);

/**
 * 교육자료 수정 (작성자 또는 관리자) — 새 파일은 기존 파일에 추가됨
 * payload: { title, content, files }
 * 응답: 수정된 교육자료 상세
 */
export const updateMaterial = (id, payload) =>
  http.put(`${BASE_PATH}/${id}`, toFormData(payload)).then(unwrap);

/**
 * 교육자료 삭제 (작성자 또는 관리자) — 첨부파일도 함께 삭제
 * 응답: 삭제된 교육자료 ID
 */
export const deleteMaterial = (id) => http.del(`${BASE_PATH}/${id}`).then(unwrap);
