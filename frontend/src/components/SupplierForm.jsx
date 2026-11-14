import { useEffect, useMemo, useState } from 'react';
import Field from './Field';
import Button from './Button';
import { errorMessage } from '../api/client';
import { useModalGuard } from './Modal';

const EMPTY = { name: '', phone: '', email: '', link: '', address: '' };
const toForm = (i) => (i ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, i[k] || ''])) : EMPTY);
const CONTACT_MSG = 'Cần nhập ít nhất một thông tin liên hệ: số điện thoại, email, link hoặc địa chỉ';

/** Form nhà cung cấp (#8/#10). Lỗi contactProvided hiện ở đầu form; 409 tên trùng hiện dưới ô Tên. */
export default function SupplierForm({ initial, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => toForm(initial));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm(toForm(initial));
    setErrors({});
    setFormError('');
  }, [initial]);

  const baseline = useMemo(() => JSON.stringify(toForm(initial)), [initial]);
  const close = useModalGuard(JSON.stringify(form) !== baseline) || onCancel;

  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); setFormError(''); };

  const submit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim() || null]));
    const local = {};
    if (!body.name) local.name = 'Tên nhà cung cấp không được để trống';
    if (body.phone && !/^[0-9+()\-\s]{8,20}$/.test(body.phone)) local.phone = 'Số điện thoại chỉ gồm chữ số, dấu +, -, (), khoảng trắng và dài 8–20 ký tự';
    if (body.link && !/^https?:\/\/\S+$/.test(body.link)) local.link = 'Link phải bắt đầu bằng http:// hoặc https://';
    setErrors(local);
    if (!body.phone && !body.email && !body.link && !body.address) { setFormError(CONTACT_MSG); return; }
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      await onSubmit(body);
    } catch (err) {
      if (err.status === 409) setErrors({ name: err.message || 'Tên nhà cung cấp đã tồn tại' });
      else if (err.status === 400 && err.fieldErrors.length) {
        const map = err.fieldMap();
        if (map.contactProvided) setFormError(map.contactProvided);
        setErrors(map);
      } else setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="form">
      {formError && <div className="alert alert-red" role="alert">{formError}</div>}
      <Field id="s-name" label="Tên nhà cung cấp" required error={errors.name}>
        <input id="s-name" maxLength={255} value={form.name} onChange={set('name')} />
      </Field>
      <p className="muted small">Nhập ít nhất một thông tin liên hệ bên dưới.</p>
      <div className="form-row">
        <Field id="s-phone" label="Số điện thoại" error={errors.phone}>
          <input id="s-phone" type="tel" maxLength={20} value={form.phone} onChange={set('phone')} />
        </Field>
        <Field id="s-email" label="Email" error={errors.email}>
          <input id="s-email" type="email" maxLength={150} value={form.email} onChange={set('email')} />
        </Field>
      </div>
      <Field id="s-link" label="Link cửa hàng" error={errors.link}>
        <input id="s-link" type="url" maxLength={1000} placeholder="https://" value={form.link} onChange={set('link')} />
      </Field>
      <Field id="s-addr" label="Địa chỉ" error={errors.address}>
        <input id="s-addr" maxLength={500} value={form.address} onChange={set('address')} />
      </Field>
      <div className="form-actions">
        <Button variant="secondary" onClick={close} disabled={busy}>Hủy</Button>
        <Button type="submit" loading={busy}>Lưu</Button>
      </div>
    </form>
  );
}
