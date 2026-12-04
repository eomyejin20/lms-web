import { http } from './httpClient';

// 설문 API. 성공 응답이 공통 형식 { status, success, data, ... }이라 data만 꺼낸다.
const unwrap = (response) => response?.data ?? null;

// 관리자: 설문 관리
export const getSurveyGroups = () => http.get('/api/v1/system/surveys/groups').then(unwrap);

// 같은 이름이 있으면 409. 응답: { code, name }
export const createSurveyGroup = (name) =>
  http.post('/api/v1/system/surveys/groups', { name }).then(unwrap);

export const getSurveyTemplates = (surveyGroupCd) =>
  http.get('/api/v1/system/surveys', { params: { surveyGroupCd } }).then(unwrap);

// 저장된 템플릿 ID 반환
export const saveSurveyTemplate = (payload) =>
  http.put('/api/v1/system/surveys', payload).then(unwrap);

export const saveSurveyTitle = (payload) =>
  http.patch('/api/v1/system/surveys/title', payload).then(unwrap);

// 관리자: 배포
export const getDeployCourses = () => http.get('/api/v1/system/surveys/courses').then(unwrap);

// 지금 화면에서는 안 씀
export const getDeployableTemplates = () =>
  http.get('/api/v1/system/surveys/templates').then(unwrap);

export const getCourseSurveys = (courseId) =>
  http.get(`/api/v1/courses/${courseId}/surveys`).then(unwrap);

// 응답이 있으면 409
export const cancelCourseSurvey = (courseSurveyId) =>
  http.del(`/api/v1/course-surveys/${courseSurveyId}`);

// payload: { surveyId, title }
export const deployCourseSurvey = (courseId, payload) =>
  http.post(`/api/v1/courses/${courseId}/surveys`, payload).then(unwrap);

// 관리자: 설문 결과
export const getSurveyRespondents = (courseSurveyId) =>
  http.get(`/api/v1/course-surveys/${courseSurveyId}/answers`).then(unwrap);

// { title, memberName, loginId, submittedDt, questions, items: [{ questionId, choiceNos, answerText }] }
export const getSurveyAnswerSheet = (courseSurveyId, answerId) =>
  http.get(`/api/v1/course-surveys/${courseSurveyId}/answers/${answerId}`).then(unwrap);

// 수강생
// 과정에 배포된 설문. enrolled는 내가 그 과정 수강생인지, answered는 이미 응답했는지
export const getMySurveys = (courseId) =>
  http.get('/api/v1/course-surveys/my', { params: { courseId } }).then(unwrap);

// 이미 참여한 설문이면 409
export const getSurveyDetail = (courseSurveyId) =>
  http.get(`/api/v1/course-surveys/${courseSurveyId}`).then(unwrap);

// payload: { items: [{ questionId, choiceNos } 또는 { questionId, answerText }] }
export const submitSurveyAnswer = (courseSurveyId, payload) =>
  http.post(`/api/v1/course-surveys/${courseSurveyId}/answers`, payload);
