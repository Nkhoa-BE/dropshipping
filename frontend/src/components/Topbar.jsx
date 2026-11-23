import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from './Icon';
import ThemeToggle from './ThemeToggle';
import CategoryMenu from './CategoryMenu';
import AccountMenu from './AccountMenu';
import { displayName, initialOf } from '../utils/profile';

const SCOPES = [
  { to: '/products', label: 'Sản phẩm', placeholder: 'Tìm sản phẩm…' },
  { to: '/catalog', label: 'Kho sản phẩm', placeholder: 'Tìm trong kho sản phẩm…' },
  { to: '/suppliers', label: 'Nhà cung cấp', placeholder: 'Tìm nhà cung cấp…' },
];

/**
 * Thanh trên cùng. Người bán có ô tìm kiếm: KHÔNG có API tìm kiếm, nên ô này chỉ chuyển sang
 * danh sách (#4 hoặc #9) với ?q=… và trang đó lọc phía Frontend.
 * Riêng Kho sản phẩm (#49) có tham số q nên Backend lọc.
 * Màn hẹp: có nút ☰ mở menu bên trái; ô tìm kiếm thu thành nút kính lúp, bấm thì bung ra một hàng.
 * Nút "Thêm sản phẩm" là nút phụ (mỗi màn hình chỉ có một nút chính) và ẩn ở trang Sản phẩm vì trang đó đã có nút riêng.
 */
export default function Topbar({ user, admin, navOpen, menuBtnRef, onMenu, onAddProduct, onLogout }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInput = useRef(null);
  const onSuppliers = location.pathname.startsWith('/suppliers');
  const onCatalog = location.pathname.startsWith('/catalog');
  const onProducts = location.pathname === '/products';
  const routeScope = onSuppliers ? '/suppliers' : onCatalog ? '/catalog' : '/products';
  // Phạm vi tìm kiếm mặc định theo trang đang mở, người dùng đổi được; sang trang khác thì đặt lại theo trang đó
  const [scope, setScope] = useState(routeScope);
  useEffect(() => { setScope(routeScope); }, [routeScope]);
  const scopeLabel = SCOPES.find((s) => s.to === scope)?.placeholder || 'Tìm sản phẩm…';

  // Phím "/" nhảy vào ô tìm kiếm (trừ khi đang gõ ở ô khác)
  useEffect(() => {
    if (admin) return undefined;
    const onKey = (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      setSearchOpen(true);
      searchInput.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [admin]);

  useEffect(() => { if (searchOpen) searchInput.current?.focus(); }, [searchOpen]);

  const submit = (e) => {
    e.preventDefault();
    const target = scope;
    navigate(q.trim() ? `${target}?q=${encodeURIComponent(q.trim())}` : target);
    setSearchOpen(false);
  };

  return (
    <header className={`top ${admin ? '' : 'top-seller'} ${searchOpen ? 'search-open' : ''}`}>
      <div className="top-left">
        <button type="button" className="icon-btn menu-btn" ref={menuBtnRef} onClick={onMenu}
          aria-label="Mở menu điều hướng" aria-expanded={!!navOpen} aria-controls="app-sidebar"><Icon name="menu" /></button>
        {admin ? <strong className="top-title">Quản trị hệ thống</strong> : <CategoryMenu />}
      </div>
      {!admin && (
        <form className="search" role="search" onSubmit={submit}>
          <label htmlFor="top-scope" className="sr-only">Tìm trong</label>
          <select id="top-scope" className="search-scope" value={scope} onChange={(e) => setScope(e.target.value)}>
            {SCOPES.map((s) => <option key={s.to} value={s.to}>{s.label}</option>)}
          </select>
          <label htmlFor="top-search" className="sr-only">Từ khóa tìm kiếm</label>
          <input id="top-search" ref={searchInput} value={q} onChange={(e) => setQ(e.target.value)} aria-keyshortcuts="/"
            placeholder={`${scopeLabel}  ( / )`} />
          {q && (
            <button type="button" className="search-clear" aria-label="Xóa nội dung tìm kiếm" onClick={() => { setQ(''); searchInput.current?.focus(); }}>
              <Icon name="close" size={14} />
            </button>
          )}
          <button type="submit" className="search-go"><Icon name="search" size={16} /><span>Tìm</span></button>
        </form>
      )}
      <div className="top-right">
        {!admin && (
          <button type="button" className="icon-btn search-toggle" aria-label="Tìm kiếm" aria-expanded={searchOpen} onClick={() => setSearchOpen((v) => !v)}>
            <Icon name="search" size={18} />
          </button>
        )}
        <ThemeToggle />
        {!admin && !onProducts && onAddProduct && (
          <button type="button" className="btn btn-secondary btn-add" onClick={onAddProduct} aria-label="Thêm sản phẩm"><Icon name="plus" size={16} /><span className="hide-sm">Thêm sản phẩm</span></button>
        )}
        {admin ? (
          <Link to="/admin/account" className="who" aria-label={`Tài khoản của tôi: ${displayName(user)}`}>
            <span className="avatar avatar-blue" aria-hidden="true">{initialOf(user)}</span>
            <span className="who-text"><strong>{displayName(user)}</strong><span className="muted">Quản trị viên</span></span>
          </Link>
        ) : <AccountMenu user={user} onLogout={onLogout} />}
      </div>
    </header>
  );
}
