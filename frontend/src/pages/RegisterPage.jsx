import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PasswordInput from '../components/PasswordInput';
import { authApi } from '../api/auth';
import { errorMessage } from '../api/client';
import { useToast } from '../components/Toast';
import Button from '../components/Button';
import Field from '../components/Field';
import AuthLayout, { IconField, SubmitLabel } from '../components/AuthLayout';

// Cùng quy tắc với Backend: 8–64 ký tự, có chữ, có số, chỉ ký tự ASCII in được, không khoảng trắng
export const PASSWORD_CHECKS = [
  { label: '8–64 ký tự', test: (p) => p.length >= 8 && p.length <= 64 },
  { label: 'Có ít nhất một chữ cái', test: (p) => /[A-Za-z]/.test(p) },
  { label: 'Có ít nhất một chữ số', test: (p) => /\d/.test(p) },
  { label: 'Không dấu tiếng Việt, không khoảng trắng', test: (p) => p.length > 0 && /^[\x21-\x7E]+$/.test(p) },
];

export default function RegisterPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ email: '', password: '', confirm: '' });
  // Luật BVDLCN 91/2025/QH15 & Nghị định 356/2025/NĐ-CP: đồng ý rõ ràng trước khi thu thập dữ liệu; không tick sẵn
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };
  const passOk = PASSWORD_CHECKS.every((c) => c.test(form.password));

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!form.email.trim()) local.email = 'Vui lòng nhập email';
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) local.email = 'Email không đúng định dạng';
    if (!passOk) local.password = 'Mật khẩu chưa đạt yêu cầu';
    if (form.confirm !== form.password) local.confirm = 'Mật khẩu nhập lại không khớp';
    if (!agreed) local.agreed = 'Bạn cần đồng ý Điều khoản sử dụng và Chính sách bảo mật để tạo tài khoản';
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
    <AuthLayout>
      <form className="auth-form" onSubmit={submit} noValidate aria-busy={busy}>
        <div className="auth-head">
          <h1>Tạo tài khoản</h1>
          <p className="muted">Tài khoản mới có vai trò Người kinh doanh.</p>
        </div>
        {formError && <div className="alert alert-red" role="alert">{formError}</div>}
        <Field id="email" label="Email" error={errors.email}>
          <IconField icon="mail">
            <input id="email" type="email" autoComplete="email" inputMode="email" value={form.email} onChange={set('email')} />
          </IconField>
        </Field>
        <Field id="password" label="Mật khẩu" error={errors.password}>
          <PasswordInput id="password" icon="lock" autoComplete="new-password" value={form.password} onChange={set('password')}
            aria-describedby="pw-checks" />
        </Field>
        <ul id="pw-checks" className="checklist">
          {PASSWORD_CHECKS.map((c) => {
            const ok = c.test(form.password);
            return <li key={c.label} className={ok ? 'ok' : ''}><span aria-hidden="true">{ok ? '✓' : '○'}</span>{c.label}</li>;
          })}
        </ul>
        <Field id="confirm" label="Nhập lại mật khẩu" error={errors.confirm}>
          <PasswordInput id="confirm" icon="lock" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
        </Field>
        <div className={`field ${errors.agreed ? 'field-invalid' : ''}`}>
          <label className="check consent">
            <input type="checkbox" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); setErrors({ ...errors, agreed: '' }); }} aria-describedby="consent-note consent-err" />
            <span>Tôi đã đọc và đồng ý với <a href="/terms" target="_blank" rel="noopener noreferrer">Điều khoản sử dụng</a> và <a href="/privacy" target="_blank" rel="noopener noreferrer">Chính sách bảo mật</a>.</span>
          </label>
          <p id="consent-note" className="consent-note">
            Khi sử dụng tính năng tạo nội dung, gợi ý chỉnh sửa hoặc Trợ lý AI, một số dữ liệu liên quan có thể được gửi đến Google Gemini. Xem chi tiết trong <a href="/privacy" target="_blank" rel="noopener noreferrer">Chính sách bảo mật</a>.
          </p>
          {errors.agreed && <span id="consent-err" className="field-error" role="alert">{errors.agreed}</span>}
        </div>
        <Button type="submit" loading={busy} className="btn-block auth-submit">
          <SubmitLabel busy={busy} busyText="Đang tạo tài khoản…">Đăng ký</SubmitLabel>
        </Button>
        <p className="auth-switch">Đã có tài khoản? <Link to="/login">Đăng nhập</Link></p>
      </form>
    </AuthLayout>
  );
}
