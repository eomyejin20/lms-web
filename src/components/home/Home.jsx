import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import ProfileCard from './ProfileCard';
import TimetableCard from './TimetableCard';
import ClassmateListCard from './ClassmateListCard';
import BoardPreviewCard from './BoardPreviewCard';
import { getClassmates } from '../../api/courseApi';
import { getHomeworks } from '../../api/homeworkApi';
import { getMaterials } from '../../api/materialApi';
import { getTimeTables } from '../../api/timetableApi';
import { selectCurrentCourse } from '../../store/slices/CourseSliceStore';
import { PERIODS, toYmd } from '../timetable/timetableModel';
// import { MOCK_CLASSMATES } from './homeMockData';
// import { MOCK_CURRENT_COURSE } from '../../layout/layoutMockData';
import styles from './Home.module.css';

const ASSIGNMENT_COLUMNS = [
  { key: 'no', label: '번호' },
  { key: 'title', label: '과제명' },
  { key: 'dueDate', label: '제출 마감일' },
  { key: 'createdAt', label: '등록일' },
];

const MATERIAL_COLUMNS = [
  { key: 'no', label: '번호' },
  { key: 'title', label: '자료명' },
  { key: 'author', label: '작성자' },
  { key: 'createdAt', label: '작성일' },
];

const EMPTY = '-';

/** 'YYYY-MM-DD HH:MI:SS' → 'YY.MM.DD HH:MI:SS' (시안 형식). withTime=false면 날짜만 */
function toShortDate(value, withTime = false) {
  if (!value) return EMPTY;
  const [date, time] = value.split(' ');
  const short = date.slice(2).replaceAll('-', '.');
  return withTime && time ? `${short} ${time}` : short;
}

/** 'YYYY-MM-DD...' → 'YYYY.MM.DD' */
function toFullDate(value) {
  return value ? value.slice(0, 10).replaceAll('-', '.') : EMPTY;
}

/** 홈 카드에 보여 줄 게시글 개수 */
const PREVIEW_COUNT = 4;

/** 오늘 시간표 → TimetableCard 모양 (1~8교시는 항상 보이고, 수업 없는 교시는 —) */
function toTimetableCard(today, list) {
  const byPeriod = new Map(list.map((item) => [item.periodNo, item]));
  return {
    date: today.replaceAll('-', '.'),
    periods: PERIODS.map(({ periodNo, time }) => {
      const item = byPeriod.get(periodNo);
      return {
        period: periodNo,
        time,
        subject: item?.subjectName ?? '—',
        topic: item?.agenda ?? '',
      };
    }),
  };
}

/** 과제 목록 → 과제 카드 줄 (최근 4개) */
function toHomeworkRows(list) {
  return list.slice(0, PREVIEW_COUNT).map((item, index) => ({
    no: index + 1,
    title: item.title,
    dueDate: toFullDate(item.dueDt),
    createdAt: toFullDate(item.crtDt),
  }));
}

/** 교육자료 목록 → 교육자료 카드 줄 (최근 4개) */
function toMaterialRows(list) {
  return list.slice(0, PREVIEW_COUNT).map((item, index) => ({
    no: index + 1,
    title: item.title,
    author: item.crtrName ?? EMPTY,
    createdAt: toFullDate(item.crtDt),
  }));
}

/**
 * 같은 과정 수강생 목록 → 수강생 카드 모양
 * - PC IP: 최종 로그인 IP
 */
function toClassmates(list) {
  return list.map((item) => ({
    id: item.loginId ?? EMPTY,
    key: item.courseStudentId,
    // 이름 복호화에 실패하면 서버가 null을 준다
    name: item.memberName || '(이름 없음)',
    github: item.githubUrl || EMPTY,
    pcIp: item.lastLoginIp || EMPTY,
  }));
}

/**
 * 로그인 회원 정보(auth.member, MemberVO) + 현재 과정 → ProfileCard 표시용 데이터
 * member·course는 응답 전이면 null이므로 모든 값에 기본값(-)을 둔다.
 * - 성별: MemberVO에 필드가 없음
 * - 개강일·수료일: 상단 배너에서 고른 과정(/courses/my, 'YYYY.MM.DD')
 */
function toProfile(member, course) {
  return {
    name: member?.memberName ?? EMPTY,
    memberNo: member?.loginId ?? EMPTY,
    lastLoginAt: toShortDate(member?.lastLoginDt, true),
    details: [
      { label: '생년월일/성별', value: toFullDate(member?.birthDt) },
      { label: 'GitHub URL', value: member?.githubUrl || EMPTY },
      // { label: '개강일', value: MOCK_CURRENT_COURSE.startDate },
      // { label: '수료일', value: MOCK_CURRENT_COURSE.endDate },
      { label: '개강일', value: course?.startDate || EMPTY },
      { label: '수료일', value: course?.endDate || EMPTY },
      { label: '가입일', value: toShortDate(member?.crtDt) },
      { label: 'PC IP', value: member?.lastLoginIp || EMPTY },
    ],
  };
}

/**
 * 수강생 메인(홈) 화면 — MainLayout의 과정 배너 아래 영역
 * - 오늘의 시간표·수강생·과제·교육자료: 실제 API (현재 과정 기준)
 */
export default function Home() {
  const member = useSelector((state) => state.auth.member);

  // [내 카드] 지금 과정의 오늘 시간표·수강생·과제·교육자료
  const course = useSelector(selectCurrentCourse);
  const courseId = course?.courseId ?? null;
  const today = toYmd(new Date());
  const [boards, setBoards] = useState(null); // { courseId, timetable, classmates, homeworks, materials }

  useEffect(() => {
    if (!courseId) return undefined;
    let ignore = false;

    // 요청을 한꺼번에 보내고, 하나가 실패해도 나머지 카드는 보이게 실패는 null로 바꿈
    Promise.all([
      getTimeTables(courseId, today, today).catch(() => null),
      getClassmates(courseId).catch(() => null),
      getHomeworks(courseId).catch(() => null),
      getMaterials(courseId).catch(() => null),
    ]).then(([timetableData, classmateData, homeworkData, materialData]) => {
      if (ignore) return;
      setBoards({
        courseId,
        timetable: timetableData?.timeTableList ?? [],
        classmates: classmateData ?? [],
        homeworks: homeworkData?.homeworkList ?? [],
        materials: materialData?.materialList ?? [],
      });
    });

    return () => {
      ignore = true;
    };
  }, [courseId, today]);

  // 지금 과정의 결과만 사용 (다른 과정 것이면 빈 카드)
  const current = boards?.courseId === courseId ? boards : null;

  return (
    <div className={styles.home}>
      <div className={styles.topRow}>
        <ProfileCard profile={toProfile(member, course)} />
        <TimetableCard timetable={toTimetableCard(today, current?.timetable ?? [])} />
      </div>

      <div className={styles.bottomRow}>
        {/* <ClassmateListCard classmates={MOCK_CLASSMATES} /> */}
        <ClassmateListCard classmates={toClassmates(current?.classmates ?? [])} />
        <div className={styles.boards}>
          <BoardPreviewCard
            title="과제"
            columns={ASSIGNMENT_COLUMNS}
            rows={toHomeworkRows(current?.homeworks ?? [])}
          />
          <BoardPreviewCard
            title="교육자료"
            columns={MATERIAL_COLUMNS}
            rows={toMaterialRows(current?.materials ?? [])}
          />
        </div>
      </div>
    </div>
  );
}
