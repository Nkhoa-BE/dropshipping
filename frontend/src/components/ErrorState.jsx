import { errorMessage } from '../api/client';
import Button from './Button';
import Icon from './Icon';

/** Khối lỗi dùng chung; 502/503/mất kết nối có nút "Thử lại". */
export default function ErrorState({ error, onRetry, title }) {
  const code = error?.status ? `${error.status}${error.error ? ` · ${error.error}` : ''}` : '';
  return (
    <div className="state-box state-error" role="alert">
      <span className="state-icon state-icon-red"><Icon name="alert" size={22} /></span>
      {code && <p className="state-code">{code}</p>}
      <h2 className="state-title">{title || 'Không tải được dữ liệu'}</h2>
      <p className="muted">{errorMessage(error)}</p>
      {onRetry && <Button variant="secondary" onClick={onRetry}>Thử lại</Button>}
    </div>
  );
}
