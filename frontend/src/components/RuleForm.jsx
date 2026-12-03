import { useEffect, useMemo, useState } from 'react';
import Field from './Field';
import Button from './Button';
import ChipInput from './ChipInput';
import { errorMessage } from '../api/client';
import { FIELD_LABEL } from '../utils/labels';
import { useModalGuard } from './Modal';

const FIELDS = ['title', 'description', 'keywords', 'hashtags'];
const EMPTY = { ruleCode: '', name: '', ruleType: 'KEYWORD', keywords: [], fields: [], exceptions: [], severity: 'WARNING', message: '', legalReference: '' };

const toForm = (initial) => (initial?.id ? {
  ...EMPTY, ...initial,
  keywords: initial.keywords || [], fields: initial.fields || [], exceptions: initial.exceptions || [],
  message: initial.message || '', legalReference: initial.legalReference || '',
} : EMPTY);

/**
 * Form quy tắc tuân thủ (#41/#42). ruleCode chỉ nhập khi tạo. fields bỏ trống → gửi null
 * (áp cho mọi trường); KHÔNG gửi [] vì Backend trả 400. exceptions trống → null.
 * Backend trả lỗi kiểm tra dạng message (không có fieldErrors) → hiện ở đầu form.
 */
export default function RuleForm({ initial, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => toForm(initial));
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const editing = !!initial?.id;

  useEffect(() => {
    setForm(toForm(initial));
    setFormError('');
  }, [initial]);

  const baseline = useMemo(() => JSON.stringify(Object.keys(EMPTY).map((k) => toForm(initial)[k])), [initial]);
  const close = useModalGuard(JSON.stringify(Object.keys(EMPTY).map((k) => form[k])) !== baseline) || onCancel;

  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setFormError(''); };
  const toggleField = (f) => set('fields', form.fields.includes(f) ? form.fields.filter((x) => x !== f) : [...form.fields, f]);
  const isRegex = form.ruleType === 'REGEX';

  const submit = async (e) => {
    e.preventDefault();
    const code = form.ruleCode.trim();
    if (!editing && !/^[A-Z0-9_-]{1,50}$/.test(code)) { setFormError('Mã quy tắc gồm chữ IN HOA, số, _ hoặc -, tối đa 50 ký tự'); return; }
    if (!form.name.trim()) { setFormError('Nhập tên quy tắc'); return; }
    if (!form.keywords.length) { setFormError(isRegex ? 'Nhập ít nhất một mẫu ký tự' : 'Nhập ít nhất một từ khóa'); return; }
    if (!form.message.trim()) { setFormError('Nhập thông báo hiển thị cho người bán'); return; }
    if (isRegex) {
      for (const k of form.keywords) {
        try { new RegExp(k); } catch { setFormError(`Mẫu ký tự không hợp lệ: ${k}`); return; }
      }
    }
    setBusy(true);
    try {
      await onSubmit({
        ruleCode: editing ? initial.ruleCode : code,
        name: form.name.trim(),
        ruleType: form.ruleType,
        keywords: form.keywords,
        fields: form.fields.length ? FIELDS.filter((f) => form.fields.includes(f)) : null,
        exceptions: form.exceptions.length ? form.exceptions : null,
        severity: form.severity,
        message: form.message.trim(),
        legalReference: form.legalReference.trim() || null,
        ...(editing ? { active: initial.active } : {}),
      });
    } catch (err) {
      setFormError(errorMessage(err)); // 400 message / 409 mã trùng
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      {formError && <div className="alert alert-red" role="alert">{formError}</div>}
      <div className="form-row">
        <Field id="r-code" label="Mã quy tắc" required hint={editing ? 'Không đổi được sau khi tạo' : 'VD: BANNED-DRUG-THEME'}>
          <input id="r-code" className="mono" value={form.ruleCode} disabled={editing} maxLength={50}
            onChange={(e) => set('ruleCode', e.target.value.toUpperCase())} />
        </Field>
        <Field id="r-type" label="Loại">
          <select id="r-type" value={form.ruleType} onChange={(e) => set('ruleType', e.target.value)}>
            <option value="KEYWORD">Từ khóa</option><option value="REGEX">Mẫu ký tự (biểu thức chính quy)</option>
          </select>
        </Field>
      </div>
      <Field id="r-name" label="Tên quy tắc" required counter={`${form.name.length}/255`}>
        <input id="r-name" maxLength={255} value={form.name} onChange={(e) => set('name', e.target.value)} />
      </Field>
      <Field id="r-kw" label={isRegex ? 'Mẫu ký tự (biểu thức chính quy)' : 'Từ khóa'} required>
        <ChipInput id="r-kw" value={form.keywords} onChange={(v) => set('keywords', v)} maxItems={50} maxLength={isRegex ? 200 : 100} mono={isRegex} />
      </Field>
      <fieldset className="field">
        <legend>Áp dụng cho trường</legend>
        <div className="checks">
          {FIELDS.map((f) => (
            <label key={f} className="check"><input type="checkbox" checked={form.fields.includes(f)} onChange={() => toggleField(f)} />{FIELD_LABEL[f]}</label>
          ))}
        </div>
        <span className="muted small">Không chọn trường nào = áp dụng cho mọi trường.</span>
      </fieldset>
      <Field id="r-ex" label="Ngoại lệ" hint="Cụm từ được phép dù chứa từ khóa (VD: “không chữa khỏi”).">
        <ChipInput id="r-ex" value={form.exceptions} onChange={(v) => set('exceptions', v)} maxItems={50} maxLength={100} />
      </Field>
      <Field id="r-sev" label="Mức độ">
        <select id="r-sev" value={form.severity} onChange={(e) => set('severity', e.target.value)}>
          <option value="WARNING">Cần xem lại</option><option value="ERROR">Mức cao</option>
        </select>
      </Field>
      <Field id="r-msg" label="Thông báo cho người bán" required counter={`${form.message.length}/500`}>
        <textarea id="r-msg" rows={3} maxLength={500} value={form.message} onChange={(e) => set('message', e.target.value)} />
      </Field>
      <Field id="r-legal" label="Căn cứ pháp lý" counter={`${form.legalReference.length}/500`}>
        <input id="r-legal" maxLength={500} value={form.legalReference} onChange={(e) => set('legalReference', e.target.value)} />
      </Field>
      <div className="form-actions">
        <Button variant="secondary" onClick={close} disabled={busy}>Hủy</Button>
        <Button type="submit" loading={busy}>{editing ? 'Lưu' : 'Tạo quy tắc'}</Button>
      </div>
    </form>
  );
}
