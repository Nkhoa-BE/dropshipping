import { Link } from 'react-router-dom';
import { useAuth, homeFor } from '../../auth/AuthContext';
import Icon from '../../components/Icon';
import ThemeToggle from '../../components/ThemeToggle';
import { EFFECTIVE_DATE } from './legalConfig';

/** Khung chung cho trang pháp lý: xem được khi chưa đăng nhập (Nghị định 13/2023: thông báo trước khi thu thập). */
export default function LegalLayout({ title, children }) {
  const { user } = useAuth();
  return (
    <div className="legal">
      <header className="legal-top">
        <Link to={user ? homeFor(user.role) : '/login'} className="brand brand-plain"><span className="brand-logo"><Icon name="box" /></span>Dropship Assistant</Link>
        <ThemeToggle />
      </header>
      <article className="card legal-body">
        <h1>{title}</h1>
        <p className="muted small">Có hiệu lực từ {EFFECTIVE_DATE}</p>
        {children}
        <p className="legal-nav small">
          <Link to="/privacy">Chính sách bảo mật</Link> · <Link to="/terms">Điều khoản sử dụng</Link> · <Link to={user ? homeFor(user.role) : '/login'}>Quay lại ứng dụng</Link>
        </p>
      </article>
    </div>
  );
}

/** Link nhỏ dùng ở chân trang đăng nhập/đăng ký và sidebar; mở tab mới để không mất dữ liệu đang nhập. */
export function LegalLinks({ className = '' }) {
  return (
    <p className={`legal-links small ${className}`}>
      <a href="/privacy" target="_blank" rel="noopener noreferrer">Chính sách bảo mật</a>
      <span aria-hidden="true"> · </span>
      <a href="/terms" target="_blank" rel="noopener noreferrer">Điều khoản sử dụng</a>
    </p>
  );
}
