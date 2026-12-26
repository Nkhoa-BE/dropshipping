import { Link } from 'react-router-dom';
import AuthScene from './AuthScene';
import Icon from './Icon';
import ThemeToggle from './ThemeToggle';

export const SLOGAN = 'Khám phá sản phẩm. Đánh giá tiềm năng. Tự tin lựa chọn.';

/**
 * Khung chung cho /login, /register, /forgot-password, /reset-password:
 * nền phong cảnh phủ toàn trang + thẻ kính mờ (glassmorphism) ở giữa + chân trang.
 * Mỗi trang chỉ truyền phần nội dung trong thẻ (thường là <form>).
 *
 * Bố cục 3 hàng (thanh trên · thẻ · chân trang) nằm trong luồng trang, không dùng position cố định
 * cho thẻ: màn hình thấp thì trang cuộn bình thường, thẻ không bị cắt và thanh trên không đè lên thẻ.
 * Liên kết pháp lý mở tab mới để không mất dữ liệu đang nhập.
 */
export default function AuthLayout({ children }) {
  return (
    <div className="auth">
      <AuthScene />
      <div className="auth-shell">
        <header className="auth-top">
          <Link to="/" className="auth-top-brand">
            <span className="auth-top-logo" aria-hidden="true"><Icon name="box" size={18} /></span>
            <span>Dropship Assistant</span>
          </Link>
          <div className="auth-top-actions">
            <Link to="/" className="auth-top-back"><span aria-hidden="true">←</span> Về trang giới thiệu</Link>
            <ThemeToggle className="auth-theme" />
          </div>
        </header>
        <main className="auth-center">
          <div className="auth-card">
            <div className="auth-brand">
              {/* Logo + tên app quay về trang giới thiệu "/" */}
              <Link to="/" className="auth-brand-link" title="Về trang giới thiệu">
                <span className="auth-logo" aria-hidden="true"><Icon name="box" size={26} /></span>
                <span className="auth-brand-name">Dropship Assistant</span>
              </Link>
              <p className="auth-slogan">{SLOGAN}</p>
            </div>
            {children}
          </div>
        </main>
        <footer className="auth-foot">
          <p>
            <span>© 2026 Dropship Assistant</span>
            <span aria-hidden="true"> · </span>
            <a href="/privacy" target="_blank" rel="noopener noreferrer">Chính sách bảo mật</a>
            <span aria-hidden="true"> · </span>
            <a href="/terms" target="_blank" rel="noopener noreferrer">Điều khoản sử dụng</a>
          </p>
        </footer>
      </div>
    </div>
  );
}

/** Ô nhập có icon bên trái (email…). Ô mật khẩu dùng <PasswordInput icon="lock" />. */
export function IconField({ icon, children }) {
  return (
    <div className="input-icon">
      <Icon name={icon} size={18} />
      {children}
    </div>
  );
}

/** Nội dung nút chính: chữ + mũi tên; đang xử lý thì đổi chữ (Button tự hiện vòng quay và khóa nút). */
export function SubmitLabel({ busy, busyText, children }) {
  return busy ? <span>{busyText}</span> : (
    <>
      <span>{children}</span>
      <span className="auth-submit-arrow" aria-hidden="true"><Icon name="arrowRight" size={16} /></span>
    </>
  );
}
