import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { store } from './store/store';
import { restoreSession } from './store/slices/AuthSliceStore';
import MainRouterProvider from './router/MainRouterProvider';
import './index.css';

// 유효한 액세스 토큰이 없으면 리프레시 쿠키로 세션 복구 시도 (토큰이 유효하면 thunk가 건너뜀)
store.dispatch(restoreSession());

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <MainRouterProvider />
    </Provider>
  </StrictMode>,
);
