import { Link } from 'react-router-dom';
import AuthScene from './AuthScene';
import Icon from './Icon';
import ThemeToggle from './ThemeToggle';
import { LegalLinks } from '../pages/legal/LegalLayout';

export const SLOGAN = 'Khám phá sản phẩm. Đánh giá tiềm năng. Tự tin lựa chọn.';

/**
 * Khung chung cho /login, /register, /forgot-password, /reset-password:
 * nền phong cảnh phủ toàn trang + khung kính mờ ở giữa + chân trang pháp lý.
 * Mỗi trang chỉ truyền phần nội dung trong khung (thường là <form>).
 *
 * Bố cục 3 hàng (nút sáng/tối · khung · chân trang) nằm trong luồng trang, không dùng position cố định
 * cho khung: màn hình thấp thì trang cuộn bình thường, khung không bị cắt và nút sáng/tối không đè lên khung.
 */
export default function AuthLayout({ children }) {
  return (
    <div className="auth">
      <AuthScene />
      <div className="auth-shell">
        <div className="auth-top">
          <ThemeToggle className="auth-theme" />
        </div>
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
          <LegalLinks />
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
