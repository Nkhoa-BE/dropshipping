import { useEffect, useMemo, useRef, useState } from 'react';
import Field from './Field';
import Button from './Button';
import ChipInput from './ChipInput';
import MoneyInput from './MoneyInput';
import Icon from './Icon';
import UnsavedDialog from './UnsavedDialog';
import { errorMessage } from '../api/client';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import { LIMITS, MAX_LEN, PAYMENT_METHODS, RE, SUPPLIER_SECTIONS, isCjSupplier } from '../utils/supplier';

/**
 * Form nhà cung cấp của quản trị viên (#55 thêm, #56 sửa), một trang riêng chia 4 phần có tiêu đề.
 * - Chỉ "Tên doanh nghiệp" bắt buộc, cộng quy tắc có ít nhất một trong: số di động, số bàn, email, website.
 * - Chuỗi trống gửi null; paymentMethods, productCategories, certifications luôn gửi mảng ([] khi trống).
 * - 400 VALIDATION_ERROR: lỗi hiện dưới đúng ô; "contactProvided" hiện ở đầu phần Liên hệ & giao dịch.
 *   400 INVALID_STATE (đổi tên CJ Dropshipping): hiện ở đầu form. 409 trùng tên / mã số thuế: hiện dưới ô tương ứng.
 * - Rời trang khi còn thay đổi chưa lưu thì hỏi lại (useUnsavedGuard). onSubmit(body, { allowNext }) gọi allowNext()
 *   ngay trước khi chuyển trang sau khi lưu xong.
 */
const TEXT = ['name', 'englishName', 'shortName', 'taxCode', 'registeredAddress', 'legalRepName', 'legalRepTitle', 'businessLicenseUrl',
  'contactName', 'contactTitle', 'phone', 'landline', 'email', 'link', 'address',
  'bankAccountNumber', 'bankAccountName', 'bankName', 'bankBranch', 'paymentTerms', 'invoiceEmail', 'taxNote',
  'supplyCapacity', 'afterSalesPolicy'];
const NUMS = ['creditLimit', 'leadTimeDays', 'moq'];
const ARRAYS = ['paymentMethods', 'productCategories', 'certifications'];
const CONTACT_KEYS = ['phone', 'landline', 'email', 'link'];
export const CONTACT_MSG = 'Cần ít nhất một thông tin liên hệ: số di động, số bàn, email hoặc website.';

/** Trường của từng phần, theo đúng thứ tự hiển thị (để đếm lỗi theo phần và focus ô lỗi đầu tiên). */
const SECTION_FIELDS = {
  legal: ['name', 'englishName', 'shortName', 'taxCode', 'registeredAddress', 'legalRepName', 'legalRepTitle', 'businessLicenseUrl'],
  contact: ['contactProvided', 'contactName', 'contactTitle', 'phone', 'landline', 'email', 'link', 'address'],
  finance: ['bankAccountNumber', 'bankAccountName', 'bankName', 'bankBranch', 'paymentMethods', 'paymentTerms', 'creditLimit', 'invoiceEmail', 'taxNote'],
  capacity: ['productCategories', 'supplyCapacity', 'leadTimeDays', 'moq', 'certifications', 'afterSalesPolicy'],
};
const ORDER = Object.values(SECTION_FIELDS).flat();
const SECTION_HINT = {
  legal: 'Thông tin trên giấy phép đăng ký kinh doanh.',
  contact: 'Người phụ trách và kênh liên hệ khi đặt hàng.',
  finance: 'Tài khoản nhận tiền, điều khoản và hóa đơn.',
  capacity: 'Mặt hàng, thời gian giao, số lượng tối thiểu và hậu mãi.',
};

function toForm(s) {
  const f = {};
  TEXT.forEach((k) => { f[k] = s?.[k] ?? ''; });
  NUMS.forEach((k) => { f[k] = s?.[k] == null ? '' : String(Math.round(Number(s[k]))); });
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
  if (b.taxCode && !RE.taxCode.test(b.taxCode)) e.taxCode = 'Mã số thuế gồm 10 chữ số, hoặc 10 chữ số kèm "-" và 3 chữ số (VD: 0312345678-001)';
  if (b.businessLicenseUrl && !RE.url.test(b.businessLicenseUrl)) e.businessLicenseUrl = 'Đường dẫn phải bắt đầu bằng http:// hoặc https://';
  if (b.email && !RE.email.test(b.email)) e.email = 'Email không hợp lệ';
  if (b.link && !RE.url.test(b.link)) e.link = 'Website phải bắt đầu bằng http:// hoặc https://';
  if (!CONTACT_KEYS.some((k) => b[k])) e.contactProvided = CONTACT_MSG;
  if (b.bankAccountNumber && (!RE.digits.test(b.bankAccountNumber) || b.bankAccountNumber.length > MAX_LEN.bankAccountNumber)) {
    e.bankAccountNumber = `Số tài khoản chỉ gồm chữ số, tối đa ${MAX_LEN.bankAccountNumber} số`;
  }
  if (b.invoiceEmail && !RE.email.test(b.invoiceEmail)) e.invoiceEmail = 'Email nhận hóa đơn không hợp lệ';
  NUMS.forEach((k) => { if (b[k] != null && !(Number.isFinite(b[k]) && b[k] >= 0)) e[k] = 'Phải là số không âm'; });
  if (b.productCategories.length > LIMITS.categories) e.productCategories = `Tối đa ${LIMITS.categories} danh mục`;
  if (b.productCategories.some((x) => x.length > LIMITS.categoryItem)) e.productCategories = `Mỗi danh mục tối đa ${LIMITS.categoryItem} ký tự`;
  if (b.certifications.length > LIMITS.certs) e.certifications = `Tối đa ${LIMITS.certs} chứng chỉ`;
  if (b.certifications.some((x) => x.length > LIMITS.certItem)) e.certifications = `Mỗi chứng chỉ tối đa ${LIMITS.certItem} ký tự`;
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

/** Ô nhập cần focus khi trường có lỗi (contactProvided → ô số di động). */
const focusId = (k) => `sf-${k === 'contactProvided' ? 'phone' : k}`;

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
      el?.scrollIntoView({ block: 'center', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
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
        // Trùng tên (không phân biệt hoa thường và dấu) hoặc trùng mã số thuế
        const map = err.fieldErrors?.length ? serverFieldMap(err)
          : /thuế|tax/i.test(err.message || '') ? { taxCode: err.message || 'Mã số thuế đã được dùng cho nhà cung cấp khác' }
            : { name: err.message || 'Tên nhà cung cấp đã tồn tại (không phân biệt hoa thường và dấu)' };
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
    el?.scrollIntoView({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    el?.querySelector('h2')?.focus({ preventScroll: true });
  };

  const input = (k, label, { type = 'text', hint, required, placeholder, inputMode, autoComplete, disabled, mono } = {}) => (
    <Field id={`sf-${k}`} label={label} error={errors[k]} hint={hint} required={required}>
      <input id={`sf-${k}`} type={type} maxLength={MAX_LEN[k]} value={form[k]} onChange={onText(k)} placeholder={placeholder}
        inputMode={inputMode} autoComplete={autoComplete || 'off'} disabled={disabled} className={mono ? 'mono' : undefined} />
    </Field>
  );
  const head = (sec, i) => (
    <div className="sf-sec-head">
      <span className="sp-step" aria-hidden="true">{i + 1}</span>
      <div>
        <h2 id={`sf-h-${sec}`} tabIndex={-1}>{SUPPLIER_SECTIONS[i].title}</h2>
        <p className="muted small">{SECTION_HINT[sec]}</p>
      </div>
    </div>
  );

  return (
    <form className="sf" onSubmit={submit} noValidate aria-busy={busy}>
      <nav className="sf-nav card" aria-label="Các phần của form">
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

        <section id="sf-sec-legal" className="card sf-sec" aria-labelledby="sf-h-legal">
          {head('legal', 0)}
          <div className="sf-grid">
            <div className="sf-wide">
              {input('name', 'Tên doanh nghiệp', {
                required: true, disabled: cj,
                hint: cj ? 'Tên cố định vì Kho sản phẩm dùng nhà cung cấp này' : 'Tên đầy đủ theo giấy phép, VD: Công ty TNHH Trang Sức Á Châu',
              })}
            </div>
            {input('englishName', 'Tên tiếng Anh', { placeholder: 'VD: A Chau Jewelry Co., Ltd' })}
            {input('shortName', 'Tên viết tắt', { placeholder: 'VD: Á Châu' })}
            {input('taxCode', 'Mã số thuế', { inputMode: 'numeric', mono: true, placeholder: '0312345678', hint: '10 số, chi nhánh thêm "-xxx"' })}
            {input('businessLicenseUrl', 'Link giấy phép kinh doanh', { type: 'url', placeholder: 'https://' })}
            <div className="sf-wide">{input('registeredAddress', 'Địa chỉ đăng ký kinh doanh')}</div>
            {input('legalRepName', 'Người đại diện theo pháp luật')}
            {input('legalRepTitle', 'Chức vụ người đại diện', { placeholder: 'VD: Giám đốc' })}
          </div>
        </section>

        <section id="sf-sec-contact" className="card sf-sec" aria-labelledby="sf-h-contact">
          {head('contact', 1)}
          {errors.contactProvided
            ? <div className="alert alert-red sf-contact-alert" role="alert"><Icon name="alert" size={18} /><span>{errors.contactProvided}</span></div>
            : <p className="muted small sf-contact-note"><Icon name="info" size={14} />Nhập ít nhất một trong: số di động, số bàn, email hoặc website.</p>}
          <div className="sf-grid">
            {input('contactName', 'Người liên hệ')}
            {input('contactTitle', 'Chức vụ người liên hệ', { placeholder: 'VD: Trưởng phòng kinh doanh' })}
            {input('phone', 'Số di động', { type: 'tel', inputMode: 'tel', placeholder: '0901234567' })}
            {input('landline', 'Số bàn', { type: 'tel', inputMode: 'tel', placeholder: '028 3823 4567' })}
            {input('email', 'Email', { type: 'email', placeholder: 'sales@congty.vn' })}
            {input('link', 'Website', { type: 'url', placeholder: 'https://' })}
            <div className="sf-wide">{input('address', 'Địa chỉ kho / giao dịch')}</div>
          </div>
        </section>

        <section id="sf-sec-finance" className="card sf-sec" aria-labelledby="sf-h-finance">
          {head('finance', 2)}
          <div className="sf-grid">
            {input('bankAccountNumber', 'Số tài khoản', { inputMode: 'numeric', mono: true, hint: 'Chỉ gồm chữ số' })}
            {input('bankAccountName', 'Tên chủ tài khoản', { placeholder: 'VD: CONG TY TNHH TRANG SUC A CHAU' })}
            {input('bankName', 'Ngân hàng', { placeholder: 'VD: Vietcombank' })}
            {input('bankBranch', 'Chi nhánh')}
            <fieldset className={`field sf-wide ${errors.paymentMethods ? 'field-invalid' : ''}`}>
              <legend>Phương thức thanh toán</legend>
              <div className="checks sf-checks">
                {PAYMENT_METHODS.map((m) => (
                  <label key={m.key} className="check">
                    <input type="checkbox" checked={form.paymentMethods.includes(m.key)} onChange={() => togglePay(m.key)} />{m.label}
                  </label>
                ))}
              </div>
              {errors.paymentMethods && <span className="field-error" role="alert">{errors.paymentMethods}</span>}
            </fieldset>
            {input('paymentTerms', 'Điều khoản thanh toán', { placeholder: 'VD: Công nợ 30 ngày' })}
            <Field id="sf-creditLimit" label="Hạn mức tín dụng" error={errors.creditLimit} hint="Đơn vị: đồng">
              <MoneyInput id="sf-creditLimit" value={form.creditLimit} onChange={(v) => set('creditLimit', v)} />
            </Field>
            {input('invoiceEmail', 'Email nhận hóa đơn', { type: 'email', placeholder: 'ketoan@congty.vn' })}
            {input('taxNote', 'Ghi chú thuế / hóa đơn', { placeholder: 'VD: Xuất hóa đơn VAT 10%' })}
          </div>
        </section>

        <section id="sf-sec-capacity" className="card sf-sec" aria-labelledby="sf-h-capacity">
          {head('capacity', 3)}
          <div className="sf-grid">
            <div className="sf-wide">
              <Field id="sf-productCategories" label="Danh mục hàng" error={errors.productCategories} hint="Gõ rồi nhấn Enter để thêm; nút × để xóa">
                <ChipInput id="sf-productCategories" value={form.productCategories} onChange={(v) => set('productCategories', v)}
                  maxItems={LIMITS.categories} maxLength={LIMITS.categoryItem} placeholder="VD: Nhẫn, rồi Enter" />
              </Field>
            </div>
            {input('supplyCapacity', 'Năng lực cung ứng', { placeholder: 'VD: 5.000 sản phẩm/tháng' })}
            <div className="sf-pair">
              <Field id="sf-leadTimeDays" label="Lead time (ngày)" error={errors.leadTimeDays} hint="Số ngày từ lúc đặt đến khi giao">
                <input id="sf-leadTimeDays" inputMode="numeric" autoComplete="off" value={form.leadTimeDays} onChange={onDigits('leadTimeDays')} placeholder="3" />
              </Field>
              <Field id="sf-moq" label="MOQ (sản phẩm)" error={errors.moq} hint="Số lượng đặt tối thiểu">
                <input id="sf-moq" inputMode="numeric" autoComplete="off" value={form.moq} onChange={onDigits('moq')} placeholder="10" />
              </Field>
            </div>
            <div className="sf-wide">
              <Field id="sf-certifications" label="Chứng chỉ" error={errors.certifications} hint="Gõ rồi nhấn Enter để thêm; nút × để xóa">
                <ChipInput id="sf-certifications" value={form.certifications} onChange={(v) => set('certifications', v)}
                  maxItems={LIMITS.certs} maxLength={LIMITS.certItem} placeholder="VD: ISO 9001, rồi Enter" />
              </Field>
            </div>
            <div className="sf-wide">
              <Field id="sf-afterSalesPolicy" label="Chính sách hậu mãi" error={errors.afterSalesPolicy}
                counter={<span className={form.afterSalesPolicy.length > MAX_LEN.afterSalesPolicy * 0.9 ? 'text-amber' : ''}>{form.afterSalesPolicy.length.toLocaleString('vi-VN')}/{MAX_LEN.afterSalesPolicy.toLocaleString('vi-VN')}</span>}>
                <textarea id="sf-afterSalesPolicy" rows={5} maxLength={MAX_LEN.afterSalesPolicy} value={form.afterSalesPolicy} onChange={onText('afterSalesPolicy')}
                  placeholder="VD: Đổi trả trong 7 ngày nếu lỗi sản xuất" />
              </Field>
            </div>
          </div>
        </section>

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
