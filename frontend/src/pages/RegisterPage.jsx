import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth';
import { errorMessage } from '../api/client';
import { useToast } from '../components/Toast';
import Button from '../components/Button';
import Field from '../components/Field';
import { AuthAside } from './LoginPage';
import ThemeToggle from '../components/ThemeToggle';

// Cùng quy tắc với Backend: 8–64 ký tự, có chữ, có số, chỉ ký tự ASCII in được, không khoảng trắng
const CHECKS = [
  { label: '8–64 ký tự', test: (p) => p.length >= 8 && p.length <= 64 },
  { label: 'Có ít nhất một chữ cái', test: (p) => /[A-Za-z]/.test(p) },
  { label: 'Có ít nhất một chữ số', test: (p) => /\d/.test(p) },
  { label: 'Không dấu tiếng Việt, không khoảng trắng', test: (p) => p.length > 0 && /^[\x21-\x7E]+$/.test(p) },
];

export default function RegisterPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };
  const passOk = CHECKS.every((c) => c.test(form.password));

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) local.email = 'Email không đúng định dạng';
    if (!passOk) local.password = 'Mật khẩu chưa đạt yêu cầu';
    if (form.confirm !== form.password) local.confirm = 'Mật khẩu nhập lại không khớp';
    setErrors(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    setFormError('');
    try {
      await authApi.register({ email: form.email.trim(), password: form.password });
      toast('Đăng ký thành công, vui lòng đăng nhập', 'success');
      navigate('/login', { replace: true });
    } catch (err) {
      if (err.status === 409) setErrors({ email: 'Email đã tồn tại' });
      else if (err.status === 400 && err.fieldErrors.length) setErrors(err.fieldMap());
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
          <h1>Tạo tài khoản</h1>
          <p className="muted">Tài khoản mới có vai trò Người kinh doanh.</p>
          {formError && <div className="alert alert-red" role="alert">{formError}</div>}
          <Field id="email" label="Email" error={errors.email}>
            <input id="email" type="email" autoComplete="email" value={form.email} onChange={set('email')} />
          </Field>
          <Field id="password" label="Mật khẩu" error={errors.password}>
            <input id="password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')}
              aria-describedby="pw-checks" />
          </Field>
          <ul id="pw-checks" className="checklist">
            {CHECKS.map((c) => {
              const ok = c.test(form.password);
              return <li key={c.label} className={ok ? 'ok' : ''}><span aria-hidden="true">{ok ? '✓' : '○'}</span>{c.label}</li>;
            })}
          </ul>
          <Field id="confirm" label="Nhập lại mật khẩu" error={errors.confirm}>
            <input id="confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
          </Field>
          <Button type="submit" loading={busy} className="btn-block">Đăng ký</Button>
          <p className="muted text-center">Đã có tài khoản? <Link to="/login">Đăng nhập</Link></p>
        </form>
      </main>
    </div>
  );
}
