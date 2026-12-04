import { http } from './httpClient';

// 시험 문제은행 API
const BASE_PATH = '/api/v1/exam/question';

// 과목 목록
export const getSubjects = () => http.get(`${BASE_PATH}/subjects`);

// 과목별 문제 목록 (강사: 본인 문제만, 관리자: 전체)
export const getQuestions = (subjectCd) => http.get(BASE_PATH, { params: { subjectCd } });

// 문제 단건 (보기 포함)
export const getQuestion = (questionId) => http.get(`${BASE_PATH}/${questionId}`);

// 객관식 보기
export const getQuestionChoices = (questionId) => http.get(`${BASE_PATH}/${questionId}/choices`);

// payload: { subjectCd, answerTypeCd, questionText, subQuestion, correctAnswer, point, choices }
export const createQuestion = (payload) => http.post(BASE_PATH, payload);

// payload: 등록과 같음 (answerTypeCd는 기존 유형과 같아야 함)
export const updateQuestion = (questionId, payload) =>
  http.put(`${BASE_PATH}/${questionId}`, payload);

export const deleteQuestion = (questionId) => http.del(`${BASE_PATH}/${questionId}`);

// 문제은행 진입 전 비밀번호 재확인
export const verifyPassword = (pwd) => http.post('/api/v1/auth/verify-password', { pwd });

/*
 * getSubjects를 강사님 방식(fetch 직접 사용)으로 풀어 쓴 버전
 * 위의 한 줄짜리 getSubjects와 하는 일이 같습니다. 커밋 전에 지우세요.
 */
// export const getSubjectsByFetch = async () => {
//   // 1. 서버 주소 (httpClient의 BASE_URL과 같음)
//   const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

//   // 2. JWT 꺼내기 (httpClient의 tokenStore.get()과 같음)
//   const token = localStorage.getItem('_jwt_');

//   let fetchResult;
//   try {
//     // 3. 요청 보내기 (우리 백엔드는 'Bearer ' 접두어가 있어야 토큰을 인정함)
//     fetchResult = await fetch(`${baseUrl}${BASE_PATH}/subjects`, {
//       method: 'GET',
//       headers: token ? { Authorization: `Bearer ${token}` } : {},
//     });
//   } catch (e) {
//     // 서버가 꺼져 있거나 CORS 문제 등으로 요청 자체가 실패
//     throw new Error('네트워크 오류가 발생했습니다.', { cause: e });
//   }

//   // 4. 실패 응답(401, 403, 500 등) 확인
//   if (!fetchResult.ok) {
//     // 서버가 보낸 에러 본문(ApiResponse)에서 메시지를 꺼내고, 없으면 기본 문구
//     const errData = await fetchResult.json().catch(() => null);
//     const error = new Error(errData?.message || '잘못된 요청입니다.');
//     error.status = fetchResult.status; // 화면에서 403/404 등을 구분할 수 있게 보존
//     throw error;
//   }

//   // 5. JSON 변환 → { status, success, code, message, data }
//   const responseJson = await fetchResult.json();
//   return responseJson;
// };
