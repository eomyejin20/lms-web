import { useState } from 'react';
import { createMember, updateMember } from '../../api/memberApi';
import { getAssignableRoles, normalizeMemberName, ROLE_OPTIONS } from './memberModel';
import styles from './MemberManage.module.css';

/** 오늘 날짜 'yyyy-MM-dd' (생년월일 입력 상한) */
const today = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** 폼 초기값 — 수정이면 대상 회원 값으로 채운다 */
const initialValues = (mode, member) =>
  mode === 'edit'
    ? {
        roleId: String(member.roleId ?? ''),
        loginId: member.loginId ?? '',
        memberName: member.memberName ?? '',
        birthDt: member.birthDt ?? '',
        githubUrl: member.githubUrl ?? '',
        accountLockYn: member.accountLockYn === 'Y' ? 'Y' : 'N',
      }
    : { roleId: '4', loginId: '', pwd: '', memberName: '' };

/** 입력값 검증 — 서버 VO 제약(MemberRegistVO / MemberAdminModifyVO)과 같은 기준 */
const validate = (mode, values) => {
  const errors = {};
  if (!values.roleId) errors.roleId = '역할을 선택하세요.';
  const memberName = normalizeMemberName(values.memberName);
  if (!memberName) errors.memberName = '이름을 입력하세요.';
  else if (memberName.length > 30)
    errors.memberName = '이름은 최대 30자까지 입력 가능합니다.';

  if (mode === 'create') {
    if (!values.loginId.trim()) errors.loginId = '아이디를 입력하세요.';
    else if (values.loginId.trim().length > 50)
      errors.loginId = '아이디는 최대 50자까지 입력 가능합니다.';
    if (!values.pwd) errors.pwd = '비밀번호를 입력하세요.';
  } else {
    if (values.birthDt && values.birthDt > today())
      errors.birthDt = '생년월일은 미래 날짜일 수 없습니다.';
    if (values.githubUrl.trim().length > 250)
      errors.githubUrl = 'GitHub URL은 최대 250자까지 입력 가능합니다.';
  }
  return errors;
};

/**
 * 회원 등록·수정 폼 (목록 아래에 펼쳐짐)
 * - 등록: 역할 · 아이디 · 비밀번호 · 이름
 * - 수정: 역할 · 아이디(읽기 전용) · 이름 · 생년월일 · GitHub URL · 계정 잠금
 *   본인 계정은 역할 변경·잠금 불가 (서버도 403)
 * @param {'create'|'edit'} mode
 * @param {object} [member]       수정 대상 회원 (MemberVO)
 * @param {boolean} isSuperUser   로그인한 사람이 최고 관리자인지
 * @param {boolean} isSelf        수정 대상이 본인인지
 * @param {() => void} onCancel
 * @param {(saved: object) => void} onSaved
 */
// export default function MemberForm({ mode, member, isSuperUser, isSelf, onCancel, onSaved }) {
export default function MemberForm({
  mode,
  member,
  isSuperUser,
  isSelf,
  availableRoles,
  onCancel,
  onSaved,
}) {
  const isEdit = mode === 'edit';
  const [values, setValues] = useState(() => initialValues(mode, member));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  // 수정 대상의 현재 역할이 부여 가능 목록에 없으면(예: 최고 관리자) 표시용으로 함께 보여준다
  // const assignable = getAssignableRoles(isSuperUser);
  // const roleOptions =
  //   isEdit && !assignable.some((role) => String(role.id) === values.roleId)
  //     ? [...assignable, ...ROLE_OPTIONS.filter((role) => String(role.id) === String(member.roleId))]
  //     : assignable;
  const sourceRoles =
    Array.isArray(availableRoles) && availableRoles.length > 0 && availableRoles.every((r) => r.id != null)
      ? availableRoles
      : ROLE_OPTIONS;
  const assignable = sourceRoles.filter((role) => role.code !== 'ROLE_SUPER');
  const roleOptions =
    isEdit && !assignable.some((role) => String(role.id) === values.roleId)
      ? [...assignable, ...sourceRoles.filter((role) => String(role.id) === String(member.roleId))]
      : assignable;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = validate(mode, values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    setServerError('');
    try {
      const saved = isEdit
        ? await updateMember(member.id, {
            memberName: normalizeMemberName(values.memberName),
            birthDt: values.birthDt || null,
            githubUrl: values.githubUrl.trim() || null,
            roleId: Number(values.roleId),
            accountLockYn: values.accountLockYn,
          })
        : await createMember({
            roleId: Number(values.roleId),
            loginId: values.loginId.trim(),
            pwd: values.pwd,
            memberName: normalizeMemberName(values.memberName),
          });
      onSaved(saved);
    } catch (err) {
      setServerError(err?.message || '저장하지 못했습니다.');
    } finally {
      setSaving(false);
    }
  };

  /** 라벨 + 입력 + 오류 문구 한 줄 */
  const field = (name, label, input, required = false) => (
    <div className={styles.formRow}>
      <label className={styles.formLabel} htmlFor={`member-${name}`}>
        {label}
        {required && <span className={styles.required}> *</span>}
      </label>
      <div className={styles.formControl}>
        {input}
        {errors[name] && <p className={styles.fieldError}>{errors[name]}</p>}
      </div>
    </div>
  );

  const inputClass = (name) =>
    [styles.input, errors[name] && styles.inputError].filter(Boolean).join(' ');

  return (
    <form className={styles.formPanel} onSubmit={handleSubmit} noValidate>
      <h3 className={styles.formTitle}>
        {isEdit ? `회원 정보 수정 — ${member.loginId}` : '회원 등록'}
      </h3>

      {field(
        'roleId',
        '역할',
        <select
          id="member-roleId"
          name="roleId"
          className={[styles.select, styles.formSelect].join(' ')}
          value={values.roleId}
          onChange={handleChange}
          disabled={isEdit && isSelf}
        >
          {roleOptions.map((role) => (
            <option key={role.id} value={role.id}>
              {role.name}
            </option>
          ))}
        </select>,
        true,
      )}

      {field(
        'loginId',
        '아이디',
        <input
          id="member-loginId"
          name="loginId"
          className={inputClass('loginId')}
          value={values.loginId}
          onChange={handleChange}
          placeholder="아이디를 입력하세요."
          readOnly={isEdit}
          maxLength={50}
          autoComplete="off"
        />,
        !isEdit,
      )}

      {!isEdit &&
        field(
          'pwd',
          '비밀번호',
          <input
            id="member-pwd"
            name="pwd"
            type="password"
            className={inputClass('pwd')}
            value={values.pwd}
            onChange={handleChange}
            placeholder="비밀번호를 입력하세요."
            autoComplete="new-password"
          />,
          true,
        )}

      {field(
        'memberName',
        '이름',
        <input
          id="member-memberName"
          name="memberName"
          className={inputClass('memberName')}
          value={values.memberName}
          onChange={handleChange}
          placeholder="이름을 입력하세요."
          maxLength={30}
          autoComplete="off"
        />,
        true,
      )}

      {isEdit && (
        <>
          {field(
            'birthDt',
            '생년월일',
            <input
              id="member-birthDt"
              name="birthDt"
              type="date"
              className={inputClass('birthDt')}
              value={values.birthDt}
              onChange={handleChange}
              max={today()}
            />,
          )}
          {field(
            'githubUrl',
            'GitHub URL',
            <input
              id="member-githubUrl"
              name="githubUrl"
              className={inputClass('githubUrl')}
              value={values.githubUrl}
              onChange={handleChange}
              placeholder="https://github.com/..."
              maxLength={250}
              autoComplete="off"
            />,
          )}
          {field(
            'accountLockYn',
            '계정 상태',
            <select
              id="member-accountLockYn"
              name="accountLockYn"
              className={[styles.select, styles.formSelect].join(' ')}
              value={values.accountLockYn}
              onChange={handleChange}
              disabled={isSelf}
            >
              <option value="N">정상</option>
              <option value="Y">잠금</option>
            </select>,
          )}
          {isSelf && (
            <p className={styles.formHint}>본인 계정의 역할과 잠금 상태는 변경할 수 없습니다.</p>
          )}
        </>
      )}

      {serverError && (
        <p className={styles.formError} role="alert">
          {serverError}
        </p>
      )}

      <div className={styles.formActions}>
        <button type="button" className={styles.btnOutline} onClick={onCancel} disabled={saving}>
          취소
        </button>
        <button type="submit" className={styles.btnPrimary} disabled={saving}>
          {saving ? '저장 중...' : '저장'}
        </button>
      </div>
    </form>
  );
}
