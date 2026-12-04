// 수강생 설문 응답 화면의 데이터 변환과 제출 전 검사
import { isChoiceType } from '../surveyModel';

// { [questionId]: { choiceNos: [], answerText: '' } }
export const createAnswers = (questions) =>
  Object.fromEntries(
    questions.map(({ questionId }) => [questionId, { choiceNos: [], answerText: '' }]),
  );

// 단일 선택은 고른 보기로 바꾸고, 다중 선택은 넣었다 뺐다 한다.
export const toggleChoice = (answer, type, no) => {
  if (type === 'SINGLE') return { ...answer, choiceNos: [no] };
  const choiceNos = answer.choiceNos.includes(no)
    ? answer.choiceNos.filter((value) => value !== no)
    : [...answer.choiceNos, no];
  return { ...answer, choiceNos };
};

const isAnswered = (question, answer) =>
  isChoiceType(question.type) ? answer.choiceNos.length > 0 : answer.answerText.trim() !== '';

export const findUnansweredIds = (questions, answers) =>
  questions
    .filter(({ questionId, question }) => !isAnswered(question, answers[questionId]))
    .map(({ questionId }) => questionId);

export const toSubmitPayload = (questions, answers) => ({
  items: questions.map(({ questionId, question }) => {
    const answer = answers[questionId];
    return isChoiceType(question.type)
      ? { questionId, choiceNos: [...answer.choiceNos].sort((a, b) => a - b) }
      : { questionId, answerText: answer.answerText.trim() };
  }),
});

// 예) 10 / 11
export const formatParticipation = ({ responseCnt, studentCnt }) =>
  `${responseCnt ?? 0} / ${studentCnt ?? 0}`;
