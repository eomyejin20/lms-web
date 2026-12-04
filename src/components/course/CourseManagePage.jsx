import { useState, useEffect } from 'react';
import { courseAdminApi } from '../../api/course/courseAdminApi';
import AssignTutorModal from './AssignTutorModal';
import AssignStudentModal from './AssignStudentModal';
import CurriculumManageModal from './CurriculumManageModal';
import CourseFilterSelect from './CourseFilterSelect';
import { matchesAnyField } from '../../utils/searchMatch';
import styles from './CourseManagePage.module.css';

/**
 * 과정 관리(Course Management) 메인 페이지
 * - 3단 패널 레이아웃 (1단: 과정 목록 & 검색/필터, 2단: 기본정보 CRUD 폼, 3단: 강사/수강생 상하 배정)
 */
export default function CourseManagePage() {
  // 과정 목록 데이터
  const [courses, setCourses] = useState([]);
  const [curriculums, setCurriculums] = useState([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL'); // ALL, RUNNING, READY, FINISHED
  const [filterCurriculumId, setFilterCurriculumId] = useState('ALL');

  // 선택된 과정 및 편집 폼 상태
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [isNewMode, setIsNewMode] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState(''); // '' = 직접 입력, 그 외 = 기존 curriculumId 문자열
  const [formData, setFormData] = useState({
    curriculumId: null,
    courseName: '',
    cohortNo: 1,
    startDate: '',
    endDate: '',
  });
  const [submitting, setSubmitting] = useState(false);

  // 3단 배정 목록 데이터
  const [tutors, setTutors] = useState([]);
  const [students, setStudents] = useState([]);
  const [loadingTutors, setLoadingTutors] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false);

  // 배정 및 커리큘럼 관리 모달 열림 상태
  const [isTutorModalOpen, setIsTutorModalOpen] = useState(false);
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [isCurriculumModalOpen, setIsCurriculumModalOpen] = useState(false);
  const [curriculumModalAutoSelect, setCurriculumModalAutoSelect] = useState(false);
  const [initialEditCurriculumId, setInitialEditCurriculumId] = useState(null);

  // 1. 과정 목록 + 커리큘럼 목록 불러오기
  const loadCourseList = async (selectIdAfterLoad = null) => {
    setLoading(true);
    try {
      const [courseRes, curriculumRes] = await Promise.all([
        courseAdminApi.getCourseList(),
        courseAdminApi.getCurriculumList(),
      ]);
      const list = courseRes?.data || [];
      setCourses(list);
      setCurriculums(curriculumRes?.data || []);

      if (selectIdAfterLoad) {
        const found = list.find((c) => c.id === selectIdAfterLoad);
        if (found) {
          handleSelectCourse(found);
          return;
        }
      }

      // 현재 선택된 과정이 없거나 목록에 없으면 첫 번째 과정 자동 선택
      if (list.length > 0 && !selectedCourseId && !isNewMode) {
        handleSelectCourse(list[0]);
      } else if (list.length === 0) {
        handleNewMode();
      }
    } catch (err) {
      console.error('과정 목록 조회 실패:', err);
      alert(err.message || '과정 목록을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCourseList();
  }, []);

  // 2. 특정 과정의 배정 강사 및 수강생 목록 로드
  const loadAssignments = async (courseId) => {
    if (!courseId) {
      setTutors([]);
      setStudents([]);
      return;
    }
    setLoadingTutors(true);
    setLoadingStudents(true);
    try {
      const [tutorRes, studentRes] = await Promise.all([
        courseAdminApi.getCourseTutors(courseId),
        courseAdminApi.getCourseStudents(courseId),
      ]);
      setTutors(tutorRes?.data || []);
      setStudents(studentRes?.data || []);
    } catch (err) {
      console.error('배정 목록 조회 실패:', err);
    } finally {
      setLoadingTutors(false);
      setLoadingStudents(false);
    }
  };

  // 과정 선택 처리
  const handleSelectCourse = (course) => {
    setIsNewMode(false);
    setSelectedCourseId(course.id);
    setFormData({
      curriculumId: course.curriculumId ?? null,
      courseName: course.courseName || '',
      cohortNo: course.cohortNo || 1,
      startDate: course.startDate || '',
      endDate: course.endDate || '',
    });
    loadAssignments(course.id);
  };

  // 신규 등록 모드 전환
  const handleNewMode = () => {
    setIsNewMode(true);
    setSelectedCourseId(null);
    setSelectedPreset('');
    setFormData({
      curriculumId: null,
      courseName: '',
      cohortNo: 1,
      startDate: '',
      endDate: '',
    });
    setTutors([]);
    setStudents([]);
  };

  // 기존 커리큘럼 선택 시 커리큘럼명(스냅샷) + 다음 기수 자동 계산
  const handlePresetChange = (e) => {
    const val = e.target.value;
    setSelectedPreset(val);
    if (!val) {
      setFormData((prev) => ({ ...prev, curriculumId: null, courseName: '', cohortNo: 1 }));
      return;
    }
    const curriculum = curriculums.find((c) => String(c.id) === val);
    if (!curriculum) return;
    setFormData((prev) => ({
      ...prev,
      curriculumId: curriculum.id,
      courseName: curriculum.curriculumName,
      cohortNo: curriculum.nextCohortNo || 1,
    }));
  };

  // 커리큘럼명 변경 (모달의 해당 커리큘럼 인라인 편집 모드로 오픈)
  const handleRenameCurriculum = () => {
    if (!selectedCourse?.curriculumId) return;
    setCurriculumModalAutoSelect(false);
    setInitialEditCurriculumId(selectedCourse.curriculumId);
    setIsCurriculumModalOpen(true);
  };

  // 폼 입력 변경
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'cohortNo' ? (value === '' ? '' : Number(value)) : value,
    }));
  };

  // 과정 저장 (등록 / 수정)
  const handleSave = async (e) => {
    e.preventDefault();
    if (isNewMode && !formData.curriculumId) {
      alert('커리큘럼을 먼저 선택해 주세요.\n새 커리큘럼이 필요하면 [+ 새 커리큘럼] 버튼을 눌러 등록하세요.');
      return;
    }
    if (!formData.courseName.trim()) {
      alert('커리큘럼을 선택해 주세요.');
      return;
    }
    if (!formData.cohortNo || formData.cohortNo <= 0) {
      alert('기수는 1 이상의 숫자를 입력해 주세요.');
      return;
    }
    if (formData.startDate && formData.endDate && formData.startDate > formData.endDate) {
      alert('종료일은 시작일보다 빠를 수 없습니다.');
      return;
    }
    const isDuplicate = courses.some((c) => {
      if (!isNewMode && c.id === selectedCourseId) return false;
      const sameCohort = Number(c.cohortNo) === Number(formData.cohortNo);
      if (!sameCohort) return false;
      if (formData.curriculumId) {
        return c.curriculumId === formData.curriculumId;
      }
      return c.courseName?.trim() === formData.courseName.trim();
    });
    if (isDuplicate) {
      alert(`'${formData.courseName.trim()} ${formData.cohortNo}기' 과정이 이미 존재합니다. 다른 기수를 입력해 주세요.`);
      return;
    }

    setSubmitting(true);
    try {
      if (isNewMode) {
        const res = await courseAdminApi.createCourse(formData);
        const newId = res?.data;
        alert('신규 과정이 등록되었습니다.');
        await loadCourseList(newId);
      } else {
        await courseAdminApi.updateCourse(selectedCourseId, formData);
        alert('과정 정보가 수정되었습니다.');
        await loadCourseList(selectedCourseId);
      }
    } catch (err) {
      console.error('과정 저장 실패:', err);
      alert(err.message || '과정 저장 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  // 과정 삭제
  const handleDelete = async () => {
    if (!selectedCourseId) return;
    const assignedCount = (selectedCourse?.tutorCount ?? 0) + (selectedCourse?.studentCount ?? 0);
    if (assignedCount > 0) {
      alert('수강생 또는 강사가 배정된 과정은 학적 이력 보호를 위해 삭제할 수 없습니다.');
      return;
    }
    if (!window.confirm(`'${formData.courseName} ${formData.cohortNo}기' 과정을 삭제하시겠습니까?\n삭제된 과정은 복구되지 않습니다.`)) {
      return;
    }

    setSubmitting(true);
    try {
      await courseAdminApi.deleteCourse(selectedCourseId);
      alert('과정이 삭제되었습니다.');
      setSelectedCourseId(null);
      await loadCourseList();
    } catch (err) {
      console.error('과정 삭제 실패:', err);
      alert(err.message || '과정 삭제 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  // 강사 배정 해제
  const handleRemoveTutor = async (tutor) => {
    if (!selectedCourseId) return;
    if (!window.confirm(`'${tutor.memberName}' 강사를 해당 과정에서 배정 해제하시겠습니까?`)) {
      return;
    }

    try {
      await courseAdminApi.removeTutor(selectedCourseId, tutor.tutorId);
      alert('강사 배정이 해제되었습니다.');
      await Promise.all([
        loadAssignments(selectedCourseId),
        loadCourseList(selectedCourseId),
      ]);
    } catch (err) {
      console.error('강사 배정 해제 실패:', err);
      alert(err.message || '강사 배정 해제 중 오류가 발생했습니다.');
    }
  };

  // 수강생 배정 제외
  const handleRemoveStudent = async (student) => {
    if (!selectedCourseId) return;
    if (!window.confirm(`'${student.memberName}' 수강생을 해당 과정에서 제외하시겠습니까?`)) {
      return;
    }

    try {
      await courseAdminApi.removeStudent(selectedCourseId, student.memberId);
      alert('수강생 배정이 제외되었습니다.');
      await Promise.all([
        loadAssignments(selectedCourseId),
        loadCourseList(selectedCourseId),
      ]);
    } catch (err) {
      console.error('수강생 배정 제외 실패:', err);
      alert(err.message || '수강생 제외 중 오류가 발생했습니다.');
    }
  };

  // 배정 모달 성공 콜백
  const handleAssignSuccess = () => {
    if (selectedCourseId) {
      loadAssignments(selectedCourseId);
      loadCourseList(selectedCourseId);
    }
  };

  // 1단 필터링된 과정 목록
  const filteredCourses = courses.filter((c) => {
    // 1. 커리큘럼 필터
    if (filterCurriculumId !== 'ALL' && String(c.curriculumId) !== filterCurriculumId) {
      return false;
    }
    // 2. 상태 필터
    if (filterStatus !== 'ALL' && c.status !== filterStatus) {
      return false;
    }
    // 3. 키워드 검색 (과정명, 커리큘럼명, 기수 - 공백 무시 매칭)
    if (keyword.trim()) {
      return matchesAnyField(
        [c.courseName, c.curriculumName, `${c.courseName ?? ''} ${c.cohortNo}기`, c.cohortNo],
        keyword,
      );
    }
    return true;
  });

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) || null;

  // 상태 뱃지 텍스트 및 클래스
  const renderStatusBadge = (status) => {
    switch (status) {
      case 'READY':
        return <span className={`${styles.statusBadge} ${styles.statusReady}`}>시작전</span>;
      case 'RUNNING':
        return <span className={`${styles.statusBadge} ${styles.statusRunning}`}>진행중</span>;
      case 'FINISHED':
        return <span className={`${styles.statusBadge} ${styles.statusFinished}`}>종료</span>;
      default:
        return null;
    }
  };

  return (
    <div className={styles.container}>
      {/* 상단 헤더 */}
      <div className={styles.headerRow}>
        <div className={styles.titleArea}>
          <h2>과정 관리</h2>
        </div>
        <button
          type="button"
          className={`${styles.btn} ${styles.btnOutline}`}
          onClick={() => {
            setCurriculumModalAutoSelect(false);
            setInitialEditCurriculumId(null);
            setIsCurriculumModalOpen(true);
          }}
        >
          커리큘럼 관리
        </button>
      </div>

      {/* 3단 패널 레이아웃 */}
      <div className={styles.panelLayout}>
        {/* ==================== 1단: 과정 목록 패널 ==================== */}
        <div className={styles.panelCol1}>
          <div className={styles.panelBox}>
            <div className={styles.panelHeader}>
              <div className={styles.panelTitle}>
                과정 목록
                <span className={styles.panelBadge}>{filteredCourses.length}개</span>
              </div>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSmall}`}
                onClick={handleNewMode}
              >
                + 신규 과정
              </button>
            </div>

            <div className={styles.listPanelBody}>
              <div className={styles.listControls}>
                {/* 상태 필터 탭 */}
                <div className={styles.statusFilterRow}>
                  <button
                    type="button"
                    className={`${styles.filterBtn} ${filterStatus === 'ALL' ? styles.filterBtnActive : ''}`}
                    onClick={() => setFilterStatus('ALL')}
                  >
                    전체
                  </button>
                  <button
                    type="button"
                    className={`${styles.filterBtn} ${filterStatus === 'RUNNING' ? styles.filterBtnActive : ''}`}
                    onClick={() => setFilterStatus('RUNNING')}
                  >
                    진행중
                  </button>
                  <button
                    type="button"
                    className={`${styles.filterBtn} ${filterStatus === 'READY' ? styles.filterBtnActive : ''}`}
                    onClick={() => setFilterStatus('READY')}
                  >
                    시작전
                  </button>
                  <button
                    type="button"
                    className={`${styles.filterBtn} ${filterStatus === 'FINISHED' ? styles.filterBtnActive : ''}`}
                    onClick={() => setFilterStatus('FINISHED')}
                  >
                    종료
                  </button>
                </div>

                {/* 커리큘럼 필터 */}
                {curriculums.length > 0 && (
                  <div className={styles.searchRow}>
                    <CourseFilterSelect
                      ariaLabel="커리큘럼 필터"
                      value={filterCurriculumId}
                      onChange={setFilterCurriculumId}
                      options={[
                        { value: 'ALL', label: '전체 커리큘럼' },
                        ...curriculums.map((cr) => ({
                          value: String(cr.id),
                          label: `${cr.curriculumName} (${cr.cohortCount ?? 0}기수)`,
                        })),
                      ]}
                    />
                  </div>
                )}

                {/* 검색창 */}
                <div className={styles.searchRow}>
                  <input
                    type="text"
                    className={styles.searchInput}
                    placeholder="커리큘럼명 또는 기수 검색..."
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                  />
                </div>
              </div>

              {/* 목록 카드 리스트 (스크롤 영역) */}
              <div className={styles.courseListScroll}>
                {loading ? (
                  <div className={styles.emptyBox}>과정 목록 로딩 중...</div>
                ) : filteredCourses.length === 0 ? (
                  <div className={styles.emptyBox}>검색된 과정이 없습니다.</div>
                ) : (
                  <div className={styles.courseList}>
                    {filteredCourses.map((course) => {
                      const isSelected = !isNewMode && course.id === selectedCourseId;
                      return (
                        <div
                          key={course.id}
                          className={`${styles.courseCard} ${isSelected ? styles.courseCardActive : ''}`}
                          onClick={() => handleSelectCourse(course)}
                        >
                          <div className={styles.cardTop}>
                            <span className={styles.cardTitle}>
                              {course.courseName} {course.cohortNo}기
                            </span>
                            {renderStatusBadge(course.status)}
                          </div>
                          <div className={styles.cardPeriod}>
                            {course.startDate || '-'} ~ {course.endDate || '-'}
                          </div>
                          <div className={styles.cardStats}>
                            <span className={styles.statItem}>강사 {course.tutorCount ?? 0}명</span>
                            <span>•</span>
                            <span className={styles.statItem}>수강생 {course.studentCount ?? 0}명</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ==================== 2단: 과정 기본 정보 패널 ==================== */}
        <div className={styles.panelCol2}>
          <div className={styles.panelBox}>
            <div className={styles.panelHeader}>
              <div className={styles.panelTitle}>
                {isNewMode ? '신규 과정 등록' : '과정 기본 정보'}
                {!isNewMode && selectedCourse && renderStatusBadge(selectedCourse.status)}
              </div>
            </div>

            <form onSubmit={handleSave} className={styles.panelBody}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>
                  {isNewMode ? '커리큘럼 선택' : '커리큘럼명'}
                  <span className={styles.formLabelReq}>*</span>
                  {isNewMode && (
                    <button
                      type="button"
                      className={`${styles.btn} ${styles.btnOutline} ${styles.btnSmall}`}
                      style={{ marginLeft: 'auto' }}
                      onClick={() => {
                        setCurriculumModalAutoSelect(true);
                        setInitialEditCurriculumId(null);
                        setIsCurriculumModalOpen(true);
                      }}
                    >
                      + 새 커리큘럼
                    </button>
                  )}
                  {!isNewMode && selectedCourse?.curriculumId && (
                    <button
                      type="button"
                      className={`${styles.btn} ${styles.btnOutline} ${styles.btnSmall}`}
                      style={{ marginLeft: 'auto' }}
                      onClick={handleRenameCurriculum}
                    >
                      커리큘럼명 변경
                    </button>
                  )}
                </label>
                {isNewMode && (
                  <select
                    className={styles.formSelect}
                    value={selectedPreset}
                    onChange={handlePresetChange}
                    required
                  >
                    <option value="">커리큘럼을 선택하세요</option>
                    {curriculums.map((cr) => (
                      <option key={cr.id} value={String(cr.id)}>
                        {cr.curriculumName} ({cr.cohortCount ?? 0}개 기수)
                      </option>
                    ))}
                  </select>
                )}
                {!isNewMode && (
                  <>
                    <input
                      type="text"
                      name="courseName"
                      className={styles.formInput}
                      value={formData.courseName}
                      disabled
                    />
                    {selectedCourse?.curriculumName &&
                      selectedCourse.courseName !== selectedCourse.curriculumName && (
                        <div style={{ marginTop: 6, fontSize: 12, color: '#64748b' }}>
                          현재 커리큘럼명: <strong>{selectedCourse.curriculumName}</strong> (이후 신규 기수부터 적용)
                        </div>
                      )}
                  </>
                )}
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>
                  기수 (차수)<span className={styles.formLabelReq}>*</span>
                </label>
                <input
                  type="number"
                  name="cohortNo"
                  min="1"
                  className={styles.formInput}
                  placeholder="예: 1"
                  value={formData.cohortNo}
                  onChange={handleInputChange}
                  readOnly={isNewMode && selectedPreset !== ''}
                  disabled={!isNewMode}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>시작일</label>
                <input
                  type="date"
                  name="startDate"
                  className={styles.formInput}
                  value={formData.startDate}
                  onChange={handleInputChange}
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>종료일</label>
                <input
                  type="date"
                  name="endDate"
                  className={styles.formInput}
                  value={formData.endDate}
                  onChange={handleInputChange}
                />
              </div>
            </form>

            <div className={styles.panelFooter}>
              {!isNewMode && (
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnDanger}`}
                  onClick={handleDelete}
                  disabled={submitting}
                >
                  과정 삭제
                </button>
              )}
              {isNewMode && (
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnSecondary}`}
                  onClick={() => {
                    if (courses.length > 0) handleSelectCourse(courses[0]);
                  }}
                  disabled={submitting}
                >
                  취소
                </button>
              )}
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPrimary}`}
                onClick={handleSave}
                disabled={submitting}
              >
                {submitting ? '저장 중...' : isNewMode ? '과정 등록' : '정보 저장'}
              </button>
            </div>
          </div>
        </div>

        {/* ==================== 3단: 배정 관리 패널 (상: 강사, 하: 수강생) ==================== */}
        <div className={styles.panelCol3}>
          <div className={styles.assignWrapper}>
            {/* 상단: 강사 배정 섹션 */}
            <div className={`${styles.assignSection} ${styles.assignSectionTutor}`}>
              <div className={styles.panelHeader}>
                <div className={styles.panelTitle}>
                  담당 강사 배정
                  <span className={styles.panelBadge}>{tutors.length}명</span>
                </div>
                {!isNewMode && selectedCourseId && (
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSmall}`}
                    onClick={() => setIsTutorModalOpen(true)}
                  >
                    + 강사 추가
                  </button>
                )}
              </div>
              <div className={styles.panelBody}>
                {isNewMode ? (
                  <div className={styles.emptyBox}>과정 등록 완료 후 강사를 배정할 수 있습니다.</div>
                ) : loadingTutors ? (
                  <div className={styles.emptyBox}>강사 목록 로딩 중...</div>
                ) : tutors.length === 0 ? (
                  <div className={styles.emptyBox}>배정된 강사가 없습니다. 상단의 [강사 추가]를 눌러주세요.</div>
                ) : (
                  <div className={styles.memberListCol}>
                    {tutors.map((t) => (
                      <div key={t.id} className={styles.memberRow}>
                        <div className={styles.memberLeft}>
                          <span className={styles.memberNameText}>{t.memberName}</span>
                          <span className={styles.memberLoginIdText}>
                            ({t.loginId}
                            {t.birthDt ? ` · ${t.birthDt}` : ''})
                          </span>
                        </div>
                        <div className={styles.memberRight}>
                          <button
                            type="button"
                            className={styles.btnRemove}
                            onClick={() => handleRemoveTutor(t)}
                            title="강사 배정 해제"
                          >
                            해제
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 하단: 수강생 배정 섹션 */}
            <div className={`${styles.assignSection} ${styles.assignSectionStudent}`}>
              <div className={styles.panelHeader}>
                <div className={styles.panelTitle}>
                  소속 수강생 배정
                  <span className={styles.panelBadge}>{students.length}명</span>
                </div>
                {!isNewMode && selectedCourseId && (
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSmall}`}
                    onClick={() => setIsStudentModalOpen(true)}
                  >
                    + 수강생 추가
                  </button>
                )}
              </div>
              <div className={styles.panelBody}>
                {isNewMode ? (
                  <div className={styles.emptyBox}>과정 등록 완료 후 수강생을 배정할 수 있습니다.</div>
                ) : loadingStudents ? (
                  <div className={styles.emptyBox}>수강생 목록 로딩 중...</div>
                ) : students.length === 0 ? (
                  <div className={styles.emptyBox}>배정된 수강생이 없습니다. 상단의 [수강생 추가]를 눌러주세요.</div>
                ) : (
                  <div className={styles.memberListCol}>
                    {students.map((s) => (
                      <div key={s.id} className={styles.memberRow}>
                        <div className={styles.memberLeft}>
                          <span className={styles.memberNameText}>{s.memberName}</span>
                          <span className={styles.memberLoginIdText}>
                            ({s.loginId}
                            {s.birthDt ? ` · ${s.birthDt}` : ''})
                          </span>
                        </div>
                        <div className={styles.memberRight}>
                          <button
                            type="button"
                            className={styles.btnRemove}
                            onClick={() => handleRemoveStudent(s)}
                            title="수강생 배정 제외"
                          >
                            제외
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 강사 배정 모달 */}
      {isTutorModalOpen && selectedCourse && (
        <AssignTutorModal
          course={selectedCourse}
          onClose={() => setIsTutorModalOpen(false)}
          onSuccess={handleAssignSuccess}
        />
      )}

      {/* 수강생 배정 모달 */}
      {isStudentModalOpen && selectedCourse && (
        <AssignStudentModal
          course={selectedCourse}
          onClose={() => setIsStudentModalOpen(false)}
          onSuccess={handleAssignSuccess}
        />
      )}

      {/* 커리큘럼 관리 모달 */}
      {isCurriculumModalOpen && (
        <CurriculumManageModal
          curriculums={curriculums}
          autoSelectOnCreate={curriculumModalAutoSelect}
          initialEditCurriculumId={initialEditCurriculumId}
          onClose={() => {
            setIsCurriculumModalOpen(false);
            setInitialEditCurriculumId(null);
          }}
          onRefresh={async (deletedCurriculumId) => {
            if (deletedCurriculumId && filterCurriculumId === String(deletedCurriculumId)) {
              setFilterCurriculumId('ALL');
            }
            if (deletedCurriculumId && selectedPreset === String(deletedCurriculumId)) {
              setSelectedPreset('');
              setFormData((prev) => ({ ...prev, curriculumId: null, courseName: '', cohortNo: 1 }));
            }
            await loadCourseList(selectedCourseId);
          }}
          onCreated={(createdId, createdName) => {
            setSelectedPreset(String(createdId));
            setFormData((prev) => ({
              ...prev,
              curriculumId: createdId,
              courseName: createdName,
              cohortNo: 1,
            }));
          }}
        />
      )}
    </div>
  );
}
