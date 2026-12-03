import { useEffect, useMemo, useRef, useState } from 'react';
import Field from './Field';
import Button from './Button';
import ChipInput from './ChipInput';
import Icon from './Icon';
import UnsavedDialog from './UnsavedDialog';
import { errorMessage } from '../api/client';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import { LIMITS, MAX_LEN, PAYMENT_METHODS, RE, SUPPLIER_SECTIONS, isCjSupplier } from '../utils/supplier';

/**
 * Form nhà cung cấp của quản trị viên (#55 thêm, #56 sửa), một trang riêng chia 3 nhóm (Contract V2.7).
 * - Body gửi đúng 17 trường; chuỗi trống gửi null; paymentMethods, productCategories luôn là mảng ([] khi trống).
 * - Chỉ "Tên doanh nghiệp" bắt buộc, cộng quy tắc có ít nhất một trong: số điện thoại, email, website.
 * - 400 VALIDATION_ERROR: lỗi dưới đúng ô; "contactProvided" hiện ở đầu nhóm Liên hệ & thanh toán.
 *   400 INVALID_STATE (đổi tên CJ Dropshipping): hiện ở đầu form. 409 (trùng tên): hiện dưới ô Tên.
 * - Rời trang khi còn thay đổi chưa lưu thì hỏi lại (useUnsavedGuard). onSubmit(body, { allowNext }) gọi allowNext()
 *   ngay trước khi chuyển trang sau khi lưu xong.
 */
const TEXT = ['name', 'registeredAddress', 'address', 'contactName', 'contactTitle', 'phone', 'email', 'link',
  'bankAccountNumber', 'bankAccountName', 'bankName', 'bankBranch', 'supplyCapacity'];
const NUMS = ['leadTimeDays', 'moq'];
const ARRAYS = ['paymentMethods', 'productCategories'];
const CONTACT_KEYS = ['phone', 'email', 'link'];
export const CONTACT_MSG = 'Cần ít nhất số điện thoại, email hoặc website.';

/** Trường của từng nhóm, theo đúng thứ tự hiển thị (để đếm lỗi theo nhóm và focus ô lỗi đầu tiên). */
const SECTION_FIELDS = {
  general: ['name', 'registeredAddress', 'address'],
  contact: ['contactProvided', 'contactName', 'contactTitle', 'phone', 'email', 'link',
    'paymentMethods', 'bankAccountNumber', 'bankAccountName', 'bankName', 'bankBranch'],
  capacity: ['productCategories', 'supplyCapacity', 'leadTimeDays', 'moq'],
};
const ORDER = Object.values(SECTION_FIELDS).flat();
const SECTION_HINT = {
  general: 'Tên và địa chỉ của doanh nghiệp.',
  contact: 'Người phụ trách, kênh liên hệ và tài khoản nhận tiền.',
  capacity: 'Mặt hàng, sản lượng, thời gian giao và số lượng tối thiểu.',
};

function toForm(s) {
  const f = {};
  TEXT.forEach((k) => { f[k] = s?.[k] ?? ''; });
  NUMS.forEach((k) => { f[k] = s?.[k] == null ? '' : String(s[k]); });
  ARRAYS.forEach((k) => { f[k] = Array.isArray(s?.[k]) ? [...s[k]] : []; });
  return f;
}

function toBody(f) {
  const b = {};
  TEXT.forEach((k) => { b[k] = String(f[k]).trim() || null; });
  NUMS.forEach((k) => { b[k] = f[k] === '' ? null : Number(f[k]); });
  ARRAYS.forEach((k) => { b[k] = f[k]; });
  return b;
}

function validate(b) {
  const e = {};
  // Độ dài tối đa theo MAX_LEN (dữ liệu cũ có thể dài hơn maxLength của ô nhập); các quy tắc riêng bên dưới ghi đè
  Object.entries(MAX_LEN).forEach(([k, max]) => { if (b[k] && b[k].length > max) e[k] = `Tối đa ${max.toLocaleString('vi-VN')} ký tự`; });
  if (!b.name) e.name = 'Nhập tên doanh nghiệp';
  if (b.email && !RE.email.test(b.email)) e.email = 'Email không hợp lệ';
  if (b.link && !RE.url.test(b.link)) e.link = 'Website phải bắt đầu bằng http:// hoặc https://';
  if (!CONTACT_KEYS.some((k) => b[k])) e.contactProvided = CONTACT_MSG;
  if (b.bankAccountNumber && (!RE.digits.test(b.bankAccountNumber) || b.bankAccountNumber.length > MAX_LEN.bankAccountNumber)) {
    e.bankAccountNumber = `Số tài khoản chỉ gồm chữ số, tối đa ${MAX_LEN.bankAccountNumber} số`;
  }
  NUMS.forEach((k) => { if (b[k] != null && !(Number.isInteger(b[k]) && b[k] >= 0)) e[k] = 'Phải là số nguyên không âm'; });
  if (b.productCategories.length > LIMITS.categories) e.productCategories = `Tối đa ${LIMITS.categories} danh mục`;
  if (b.productCategories.some((x) => x.length > LIMITS.categoryItem)) e.productCategories = `Mỗi danh mục tối đa ${LIMITS.categoryItem} ký tự`;
  return e;
}

/** fieldErrors của Backend → { trường: thông báo }; "productCategories[0]" quy về "productCategories". */
function serverFieldMap(err) {
  const map = {};
  err.fieldErrors.forEach((fe) => {
    const key = String(fe.field || '').split(/[.[]/)[0];
    if (key && !map[key]) map[key] = fe.message;
  });
  return map;
}

/** Ô nhập cần focus khi trường có lỗi (contactProvided → ô số điện thoại; paymentMethods → ô chọn đầu tiên). */
const focusId = (k) => (k === 'contactProvided' ? 'sf-phone' : k === 'paymentMethods' ? `sf-pay-${PAYMENT_METHODS[0].key}` : `sf-${k}`);
const smooth = () => (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

export default function SupplierForm({ initial, onSubmit, onCancel, submitLabel = 'Lưu' }) {
  const [form, setForm] = useState(() => toForm(initial));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const formErrorRef = useRef(null);
  const cj = isCjSupplier(initial);

  const baseline = useMemo(() => JSON.stringify(toForm(initial)), [initial]);
  const dirty = JSON.stringify(form) !== baseline;
  const { blocker, allowNext } = useUnsavedGuard(dirty && !busy);

  useEffect(() => { setForm(toForm(initial)); setErrors({}); setFormError(''); }, [initial]);

  const clear = (keys) => setErrors((e) => {
    const next = { ...e };
    keys.forEach((k) => { delete next[k]; });
    return next;
  });
  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    clear(CONTACT_KEYS.includes(k) ? [k, 'contactProvided'] : [k]);
    setFormError('');
  };
  const onText = (k) => (e) => set(k, e.target.value);
  const onDigits = (k) => (e) => set(k, e.target.value.replace(/\D/g, '').slice(0, 9));
  const togglePay = (key) => set('paymentMethods', form.paymentMethods.includes(key)
    ? form.paymentMethods.filter((x) => x !== key)
    : PAYMENT_METHODS.map((m) => m.key).filter((x) => x === key || form.paymentMethods.includes(x)));

  const focusFirst = (map) => {
    const first = ORDER.find((k) => map[k]);
    if (!first) return;
    requestAnimationFrame(() => {
      const el = document.getElementById(focusId(first));
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: 'center', behavior: smooth() });
    });
  };
  const showFormError = (msg) => {
    setFormError(msg);
    requestAnimationFrame(() => formErrorRef.current?.focus());
  };

  const submit = async (e) => {
    e.preventDefault();
    const body = toBody(form);
    if (cj) body.name = initial.name; // tên CJ cố định
    const local = validate(body);
    setErrors(local);
    setFormError('');
    if (Object.keys(local).length) { focusFirst(local); return; }
    setBusy(true);
    try {
      await onSubmit(body, { allowNext });
    } catch (err) {
      if (err.status === 400 && err.fieldErrors?.length) {
        const map = serverFieldMap(err);
        if (map.contactProvided) map.contactProvided = CONTACT_MSG;
        const unknown = Object.keys(map).filter((k) => !ORDER.includes(k));
        setErrors(map);
        if (unknown.length) setFormError(unknown.map((k) => map[k]).join(' · '));
        focusFirst(map);
      } else if (err.status === 409) {
        // V2.7: 409 chỉ còn trùng tên (không phân biệt hoa thường và dấu)
        const map = { name: err.message || 'Tên nhà cung cấp đã tồn tại (không phân biệt hoa thường và dấu)' };
        setErrors(map);
        focusFirst(map);
      } else {
        showFormError(errorMessage(err)); // 400 INVALID_STATE, 404, mất kết nối…
      }
    } finally {
      setBusy(false);
    }
  };

  const errCount = (sec) => SECTION_FIELDS[sec].filter((k) => errors[k]).length;
  const jump = (sec) => {
    const el = document.getElementById(`sf-sec-${sec}`);
    el?.scrollIntoView({ block: 'start', behavior: smooth() });
    el?.querySelector('h2')?.focus({ preventScroll: true });
  };

  const input = (k, label, { type = 'text', hint, required, placeholder, inputMode, autoComplete, disabled, mono } = {}) => (
    <Field id={`sf-${k}`} label={label} error={errors[k]} hint={hint} required={required}>
      <input id={`sf-${k}`} type={type} maxLength={MAX_LEN[k]} value={form[k]} onChange={onText(k)} placeholder={placeholder}
        inputMode={inputMode} autoComplete={autoComplete || 'off'} disabled={disabled} className={mono ? 'mono' : undefined} />
    </Field>
  );
  const section = (i, children, before) => {
    const sec = SUPPLIER_SECTIONS[i];
    return (
      <section id={`sf-sec-${sec.key}`} className="card sf-sec" aria-labelledby={`sf-h-${sec.key}`}>
        <div className="sf-sec-head">
          <span className="sp-step" aria-hidden="true">{i + 1}</span>
          <div>
            <h2 id={`sf-h-${sec.key}`} tabIndex={-1}>{sec.title}</h2>
            <p className="muted small">{SECTION_HINT[sec.key]}</p>
          </div>
        </div>
        {before}
        <div className="sf-grid">{children}</div>
      </section>
    );
  };

  return (
    <form className="sf" onSubmit={submit} noValidate aria-busy={busy}>
      <nav className="sf-nav card" aria-label="Các nhóm của form">
        <ol>
          {SUPPLIER_SECTIONS.map((sec, i) => {
            const n = errCount(sec.key);
            return (
              <li key={sec.key}>
                <button type="button" className={`sf-nav-btn ${n ? 'has-err' : ''}`} onClick={() => jump(sec.key)}>
                  <span className="sp-step" aria-hidden="true">{i + 1}</span>
                  <span className="sf-nav-label">{sec.title}</span>
                  {n > 0 && <span className="sf-nav-err">{n} lỗi</span>}
                </button>
              </li>
            );
          })}
        </ol>
        <p className="muted small sf-req-note"><span className="req" aria-hidden="true">*</span> Chỉ Tên doanh nghiệp bắt buộc, cộng ít nhất một thông tin liên hệ.</p>
      </nav>

      <div className="sf-main">
        {formError && <div className="alert alert-red" role="alert" tabIndex={-1} ref={formErrorRef}>{formError}</div>}

        {section(0, <>
          <div className="sf-wide">
            {input('name', 'Tên doanh nghiệp', {
              required: true, disabled: cj,
              hint: cj ? 'Tên cố định vì Kho sản phẩm dùng nhà cung cấp này' : 'Tên đầy đủ theo giấy phép, VD: Xưởng Bạc Hà Nội',
            })}
          </div>
          <div className="sf-wide">{input('registeredAddress', 'Địa chỉ đăng ký kinh doanh')}</div>
          <div className="sf-wide">{input('address', 'Địa chỉ kho / giao dịch', { placeholder: 'VD: Kho 2, KCN Thạch Thất' })}</div>
        </>)}

        {section(1, <>
          <h3 className="sf-sub sf-wide">Liên hệ</h3>
          {input('contactName', 'Người liên hệ')}
          {input('contactTitle', 'Chức vụ', { placeholder: 'VD: Trưởng phòng kinh doanh' })}
          {input('phone', 'Số điện thoại', { type: 'tel', inputMode: 'tel', placeholder: '0912345678' })}
          {input('email', 'Email', { type: 'email', placeholder: 'sale@congty.vn' })}
          <div className="sf-wide">{input('link', 'Website', { type: 'url', placeholder: 'https://' })}</div>
          <h3 className="sf-sub sf-wide">Thanh toán</h3>
          <fieldset className={`field sf-wide ${errors.paymentMethods ? 'field-invalid' : ''}`}>
            <legend>Phương thức thanh toán</legend>
            <div className="checks sf-checks">
              {PAYMENT_METHODS.map((m) => (
                <label key={m.key} className="check">
                  <input id={`sf-pay-${m.key}`} type="checkbox" checked={form.paymentMethods.includes(m.key)} onChange={() => togglePay(m.key)} />{m.label}
                </label>
              ))}
            </div>
            {errors.paymentMethods && <span className="field-error" role="alert">{errors.paymentMethods}</span>}
          </fieldset>
          {input('bankAccountNumber', 'Số tài khoản', { inputMode: 'numeric', mono: true, hint: 'Chỉ gồm chữ số' })}
          {input('bankAccountName', 'Tên chủ tài khoản', { placeholder: 'VD: CONG TY TNHH BAC HA NOI' })}
          {input('bankName', 'Ngân hàng', { placeholder: 'VD: Vietcombank' })}
          {input('bankBranch', 'Chi nhánh')}
        </>, errors.contactProvided
          ? <div className="alert alert-red sf-contact-alert" role="alert"><Icon name="alert" size={18} /><span>{errors.contactProvided}</span></div>
          : <p className="muted small sf-contact-note"><Icon name="info" size={14} />Nhập ít nhất một trong: số điện thoại, email hoặc website.</p>)}

        {section(2, <>
          <div className="sf-wide">
            <Field id="sf-productCategories" label="Danh mục hàng" error={errors.productCategories} hint="Gõ rồi nhấn Enter để thêm; nút × để xóa">
              <ChipInput id="sf-productCategories" value={form.productCategories} onChange={(v) => set('productCategories', v)}
                maxItems={LIMITS.categories} maxLength={LIMITS.categoryItem} placeholder="VD: Nhẫn, rồi Enter" />
            </Field>
          </div>
          <div className="sf-wide">{input('supplyCapacity', 'Năng lực cung ứng', { placeholder: 'VD: 5.000 sản phẩm/tháng' })}</div>
          <Field id="sf-leadTimeDays" label="Thời gian giao hàng (ngày)" error={errors.leadTimeDays} hint="Số ngày từ lúc đặt đến khi giao">
            <input id="sf-leadTimeDays" inputMode="numeric" autoComplete="off" value={form.leadTimeDays} onChange={onDigits('leadTimeDays')} placeholder="2" />
          </Field>
          <Field id="sf-moq" label="Số lượng đặt tối thiểu (sản phẩm)" error={errors.moq} hint="Ít nhất bao nhiêu sản phẩm mỗi lần đặt">
            <input id="sf-moq" inputMode="numeric" autoComplete="off" value={form.moq} onChange={onDigits('moq')} placeholder="20" />
          </Field>
        </>)}

        <div className="sf-bar">
          <span className="muted small sf-bar-state" role="status">{dirty ? 'Có thay đổi chưa lưu' : 'Chưa có thay đổi'}</span>
          <Button variant="secondary" onClick={onCancel} disabled={busy}>Hủy</Button>
          <Button type="submit" loading={busy}>{submitLabel}</Button>
        </div>
      </div>

      <UnsavedDialog blocker={blocker} message="Thông tin nhà cung cấp bạn vừa nhập chưa được lưu và sẽ mất nếu rời trang." />
    </form>
  );
}
