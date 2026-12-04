import { http } from './httpClient';

// 성공 응답이 공통 형식 { status, success, data, ... }이라 data만 꺼낸다.
const unwrap = (response) => response?.data ?? null;

const examPath = (courseId) => `/api/v1/courses/${courseId}/exams`;

/* ---------- 과정관리 > 시험 (강사·관리자) ---------- */

// 과정의 시험 목록 (삭제된 시험 제외)
export const getExams = (courseId) => http.get(examPath(courseId)).then(unwrap);

// 시험 상세 (문항 목록 questions 포함)
export const getExam = (courseId, examId) =>
  http.get(`${examPath(courseId)}/${examId}`).then(unwrap);

// payload: { examTypeCd, examName, timeLimitMin, openDt, closeDt, questionIds }
// 문제 배점 합이 100점이 아니면 400. 항상 비공개로 등록됨
export const createExam = (courseId, payload) =>
  http.post(examPath(courseId), payload).then(unwrap);

// payload: 등록과 같음. 공개된 시험·응시 기록이 있는 시험이면 409
export const updateExam = (courseId, examId, payload) =>
  http.put(`${examPath(courseId)}/${examId}`, payload).then(unwrap);

// 공개 (되돌릴 수 없음). 시작 일시가 비어 있으면 서버가 지금 시간으로 채움
export const showExam = (courseId, examId) =>
  http.patch(`${examPath(courseId)}/${examId}/show`).then(unwrap);

// 논리 삭제. 공개된 시험·응시 기록이 있는 시험이면 409
export const deleteExam = (courseId, examId) => http.del(`${examPath(courseId)}/${examId}`);

/* ---------- 과정관리 > 시험 > 결과·채점 (강사·관리자, EXAM:GRADE) ---------- */

// 수강생별 결과 목록 (미응시 포함, 이름순)
// [{ courseStudentId, memberName, loginId, submittedYn, submittedDt, score, pendingCount }]
export const getExamResults = (courseId, examId) =>
  http.get(`${examPath(courseId)}/${examId}/results`).then(unwrap);

// 한 학생의 답안지 (문항별 답·정답·점수·메모). 미제출이면 400
export const getExamAnswerSheet = (courseId, examId, courseStudentId) =>
  http.get(`${examPath(courseId)}/${examId}/results/${courseStudentId}`).then(unwrap);

// 채점 저장. grades: [{ questionId, score, gradeMemo }] (바꾼 문항만 보내도 됨)
// 점수는 0 ~ 배점, 소수 첫째 자리까지. 객관식 문항을 보내면 400 (자동 채점 결과 그대로)
// 결과 공개 후면 409. 저장 후 답안지를 돌려줌
export const saveExamGrades = (courseId, examId, courseStudentId, grades) =>
  http
    .put(`${examPath(courseId)}/${examId}/results/${courseStudentId}/grades`, { grades })
    .then(unwrap);

// 결과 공개 (되돌릴 수 없음). 채점 중 답안이 남아 있으면 400, 이미 공개면 409
export const openExamResult = (courseId, examId) =>
  http.patch(`${examPath(courseId)}/${examId}/result-open`).then(unwrap);

/* ---------- 성적 ---------- */

// 기수 성적표 (담당 과정 > 성적, 강사·관리자 EXAM:GRADE)
// { exams: [{ examId, examNo, examName, examTypeName, openDt, totalPoint, resultOpenYn,
//             submittedCount, studentCount, averageScore, maxScore, minScore }],
//   students: [{ courseStudentId, memberName, loginId, averageScore, rank,
//                scores: [{ examId, status: 'NONE' | 'PENDING' | 'DONE', score, rank }] }] }
// 평균·최고·최저·등수는 결과가 공개된 시험만 (미응시 0점), 공개 전이면 null. 같은 점수는 공동 등수
export const getExamScoreBoard = (courseId) =>
  http.get(`/api/v1/courses/${courseId}/exam-scores`).then(unwrap);

// 내 성적 (MENU > 성적, 수강생 EXAM:SUBMIT). 결과가 공개된 시험만. 수강생이 아니면 403
// exams는 최신 시험이 위, examNo는 MENU > 시험 목록의 번호와 같음
// { exams: [{ examId, examNo, examName, examTypeName, openDt, totalPoint, submittedYn, myScore,
//             averageScore, maxScore, myRank }], myAverage, classAverage, myRank, studentCount }
export const getMyExamScores = (courseId) =>
  http.get(`/api/v1/courses/${courseId}/my-exam-scores`).then(unwrap);

/* ---------- MENU > 시험 (수강생·강사·관리자) ---------- */

const publishedExamPath = (courseId) => `/api/v1/courses/${courseId}/published-exams`;

// 공개된 시험 목록 (문제·정답 없음). 수강생이면 제출 여부 submittedYn 포함
export const getPublishedExams = (courseId) => http.get(publishedExamPath(courseId)).then(unwrap);

// 시험지 (문제·보기만, 정답 없음). 응시 기간 안 + 아직 제출하지 않은 수강생만
// 시작 전·마감이면 400, 이미 제출했으면 409, 수강생이 아니면 403
export const getExamPaper = (courseId, examId) =>
  http.get(`${publishedExamPath(courseId)}/${examId}/paper`).then(unwrap);

// 답안 제출 + 자동 채점. answers: [{ questionId, answerText }] (시험의 모든 문제를 한 번에)
// 한 번만 제출 가능, 다시 보내면 409
export const submitExamAnswers = (courseId, examId, answers) =>
  http.post(`${publishedExamPath(courseId)}/${examId}/answers`, { answers }).then(unwrap);

// 내 결과. 결과 공개 전이면 resultOpenYn = 'N'만 (점수·정답 없음 → "채점 중입니다")
// 미응시면 submittedYn = 'N' (결과 공개 후에만 볼 수 있음, 0점 처리). 결과 공개 전 미응시면 400
export const getMyExamResult = (courseId, examId) =>
  http.get(`${publishedExamPath(courseId)}/${examId}/result`).then(unwrap);
