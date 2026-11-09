import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { homeFor, useAuth } from '../auth/AuthContext';
import { errorMessage } from '../api/client';
import Button from '../components/Button';
import Field from '../components/Field';
import Icon from '../components/Icon';
import ThemeToggle from '../components/ThemeToggle';

export function AuthAside() {
  return (
    <aside className="auth-aside">
      <div className="brand brand-light"><span className="brand-logo"><Icon name="box" /></span>Dropship Assistant</div>
      <h2>Trợ lý thông minh cho người bán dropshipping</h2>
      <ul className="auth-points">
        <li><Icon name="search" />Phân tích độ cạnh tranh sản phẩm bằng AI</li>
        <li><Icon name="pen" />Tạo nội dung bán hàng, chỉnh sửa và quản lý phiên bản</li>
        <li><Icon name="shield" />Kiểm tra tuân thủ quy định quảng cáo</li>
        <li><Icon name="chart" />Theo dõi chi phí, doanh thu và lợi nhuận</li>
      </ul>
    </aside>
  );
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(location.state?.locked ? 'Tài khoản của bạn đã bị khóa' : '');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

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
      const user = await login(form.email.trim(), form.password);
      const from = location.state?.from;
      const allowed = from && (user.role === 'ADMIN' ? from.startsWith('/admin') : !from.startsWith('/admin'));
      navigate(allowed ? from : homeFor(user.role), { replace: true });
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
          <Field id="password" label="Mật khẩu" error={errors.password}>
            <input id="password" type="password" autoComplete="current-password" value={form.password} onChange={set('password')} />
          </Field>
          <Button type="submit" loading={busy} className="btn-block">Đăng nhập</Button>
          <p className="muted text-center">Chưa có tài khoản? <Link to="/register">Đăng ký</Link></p>
        </form>
      </main>
    </div>
  );
}
