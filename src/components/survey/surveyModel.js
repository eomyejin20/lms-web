// 설문 관리 화면에서 쓰는 상수, 데이터 변환, 저장 전 검사

// TODO(code): 팀 코드 데이터가 확정되면 백엔드 SurveyCode와 함께 수정
export const SURVEY_TYPES = [
  { code: 'SURVEY_TYPE_PRE', label: '사전 설문' },
  { code: 'SURVEY_TYPE_POST', label: '사후 설문' },
];

export const QUESTION_TYPES = [
  { value: 'SINGLE', label: '단일 선택' },
  { value: 'MULTIPLE', label: '다중 선택' },
  { value: 'TEXT', label: '직접 입력' },
];

export const MIN_OPTIONS = 2;

// 글자 수 제한이고, DB는 byte 기준이라 한글이 길면 서버에서 한 번 더 막는다.
export const TITLE_MAX_LENGTH = 200;

export const isChoiceType = (type) => type === 'SINGLE' || type === 'MULTIPLE';

export const isBlankText = (value) => !value.trim();

let keySeq = 0;
// 화면에서 목록 key로만 쓰고 서버로는 보내지 않는다.
const newKey = () => `k${(keySeq += 1)}`;

const createOption = (label = '') => ({ key: newKey(), label });

export const createQuestion = () => ({ key: newKey(), text: '', type: '', options: [] });

// 처음 [추가]를 누르면 최소 개수만큼 한 번에 만든다.
export const createInitialOptions = () => Array.from({ length: MIN_OPTIONS }, () => createOption());

export const canDeleteOption = (options) => options.length > MIN_OPTIONS;

// afterKey 칸 바로 다음에 빈 칸을 넣는다. 못 찾으면 맨 끝에 넣는다.
export const insertOption = (options, afterKey) => {
  const index = options.findIndex((option) => option.key === afterKey);
  const at = index === -1 ? options.length : index + 1;
  return [...options.slice(0, at), createOption(), ...options.slice(at)];
};

// 서버 템플릿 목록을 사전/사후 탭별 편집 상태로 바꾼다.
export const toTemplatesByType = (templates) =>
  Object.fromEntries(
    SURVEY_TYPES.map(({ code }) => {
      const template = templates.find((t) => t.surveyTypeCd === code);
      const questions = (template?.questions ?? []).map(({ question }) => ({
        key: newKey(),
        text: question?.text ?? '',
        type: question?.type ?? '',
        options: (question?.options ?? []).map((option) => createOption(option.label ?? '')),
      }));
      return [
        code,
        {
          surveyId: template?.surveyId ?? null,
          title: template?.title ?? '',
          deployed: Boolean(template?.deployed),
          questions,
        },
      ];
    }),
  );

// 문항 하나의 빈 칸 상태. 화면 표시와 저장 전 검사에 같이 쓴다.
export const getQuestionErrors = (question) => {
  const choice = isChoiceType(question.type);
  return {
    blankText: isBlankText(question.text),
    blankType: !question.type,
    blankOption: choice && question.options.some((option) => isBlankText(option.label)),
    fewOptions: choice && question.options.length < MIN_OPTIONS,
  };
};

// 문제가 있으면 안내 문구, 없으면 null
export const validateQuestions = (questions) => {
  for (const question of questions) {
    const errors = getQuestionErrors(question);
    if (errors.blankText || errors.blankOption) return '빈 칸을 입력해주세요.';
    if (errors.blankType) return '설문 종류를 선택해주세요.';
    if (errors.fewOptions) return `선택지는 ${MIN_OPTIONS}개 이상이어야 합니다.`;
  }
  return null;
};

export const toSavePayload = ({ group, type, title, questions }) => ({
  surveyGroupCd: group,
  surveyTypeCd: type,
  title: title.trim(),
  questions: questions.map((question) => ({
    type: question.type,
    text: question.text.trim(),
    options: isChoiceType(question.type)
      ? question.options.map((option) => ({ label: option.label.trim() }))
      : [],
  })),
});
