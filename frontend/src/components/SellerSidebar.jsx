import { NavLink } from 'react-router-dom';
import Icon from './Icon';
import { LegalLinks } from '../pages/legal/LegalLayout';

const HOME = { to: '/dashboard', icon: 'home', label: 'Trang chủ' };
// Nhóm Kinh doanh: Kho đứng đầu (V2.5) vì người mới chưa có sản phẩm bắt đầu từ kho
const MAIN = [
  { to: '/catalog', icon: 'store', label: 'Kho sản phẩm' },
  { to: '/products', icon: 'box', label: 'Sản phẩm của tôi' },
  { to: '/suppliers', icon: 'truck', label: 'Nhà cung cấp' },
];
const TOOLS = [
  { to: '/tools/research', icon: 'search', label: 'Phân tích sản phẩm' },
  { to: '/tools/content', icon: 'pen', label: 'Nội dung AI' },
  { to: '/tools/compliance', icon: 'shield', label: 'Kiểm tra tuân thủ' },
];

export default function SellerSidebar({ open = false, onClose, sideRef }) {
  const link = (item) => (
    <NavLink key={item.to} to={item.to} className={({ isActive }) => `nav ${isActive ? 'nav-on' : ''}`}>
      <Icon name={item.icon} />{item.label}
    </NavLink>
  );
  return (
    <aside className={`side side-seller ${open ? 'is-open' : ''}`} id="app-sidebar" ref={sideRef} tabIndex={-1}>
      <div className="brand"><span className="brand-logo"><Icon name="box" /></span>Dropship Assistant
        <button type="button" className="icon-btn side-close" onClick={onClose} aria-label="Đóng menu"><Icon name="close" /></button></div>
      <nav aria-label="Điều hướng chính" className="side-nav">
        {link(HOME)}
        <p className="side-group">Kinh doanh</p>
        {MAIN.map(link)}
        <p className="side-group">Công cụ AI</p>
        {TOOLS.map(link)}
      </nav>
      {/* Đăng xuất nằm trong menu tài khoản ở thanh trên (AccountMenu), không lặp lại ở đây */}
      <LegalLinks className="side-legal" />
    </aside>
  );
}
