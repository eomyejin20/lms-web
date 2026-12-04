import { useSelector, useDispatch } from 'react-redux';
import { increment, reset } from './store/slices/sampleSlice';
import CommonButton from './components/common_ui/CommonButton';

export default function App() {
  const { message, count } = useSelector((state) => state.sample);
  const dispatch = useDispatch();

  return (
    <div style={{ textAlign: 'center', marginTop: '40px' }}>
      <h1>Learning Works LMS 프론트엔드 환경 세팅 완료</h1>
      <p style={{ color: '#666', marginTop: '12px' }}>
        React 19 + Vite + Redux Toolkit + React Router 가 정상 연동되었습니다.
      </p>

      <div style={{ margin: '30px auto', padding: '20px', border: '1px solid #ddd', borderRadius: '8px', maxWidth: '400px' }}>
        <h3>Redux 상태 테스트</h3>
        <p><strong>스토어 메시지:</strong> {message}</p>
        <p><strong>카운트:</strong> {count}</p>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '15px' }}>
          <CommonButton onClick={() => dispatch(increment())}>+1 증가</CommonButton>
          <CommonButton variant="secondary" onClick={() => dispatch(reset())}>초기화</CommonButton>
        </div>
      </div>
    </div>
  );
}
