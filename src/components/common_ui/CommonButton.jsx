/**
 * 공통 재사용 버튼 컴포넌트 템플릿
 */
export default function CommonButton({ children, onClick, type = 'button', variant = 'primary' }) {
  const baseStyle = {
    padding: '8px 16px',
    borderRadius: '4px',
    border: 'none',
    cursor: 'pointer',
    fontWeight: 'bold',
  };

  const variantStyle =
    variant === 'primary'
      ? { backgroundColor: '#1890ff', color: '#fff' }
      : { backgroundColor: '#f0f0f0', color: '#333' };

  return (
    <button type={type} onClick={onClick} style={{ ...baseStyle, ...variantStyle }}>
      {children}
    </button>
  );
}
