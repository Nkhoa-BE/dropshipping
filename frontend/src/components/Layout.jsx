import { Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import SellerSidebar from './SellerSidebar';
import AdminSidebar from './AdminSidebar';
import Topbar from './Topbar';

/** Khung chung: sidebar theo vai trò + thanh trên + nội dung trang (Outlet). */
export default function Layout({ admin = false }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className={`shell ${admin ? 'theme-admin' : 'theme-seller'}`}>
      {admin ? <AdminSidebar onLogout={() => logout()} /> : <SellerSidebar onLogout={() => logout()} />}
      <div className="main">
        <Topbar user={user} admin={admin} onAddProduct={() => navigate('/products?new=1')} onLogout={() => logout()} />
        <main className="content"><Outlet /></main>
      </div>
    </div>
  );
}
