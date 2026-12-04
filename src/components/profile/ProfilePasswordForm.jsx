import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useForm } from 'react-hook-form';
import { updateMyPassword } from '../../api/memberApi';
import { logout } from '../../store/slices/AuthSliceStore';
import lockIcon from '../../assets/icons/profile-lock.svg';
import PasswordInput from './PasswordInput';
import PasswordChangedDialog from './PasswordChangedDialog';
import styles from './ProfilePasswordForm.module.css';

const EMPTY_VALUES = { currentPwd: '', newPwd: '', newPwdConfirm: '' };

/**
 * 비밀번호 변경 카드
 * 변경 API(PUT /api/v1/members/me/password)에 현재 비밀번호를 함께 보내 서버에서 본인 확인한다.
 * - 현재 비밀번호 불일치: 400 PASSWORD_MISMATCH → 현재 비밀번호 입력란에 오류 표시
 * - 5회 이상 불일치: 계정 잠금 401 ACCOUNT_LOCKED → httpClient가 로그인 화면으로 보낸다
 * 변경되면 서버가 모든 세션(현재 기기 포함)을 폐기(PASSWORD_CHANGED)하므로
 * 안내 모달을 띄운 뒤 로그아웃 → RequireAuth가 /login 으로 보낸다.
 */
export default function ProfilePasswordForm() {
  const dispatch = useDispatch();
  // 오류 메시지 { type: 'error', message }
  const [result, setResult] = useState(null);
  // 변경 완료 안내 모달 표시 여부
  const [changed, setChanged] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: EMPTY_VALUES });

  const onSubmit = async ({ currentPwd, newPwd, newPwdConfirm }) => {
    setResult(null);

    try {
      await updateMyPassword({ currentPwd, newPwd, newPwdConfirm });
      reset(EMPTY_VALUES);
      setChanged(true);
    } catch (e) {
      if (e.data?.code === 'PASSWORD_MISMATCH') {
        setError('currentPwd', { type: 'server', message: e.message }, { shouldFocus: true });
      } else {
        setResult({ type: 'error', message: e.message });
      }
    }
  };

  const fields = [
    {
      name: 'currentPwd',
      label: '현재 비밀번호',
      placeholder: '현재 비밀번호를 입력해주세요.',
      autoComplete: 'current-password',
      rules: { required: '현재 비밀번호를 입력해주세요.' },
    },
    {
      name: 'newPwd',
      label: '새 비밀번호',
      placeholder: '새 비밀번호를 입력해주세요.',
      autoComplete: 'new-password',
      rules: {
        required: '새 비밀번호를 입력해주세요.',
        validate: (v) =>
          v !== getValues('currentPwd') || '현재 비밀번호와 다른 비밀번호를 입력해주세요.',
      },
    },
    {
      name: 'newPwdConfirm',
      label: '새 비밀번호 확인',
      placeholder: '새 비밀번호를 다시 입력해주세요.',
      autoComplete: 'new-password',
      rules: {
        required: '새 비밀번호를 한 번 더 입력해주세요.',
        validate: (v) => v === getValues('newPwd') || '새 비밀번호가 일치하지 않습니다.',
      },
    },
  ];

  return (
    <section className={styles.card} aria-labelledby="profile-pwd-title">
      <h3 id="profile-pwd-title" className={styles.title}>
        <img className={styles.titleIcon} src={lockIcon} alt="" aria-hidden="true" />
        비밀번호 변경
      </h3>
      <p className={styles.desc}>
        비밀번호를 변경하면 현재 기기를 포함한 모든 기기에서 로그아웃되며, 새 비밀번호로 다시
        로그인해야 합니다.
      </p>

      <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className={styles.fields}>
          {fields.map(({ name, label, placeholder, autoComplete, rules }) => {
            const inputId = `profile-${name}`;
            const errorId = `${inputId}-error`;
            const error = errors[name];
            return (
              <div key={name} className={styles.field}>
                <label className={styles.label} htmlFor={inputId}>
                  {label} <span className={styles.required}>*</span>
                </label>
                <div className={styles.control}>
                  <PasswordInput
                    id={inputId}
                    placeholder={placeholder}
                    autoComplete={autoComplete}
                    invalid={!!error}
                    describedBy={error ? errorId : undefined}
                    registration={register(name, {
                      ...rules,
                      onChange: () => setResult(null),
                    })}
                  />
                  {error && (
                    <p id={errorId} className={styles.error} role="alert">
                      {error.message}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.side}>
          <button type="submit" className={styles.submit} disabled={isSubmitting}>
            {isSubmitting ? '변경 중...' : '비밀번호 변경'}
          </button>
          {result && (
            <p
              className={result.type === 'error' ? styles.resultError : styles.resultSuccess}
              role={result.type === 'error' ? 'alert' : 'status'}
            >
              {result.message}
            </p>
          )}
        </div>
      </form>

      {/* 확인 → 로그아웃(리프레시 쿠키 정리 + 상태 초기화) → RequireAuth가 /login 으로 이동 */}
      {changed && <PasswordChangedDialog onConfirm={() => dispatch(logout())} />}
    </section>
  );
}
