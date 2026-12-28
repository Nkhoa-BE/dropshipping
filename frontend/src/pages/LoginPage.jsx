import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import PasswordInput from '../components/PasswordInput';
import { homeFor, useAuth } from '../auth/AuthContext';
import { errorMessage } from '../api/client';
import Button from '../components/Button';
import Field from '../components/Field';
import AuthLayout, { IconField, SubmitLabel } from '../components/AuthLayout';
import GoogleButton from '../components/GoogleButton';
import { useFeatures } from '../hooks/useFeatures';

export default function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const features = useFeatures();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(location.state?.locked ? 'Tài khoản của bạn đã bị khóa' : '');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

  const goHome = (user) => {
    const from = location.state?.from;
    const allowed = from && (user.role === 'ADMIN' ? from.startsWith('/admin') : !from.startsWith('/admin'));
    navigate(allowed ? from : homeFor(user.role), { replace: true });
  };

  const google = async (credential) => {
    setFormError('');
    try {
      goHome(await loginWithGoogle(credential));
    } catch (err) {
      if (err.status === 403) setFormError('Tài khoản của bạn đã bị khóa');
      else setFormError(errorMessage(err));
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!form.email.trim()) local.email = 'Vui lòng nhập email';
    if (!form.password) local.password = 'Vui lòng nhập mật khẩu';
    setErrors(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    setFormError('');
    try {
      goHome(await login(form.email.trim(), form.password));
    } catch (err) {
      if (err.status === 401) setFormError('Email hoặc mật khẩu không đúng');
      else if (err.status === 403) setFormError('Tài khoản của bạn đã bị khóa');
      else if (err.status === 400) { setErrors(err.fieldMap()); setFormError(err.fieldErrors.length ? '' : errorMessage(err)); }
      else setFormError(errorMessage(err)); // 429 quá số lần thử: hiện đúng thông báo của Backend
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={submit} noValidate aria-busy={busy}>
        <h1>Đăng nhập</h1>
        {formError && <div className="alert alert-red" role="alert">{formError}</div>}
        <Field id="email" label="Email" error={errors.email}>
          <IconField icon="mail">
            <input id="email" type="email" autoComplete="email" inputMode="email" value={form.email} onChange={set('email')} />
          </IconField>
        </Field>
        <Field id="password" label="Mật khẩu" error={errors.password}>
          <PasswordInput id="password" icon="lock" autoComplete="current-password" value={form.password} onChange={set('password')} />
        </Field>
        {features.passwordReset && (
          <p className="auth-forgot"><Link to="/forgot-password">Quên mật khẩu?</Link></p>
        )}
        <Button type="submit" loading={busy} className="btn-block auth-submit">
          <SubmitLabel busy={busy} busyText="Đang đăng nhập…">Đăng nhập</SubmitLabel>
        </Button>
        {features.googleLogin && features.googleClientId && (
          <>
            <div className="divider"><span>hoặc</span></div>
            <GoogleButton clientId={features.googleClientId} onCredential={google} />
            <p className="muted small text-center">Tiếp tục với Google nghĩa là bạn đồng ý <a href="/terms" target="_blank" rel="noopener noreferrer">Điều khoản sử dụng</a> và <a href="/privacy" target="_blank" rel="noopener noreferrer">Chính sách bảo mật</a>.</p>
            <p className="muted small text-center">Khi sử dụng tính năng tạo nội dung, gợi ý chỉnh sửa hoặc Trợ lý AI, một số dữ liệu liên quan có thể được gửi đến Google Gemini. Xem chi tiết trong <a href="/privacy" target="_blank" rel="noopener noreferrer">Chính sách bảo mật</a>.</p>
          </>
        )}
        <p className="auth-switch">Chưa có tài khoản? <Link to="/register">Đăng ký</Link></p>
      </form>
    </AuthLayout>
  );
}
