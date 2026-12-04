import { http } from './httpClient';

// 백엔드 ApiResponse { status, success, code, message, data } 규격에서 data 추출
const unwrap = (response) => response?.data ?? null;

/**
 * 챗봇에게 메시지 전송
 * @param {string} message 사용자 입력 질문
 * @returns {Promise<{ message: string, navigationPath: string|null, navigationLabel: string|null }>}
 */
export const sendChatbotMessage = (message) =>
  http.post('/api/v1/chatbot/message', { message }).then(unwrap);
