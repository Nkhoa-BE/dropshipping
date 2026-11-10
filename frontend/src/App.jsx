import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { homeFor, useAuth } from './auth/AuthContext';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import ProductsPage from './pages/ProductsPage';
import ProductDetailPage from './pages/ProductDetailPage';
import SuppliersPage from './pages/SuppliersPage';
import ToolsPage from './pages/ToolsPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminRulesPage from './pages/admin/AdminRulesPage';
import AdminStatsPage from './pages/admin/AdminStatsPage';
import NotFoundPage from './pages/NotFoundPage';
import PrivacyPage from './pages/legal/PrivacyPage';
import TermsPage from './pages/legal/TermsPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import AccountPage from './pages/AccountPage';
import CatalogPage from './pages/CatalogPage';
import CatalogDetailPage from './pages/CatalogDetailPage';

/**
 * Chặn route theo vai trò. Chưa đăng nhập → /login (nhớ trang định vào);
 * sai vai trò → trang chủ của vai trò mình. Backend vẫn kiểm tra quyền lần nữa (403).
 */
function RequireRole({ role, children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (user.role !== role) return <Navigate to={homeFor(user.role)} replace />;
  return children;
}

function GuestOnly({ children }) {
  const { user } = useAuth();
  return user ? <Navigate to={homeFor(user.role)} replace /> : children;
}

function Home() {
  const { user } = useAuth();
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
      {/* Trang pháp lý: ai cũng xem được, kể cả chưa đăng nhập */}
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/forgot-password" element={<GuestOnly><ForgotPasswordPage /></GuestOnly>} />
      {/* Mở từ email: không chặn khi đang đăng nhập (có thể đặt lại cho tài khoản khác) */}
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route element={<RequireRole role="USER"><Layout /></RequireRole>}>
        <Route path="/catalog" element={<CatalogPage />} />
        <Route path="/catalog/:id" element={<CatalogDetailPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/products/:id" element={<Navigate to="research" replace />} />
        <Route path="/products/:id/:tab" element={<ProductDetailPage />} />
        <Route path="/suppliers" element={<SuppliersPage />} />
        <Route path="/tools/:tool" element={<ToolsPage />} />
        <Route path="/account" element={<AccountPage />} />
      </Route>

      <Route element={<RequireRole role="ADMIN"><Layout admin /></RequireRole>}>
        <Route path="/admin" element={<Navigate to="/admin/users" replace />} />
        <Route path="/admin/users" element={<AdminUsersPage />} />
        <Route path="/admin/rules" element={<AdminRulesPage />} />
        <Route path="/admin/stats" element={<AdminStatsPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
