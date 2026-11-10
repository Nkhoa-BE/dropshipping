import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../api/auth';
import { errorMessage } from '../api/client';
import { useFeatures } from '../hooks/useFeatures';
import Button from '../components/Button';
import Field from '../components/Field';
import ThemeToggle from '../components/ThemeToggle';
import { AuthAside } from './LoginPage';
import { LegalLinks } from './legal/LegalLayout';

/** #45 (V2.4 dòng 19). Backend luôn trả cùng một thông báo, nên trang không cho biết email có tồn tại hay không. */
export default function ForgotPasswordPage() {
  const features = useFeatures();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Email không đúng định dạng'); return; }
    setBusy(true);
    setError('');
    try {
      const res = await authApi.forgotPassword(email.trim());
      setSent(res.message);
    } catch (err) {
      setError(err.status === 404 ? 'Chức năng quên mật khẩu chưa được bật.' : errorMessage(err)); // 429: thông báo của Backend
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <AuthAside />
      <main className="auth-main">
        <ThemeToggle className="auth-theme" />
        <form className="auth-card" onSubmit={submit} noValidate>
          <h1>Quên mật khẩu</h1>
          {!features.passwordReset && <div className="alert alert-amber">Chức năng này đang tắt. Liên hệ quản trị viên để được hỗ trợ.</div>}
          {sent ? (
            <div className="alert alert-blue" role="status">{sent}</div>
          ) : (
            <>
              <p className="muted">Nhập email đã đăng ký. Hệ thống sẽ gửi liên kết đặt lại mật khẩu, có hiệu lực 15 phút và dùng được một lần.</p>
              {error && <div className="alert alert-red" role="alert">{error}</div>}
              <Field id="email" label="Email">
                <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} />
              </Field>
              <Button type="submit" loading={busy} className="btn-block" disabled={!features.passwordReset}>Gửi liên kết</Button>
            </>
          )}
          <p className="muted text-center"><Link to="/login">Quay lại đăng nhập</Link></p>
          <LegalLinks className="text-center" />
        </form>
      </main>
    </div>
  );
}
