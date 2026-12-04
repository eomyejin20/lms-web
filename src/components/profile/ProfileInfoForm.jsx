import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useForm, useWatch } from 'react-hook-form';
import { updateMyInfo } from '../../api/memberApi';
import { fetchMe } from '../../store/slices/AuthSliceStore';
import { normalizeMemberName } from '../member/memberModel';
import idCardIcon from '../../assets/icons/profile-id-card.svg';
import { formatShortDate, formatShortDateTime, todayIso } from './profileFormat';
import styles from './ProfileInfoForm.module.css';

/** 이름 최대 길이 (백엔드 MemberModifyVO @Size(max = 30)) */
const NAME_MAX_LENGTH = 30;
/** GitHub URL 최대 길이 (백엔드 MemberModifyVO @Size(max = 250)) */
const GITHUB_URL_MAX_LENGTH = 250;

/** 서버 회원 정보(MemberVO) → 폼 기본값 (null은 빈 문자열로) */
const toFormValues = (member) => ({
  memberName: member.memberName ?? '',
  birthDt: member.birthDt ?? '',
  githubUrl: member.githubUrl ?? '',
});

/**
 * 기본 정보 카드
 * - 왼쪽: 읽기 전용 정보 (아이디, 역할, 가입일, 최근 접속)
 * - 오른쪽: 수정 폼 (이름, 생년월일, GitHub URL) → PUT /api/v1/members/me
 * 저장에 성공하면 fetchMe로 auth.member를 다시 받아 사이드바·홈 화면 이름까지 갱신한다.
 */
export default function ProfileInfoForm({ member }) {
  const dispatch = useDispatch();
  // 저장 결과 메시지 { type: 'success' | 'error', message }
  const [result, setResult] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({ defaultValues: toFormValues(member) });

  const memberName = useWatch({ control, name: 'memberName' }) ?? '';

  // 저장 후 auth.member가 새 값으로 바뀌면 폼 기준값(취소 시 돌아갈 값)도 갱신
  useEffect(() => {
    reset(toFormValues(member));
  }, [member, reset]);

  const onSubmit = async (values) => {
    setResult(null);
    try {
      await updateMyInfo({
        memberName: normalizeMemberName(values.memberName),
        // 생년월일은 yyyy-MM-dd 형식만 허용되므로 비어 있으면 null로 보낸다
        birthDt: values.birthDt || null,
        githubUrl: values.githubUrl.trim() || null,
      });
      await dispatch(fetchMe());
      setResult({ type: 'success', message: '저장되었습니다.' });
    } catch (e) {
      setResult({ type: 'error', message: e.message });
    }
  };

  const onCancel = () => {
    reset(toFormValues(member));
    setResult(null);
  };

  const infoRows = [
    { label: '아이디', value: member.loginId },
    {
      label: '역할',
      value: <span className={styles.roleBadge}>{member.roleName ?? '-'}</span>,
    },
    { label: '가입일', value: formatShortDate(member.crtDt) },
    { label: '최근 접속 일시', value: formatShortDateTime(member.lastLoginDt) },
    { label: '최근 접속 IP', value: member.lastLoginIp ?? '-' },
  ];

  return (
    <section className={styles.card} aria-labelledby="profile-info-title">
      <h3 id="profile-info-title" className={styles.title}>
        <img className={styles.titleIcon} src={idCardIcon} alt="" aria-hidden="true" />
        기본 정보
      </h3>

      <div className={styles.body}>
        <dl className={styles.infoList}>
          {infoRows.map(({ label, value }) => (
            <div key={label} className={styles.infoRow}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
          {/* 이름 */}
          <div className={styles.field}>
            <label className={styles.label} htmlFor="profile-name">
              이름 <span className={styles.required}>*</span>
            </label>
            <div className={styles.control}>
              <div className={`${styles.inputBox} ${errors.memberName ? styles.invalid : ''}`}>
                <input
                  id="profile-name"
                  className={styles.input}
                  type="text"
                  maxLength={NAME_MAX_LENGTH}
                  autoComplete="name"
                  aria-invalid={errors.memberName ? 'true' : 'false'}
                  aria-describedby={errors.memberName ? 'profile-name-error' : undefined}
                  {...register('memberName', {
                    // trim()으로 지워지지 않는 U+3164 등 보이지 않는 문자만 입력한 경우도 미입력으로 본다
                    validate: (v) => normalizeMemberName(v) !== '' || '이름을 입력해주세요.',
                    maxLength: {
                      value: NAME_MAX_LENGTH,
                      message: `이름은 최대 ${NAME_MAX_LENGTH}자까지 입력할 수 있습니다.`,
                    },
                  })}
                />
                <span className={styles.counter} aria-hidden="true">
                  {memberName.length} / {NAME_MAX_LENGTH}
                </span>
              </div>
              {errors.memberName && (
                <p id="profile-name-error" className={styles.error} role="alert">
                  {errors.memberName.message}
                </p>
              )}
            </div>
          </div>

          {/* 생년월일 */}
          <div className={styles.field}>
            <label className={styles.label} htmlFor="profile-birth">
              생년월일
            </label>
            <div className={styles.control}>
              <div className={`${styles.inputBox} ${errors.birthDt ? styles.invalid : ''}`}>
                <input
                  id="profile-birth"
                  className={`${styles.input} ${styles.dateInput}`}
                  type="date"
                  max={todayIso()}
                  aria-invalid={errors.birthDt ? 'true' : 'false'}
                  aria-describedby={errors.birthDt ? 'profile-birth-error' : undefined}
                  {...register('birthDt', {
                    validate: (v) => !v || v <= todayIso() || '생년월일은 오늘 이후일 수 없습니다.',
                  })}
                />
              </div>
              {errors.birthDt && (
                <p id="profile-birth-error" className={styles.error} role="alert">
                  {errors.birthDt.message}
                </p>
              )}
            </div>
          </div>

          {/* GitHub URL */}
          <div className={styles.field}>
            <label className={styles.label} htmlFor="profile-github">
              GitHub URL
            </label>
            <div className={styles.control}>
              <div className={`${styles.inputBox} ${errors.githubUrl ? styles.invalid : ''}`}>
                <input
                  id="profile-github"
                  className={styles.input}
                  type="url"
                  placeholder="https://github.com/username"
                  maxLength={GITHUB_URL_MAX_LENGTH}
                  aria-invalid={errors.githubUrl ? 'true' : 'false'}
                  aria-describedby={errors.githubUrl ? 'profile-github-error' : undefined}
                  {...register('githubUrl', {
                    pattern: {
                      value: /^https?:\/\/\S+$/,
                      message: 'http:// 또는 https:// 로 시작하는 주소를 입력해주세요.',
                    },
                    maxLength: {
                      value: GITHUB_URL_MAX_LENGTH,
                      message: `GitHub URL은 최대 ${GITHUB_URL_MAX_LENGTH}자까지 입력할 수 있습니다.`,
                    },
                  })}
                />
              </div>
              {errors.githubUrl && (
                <p id="profile-github-error" className={styles.error} role="alert">
                  {errors.githubUrl.message}
                </p>
              )}
            </div>
          </div>

          <div className={styles.actions}>
            {result && (
              <p
                className={result.type === 'error' ? styles.resultError : styles.resultSuccess}
                role={result.type === 'error' ? 'alert' : 'status'}
              >
                {result.message}
              </p>
            )}
            <button
              type="button"
              className={styles.cancel}
              onClick={onCancel}
              disabled={isSubmitting}
            >
              취소
            </button>
            <button type="submit" className={styles.submit} disabled={!isDirty || isSubmitting}>
              {isSubmitting ? '저장 중...' : '저장'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
