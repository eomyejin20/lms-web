/**
 * 성적 화면에서 쓰는 표시 함수 (화면 없이 값만 다룸)
 * 계산 규칙은 백엔드 ExamScoreCalculator와 같습니다.
 * - 결과가 공개된 시험만 성적 확정 → 평균에 들어감 (미응시 0점, 가중치 없음)
 */
import { formatScore } from '../student/examTakeModel';

/** 성적표 칸 상태 (백엔드 ScoreCellVO.status) */
export const SCORE_CELL = {
  NONE: 'NONE', // 미응시
  PENDING: 'PENDING', // 채점 중
  DONE: 'DONE', // 채점 완료
};

/** 결과가 공개된 시험인지 (= 성적 확정) */
export const isResultOpen = (exam) => exam?.resultOpenYn === 'Y';

/**
 * 성적표 칸 표시
 * - 미응시: 결과 공개된 시험이면 0점으로 계산된다는 표시
 * - 채점 중: 지금까지 채점된 점수 + "채점 중"
 */
export const getCellView = (cell, exam) => {
  const rankText = cell?.rank != null ? `${cell.rank}등` : '';
  if (!cell || cell.status === SCORE_CELL.NONE) {
    return {
      key: 'none',
      label: '미응시',
      sub: isResultOpen(exam) ? ['0점 처리', rankText].filter(Boolean).join(' · ') : '',
    };
  }
  if (cell.status === SCORE_CELL.PENDING) {
    return { key: 'pending', label: formatScore(cell.score), sub: '채점 중' };
  }
  return { key: 'done', label: formatScore(cell.score), sub: rankText };
};

/** 등수 "3등" / 반 인원이 있으면 "3 / 20등" (등수가 없으면 '-') */
export const formatRank = (rank, studentCount) => {
  if (rank == null) return '-';
  return studentCount ? `${rank} / ${studentCount}등` : `${rank}등`;
};

/** 등수순 정렬 (등수 없는 학생은 뒤로, 같은 등수는 원래 순서(이름순) 유지) */
export const sortByRank = (students) =>
  [...students].sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));

/** 응시 현황 "3 / 5명" */
export const formatSubmitted = (exam) =>
  `${exam.submittedCount ?? 0} / ${exam.studentCount ?? 0}명`;

/** 점수 "85 / 100" (점수가 없으면 '-') */
export const formatScoreOf = (score, totalPoint) =>
  score == null ? '-' : `${formatScore(score)} / ${totalPoint}`;

export { formatScore };
