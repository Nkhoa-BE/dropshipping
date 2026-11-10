import { NavLink } from 'react-router-dom';
import Icon from './Icon';
import { LegalLinks } from '../pages/legal/LegalLayout';

const MAIN = [
  { to: '/dashboard', icon: 'home', label: 'Trang chủ' },
  // Ngay sau Trang chủ (V2.5): người mới chưa có sản phẩm bắt đầu từ kho
  { to: '/catalog', icon: 'store', label: 'Kho sản phẩm' },
  { to: '/products', icon: 'box', label: 'Sản phẩm' },
  { to: '/suppliers', icon: 'truck', label: 'Nhà cung cấp' },
];
const TOOLS = [
  { to: '/tools/research', icon: 'search', label: 'Phân tích sản phẩm' },
  { to: '/tools/content', icon: 'pen', label: 'Nội dung AI' },
  { to: '/tools/compliance', icon: 'shield', label: 'Kiểm tra tuân thủ' },
];

export default function SellerSidebar({ onLogout }) {
  const link = (item) => (
    <NavLink key={item.to} to={item.to} className={({ isActive }) => `nav ${isActive ? 'nav-on' : ''}`}>
      <Icon name={item.icon} />{item.label}
    </NavLink>
  );
  return (
    <aside className="side side-seller">
      <div className="brand"><span className="brand-logo"><Icon name="box" /></span>Dropship Assistant</div>
      <nav aria-label="Điều hướng chính" className="side-nav">
        {MAIN.map(link)}
        <p className="side-group">Công cụ AI</p>
        {TOOLS.map(link)}
      </nav>
      <button type="button" className="nav nav-logout" onClick={onLogout}><Icon name="logout" />Đăng xuất</button>
      <LegalLinks className="side-legal" />
    </aside>
  );
}
