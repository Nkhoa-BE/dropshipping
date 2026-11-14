import { NavLink } from 'react-router-dom';
import Icon from './Icon';
import { LegalLinks } from '../pages/legal/LegalLayout';

const ITEMS = [
  { to: '/admin/users', icon: 'users', label: 'Người dùng' },
  { to: '/admin/rules', icon: 'shield', label: 'Quy tắc tuân thủ' },
  { to: '/admin/stats', icon: 'chart', label: 'Thống kê' },
];

export default function AdminSidebar({ onLogout, open = false, onClose, sideRef }) {
  return (
    <aside className={`side side-admin ${open ? 'is-open' : ''}`} id="app-sidebar" ref={sideRef} tabIndex={-1}>
      <div className="brand"><span className="brand-logo"><Icon name="shield" /></span>Dropship Assistant
        <button type="button" className="icon-btn side-close" onClick={onClose} aria-label="Đóng menu"><Icon name="close" /></button></div>
      <p className="side-sub">Khu vực quản trị</p>
      <nav aria-label="Điều hướng quản trị" className="side-nav">
        {ITEMS.map((item) => (
          <NavLink key={item.to} to={item.to} className={({ isActive }) => `nav ${isActive ? 'nav-on' : ''}`}>
            <Icon name={item.icon} />{item.label}
          </NavLink>
        ))}
      </nav>
      <button type="button" className="nav nav-logout" onClick={onLogout}><Icon name="logout" />Đăng xuất</button>
      <LegalLinks className="side-legal" />
    </aside>
  );
}
