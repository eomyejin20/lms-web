import { useState, useRef, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { sendChatbotMessage } from '../../api/chatbotApi';
import { isStaff, isAdmin, hasAnyPermission } from '../../router/roles';
import styles from './ChatbotWidget.module.css';

const SUGGESTION_CANDIDATES_STUDENT = [
  { text: '오늘 시간표 어디서 봐?' },
  {
    text: '과제는 어디서 제출해?',
    requiredActions: ['HW:SUBMIT', 'HW:VIEW_OWN', 'HW:VIEW_ALL', 'HW:CREATE'],
  },
  {
    text: '강의자료 어디서 다운받아?',
    requiredActions: ['MATERIAL:DOWNLOAD', 'MATERIAL:VIEW_OWN', 'MATERIAL:VIEW_ALL', 'MATERIAL:CREATE'],
  },
  {
    text: '설문조사 어디서 참여해?',
    requiredActions: ['SURVEY:SUBMIT', 'SURVEY:VIEW_OWN', 'SURVEY:VIEW_ALL', 'SURVEY:CREATE'],
  },
  {
    text: '시험은 어디서 응시해?',
    requiredActions: ['EXAM:SUBMIT', 'EXAM:VIEW_OWN', 'EXAM:VIEW_ALL', 'EXAM:CREATE'],
  },
];

const SUGGESTION_CANDIDATES_STAFF = [
  {
    text: '과제 출제 및 채점 어디서 해?',
    requiredActions: ['HW:VIEW_OWN', 'HW:VIEW_ALL', 'HW:CREATE'],
  },
  {
    text: '수강생 명단 어디서 확인해?',
    requiredActions: ['STUDENT:VIEW', 'STUDENT:VIEW_ALL', 'STUDENT:ASSIGN'],
  },
  {
    text: '시험 문제 출제는 어디서 해?',
    requiredActions: ['EXAM:VIEW_OWN', 'EXAM:VIEW_ALL', 'EXAM:CREATE', 'QUESTION:VIEW', 'QUESTION:CREATE'],
  },
  {
    text: '강의자료 업로드는 어디서 해?',
    requiredActions: ['MATERIAL:VIEW_OWN', 'MATERIAL:VIEW_ALL', 'MATERIAL:CREATE'],
  },
  {
    text: '담당 과정 시간표 어디서 봐?',
    requiredActions: ['TIMETABLE:VIEW_OWN', 'TIMETABLE:VIEW_ALL', 'TIMETABLE:EDIT'],
  },
  {
    text: '수강생 상담 기록 어디서 해?',
    requiredActions: ['CONSULT:VIEW', 'CONSULT:VIEW_ALL', 'CONSULT:CREATE'],
  },
  {
    text: '과정 개설과 관리는 어디서 해?',
    minRole: 'ADMIN',
    requiredActions: ['COURSE:VIEW_ALL', 'COURSE:CREATE', 'COURSE:EDIT', 'COURSE:DELETE'],
  },
];

function getEligibleSuggestions(member, staff) {
  const candidates = staff ? SUGGESTION_CANDIDATES_STAFF : SUGGESTION_CANDIDATES_STUDENT;
  return candidates
    .filter((item) => {
      if (item.minRole === 'ADMIN' && !isAdmin(member)) return false;
      if (item.requiredActions && !hasAnyPermission(member, item.requiredActions)) return false;
      return true;
    })
    .map((item) => item.text);
}

function pickRandomSuggestions(member, staff, excludeText = '') {
  const eligible = getEligibleSuggestions(member, staff);
  const filtered =
    excludeText && eligible.length > 4
      ? eligible.filter((item) => item !== excludeText)
      : eligible;
  const list = [...filtered];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.slice(0, 4);
}

function buildWelcomeMessage(member, staff) {
  const name = member?.memberName ? `${member.memberName}님` : '회원님';
  const roleText = member?.roleName || (staff ? '강사/관리자' : '수강생');
  return {
    id: 'welcome',
    sender: 'bot',
    text: `안녕하세요, ${name}! LMS 어시스턴트입니다.\n현재 [${roleText}] 권한에 맞춰 이용 가능한 메뉴 위치와 사용법을 안내해 드립니다.\n궁금하신 메뉴나 작업 위치를 편하게 물어보세요.`,
  };
}

function ChatInputForm({ loading, onSend }) {
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || loading) return;
    setInputValue('');
    onSend(trimmed);
  };

  return (
    <form className={styles.inputForm} onSubmit={handleSubmit}>
      <input
        ref={inputRef}
        type="text"
        className={styles.inputField}
        placeholder="궁금한 메뉴나 기능을 입력하세요..."
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        maxLength={500}
        disabled={loading}
      />
      <button
        type="submit"
        className={styles.sendButton}
        disabled={!inputValue.trim() || loading}
        aria-label="메시지 전송"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
          <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
        </svg>
      </button>
    </form>
  );
}

export default function ChatbotWidget() {
  const navigate = useNavigate();
  const member = useSelector((state) => state.auth.member);
  const memberId = member?.id ?? null;
  const staff = isStaff(member);
  const welcomeMessage = buildWelcomeMessage(member, staff);

  const [isOpen, setIsOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [prevMemberId, setPrevMemberId] = useState(memberId);

  // 로그인 계정이 바뀌면 이전 사용자의 대화 내역과 위젯 상태를 초기화 (렌더 중 상태 보정 패턴)
  if (memberId !== prevMemberId) {
    setPrevMemberId(memberId);
    setMessages([]);
    setSuggestions([]);
    setIsOpen(false);
  }

  const messagesEndRef = useRef(null);
  const idCounter = useRef(1);

  // 메시지 목록 갱신 시 자동 스크롤
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, isOpen]);

  const handleSend = async (textToSend) => {
    const text = (textToSend ?? '').trim();
    if (!text || loading) return;

    idCounter.current += 1;
    const userMsg = {
      id: `user-${idCounter.current}`,
      sender: 'user',
      text,
    };

    setMessages((prev) => [...prev, userMsg]);
    setSuggestions(pickRandomSuggestions(member, staff, text));
    setLoading(true);

    try {
      const res = await sendChatbotMessage(text);
      idCounter.current += 1;
      const botMsg = {
        id: `bot-${idCounter.current}`,
        sender: 'bot',
        text: res?.message || '답변을 생성하지 못했습니다.',
        navigationPath: res?.navigationPath || null,
        navigationLabel: res?.navigationLabel || null,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      idCounter.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-err-${idCounter.current}`,
          sender: 'bot',
          text: '챗봇 서버와 통신 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleOpen = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        setSuggestions(pickRandomSuggestions(member, staff));
      }
      return next;
    });
  };

  const handleNavigate = (path) => {
    if (!path) return;
    navigate(path);
  };

  return (
    <>
      {/* 플로팅 토글 버튼 (FAB) */}
      <button
        type="button"
        className={styles.fabButton}
        onClick={handleToggleOpen}
        aria-label={isOpen ? '챗봇 닫기' : '챗봇 열기'}
        title="LMS 어시스턴트"
      >
        {isOpen ? (
          <svg className={styles.fabIcon} viewBox="0 0 24 24" fill="currentColor">
            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
          </svg>
        ) : (
          <svg className={styles.fabIcon} viewBox="0 0 24 24" fill="currentColor">
            <path d="M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z" />
          </svg>
        )}
      </button>

      {/* 챗봇 대화창 팝업 */}
      {isOpen && (
        <section
          className={styles.chatWindow}
          aria-label="LMS AI 챗봇 안내창"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setIsOpen(false);
          }}
        >
          {/* 상단 헤더 */}
          <header className={styles.chatHeader}>
            <div className={styles.headerTitleWrapper}>
              <div>
                <h3 className={styles.headerTitle}>LMS 어시스턴트</h3>
                <span className={styles.roleBadge}>
                  {member?.roleName || (staff ? '강사/관리자' : '수강생')}
                </span>
              </div>
            </div>
            <button
              type="button"
              className={styles.closeButton}
              onClick={() => setIsOpen(false)}
              aria-label="채팅창 닫기"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
              </svg>
            </button>
          </header>

          {/* 대화 메시지 목록 */}
          <div className={styles.messageList}>
            {[welcomeMessage, ...messages].map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg.id}
                  className={`${styles.messageRow} ${isUser ? styles.userRow : styles.botRow}`}
                >
                  <span className={styles.senderLabel}>
                    {isUser ? '나' : 'LMS 어시스턴트'}
                  </span>
                  <div className={`${styles.bubble} ${isUser ? styles.userBubble : styles.botBubble}`}>
                    {msg.text}
                  </div>

                  {/* 바로가기 버튼 */}
                  {!isUser && msg.navigationPath && (
                    <button
                      type="button"
                      className={styles.navButton}
                      onClick={() => handleNavigate(msg.navigationPath)}
                    >
                      {msg.navigationLabel || '해당 화면으로 바로가기'} →
                    </button>
                  )}
                </div>
              );
            })}

            {/* AI 답변 대기 로딩 버블 */}
            {loading && (
              <div className={`${styles.messageRow} ${styles.botRow}`}>
                <span className={styles.senderLabel}>LMS 어시스턴트</span>
                <div className={styles.loadingBubble}>
                  <span className={styles.dot} />
                  <span className={styles.dot} />
                  <span className={styles.dot} />
                </div>
              </div>
            )}

            {/* 추천 질문 칩 */}
            {suggestions.length > 0 && (
              <div className={styles.suggestionWrapper}>
                <span className={styles.suggestionLabel}>추천 질문</span>
                <div className={styles.chipsContainer}>
                  {suggestions.map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      className={styles.chipButton}
                      onClick={() => handleSend(sug)}
                      disabled={loading}
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* 하단 입력창 (타자 입력 시 입력 폼만 독립 리렌더링) */}
          <ChatInputForm key={memberId ?? 'guest'} loading={loading} onSend={handleSend} />
        </section>
      )}
    </>
  );
}
