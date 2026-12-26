import { Link } from 'react-router-dom';
import Icon from './Icon';
import { usePopover } from '../hooks/usePopover';
import { useAsync } from '../hooks/useAsync';
import { dashboardApi } from '../api/dashboard';
import { productApi } from '../api/products';
import { presetRange } from './RangePicker';
import { formatInt, formatVnd } from '../utils/format';
import { displayName, initialOf } from '../utils/profile';

/**
 * Menu tài khoản thả xuống ở góc phải (thay cho việc mở thẳng trang Tài khoản).
 * Số liệu lấy từ API có sẵn, chỉ gọi khi mở: doanh thu, lợi nhuận 30 ngày (#34);
 * số sản phẩm, số sản phẩm có bản nội dung sẵn sàng đăng bán (#4, readyContentId).
 * Hệ thống không quản lý đơn hàng (ngoài phạm vi), nên "đã đăng bán" hiểu là sản phẩm có bản nội dung sẵn sàng.
 * Quản trị viên (V2.14): chỉ họ tên, email, vai trò và Đăng xuất; không gọi API nào.
 * Thanh trên chỉ hiện avatar tròn (chữ cái đầu); họ tên, email và vai trò nằm ở đầu menu.
 */
export default function AccountMenu({ user, admin = false, onLogout }) {
  const { open, toggle, ref } = usePopover();
  const initial = initialOf(user);
  return (
    <div className="pop-wrap" ref={ref}>
      <button type="button" className="who" aria-label={`Tài khoản của ${displayName(user)}`} aria-haspopup="true"
        aria-expanded={open} aria-controls="acc-menu" onClick={toggle} title={displayName(user)}>
        <span className={`avatar ${admin ? 'avatar-blue' : ''}`} aria-hidden="true">{initial}</span>
      </button>
      {open && (
        <div className="pop acc-menu" id="acc-menu" role="region" aria-label="Tài khoản">
          <div className="acc-head">
            <span className={`avatar avatar-lg ${admin ? 'avatar-blue' : ''}`} aria-hidden="true">{initial}</span>
            <span className="acc-id">
              <strong className="clamp-1">{displayName(user)}</strong>
              {user?.email && user.email !== displayName(user) && <span className="muted small clamp-1" title={user.email}>{user.email}</span>}
              <span className="muted small">{admin ? 'Quản trị viên' : 'Người kinh doanh'}</span>
            </span>
          </div>
          {!admin && <SellerPanel />}
          <button type="button" className="acc-logout" onClick={onLogout}><Icon name="logout" size={16} />Đăng xuất</button>
        </div>
      )}
    </div>
  );
}

/** Số liệu và liên kết của người bán trong menu. */
function SellerPanel() {
  const overview = useAsync(() => dashboardApi.overview(presetRange(30)), []);
  const products = useAsync(() => productApi.list(), []);
  const o = overview.data;
  const list = products.data;
  const v = (ready, value) => (ready ? value : '…');
  const profit = o ? Number(o.profit) : null;
  return (
    <>
      <div className="acc-stats">
        <Link to="/dashboard" className="acc-stat"><span className="muted small">Doanh thu 30 ngày</span><strong>{v(o, formatVnd(o?.totalRevenue))}</strong></Link>
        <Link to="/dashboard" className="acc-stat"><span className="muted small">Lợi nhuận 30 ngày</span>
          <strong className={profit == null ? '' : profit < 0 ? 'text-red' : profit > 0 ? 'text-green' : ''}>{v(o, formatVnd(o?.profit))}</strong></Link>
        <Link to="/products" className="acc-stat"><span className="muted small">Sản phẩm</span><strong>{v(list, formatInt(list?.length))}</strong></Link>
        <Link to="/products?filter=ready" className="acc-stat"><span className="muted small">Sẵn sàng đăng bán</span><strong>{v(list, formatInt(list?.filter((p) => p.readyContentId).length))}</strong></Link>
      </div>
      {(overview.error || products.error) && <p className="muted small acc-err">Không tải được số liệu, mở lại menu để thử lại.</p>}
      <nav className="acc-links">
        <Link to="/account" className="acc-link"><Icon name="user" size={16} />Tài khoản của tôi</Link>
        <Link to="/products?filter=notready" className="acc-link"><Icon name="pen" size={16} />Sản phẩm chưa sẵn sàng đăng</Link>
        <Link to="/catalog" className="acc-link"><Icon name="store" size={16} />Kho sản phẩm</Link>
      </nav>
    </>
  );
}
