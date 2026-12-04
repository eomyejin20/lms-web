import { http } from './httpClient';

// 성공 응답이 공통 형식 { status, success, data, ... }이라 data만 꺼낸다.
const unwrap = (response) => response?.data ?? null;

/**
 * 시간표 조회 (하루 또는 한 주)
 * startDate, endDate: 'YYYY-MM-DD'
 * 응답: { timeTableCount, timeTableList: [{ id, lectureDate, periodNo, periodTime, subjectName, agenda }] }
 */
export const getTimeTables = (courseId, startDate, endDate) =>
  http
    .get(`/api/v1/courses/${courseId}/time-tables`, { params: { startDate, endDate } })
    .then(unwrap);

/**
 * 시간표 엑셀 업로드 (강사·관리자) — 그 과정 시간표 전체 교체
 * 엑셀 양식: A 수업일자 / B 교시 / C 과목명 / D 수업내용, 1행은 제목
 * 응답: 등록된 칸 수
 */
export const uploadTimeTables = (courseId, excelFile) => {
  const formData = new FormData();
  formData.append('excelFile', excelFile);
  return http.post(`/api/v1/courses/${courseId}/time-tables/upload`, formData).then(unwrap);
};
