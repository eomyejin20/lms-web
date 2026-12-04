/**
 * 채점 화면에서 쓰는 계산 함수 (화면 없이 값만 다룸)
 * 검증 규칙은 백엔드 ExamGradeRule / GradeItemVO와 같습니다.
 */

import { ANSWER_TYPE } from '../student/examTakeModel';

/** 채점 메모 최대 글자 수 (백엔드 @Size(max = 150)) */
export const GRADE_MEMO_MAX_LENGTH = 150;

/**
 * 강사가 점수를 바꿀 수 있는 문항인지 (백엔드 ExamGradeRule.isManualGradable과 같음)
 * 객관식(단일·복수 선택)은 정답이 정해져 있어 자동 채점 결과 그대로 → false
 */
export const isManualGradable = (question) =>
  question.answerTypeCd !== ANSWER_TYPE.SINGLE && question.answerTypeCd !== ANSWER_TYPE.MULTI;

/**
 * 답안지 → 입력 칸 처음 값 { [questionId]: { score: '12.5', memo: '...' } }
 * 채점 중(점수 null)이면 빈 칸
 */
export const toEdits = (sheet) =>
  Object.fromEntries(
    (sheet?.questions ?? []).map((q) => [
      q.questionId,
      { score: q.score == null ? '' : String(q.score), memo: q.gradeMemo ?? '' },
    ]),
  );

/** 점수 입력값 검사. 문제가 있으면 안내 문구, 없으면 빈 문자열 */
export const validateScore = (text, point) => {
  if (String(text).trim() === '') return '';
  const score = Number(text);
  if (!Number.isFinite(score) || score < 0 || score > point) {
    return `0 ~ ${point}점`;
  }
  if (Math.abs(score * 10 - Math.round(score * 10)) > 1e-9) return '소수 첫째 자리까지';
  return '';
};

/**
 * 바뀐 문항만 저장 요청으로 (점수를 비운 문항은 보내지 않음 → 그대로 채점 중)
 * @returns [{ questionId, score, gradeMemo }]
 */
export const toChangedGrades = (sheet, edits) =>
  (sheet?.questions ?? []).flatMap((q) => {
    const edit = edits[q.questionId];
    if (!isManualGradable(q)) return []; // 객관식은 보내지 않음 (서버도 400)
    if (!edit || String(edit.score).trim() === '') return [];
    const score = Number(edit.score);
    const memo = edit.memo.trim();
    const sameScore = q.score != null && Number(q.score) === score;
    const sameMemo = (q.gradeMemo ?? '') === memo;
    if (sameScore && sameMemo) return [];
    return [{ questionId: q.questionId, score, gradeMemo: memo || null }];
  });

/** 입력 칸 중 형식이 틀린 칸이 있는지 */
export const hasInvalidScore = (sheet, edits) =>
  (sheet?.questions ?? []).some((q) => validateScore(edits[q.questionId]?.score ?? '', q.point));

/* ---------- 필터 (화면에서만 거름) ---------- */

/** 왼쪽 학생 목록 필터 */
export const STUDENT_FILTERS = [
  { key: 'all', label: '전체' },
  { key: 'pending', label: '채점 남은 학생' },
];

/** 채점 중(R) 문항이 남은 학생만 */
export const filterStudents = (results, filter) =>
  filter === 'pending' ? results.filter((r) => r.pendingCount > 0) : results;

/** 오른쪽 답안지 문항 필터 */
export const QUESTION_FILTERS = [
  { key: 'all', label: '전체 문항' },
  { key: 'pending', label: '채점 중' },
  { key: 'manual', label: '단답·서술' },
];

/**
 * 문항 필터 (문항 번호는 시험 원래 순서 그대로 유지)
 * - pending: 아직 채점하지 않은 문항 (저장하면 목록에서 빠짐)
 * - manual: 강사가 점수를 바꿀 수 있는 문항 (단답·서술)
 * @returns [{ question, number }]
 */
export const filterQuestions = (questions, filter) =>
  (questions ?? [])
    .map((question, index) => ({ question, number: index + 1 }))
    .filter(({ question }) => {
      if (filter === 'pending') return question.gradeStatus === 'R';
      if (filter === 'manual') return isManualGradable(question);
      return true;
    });

/** 목록 한 줄의 채점 상태 */
export const getGradeProgress = (result) => {
  if (result.submittedYn !== 'Y') return { key: 'none', label: '미응시' };
  if (result.pendingCount > 0) return { key: 'pending', label: `채점 중 ${result.pendingCount}건` };
  return { key: 'done', label: '채점 완료' };
};
