import { http } from './httpClient';

/**
 * 샘플 백엔드 API 호출 함수 (도메인별 API 작성 시 참고할 템플릿)
 *
 * fetch 공통사(base URL, JWT, ok 체크, json 파싱, 에러 처리)는 httpClient가 담당하므로
 * 각 함수는 "어떤 메서드로 어떤 경로를 부르나"만 선언합니다.
 */

// 단순 조회
export const getSampleData = () => http.get('/api/sample');

// 쿼리 파라미터 (?pageNo=0&keyword=...)
export const searchSamples = (params) => http.get('/api/sample', { params });

// JSON 바디 전송
export const createSample = (payload) => http.post('/api/sample', payload);

// 수정 / 삭제
export const updateSample = (id, payload) => http.put(`/api/sample/${id}`, payload);
export const deleteSample = (id) => http.del(`/api/sample/${id}`);

// 파일 업로드(FormData): http가 FormData를 감지해 Content-Type을 자동 처리
export const uploadSampleFiles = ({ subject, content, files }) => {
  const formData = new FormData();
  formData.append('subject', subject);
  formData.append('content', content);
  for (const file of files) {
    formData.append('file', file);
  }
  return http.post('/api/sample/files', formData);
};
