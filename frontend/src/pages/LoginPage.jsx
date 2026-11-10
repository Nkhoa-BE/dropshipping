import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import PasswordInput from '../components/PasswordInput';
import { homeFor, useAuth } from '../auth/AuthContext';
import { errorMessage } from '../api/client';
import Button from '../components/Button';
import Field from '../components/Field';
import Icon from '../components/Icon';
import ThemeToggle from '../components/ThemeToggle';
import { LegalLinks } from './legal/LegalLayout';
import GoogleButton from '../components/GoogleButton';
import { useFeatures } from '../hooks/useFeatures';

const FLOW = [
  { icon: 'truck', title: 'Nguồn hàng', text: 'Lưu nhà cung cấp, so giá nguồn, chọn giá vốn.' },
  { icon: 'search', title: 'Phân tích AI', text: 'Chấm điểm và xếp hạng so với bộ sản phẩm tham chiếu.' },
  { icon: 'pen', title: 'Nội dung', text: 'AI viết tiêu đề, mô tả, từ khóa; bạn chỉnh và quản lý phiên bản.' },
  { icon: 'shield', title: 'Tuân thủ', text: 'Rà soát nội dung theo quy tắc quảng cáo và chính sách sàn.' },
  { icon: 'chart', title: 'Lợi nhuận', text: 'Ghi chi phí, doanh thu; cảnh báo sản phẩm lỗ hoặc biên thấp.' },
];

export function AuthAside() {
  return (
    <aside className="auth-aside">
      <div className="brand brand-light"><span className="brand-logo"><Icon name="box" /></span>Dropship Assistant</div>
      <h2>Trợ lý AI cho người bán dropshipping, từ chọn hàng đến lợi nhuận</h2>
      <ol className="flow">
        {FLOW.map((f, i) => (
          <li key={f.title} className="flow-item">
            <span className="flow-icon"><Icon name={f.icon} size={18} /></span>
            <span><strong>{i + 1}. {f.title}</strong><span className="flow-text">{f.text}</span></span>
          </li>
        ))}
      </ol>
    </aside>
  );
}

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
      else setFormError(errorMessage(err));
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
          <h1>Đăng nhập</h1>
          <p className="muted">Chào mừng bạn quay lại.</p>
          {formError && <div className="alert alert-red" role="alert">{formError}</div>}
          <Field id="email" label="Email" error={errors.email}>
            <input id="email" type="email" autoComplete="email" value={form.email} onChange={set('email')} />
          </Field>
          <Field id="password" label="Mật khẩu" error={errors.password}
            counter={features.passwordReset ? <Link to="/forgot-password">Quên mật khẩu?</Link> : null}>
            <PasswordInput id="password" autoComplete="current-password" value={form.password} onChange={set('password')} />
          </Field>
          <Button type="submit" loading={busy} className="btn-block">Đăng nhập</Button>
          {features.googleLogin && features.googleClientId && (
            <>
              <div className="divider"><span>hoặc</span></div>
              <GoogleButton clientId={features.googleClientId} onCredential={google} />
              <p className="muted small text-center">Tiếp tục với Google nghĩa là bạn đồng ý <a href="/terms" target="_blank" rel="noopener noreferrer">Điều khoản sử dụng</a> và <a href="/privacy" target="_blank" rel="noopener noreferrer">Chính sách bảo mật</a>.</p>
            </>
          )}
          <p className="muted text-center">Chưa có tài khoản? <Link to="/register">Đăng ký</Link></p>
          <LegalLinks className="text-center" />
        </form>
      </main>
    </div>
  );
}
