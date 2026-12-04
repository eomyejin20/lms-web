/**
 * 시험 화면에서 쓰는 상수와 변환 함수 (화면 없이 값만 다룸)
 * 검증 규칙은 백엔드 ExamManageServiceImpl / RegistExamVO와 같습니다.
 */

/** 시험 총점 (문제 배점 합이 정확히 이 값이어야 저장 가능) */
export const EXAM_TOTAL_POINT = 100;

/** 시험 이름 최대 글자 수 (백엔드 @Size(max = 30)) */
export const EXAM_NAME_MAX_LENGTH = 30;

/** 제한 시간 최대 (분, 백엔드 @Max(9999)) */
export const TIME_LIMIT_MAX = 9999;

/**
 * 시험 유형 (CODE 테이블 PARENT_CODE_ID = 'EXAM_TYPE')
 * 아직 코드 조회 API가 없어서 화면에 고정. 코드가 바뀌면 같이 바꿔야 함
 */
export const EXAM_TYPE_OPTIONS = [
  { code: 'EXAM_TYPE_REGULAR', name: '정규시험' },
  { code: 'EXAM_TYPE_COMPETENCY', name: '역량평가' },
  { code: 'EXAM_TYPE_FINAL', name: '종합평가' },
  { code: 'EXAM_TYPE_IRREGULAR', name: '비정규평가' },
];

/** '2026-11-25T09:00' → '2026.11.25 09:00' */
export const formatDateTime = (value) =>
  value ? value.replace('T', ' ').replaceAll('-', '.') : '';

/** 응시 기간 표시. 시작이 없으면 '공개 시 시작', 종료가 없으면 '마감 없음' */
export const formatPeriod = (openDt, closeDt) => {
  const start = openDt ? formatDateTime(openDt) : '공개 시 시작';
  const end = closeDt ? formatDateTime(closeDt) : '마감 없음';
  return `${start} ~ ${end}`;
};

/**
 * 공개된 시험의 응시 상태 (수강생 화면)
 * - 결과가 공개됐거나 종료 일시가 지났으면 마감
 * - 시작 전이면 예정, 그 외 응시 가능
 */
export const getExamStatus = (exam, now = new Date()) => {
  if (exam.resultOpenYn === 'Y') return { key: 'closed', label: '마감' };
  if (exam.closeDt && new Date(exam.closeDt) < now) return { key: 'closed', label: '마감' };
  if (exam.openDt && new Date(exam.openDt) > now) return { key: 'upcoming', label: '예정' };
  return { key: 'open', label: '응시 가능' };
};

/** 빈 폼 (등록 화면 처음 값) */
export const createEmptyForm = () => ({
  examTypeCd: EXAM_TYPE_OPTIONS[0].code,
  examName: '',
  timeLimitMin: '',
  openDt: '',
  closeDt: '',
  // 고른 문제 [{ questionId, subjectName, answerTypeName, questionText, point }] (순서 = 문항 순서)
  questions: [],
});

/** 시험 상세 → 폼 값 (수정 화면 처음 값) */
export const toForm = (exam) => ({
  examTypeCd: exam.examTypeCd,
  examName: exam.examName ?? '',
  timeLimitMin: String(exam.timeLimitMin ?? ''),
  openDt: exam.openDt ?? '',
  closeDt: exam.closeDt ?? '',
  questions: (exam.questions ?? []).map((q) => ({
    questionId: q.questionId,
    subjectName: q.subjectName,
    answerTypeName: q.answerTypeName,
    questionText: q.questionText,
    point: q.point,
  })),
});

/** 고른 문제 배점 합 */
export const sumPoint = (questions) => questions.reduce((sum, q) => sum + (q.point ?? 0), 0);

/** 배열을 무작위 순서로 섞은 새 배열 (피셔-예이츠) */
const shuffle = (items, random = Math.random) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

/**
 * 랜덤 출제: 문제 목록(pool)에서 배점 합이 정확히 target(100점)이 되는 문제를 무작위로 고름
 * - 문제를 섞은 뒤 "몇 점을 만들 수 있는지"를 차례로 기록 (0/1 배낭 방식, 문제마다 한 번만 사용)
 * - 섞는 순서가 매번 달라서 누를 때마다 다른 조합이 나옴
 * @param pool [{ point, ... }] 배점은 1 이상의 정수
 * @returns 고른 문제 배열 (무작위 순서), 100점을 만들 수 없으면 null
 */
export const pickRandomQuestions = (pool, target = EXAM_TOTAL_POINT, random = Math.random) => {
  const shuffled = shuffle(
    pool.filter((q) => Number.isInteger(q.point) && q.point > 0),
    random,
  );
  // reach[s] = s점을 처음 만든 방법 { index: 마지막에 더한 문제, from: 그 문제를 더하기 전 점수 }
  const reach = new Array(target + 1).fill(undefined);
  reach[0] = null;
  shuffled.forEach((question, index) => {
    // 큰 점수부터 거꾸로 채워야 같은 문제를 두 번 쓰지 않음
    for (let s = target; s >= question.point; s -= 1) {
      if (reach[s] === undefined && reach[s - question.point] !== undefined) {
        reach[s] = { index, from: s - question.point };
      }
    }
  });
  if (reach[target] === undefined) return null;

  const picked = [];
  for (let s = target; s > 0; s = reach[s].from) {
    picked.push(shuffled[reach[s].index]);
  }
  return shuffle(picked, random);
};

/**
 * 폼 값 검사. 문제가 있으면 안내 문구, 없으면 빈 문자열.
 * 서버에서도 같은 검사를 하지만, 보내기 전에 먼저 알려 주려고 화면에서도 확인합니다.
 */
export const validateForm = (form) => {
  if (!form.examTypeCd) return '시험 유형을 선택해주세요.';
  if (!form.examName.trim()) return '시험 이름을 입력해주세요.';
  if (form.examName.trim().length > EXAM_NAME_MAX_LENGTH) {
    return `시험 이름은 최대 ${EXAM_NAME_MAX_LENGTH}자까지 입력 가능합니다.`;
  }
  const minutes = Number(form.timeLimitMin);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > TIME_LIMIT_MAX) {
    return `제한 시간은 1분 이상 ${TIME_LIMIT_MAX}분 이하로 입력해주세요.`;
  }
  if (form.closeDt && !form.openDt) return '종료 일시를 정하려면 시작 일시도 입력해주세요.';
  if (form.closeDt && form.openDt && form.closeDt < form.openDt) {
    return '응시 종료 일시는 시작 일시 이후여야 합니다.';
  }
  if (form.questions.length === 0) return '문제를 1개 이상 선택해주세요.';
  const total = sumPoint(form.questions);
  if (total !== EXAM_TOTAL_POINT)
    return `시험 총점은 ${EXAM_TOTAL_POINT}점이어야 합니다. (현재 ${total}점)`;
  return '';
};

/** 폼 값 → 요청 body (빈 일시는 null) */
export const toPayload = (form) => ({
  examTypeCd: form.examTypeCd,
  examName: form.examName.trim(),
  timeLimitMin: Number(form.timeLimitMin),
  openDt: form.openDt || null,
  closeDt: form.closeDt || null,
  questionIds: form.questions.map((q) => q.questionId),
});
