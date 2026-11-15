import { useState } from 'react';
import Badge from './Badge';
import CopyButton from './CopyButton';
import Icon from './Icon';
import { formatDateTime, formatInt, formatVnd } from '../utils/format';
import {
  EMPTY_TEXT, SUPPLIER_SECTIONS, initialOf, isCjSupplier, leadTimeText, maskAccount, moqText, paymentLabel, telHref,
} from '../utils/supplier';

/**
 * Hồ sơ nhà cung cấp dùng chung cho quản trị viên (#54) và người bán (#52).
 * - Đầu trang: tên, tên tiếng Anh, viết tắt, trạng thái, mã số thuế, nút liên hệ nhanh (tel:, mailto:, website).
 * - 4 khối thông tin theo SUPPLIER_SECTIONS; trường trống hiện "Chưa cập nhật" (chữ mờ), không ẩn khối.
 * admin: hiện số liên kết nguồn hàng (linkedProductCount); người bán: "Bạn đang gắn x sản phẩm" (productCount).
 * actions: nút thao tác của trang (Sửa/Ngừng… do trang quản trị truyền vào).
 */
const Empty = () => <span className="faint">{EMPTY_TEXT}</span>;
const has = (v) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length);
const External = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="sp-ext">{children}<Icon name="external" size={14} />
    <span className="sr-only"> (mở tab mới)</span></a>
);
const Chips = ({ items }) => <ul className="chips sp-chips">{items.map((x) => <li key={x} className="chip chip-static">{x}</li>)}</ul>;

function AccountNumber({ value }) {
  const [shown, setShown] = useState(false);
  return (
    <span className="sp-account">
      <span className="mono sp-account-num" aria-live="polite">{shown ? value : maskAccount(value)}</span>
      <span className="row">
        <button type="button" className="btn btn-secondary btn-sm" aria-pressed={shown} onClick={() => setShown((v) => !v)}
          aria-label={shown ? 'Ẩn số tài khoản' : 'Hiện số tài khoản'}>
          <Icon name={shown ? 'eyeOff' : 'eye'} size={15} />{shown ? 'Ẩn' : 'Hiện'}
        </button>
        <CopyButton text={value} what="số tài khoản" />
      </span>
    </span>
  );
}

/** Danh sách trường của từng khối: [nhãn, giá trị đã định dạng hoặc null]. */
function rows(s) {
  return {
    legal: [
      ['Tên doanh nghiệp', s.name],
      ['Tên tiếng Anh', s.englishName],
      ['Tên viết tắt', s.shortName],
      ['Mã số thuế', has(s.taxCode) ? <span className="mono">{s.taxCode}</span> : null],
      ['Địa chỉ đăng ký kinh doanh', s.registeredAddress],
      ['Người đại diện theo pháp luật', s.legalRepName],
      ['Chức vụ người đại diện', s.legalRepTitle],
      ['Giấy phép kinh doanh', has(s.businessLicenseUrl) ? <External href={s.businessLicenseUrl}>Xem giấy phép</External> : null],
    ],
    contact: [
      ['Người liên hệ', s.contactName],
      ['Chức vụ người liên hệ', s.contactTitle],
      ['Số di động', has(s.phone) ? <a href={telHref(s.phone)}>{s.phone}</a> : null],
      ['Số bàn', has(s.landline) ? <a href={telHref(s.landline)}>{s.landline}</a> : null],
      ['Email', has(s.email) ? <a href={`mailto:${s.email}`}>{s.email}</a> : null],
      ['Website', has(s.link) ? <External href={s.link}>{s.link}</External> : null],
      ['Địa chỉ kho / giao dịch', s.address],
    ],
    finance: [
      ['Số tài khoản', has(s.bankAccountNumber) ? <AccountNumber value={s.bankAccountNumber} /> : null],
      ['Tên chủ tài khoản', s.bankAccountName],
      ['Ngân hàng', s.bankName],
      ['Chi nhánh', s.bankBranch],
      ['Phương thức thanh toán', has(s.paymentMethods) ? <Chips items={s.paymentMethods.map(paymentLabel)} /> : null],
      ['Điều khoản thanh toán', s.paymentTerms],
      ['Hạn mức tín dụng', has(s.creditLimit) ? <span className="num-plain">{formatVnd(s.creditLimit)}</span> : null],
      ['Email nhận hóa đơn', has(s.invoiceEmail) ? <a href={`mailto:${s.invoiceEmail}`}>{s.invoiceEmail}</a> : null],
      ['Ghi chú thuế / hóa đơn', s.taxNote],
    ],
    capacity: [
      ['Danh mục hàng', has(s.productCategories) ? <Chips items={s.productCategories} /> : null],
      ['Năng lực cung ứng', s.supplyCapacity],
      ['Thời gian giao hàng (lead time)', leadTimeText(s.leadTimeDays)],
      ['Số lượng đặt tối thiểu (MOQ)', moqText(s.moq)],
      ['Chứng chỉ', has(s.certifications) ? <Chips items={s.certifications} /> : null],
      ['Chính sách hậu mãi', has(s.afterSalesPolicy) ? <span className="pre">{s.afterSalesPolicy}</span> : null],
    ],
  };
}

function QuickContacts({ s }) {
  const items = [
    has(s.phone) && { href: telHref(s.phone), icon: 'phone', label: 'Gọi di động', sub: s.phone },
    has(s.landline) && { href: telHref(s.landline), icon: 'landline', label: 'Gọi số bàn', sub: s.landline },
    has(s.email) && { href: `mailto:${s.email}`, icon: 'mail', label: 'Gửi email', sub: s.email },
    has(s.link) && { href: s.link, icon: 'globe', label: 'Website', sub: s.link.replace(/^https?:\/\//i, '').replace(/\/$/, ''), external: true },
  ].filter(Boolean);
  if (!items.length) return <p className="muted small">Chưa có thông tin liên hệ nhanh.</p>;
  return (
    <ul className="sp-quick" aria-label="Liên hệ nhanh">
      {items.map((x) => (
        <li key={x.icon}>
          <a className="sp-quick-btn" href={x.href} {...(x.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
            <span className="sp-quick-ico" aria-hidden="true"><Icon name={x.icon} size={16} /></span>
            <span className="sp-quick-text"><strong>{x.label}</strong><span className="clamp-1">{x.sub}</span></span>
            {x.external && <span className="sr-only">(mở tab mới)</span>}
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function SupplierProfile({ supplier: s, admin = false, actions }) {
  const data = rows(s);
  const cj = isCjSupplier(s);
  const count = admin ? s.linkedProductCount : s.productCount;
  return (
    <>
      <header className="card sp-head">
        <div className="sp-id">
          <span className="sup-avatar sp-avatar" aria-hidden="true">{initialOf(s)}</span>
          <div className="sp-titles">
            <h1 className="sp-name">{s.name}</h1>
            {has(s.englishName) && <p className="muted sp-en">{s.englishName}</p>}
            <p className="sp-meta">
              {s.active ? <Badge tone="green">Đang hoạt động</Badge> : <Badge tone="gray">{admin ? 'Ngừng sử dụng' : 'Ngừng hợp tác'}</Badge>}
              {cj && <Badge tone="blue">Nhà cung cấp của Kho sản phẩm</Badge>}
              {has(s.shortName) && <span className="sp-meta-item">Viết tắt: <strong>{s.shortName}</strong></span>}
              <span className="sp-meta-item">Mã số thuế: {has(s.taxCode) ? <strong className="mono">{s.taxCode}</strong> : <Empty />}</span>
            </p>
          </div>
          {actions && <div className="sp-actions">{actions}</div>}
        </div>
        <div className="sp-head-foot">
          <QuickContacts s={s} />
          <p className="sp-count">
            <Icon name="box" size={16} />
            {admin
              ? <span>Liên kết nguồn hàng: <strong>{formatInt(count || 0)}</strong> sản phẩm</span>
              : <span>Bạn đang gắn <strong>{formatInt(count || 0)}</strong> sản phẩm</span>}
          </p>
        </div>
      </header>

      <div className="sp-grid">
        {SUPPLIER_SECTIONS.map((sec, i) => (
          <section key={sec.key} className="card sp-block" aria-labelledby={`sp-${sec.key}`}>
            <h2 id={`sp-${sec.key}`} className="sp-block-title">
              <span className="sp-step" aria-hidden="true">{i + 1}</span>{sec.title}
            </h2>
            <dl className="sp-dl">
              {data[sec.key].map(([label, value]) => (
                <div key={label} className="sp-row">
                  <dt>{label}</dt>
                  <dd>{has(value) ? value : <Empty />}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      {(s.createdAt || s.updatedAt) && (
        <p className="muted small">Tạo lúc {formatDateTime(s.createdAt)} · Cập nhật lần cuối {formatDateTime(s.updatedAt)}</p>
      )}
    </>
  );
}
