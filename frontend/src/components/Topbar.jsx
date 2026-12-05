import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Icon from './Icon';
import ThemeToggle from './ThemeToggle';
import CategoryMenu from './CategoryMenu';
import AccountMenu from './AccountMenu';
import { displayName, initialOf } from '../utils/profile';
import { searchScope } from '../utils/searchScope';

/**
 * Thanh trên cùng (flex một hàng): [Danh mục] [Ô tìm kiếm co giãn] [Giao diện] [+ Thêm sản phẩm] [Avatar].
 * Ô tìm kiếm tìm theo trang đang mở (utils/searchScope.js): Kho → /catalog?q (giữ danh mục),
 * Nhà cung cấp → /suppliers?q, còn lại → /products?q. Không có API tìm kiếm riêng: trang đích tự lọc theo q
 * (riêng Kho #49 có tham số q nên Backend lọc).
 * ≤1280px: "Danh mục" và "Thêm sản phẩm" chỉ còn biểu tượng. Màn hẹp: ô tìm kiếm thu thành nút kính lúp.
 * Nút "Thêm sản phẩm" là nút phụ và ẩn ở trang Sản phẩm vì trang đó đã có nút riêng.
 */
export default function Topbar({ user, admin, navOpen, menuBtnRef, onMenu, onAddProduct, onLogout }) {
  const navigate = useNavigate();
  const location = useLocation();
  const scope = searchScope(location.pathname, location.search);
  const [q, setQ] = useState(scope.initialQuery);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInput = useRef(null);
  const onProducts = location.pathname === '/products';
  // Chuyển trang/đổi q trên URL thì ô tìm kiếm theo đúng q của trang đó
  useEffect(() => { setQ(scope.initialQuery); }, [location.pathname, scope.initialQuery]);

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
    navigate(scope.buildUrl(q));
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
          <label htmlFor="top-search" className="sr-only">Từ khóa tìm kiếm</label>
          <input id="top-search" ref={searchInput} value={q} onChange={(e) => setQ(e.target.value)} aria-keyshortcuts="/"
            placeholder={scope.placeholder} />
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
          <button type="button" className="btn btn-secondary btn-add" onClick={onAddProduct} aria-label="Thêm sản phẩm" title="Thêm sản phẩm">
            <Icon name="plus" size={16} /><span className="top-label">Thêm sản phẩm</span>
          </button>
        )}
        {admin ? (
          <Link to="/admin/account" className="who" aria-label={`Tài khoản của ${displayName(user)}`} title={`${displayName(user)} · Quản trị viên`}>
            <span className="avatar avatar-blue" aria-hidden="true">{initialOf(user)}</span>
          </Link>
        ) : <AccountMenu user={user} onLogout={onLogout} />}
      </div>
    </header>
  );
}
