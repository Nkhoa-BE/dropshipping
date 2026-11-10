import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from './Icon';
import ThemeToggle from './ThemeToggle';
import CategoryMenu from './CategoryMenu';
import AccountMenu from './AccountMenu';

/**
 * Thanh trên cùng. Người bán có ô tìm kiếm: KHÔNG có API tìm kiếm, nên ô này chỉ chuyển sang
 * danh sách (#4 hoặc #9) với ?q=… và trang đó lọc phía Frontend.
 * Riêng Kho sản phẩm (#49) có tham số q nên Backend lọc.
 */
export default function Topbar({ user, admin, onAddProduct, onLogout }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const onSuppliers = location.pathname.startsWith('/suppliers');
  const onCatalog = location.pathname.startsWith('/catalog');

  const submit = (e) => {
    e.preventDefault();
    const target = onSuppliers ? '/suppliers' : onCatalog ? '/catalog' : '/products';
    navigate(q.trim() ? `${target}?q=${encodeURIComponent(q.trim())}` : target);
  };

  return (
    <header className={`top ${admin ? '' : 'top-seller'}`}>
      {admin ? <strong className="top-title">Quản trị hệ thống</strong> : <CategoryMenu />}
      {!admin && (
        <form className="search" role="search" onSubmit={submit}>
          <label htmlFor="top-search" className="sr-only">Tìm kiếm</label>
          <input id="top-search" value={q} onChange={(e) => setQ(e.target.value)}
            placeholder={onSuppliers ? 'Tìm nhà cung cấp…' : onCatalog ? 'Tìm trong kho (tên tiếng Anh)…' : 'Tìm sản phẩm…'} />
          <button type="submit"><Icon name="search" size={16} />Tìm</button>
        </form>
      )}
      <div className="top-right">
        <ThemeToggle />
        {!admin && onAddProduct && (
          <button type="button" className="btn btn-primary" onClick={onAddProduct} aria-label="Thêm sản phẩm"><Icon name="plus" size={16} /><span className="hide-sm">Thêm sản phẩm</span></button>
        )}
        {admin ? (
          <Link to="/admin/users" className="who">
            <span className="avatar avatar-blue">{(user?.email || '?')[0].toUpperCase()}</span>
            <span className="who-text"><strong>{user?.email}</strong><span className="muted">Quản trị viên</span></span>
          </Link>
        ) : <AccountMenu user={user} onLogout={onLogout} />}
      </div>
    </header>
  );
}
