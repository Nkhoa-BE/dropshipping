import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../api/auth';
import { errorMessage } from '../api/client';
import { useFeatures } from '../hooks/useFeatures';
import Button from '../components/Button';
import Field from '../components/Field';
import AuthLayout, { IconField, SubmitLabel } from '../components/AuthLayout';

/** #45 (V2.4 dòng 19). Backend luôn trả cùng một thông báo, nên trang không cho biết email có tồn tại hay không. */
export default function ForgotPasswordPage() {
  const features = useFeatures();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim()) { setError('Vui lòng nhập email'); return; }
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
    <AuthLayout>
      <form className="auth-form" onSubmit={submit} noValidate aria-busy={busy}>
        <h1>Quên mật khẩu</h1>
        {!features.passwordReset && <div className="alert alert-amber">Chức năng này đang tắt. Liên hệ quản trị viên để được hỗ trợ.</div>}
        {sent ? (
          <div className="alert alert-blue" role="status">{sent}</div>
        ) : (
          <>
            <p className="muted">Nhập email đã đăng ký. Hệ thống sẽ gửi liên kết đặt lại mật khẩu, có hiệu lực 15 phút và dùng được một lần.</p>
            {error && <div className="alert alert-red" role="alert">{error}</div>}
            <Field id="email" label="Email">
              <IconField icon="mail">
                <input id="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} />
              </IconField>
            </Field>
            <Button type="submit" loading={busy} className="btn-block auth-submit" disabled={!features.passwordReset}>
              <SubmitLabel busy={busy} busyText="Đang gửi…">Gửi liên kết</SubmitLabel>
            </Button>
          </>
        )}
        <p className="auth-switch"><Link to="/login">Quay lại đăng nhập</Link></p>
      </form>
    </AuthLayout>
  );
}
