import timetableIcon from '../../assets/icons/timetable.svg';
import HomeCardTitle from './HomeCardTitle';
import styles from './TimetableCard.module.css';

/** 오늘의 시간표 카드 */
export default function TimetableCard({ timetable }) {
  return (
    <section className={styles.card}>
      <HomeCardTitle icon={timetableIcon} iconWidth={21.939} iconHeight={22} gap={17}>
        {timetable.date} 의 시간표
      </HomeCardTitle>

      <ul className={styles.grid}>
        {timetable.periods.map(({ period, time, subject, topic }) => (
          <li
            key={period}
            className={styles.slot}
            title={topic ? `${subject} - ${topic}` : subject}
          >
            <span className={styles.time}>
              {period}교시 - {time}
            </span>
            <span className={styles.subject}>
              <span className={styles.subjectName}>{subject}</span>
              {topic && <span className={styles.topic}>{topic}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
