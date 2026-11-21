import { useAuth } from '../auth/AuthContext';
import { useFeatures } from '../hooks/useFeatures';
import PageHeader from '../components/PageHeader';

/**
 * Tài khoản của tôi: thông tin đăng nhập.
 * Người bán không tự xóa tài khoản (đã bỏ API #48); quản trị viên chỉ khóa tài khoản, không xóa.
 */
export default function AccountPage() {
  const { user } = useAuth();
  const features = useFeatures();

  return (
    <div className="page narrow-page">
      <PageHeader title="Tài khoản của tôi" description="Thông tin đăng nhập của bạn." />

      <section className="card stack-sm" aria-labelledby="acc-info">
        <h2 id="acc-info" className="card-title">Thông tin đăng nhập</h2>
        <dl className="kv">
          <div><dt>Email</dt><dd>{user?.email}</dd></div>
          <div><dt>Vai trò</dt><dd>Người kinh doanh</dd></div>
        </dl>
        {features.passwordReset && (
          <p className="muted small">Muốn đổi mật khẩu, hoặc tài khoản tạo bằng Google chưa có mật khẩu: đăng xuất rồi dùng “Quên mật khẩu” ở trang đăng nhập.</p>
        )}
      </section>
    </div>
  );
}
