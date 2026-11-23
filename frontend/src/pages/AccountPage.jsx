import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useFeatures } from '../hooks/useFeatures';
import { useAsync } from '../hooks/useAsync';
import { accountApi } from '../api/account';
import { errorMessage } from '../api/client';
import { useToast } from '../components/Toast';
import PageHeader from '../components/PageHeader';
import Field from '../components/Field';
import Button from '../components/Button';
import ErrorState from '../components/ErrorState';
import { NAME_MAX, PHONE_HINT, validateProfile } from '../utils/profile';

/**
 * Tài khoản của tôi (người bán: /account, quản trị viên: /admin/account).
 * Thông tin cá nhân: #59 xem, #60 sửa họ tên, số điện thoại, tên cửa hàng (Contract V2.9 A.1.7); email chỉ xem.
 * Quản trị viên không bán hàng nên ẩn ô Tên cửa hàng, nhưng vẫn gửi lại giá trị đã tải vì #60 thay toàn bộ 3 trường.
 * Người bán không tự xóa tài khoản (đã bỏ API #48); quản trị viên chỉ khóa tài khoản, không xóa.
 */
const toForm = (p) => ({ fullName: p?.fullName ?? '', phone: p?.phone ?? '', shopName: p?.shopName ?? '' });
const same = (a, b) => a.fullName === b.fullName && a.phone === b.phone && a.shopName === b.shopName;

function ProfileCard({ isAdmin }) {
  const { updateUser } = useAuth();
  const toast = useToast();
  const profile = useAsync(() => accountApi.getProfile(), []);
  const [saved, setSaved] = useState(toForm(null)); // giá trị đang lưu trên máy chủ (để biết có thay đổi)
  const [form, setForm] = useState(toForm(null));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile.data) return;
    const f = toForm(profile.data);
    setSaved(f);
    setForm(f);
  }, [profile.data]);

  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); setFormError(''); };
  const dirty = !same(form, saved);

  const submit = async (e) => {
    e.preventDefault();
    const { body, errors: local } = validateProfile(form);
    setErrors(local);
    setFormError('');
    if (Object.keys(local).length) {
      document.getElementById(`pf-${Object.keys(local)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      const p = await accountApi.updateProfile(body);
      const f = toForm(p); // giá trị Backend đã chuẩn hóa (bỏ khoảng trắng, rỗng → null)
      setSaved(f);
      setForm(f);
      profile.setData(p);
      updateUser({ fullName: p.fullName ?? null });
      toast('Đã lưu thông tin cá nhân', 'success');
    } catch (err) {
      if (err.status === 400 && err.fieldErrors.length) {
        const map = err.fieldMap();
        setErrors(map);
        document.getElementById(`pf-${Object.keys(map)[0]}`)?.focus();
      } else {
        setFormError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const len = (k) => `${form[k].trim().length}/${NAME_MAX}`;

  return (
    <section className="card stack-sm" aria-labelledby="acc-profile">
      <div>
        <h2 id="acc-profile" className="card-title">Thông tin cá nhân</h2>
        <p className="muted small">Không bắt buộc. Họ tên hiện ở góc trên thay cho email; email đăng nhập không đổi được.</p>
      </div>
      {profile.loading && !profile.data ? (
        <div className="stack-sm" aria-hidden="true">
          <span className="sk acc-sk" /><span className="sk acc-sk" />{!isAdmin && <span className="sk acc-sk" />}
        </div>
      ) : profile.error ? (
        <ErrorState error={profile.error} onRetry={profile.reload} />
      ) : (
        <form className="form" onSubmit={submit} noValidate>
          {formError && <div className="alert alert-red" role="alert">{formError}</div>}
          <Field id="pf-fullName" label="Họ tên" error={errors.fullName} counter={len('fullName')}>
            <input id="pf-fullName" value={form.fullName} onChange={set('fullName')} autoComplete="name" maxLength={NAME_MAX + 20} />
          </Field>
          <Field id="pf-phone" label="Số điện thoại" error={errors.phone} hint={PHONE_HINT}>
            <input id="pf-phone" type="tel" inputMode="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" maxLength={30} />
          </Field>
          {!isAdmin && (
            <Field id="pf-shopName" label="Tên cửa hàng" error={errors.shopName} counter={len('shopName')}>
              <input id="pf-shopName" value={form.shopName} onChange={set('shopName')} autoComplete="organization" maxLength={NAME_MAX + 20} />
            </Field>
          )}
          <div className="form-actions">
            {dirty && <Button variant="secondary" onClick={() => { setForm(saved); setErrors({}); setFormError(''); }} disabled={busy}>Hủy thay đổi</Button>}
            <Button type="submit" loading={busy} disabled={!dirty}>Lưu</Button>
          </div>
        </form>
      )}
    </section>
  );
}

export default function AccountPage() {
  const { user } = useAuth();
  const features = useFeatures();
  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className="page narrow-page">
      <PageHeader title="Tài khoản của tôi" description="Thông tin cá nhân và thông tin đăng nhập của bạn." />

      <ProfileCard isAdmin={isAdmin} />

      <section className="card stack-sm" aria-labelledby="acc-info">
        <h2 id="acc-info" className="card-title">Thông tin đăng nhập</h2>
        <dl className="kv">
          <div><dt>Email</dt><dd>{user?.email}</dd></div>
          <div><dt>Vai trò</dt><dd>{isAdmin ? 'Quản trị viên' : 'Người kinh doanh'}</dd></div>
        </dl>
        {features.passwordReset && (
          <p className="muted small">Muốn đổi mật khẩu, hoặc tài khoản tạo bằng Google chưa có mật khẩu: đăng xuất rồi dùng “Quên mật khẩu” ở trang đăng nhập.</p>
        )}
      </section>
    </div>
  );
}
