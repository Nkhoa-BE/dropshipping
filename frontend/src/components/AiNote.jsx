import Icon from './Icon';

export default function AiNote({ children }) {
  return (
    <p className="ai-note"><Icon name="info" size={16} />
      {children || 'Kết quả do AI gợi ý, bạn là người quyết định cuối cùng.'}
    </p>
  );
}
