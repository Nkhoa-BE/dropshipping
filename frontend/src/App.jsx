import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { homeFor, useAuth } from './auth/AuthContext';
import { Suspense, lazy } from 'react';
import LoadingState from './components/LoadingState';

// Mỗi trang là một gói riêng, chỉ tải khi vào trang đó (trang đăng nhập không phải tải trang quản trị, tab sản phẩm...).
// Khung (Layout) giữ nguyên trong lúc tải gói của trang, nên menu và thanh trên không bị nháy.
const Layout = lazy(() => import('./components/Layout'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const PrivacyPage = lazy(() => import('./pages/legal/PrivacyPage'));
const TermsPage = lazy(() => import('./pages/legal/TermsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const ProductsPage = lazy(() => import('./pages/ProductsPage'));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'));
const SuppliersPage = lazy(() => import('./pages/SuppliersPage'));
const SupplierDetailPage = lazy(() => import('./pages/SupplierDetailPage'));
const ToolsPage = lazy(() => import('./pages/ToolsPage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));
const CatalogPage = lazy(() => import('./pages/CatalogPage'));
const CatalogDetailPage = lazy(() => import('./pages/CatalogDetailPage'));
const AdminOverviewPage = lazy(() => import('./pages/admin/AdminOverviewPage'));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'));
const AdminRulesPage = lazy(() => import('./pages/admin/AdminRulesPage'));
const AdminStatsPage = lazy(() => import('./pages/admin/AdminStatsPage'));
const AdminSuppliersPage = lazy(() => import('./pages/admin/AdminSuppliersPage'));
const AdminSupplierDetailPage = lazy(() => import('./pages/admin/AdminSupplierDetailPage'));
const AdminSupplierFormPage = lazy(() => import('./pages/admin/AdminSupplierFormPage'));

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

/** "/": chưa đăng nhập → trang giới thiệu; đã đăng nhập → trang chủ của vai trò. */
function Home() {
  const { user } = useAuth();
  return user ? <Navigate to={homeFor(user.role)} replace /> : <LandingPage />;
}

export default function App() {
  return (
    <Suspense fallback={<div className="center-page"><LoadingState /></div>}>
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
        {/* :tab tùy chọn: /products/:id (không có bước) tự mở bước đầu tiên chưa xong */}
        <Route path="/products/:id/:tab?" element={<ProductDetailPage />} />
        <Route path="/suppliers" element={<SuppliersPage />} />
        <Route path="/suppliers/:id" element={<SupplierDetailPage />} />
        <Route path="/tools/:tool" element={<ToolsPage />} />
        <Route path="/account" element={<AccountPage />} />
      </Route>

      <Route element={<RequireRole role="ADMIN"><Layout admin /></RequireRole>}>
        <Route path="/admin" element={<AdminOverviewPage />} />
        <Route path="/admin/users" element={<AdminUsersPage />} />
        <Route path="/admin/rules" element={<AdminRulesPage />} />
        <Route path="/admin/suppliers" element={<AdminSuppliersPage />} />
        <Route path="/admin/suppliers/new" element={<AdminSupplierFormPage />} />
        <Route path="/admin/suppliers/:id" element={<AdminSupplierDetailPage />} />
        <Route path="/admin/suppliers/:id/edit" element={<AdminSupplierFormPage />} />
        <Route path="/admin/stats" element={<AdminStatsPage />} />
        {/* V2.14: quản trị viên không còn trang thông tin cá nhân; liên kết cũ chuyển về Tổng quan */}
        <Route path="/admin/account" element={<Navigate to="/admin" replace />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
  );
}
