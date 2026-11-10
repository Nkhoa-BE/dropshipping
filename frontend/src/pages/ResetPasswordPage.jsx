import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import PasswordInput from '../components/PasswordInput';
import { authApi } from '../api/auth';
import { errorMessage } from '../api/client';
import { useToast } from '../components/Toast';
import Button from '../components/Button';
import Field from '../components/Field';
import ThemeToggle from '../components/ThemeToggle';
import { AuthAside } from './LoginPage';
import { PASSWORD_CHECKS } from './RegisterPage';

/** #46 (V2.4 dòng 19): mở từ link trong email (?token=...). Xong thì về trang đăng nhập, không tự đăng nhập. */
export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(token ? '' : 'Liên kết thiếu mã đặt lại. Hãy mở đúng liên kết trong email.');
  const [busy, setBusy] = useState(false);
  const passOk = PASSWORD_CHECKS.every((c) => c.test(form.password));

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!passOk) local.password = 'Mật khẩu chưa đạt yêu cầu';
    if (form.confirm !== form.password) local.confirm = 'Mật khẩu nhập lại không khớp';
    setErrors(local);
    if (Object.keys(local).length || !token) return;
    setBusy(true);
    setFormError('');
    try {
      const res = await authApi.resetPassword(token, form.password);
      toast(res.message, 'success');
      navigate('/login', { replace: true });
    } catch (err) {
      if (err.status === 400 && err.fieldErrors.length) setErrors({ password: err.fieldMap().newPassword });
      else setFormError(errorMessage(err)); // 400 INVALID_STATE: link hết hạn/đã dùng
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
          <h1>Đặt mật khẩu mới</h1>
          {formError && (
            <div className="alert alert-red" role="alert">
              <span>{formError}</span>
              <Link to="/forgot-password">Gửi lại liên kết</Link>
            </div>
          )}
          <Field id="password" label="Mật khẩu mới" error={errors.password}>
            <PasswordInput id="password" autoComplete="new-password" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} aria-describedby="pw-checks" />
          </Field>
          <ul id="pw-checks" className="checklist">
            {PASSWORD_CHECKS.map((c) => {
              const ok = c.test(form.password);
              return <li key={c.label} className={ok ? 'ok' : ''}><span aria-hidden="true">{ok ? '✓' : '○'}</span>{c.label}</li>;
            })}
          </ul>
          <Field id="confirm" label="Nhập lại mật khẩu mới" error={errors.confirm}>
            <PasswordInput id="confirm" autoComplete="new-password" value={form.confirm}
              onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
          </Field>
          <Button type="submit" loading={busy} className="btn-block" disabled={!token}>Đặt mật khẩu</Button>
          <p className="muted text-center"><Link to="/login">Quay lại đăng nhập</Link></p>
        </form>
      </main>
    </div>
  );
}
