/**
 * 문제은행 화면에서 쓰는 상수와 변환 함수 (화면 없이 값만 다룸)
 * 정답 저장 규칙은 백엔드 QuestionsServiceImpl.validateQuestion과 같습니다.
 */

/** 객관식 보기 개수 (백엔드 CHOICE_COUNT와 같음) */
export const CHOICE_COUNT = 4;

/** 정답 최대 글자 수 (백엔드 @Size(max = 150)) */
export const ANSWER_MAX_LENGTH = 150;

/** 보기 최대 글자 수 (백엔드 @Size(max = 500)) */
export const CHOICE_MAX_LENGTH = 500;

/** 문항 유형 코드 */
export const ANSWER_TYPE = {
  SINGLE: 'ANSWER_TYPE_SINGLE',
  MULTI: 'ANSWER_TYPE_MULTI',
  SHORT: 'ANSWER_TYPE_SHORT',
  ESSAY: 'ANSWER_TYPE_ESSAY',
};

/** 등록 폼의 유형 선택 목록 */
export const ANSWER_TYPE_OPTIONS = [
  { code: ANSWER_TYPE.SINGLE, name: '객관식 - 단일선택' },
  { code: ANSWER_TYPE.MULTI, name: '객관식 - 복수선택' },
  { code: ANSWER_TYPE.SHORT, name: '주관식 - 단답형' },
  { code: ANSWER_TYPE.ESSAY, name: '주관식 - 서술형' },
];

/** 객관식(보기가 있는 유형)인지 */
export const isChoiceType = (answerTypeCd) =>
  answerTypeCd === ANSWER_TYPE.SINGLE || answerTypeCd === ANSWER_TYPE.MULTI;

/** 정답 문자열("1,3") → 보기 번호 배열([1, 3]) */
export const toAnswerNumbers = (correctAnswer) =>
  (correctAnswer ?? '')
    .split(',')
    .map(Number)
    .filter((no) => no >= 1 && no <= CHOICE_COUNT);

/** 빈 폼 (등록 화면 처음 값) */
export const createEmptyForm = (subjectCd) => ({
  subjectCd: subjectCd ?? '',
  answerTypeCd: ANSWER_TYPE.SINGLE,
  questionText: '',
  subQuestion: '',
  point: '',
  choices: Array(CHOICE_COUNT).fill(''),
  answerNumbers: [], // 객관식 정답 (보기 번호)
  answerText: '', // 주관식 정답 (서술형은 모범답안)
});

/** 문제 단건 조회 결과 → 폼 값 (수정 화면 처음 값) */
export const toForm = (question) => {
  const choices = Array(CHOICE_COUNT).fill('');
  (question.choices ?? []).forEach((choice) => {
    choices[choice.choiceNo - 1] = choice.content;
  });
  const choiceType = isChoiceType(question.answerTypeCd);

  return {
    subjectCd: question.subjectCd,
    answerTypeCd: question.answerTypeCd,
    questionText: question.questionText ?? '',
    subQuestion: question.subQuestion ?? '',
    point: String(question.point ?? ''),
    choices,
    answerNumbers: choiceType ? toAnswerNumbers(question.correctAnswer) : [],
    answerText: choiceType ? '' : (question.correctAnswer ?? ''),
  };
};

/**
 * 폼 값 검사. 문제가 있으면 안내 문구, 없으면 빈 문자열.
 * 서버에서도 같은 검사를 하지만, 보내기 전에 먼저 알려 주려고 화면에서도 확인합니다.
 */
export const validateForm = (form) => {
  if (!form.subjectCd) return '과목을 선택해주세요.';
  if (!form.questionText.trim()) return '문제 내용을 입력해주세요.';

  const point = Number(form.point);
  if (!Number.isInteger(point) || point <= 0) return '배점은 1 이상의 정수로 입력해주세요.';

  if (isChoiceType(form.answerTypeCd)) {
    if (form.choices.some((choice) => !choice.trim())) return '보기 4개를 모두 입력해주세요.';
    if (form.choices.some((choice) => choice.length > CHOICE_MAX_LENGTH)) {
      return `보기는 ${CHOICE_MAX_LENGTH}자까지 입력할 수 있습니다.`;
    }
    if (form.answerNumbers.length === 0) return '정답 보기를 선택해주세요.';
    if (form.answerTypeCd === ANSWER_TYPE.SINGLE && form.answerNumbers.length !== 1) {
      return '단일선택은 정답을 1개만 선택할 수 있습니다.';
    }
    return '';
  }

  if (!form.answerText.trim()) {
    return form.answerTypeCd === ANSWER_TYPE.ESSAY ? '모범답안을 입력해주세요.' : '정답을 입력해주세요.';
  }
  if (form.answerText.length > ANSWER_MAX_LENGTH) {
    return `정답은 ${ANSWER_MAX_LENGTH}자까지 입력할 수 있습니다.`;
  }
  return '';
};

/** 폼 값 → 등록·수정 API 바디 */
export const toPayload = (form) => {
  const choiceType = isChoiceType(form.answerTypeCd);

  return {
    subjectCd: form.subjectCd,
    answerTypeCd: form.answerTypeCd,
    questionText: form.questionText.trim(),
    subQuestion: form.subQuestion.trim() || null,
    point: Number(form.point),
    // 복수선택 정답은 오름차순 쉼표 구분 ("1,3")
    correctAnswer: choiceType
      ? [...form.answerNumbers].sort((a, b) => a - b).join(',')
      : form.answerText.trim(),
    // 주관식은 보기를 보내지 않음 (서버: 보기 0개여야 함)
    choices: choiceType ? form.choices.map((content) => ({ content: content.trim() })) : null,
  };
};

/** API 에러 → 화면 문구 (입력값 오류면 첫 번째 필드 사유까지) */
export const toErrorMessage = (error) => {
  const reason = error?.data?.errors?.[0]?.reason;
  return reason ? `${error.message} (${reason})` : error?.message || '요청에 실패했습니다.';
};
