import { useEffect, useMemo, useState } from 'react';
import Field from './Field';
import Button from './Button';
import MoneyInput from './MoneyInput';
import { isNegativeMoney } from './moneyInputUtils';
import DescriptionEditor from './DescriptionEditor';
import ImagePicker from './ImagePicker';
import { BASE_URL, errorMessage } from '../api/client';
import { productImageUrl } from '../utils/productImage';
import { useModalGuard } from './Modal';

const EMPTY = { name: '', price: '', category: '', description: '', image: null };
const toForm = (i) => (i ? { name: i.name || '', price: i.price ?? '', category: i.category || '', description: i.description || '', image: null } : EMPTY);
const snapshot = (f) => JSON.stringify({ ...f, price: String(f.price) });

/**
 * Form thêm/sửa sản phẩm (#3/#6). KHÔNG có ô giá vốn: giá vốn chỉ đổi qua "Áp dụng làm giá vốn" (#16).
 * Trả { name, price, description, category, image? } đúng ProductRequest. image (V2.16): null = giữ ảnh đang có (không gửi),
 * '' = gỡ ảnh, data URL = ảnh mới. Sản phẩm chọn từ Kho đã có ảnh CJ nên không hiện ô ảnh.
 */
export default function ProductForm({ initial, onSubmit, onCancel, submitLabel = 'Lưu' }) {
  const [form, setForm] = useState(() => toForm(initial));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm(toForm(initial));
    setErrors({});
    setFormError('');
  }, [initial]);

  const baseline = useMemo(() => snapshot(toForm(initial)), [initial]);
  const close = useModalGuard(snapshot(form) !== baseline) || onCancel;

  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!form.name.trim()) local.name = 'Tên sản phẩm không được để trống';
    const negativePrice = isNegativeMoney(form.price);
    if (!negativePrice && (form.price === '' || !(Number(form.price) > 0))) local.price = 'Giá bán phải lớn hơn 0';
    if (form.description.length > 5000) local.description = 'Mô tả tối đa 5000 ký tự';
    setErrors(local);
    if (Object.keys(local).length || negativePrice) return;
    setBusy(true);
    setFormError('');
    try {
      await onSubmit({
        name: form.name.trim(),
        price: Number(form.price),
        description: form.description.trim() || null,
        category: form.category.trim() || null,
        ...(form.image === null ? {} : { image: form.image }),
      });
    } catch (err) {
      if (err.status === 400 && err.fieldErrors.length) setErrors(err.fieldMap());
      else setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="form">
      {formError && <div className="alert alert-red" role="alert">{formError}</div>}
      <Field id="p-name" label="Tên sản phẩm" required error={errors.name} counter={`${form.name.length}/255`}>
        <input id="p-name" maxLength={255} value={form.name} onChange={set('name')} />
      </Field>
      {!initial?.referenceId && (
        <Field id="p-image" label="Ảnh sản phẩm" error={errors.image}>
          <ImagePicker id="p-image" src={form.image ?? productImageUrl(initial, null, BASE_URL)}
            onChange={(v) => setForm((f) => ({ ...f, image: v }))}
            onError={(m) => setErrors((er) => ({ ...er, image: m }))} />
        </Field>
      )}
      <div className="form-row">
        <Field id="p-price" label="Giá bán" required error={errors.price}>
          <MoneyInput id="p-price" value={form.price} onChange={(v) => { setForm({ ...form, price: v }); setErrors({ ...errors, price: '' }); }} />
        </Field>
        <Field id="p-cat" label="Danh mục" error={errors.category}>
          <input id="p-cat" maxLength={100} value={form.category} onChange={set('category')} placeholder="VD: Túi xách" />
        </Field>
      </div>
      <Field id="p-desc-0" label="Mô tả" error={errors.description}
        hint="Mô tả càng rõ (chất liệu, kích thước, công dụng) thì AI phân tích và tạo nội dung càng sát.">
        <DescriptionEditor id="p-desc" value={form.description}
          onChange={(v) => { setForm((f) => ({ ...f, description: v })); setErrors((er) => ({ ...er, description: '' })); }} />
      </Field>
      <p className="muted small">Giá vốn được chọn từ tab Nguồn hàng sau khi tạo.</p>
      <div className="form-actions">
        <Button variant="secondary" onClick={close} disabled={busy}>Hủy</Button>
        <Button type="submit" loading={busy}>{submitLabel}</Button>
      </div>
    </form>
  );
}
