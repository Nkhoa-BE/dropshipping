import { useState } from 'react';
import Badge from './Badge';
import CopyButton from './CopyButton';
import Icon from './Icon';
import { formatDateTime, formatInt } from '../utils/format';
import {
  EMPTY_TEXT, SUPPLIER_SECTIONS, initialOf, isCjSupplier, leadTimeText, maskAccount, moqText, paymentLabel, siteLabel, telHref,
} from '../utils/supplier';

/**
 * Hồ sơ nhà cung cấp dùng chung cho quản trị viên (#54) và người bán (#52), Contract V2.7.
 * - Đầu trang: tên, trạng thái, địa chỉ kho, nút liên hệ nhanh (tel:, mailto:, website).
 * - 3 khối theo SUPPLIER_SECTIONS. Màn rộng: "Thông tin chung" và "Liên hệ & thanh toán" chung một hàng, cao bằng nhau
 *   (khối Liên hệ & thanh toán chia 2 cột Liên hệ | Thanh toán nên không còn khoảng trống lớn); "Năng lực cung ứng" một hàng riêng.
 * - Trường trống hiện "Chưa cập nhật" (chữ mờ), không ẩn khối.
 * admin: số liên kết nguồn hàng (linkedProductCount); người bán: "Bạn đang gắn x sản phẩm" (productCount).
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

/** Một danh sách trường: [nhãn, giá trị đã định dạng hoặc null]. */
function Fields({ items, className = '' }) {
  return (
    <dl className={`sp-fields ${className}`}>
      {items.map(([label, value]) => (
        <div key={label} className="sp-field">
          <dt>{label}</dt>
          <dd>{has(value) ? value : <Empty />}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Liên hệ nhanh: chỉ hiện kênh có dữ liệu. compact: nút chỉ có icon (thẻ danh bạ). */
export function QuickContacts({ s, compact = false }) {
  const items = [
    has(s.phone) && { href: telHref(s.phone), icon: 'phone', label: 'Gọi điện', sub: s.phone },
    has(s.email) && { href: `mailto:${s.email}`, icon: 'mail', label: 'Gửi email', sub: s.email },
    has(s.link) && { href: s.link, icon: 'globe', label: 'Website', sub: siteLabel(s.link), external: true },
  ].filter(Boolean);
  if (!items.length) return compact ? null : <p className="muted small">Chưa có thông tin liên hệ nhanh.</p>;
  return (
    <ul className={compact ? 'sp-quick-icons' : 'sp-quick'} aria-label={compact ? `Liên hệ nhanh ${s.name}` : 'Liên hệ nhanh'}>
      {items.map((x) => (
        <li key={x.icon}>
          {compact ? (
            <a className="icon-btn sp-quick-icon" href={x.href} title={`${x.label}: ${x.sub}`} aria-label={`${x.label}: ${x.sub}${x.external ? ' (mở tab mới)' : ''}`}
              {...(x.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
              <Icon name={x.icon} size={16} />
            </a>
          ) : (
            <a className="sp-quick-btn" href={x.href} {...(x.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
              <span className="sp-quick-ico" aria-hidden="true"><Icon name={x.icon} size={16} /></span>
              <span className="sp-quick-text"><strong>{x.label}</strong><span className="clamp-1">{x.sub}</span></span>
              {x.external && <span className="sr-only">(mở tab mới)</span>}
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}

function Block({ index, children, className = '' }) {
  const sec = SUPPLIER_SECTIONS[index];
  return (
    <section className={`card sp-block sp-block-${sec.key} ${className}`} aria-labelledby={`sp-${sec.key}`}>
      <h2 id={`sp-${sec.key}`} className="sp-block-title"><span className="sp-step" aria-hidden="true">{index + 1}</span>{sec.title}</h2>
      {children}
    </section>
  );
}

export default function SupplierProfile({ supplier: s, admin = false, actions }) {
  const cj = isCjSupplier(s);
  const count = admin ? s.linkedProductCount : s.productCount;
  return (
    <>
      <header className="card sp-head">
        <div className="sp-id">
          <span className="sup-avatar sp-avatar" aria-hidden="true">{initialOf(s)}</span>
          <div className="sp-titles">
            <h1 className="sp-name">{s.name}</h1>
            <p className="sp-meta">
              {s.active ? <Badge tone="green">Đang hoạt động</Badge> : <Badge tone="gray">{admin ? 'Ngừng sử dụng' : 'Ngừng hợp tác'}</Badge>}
              {cj && <Badge tone="blue">Nhà cung cấp của Kho sản phẩm</Badge>}
              {has(s.address) && <span className="sp-meta-item"><Icon name="store" size={14} />{s.address}</span>}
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
        <Block index={0}>
          <Fields items={[
            ['Tên doanh nghiệp', s.name],
            ['Địa chỉ đăng ký kinh doanh', s.registeredAddress],
            ['Địa chỉ kho / giao dịch', s.address],
          ]} />
          {(s.createdAt || s.updatedAt) && (
            <dl className="sp-stamp">
              <div><dt>Ngày thêm</dt><dd>{formatDateTime(s.createdAt)}</dd></div>
              <div><dt>Cập nhật lần cuối</dt><dd>{formatDateTime(s.updatedAt)}</dd></div>
            </dl>
          )}
        </Block>

        <Block index={1}>
          <div className="sp-subs">
            <div className="sp-sub">
              <h3>Liên hệ</h3>
              <Fields items={[
                ['Người liên hệ', s.contactName],
                ['Chức vụ', s.contactTitle],
                ['Số điện thoại', has(s.phone) ? <a href={telHref(s.phone)}>{s.phone}</a> : null],
                ['Email', has(s.email) ? <a href={`mailto:${s.email}`}>{s.email}</a> : null],
                ['Website', has(s.link) ? <External href={s.link}>{siteLabel(s.link)}</External> : null],
              ]} />
            </div>
            <div className="sp-sub">
              <h3>Thanh toán</h3>
              <Fields items={[
                ['Phương thức thanh toán', has(s.paymentMethods) ? <Chips items={s.paymentMethods.map(paymentLabel)} /> : null],
                ['Số tài khoản', has(s.bankAccountNumber) ? <AccountNumber value={s.bankAccountNumber} /> : null],
                ['Tên chủ tài khoản', s.bankAccountName],
                ['Ngân hàng', s.bankName],
                ['Chi nhánh', s.bankBranch],
              ]} />
            </div>
          </div>
        </Block>

        <Block index={2} className="sp-wide">
          <Fields className="sp-fields-capacity" items={[
            ['Danh mục hàng', has(s.productCategories) ? <Chips items={s.productCategories} /> : null],
            ['Năng lực cung ứng', s.supplyCapacity],
            ['Thời gian giao hàng', leadTimeText(s.leadTimeDays)],
            ['Số lượng đặt tối thiểu', moqText(s.moq)],
          ]} />
        </Block>
      </div>
    </>
  );
}
