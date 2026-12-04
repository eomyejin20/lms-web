/**
 * 공백 무시 + 대소문자 무시 부분 일치 검색 헬퍼
 * - 원본 문자열 포함 여부와 모든 공백(\s+) 제거 후 포함 여부를 함께 검사한다.
 */
export function matchesKeyword(target, keyword) {
  const rawKw = String(keyword ?? '').trim().toLowerCase();
  if (!rawKw) return true;

  const targetText = String(target ?? '').toLowerCase();
  if (targetText.includes(rawKw)) return true;

  const compactKw = rawKw.replace(/\s+/g, '');
  if (!compactKw) return true;
  return targetText.replace(/\s+/g, '').includes(compactKw);
}

/**
 * 전달된 여러 필드 값 중 하나라도 키워드와 일치하면 true를 반환한다.
 */
export function matchesAnyField(fields, keyword) {
  const rawKw = String(keyword ?? '').trim();
  if (!rawKw) return true;
  return fields.some((field) => matchesKeyword(field, rawKw));
}
