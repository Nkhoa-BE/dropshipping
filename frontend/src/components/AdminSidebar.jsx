import { NavLink } from 'react-router-dom';
import Icon from './Icon';
import { LegalLinks } from '../pages/legal/LegalLayout';

/** Menu quản trị chia theo vai trò: Tổng quan → Quản lý (người dùng, quy tắc, nhà cung cấp) → Theo dõi (thống kê AI). */
const GROUPS = [
  { items: [{ to: '/admin', icon: 'dashboard', label: 'Tổng quan', end: true }] },
  { title: 'Quản lý', items: [
    { to: '/admin/users', icon: 'users', label: 'Người dùng' },
    { to: '/admin/rules', icon: 'shield', label: 'Quy tắc tuân thủ' },
    { to: '/admin/suppliers', icon: 'truck', label: 'Nhà cung cấp' },
  ] },
  { title: 'Theo dõi', items: [{ to: '/admin/stats', icon: 'chart', label: 'Thống kê AI' }] },
];

export default function AdminSidebar({ onLogout, open = false, onClose, sideRef }) {
  return (
    <aside className={`side side-admin ${open ? 'is-open' : ''}`} id="app-sidebar" ref={sideRef} tabIndex={-1}>
      <div className="brand"><span className="brand-logo"><Icon name="shield" /></span>Dropship Assistant
        <button type="button" className="icon-btn side-close" onClick={onClose} aria-label="Đóng menu"><Icon name="close" /></button></div>
      <p className="side-sub">Khu vực quản trị</p>
      <nav aria-label="Điều hướng quản trị" className="side-nav">
        {GROUPS.map((g) => (
          <div key={g.title || 'home'} className="side-section">
            {g.title && <p className="side-group">{g.title}</p>}
            {g.items.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `nav ${isActive ? 'nav-on' : ''}`}>
                <Icon name={item.icon} />{item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <button type="button" className="nav nav-logout" onClick={onLogout}><Icon name="logout" />Đăng xuất</button>
      <LegalLinks className="side-legal" />
    </aside>
  );
}
