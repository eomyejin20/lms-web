import { http } from '../httpClient';

/**
 * 과정 관리(Course Management) 관리자용 API 클라이언트
 */
export const courseAdminApi = {
  /** 전체 과정 목록 조회 (검색 키워드 옵션) */
  getCourseList: (keyword) =>
    http.get('/api/v1/admin/courses', { params: keyword ? { keyword } : undefined }),

  /** 과정 단건 상세 정보 조회 */
  getCourseDetail: (id) => http.get(`/api/v1/admin/courses/${id}`),

  /** 신규 과정 등록 (생성된 ID 반환) */
  createCourse: (data) => http.post('/api/v1/admin/courses', data),

  /** 과정 기본 정보 수정 */
  updateCourse: (id, data) => http.put(`/api/v1/admin/courses/${id}`, data),

  /** 과정 삭제 (소프트 딜리트) */
  deleteCourse: (id) => http.del(`/api/v1/admin/courses/${id}`),

  /** 과정별 배정된 강사 목록 */
  getCourseTutors: (courseId) => http.get(`/api/v1/admin/courses/${courseId}/tutors`),

  /** 과정에 강사 배정 (단건) */
  assignTutor: (courseId, tutorId) =>
    http.post(`/api/v1/admin/courses/${courseId}/tutors/${tutorId}`),

  /** 과정에 강사 일괄 배정 */
  assignTutors: (courseId, memberIds) =>
    http.post(`/api/v1/admin/courses/${courseId}/tutors`, { memberIds }),

  /** 과정에서 강사 배정 해제 */
  removeTutor: (courseId, tutorId) =>
    http.del(`/api/v1/admin/courses/${courseId}/tutors/${tutorId}`),

  /** 배정 가능한 강사 후보 목록 (미배정 강사) */
  getAvailableTutors: (courseId) =>
    http.get(`/api/v1/admin/courses/${courseId}/available-tutors`),

  /** 과정별 배정된 수강생 목록 */
  getCourseStudents: (courseId) => http.get(`/api/v1/admin/courses/${courseId}/students`),

  /** 과정에 수강생 일괄 배정 */
  assignStudents: (courseId, memberIds) =>
    http.post(`/api/v1/admin/courses/${courseId}/students`, { memberIds }),

  /** 과정에서 수강생 배정 제외 */
  removeStudent: (courseId, memberId) =>
    http.del(`/api/v1/admin/courses/${courseId}/students/${memberId}`),

  /** 배정 가능한 수강생 후보 목록 (미배정 수강생) */
  getAvailableStudents: (courseId) =>
    http.get(`/api/v1/admin/courses/${courseId}/available-students`),

  /** 전체 커리큘럼(과정 마스터) 목록 조회 */
  getCurriculumList: () => http.get('/api/v1/admin/curriculums'),

  /** 신규 커리큘럼 등록 */
  createCurriculum: (data) => http.post('/api/v1/admin/curriculums', data),

  /** 커리큘럼 정보 수정 (기존 기수 스냅샷 명칭은 유지) */
  updateCurriculum: (id, data) => http.put(`/api/v1/admin/curriculums/${id}`, data),

  /** 커리큘럼 삭제 */
  removeCurriculum: (id) => http.del(`/api/v1/admin/curriculums/${id}`),
};
