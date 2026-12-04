import { handleAccountSwitch, refreshAccessToken, tokenStore } from './httpClient';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';

// 토큰을 붙여서 파일 요청
const requestFile = (fileId) => {
  // 다른 탭에서 다른 계정으로 로그인했으면 그 계정 권한으로 받지 않는다 (이 탭은 새 계정으로 다시 불러옴)
  if (handleAccountSwitch()) {
    const error = new Error('다른 계정으로 로그인되었습니다.');
    error.status = 401;
    return Promise.reject(error);
  }
  const token = tokenStore.get();
  return fetch(`${BASE_URL}/api/v1/files/${fileId}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: 'include',
  });
};

/**
 * 첨부파일 다운로드 (교육자료·과제·제출물 공용)
 * 링크(<a href>)로는 토큰이 안 붙어 403이 나므로, 토큰을 붙여 받은 뒤 브라우저에서 저장시킨다.
 */
export const downloadFile = async (fileId, fileName) => {
  let response = await requestFile(fileId);

  // 토큰이 만료됐으면 한 번 재발급 받고 다시 시도
  if (response.status === 401) {
    await refreshAccessToken();
    response = await requestFile(fileId);
  }

  if (!response.ok) {
    const errData = await response.json().catch(() => null);
    const error = new Error(errData?.message || '파일을 내려받지 못했습니다.');
    error.status = response.status;
    throw error;
  }

  // 받은 파일을 임시 주소로 만들어 보이지 않는 링크로 저장
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
