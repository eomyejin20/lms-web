/**
 * 응시·결과 화면에서 쓰는 상수와 계산 함수 (화면 없이 값만 다룸)
 * 채점 규칙은 백엔드 ExamAutoGrader와 같습니다.
 */

/** 문항 유형 코드 (CODE 테이블 ANSWER_TYPE) */
export const ANSWER_TYPE = {
  SINGLE: 'ANSWER_TYPE_SINGLE',
  MULTI: 'ANSWER_TYPE_MULTI',
  SHORT: 'ANSWER_TYPE_SHORT',
  ESSAY: 'ANSWER_TYPE_ESSAY',
};

/** 답안 최대 글자 수 (백엔드 SubmitAnswerVO @Size(max = 4000)) */
export const ANSWER_MAX_LENGTH = 4000;

/** 채점 결과 표시 (R 채점 중 / Y 정답 / N 오답 / H 부분 정답) */
export const GRADE_STATUS_LABEL = {
  R: '채점 중',
  Y: '정답',
  N: '오답',
  H: '부분 정답',
};

/* ---------- 브라우저 저장 (새로고침해도 시작 시각·작성한 답 유지) ---------- */

const startedKey = (memberId, examId) => `lms.exam.${memberId}.${examId}.startedAt`;
const draftKey = (memberId, examId) => `lms.exam.${memberId}.${examId}.draft`;

// localStorage는 막혀 있을 수 있어서(사생활 보호 모드 등) 실패해도 화면은 계속 동작하게 함
const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* 저장 못 해도 응시는 계속 */
  }
};
const remove = (key) => {
  try {
    localStorage.removeItem(key);
  } catch {
    /* 무시 */
  }
};

/** 이 시험을 시작한 시각 (ms). 시작 전이면 null */
export const loadStartedAt = (memberId, examId) => {
  const value = Number(read(startedKey(memberId, examId)));
  return Number.isFinite(value) && value > 0 ? value : null;
};

export const saveStartedAt = (memberId, examId, startedAt) =>
  write(startedKey(memberId, examId), String(startedAt));

/** 작성 중인 답 { [questionId]: string | number[] } */
export const loadDraft = (memberId, examId) => {
  try {
    return JSON.parse(read(draftKey(memberId, examId))) ?? {};
  } catch {
    return {};
  }
};

export const saveDraft = (memberId, examId, answers) =>
  write(draftKey(memberId, examId), JSON.stringify(answers));

/** 제출이 끝나면 저장해 둔 시작 시각·답을 지움 */
export const clearTakeStorage = (memberId, examId) => {
  remove(startedKey(memberId, examId));
  remove(draftKey(memberId, examId));
};

/* ---------- 시간 ---------- */

/**
 * 서버 시각과 내 컴퓨터 시각의 차이 (ms)
 * 내 컴퓨터 시계가 틀려도 타이머가 서버 기준으로 돌게 하려고 사용
 * serverNow: 'YYYY-MM-DDTHH:MI:SS' (서버 시간대 기준)
 */
export const getClockOffset = (serverNow) => {
  const server = serverNow ? new Date(serverNow).getTime() : NaN;
  return Number.isFinite(server) ? server - Date.now() : 0;
};

/**
 * 제출 마감 시각 (ms) = min(시작 시각 + 제한 시간, 시험 종료 일시)
 * 종료 일시가 없으면 제한 시간만 적용
 */
export const getDeadline = (startedAt, timeLimitMin, closeDt) => {
  const byLimit = startedAt + timeLimitMin * 60 * 1000;
  if (!closeDt) return byLimit;
  return Math.min(byLimit, new Date(closeDt).getTime());
};

/** 남은 시간(ms) → '59:07' / '1:02:03' */
export const formatRemaining = (ms) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
};

/* ---------- 답안 ---------- */

/** 복수 선택: 고른 번호를 넣거나 뺌 (항상 오름차순) */
export const toggleChoice = (selected, choiceNo) => {
  const list = Array.isArray(selected) ? selected : [];
  return list.includes(choiceNo)
    ? list.filter((no) => no !== choiceNo)
    : [...list, choiceNo].sort((a, b) => a - b);
};

/** 답을 했는지 (빈 문자열·빈 배열이면 안 한 것) */
export const isAnswered = (value) =>
  Array.isArray(value) ? value.length > 0 : String(value ?? '').trim() !== '';

/**
 * 화면의 답 → 제출 body
 * 서버는 시험의 모든 문제가 한 번씩 있어야 받으므로, 안 푼 문제도 answerText: null로 넣음
 * 복수 선택은 '1,3'처럼 쉼표로 이어 보냄
 */
export const toSubmitAnswers = (questions, answers) =>
  questions.map((q) => {
    const value = answers[q.questionId];
    let answerText = null;
    if (Array.isArray(value)) answerText = value.length ? value.join(',') : null;
    else if (value != null && String(value).trim() !== '') answerText = String(value);
    return { questionId: q.questionId, answerText };
  });

/** 결과 화면: 저장된 답 '1,3' → [1, 3] (객관식 보기에 표시용) */
export const parseChoiceNos = (text) =>
  String(text ?? '')
    .split(',')
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);

/** 점수 표시: 정수면 그대로, 소수면 한 자리 */
export const formatScore = (score) =>
  score == null ? '-' : Number.isInteger(score) ? String(score) : score.toFixed(1);
