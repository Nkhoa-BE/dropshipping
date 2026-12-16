import { Suspense, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { accountApi } from '../api/account';
import SellerSidebar from './SellerSidebar';
import AdminSidebar from './AdminSidebar';
import Topbar from './Topbar';
import { SkeletonDetail } from './Skeleton';
import { ChatProvider } from './chat/ChatProvider';
import ChatWidget from './chat/ChatWidget';

const MOBILE = '(max-width: 760px)';

/**
 * Khung chung: sidebar theo vai trò + thanh trên + nội dung trang (Outlet).
 * Màn hẹp (≤760px): sidebar thành ngăn trượt từ trái, mở bằng nút ☰ ở thanh trên.
 * Mở thì phần còn lại bị khóa (inert) để Tab không lọt ra sau, Esc/bấm nền/chuyển trang thì đóng và trả focus về nút ☰.
 * Đăng nhập (#2, #47) không trả họ tên: người bán vào khung thì gọi #59 một lần để thanh trên hiện họ tên thay email.
 * Người bán (V2.15): nút trợ lý AI nổi góc phải (ChatProvider + ChatWidget); khu quản trị không có.
 * Quản trị viên không gọi #59 (V2.14: 403, mà 403 sẽ đẩy về /admin); menu dùng thông tin đăng nhập sẵn có.
 */
export default function Layout({ admin = false }) {
  const { user, logout, updateUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [navOpen, setNavOpen] = useState(false);
  const sideRef = useRef(null);
  const menuBtnRef = useRef(null);
  const mainRef = useRef(null);
  const wasOpen = useRef(false);

  useEffect(() => { setNavOpen(false); }, [location.pathname, location.search]);

  // Đồng bộ họ tên (#59) mỗi lần tải ứng dụng; lỗi thì bỏ qua, thanh trên vẫn hiện email
  useEffect(() => {
    if (admin) return undefined;
    let alive = true;
    accountApi.getProfile()
      .then((p) => { if (alive) updateUser({ fullName: p.fullName ?? null }); })
      .catch(() => {});
    return () => { alive = false; };
  }, [admin, updateUser]);

  useEffect(() => {
    const main = mainRef.current;
    if (!navOpen) {
      if (main) main.inert = false;
      if (wasOpen.current) menuBtnRef.current?.focus();
      wasOpen.current = false;
      return undefined;
    }
    wasOpen.current = true;
    if (main) main.inert = true;
    sideRef.current?.focus();
    const mq = window.matchMedia(MOBILE);
    const onKey = (e) => { if (e.key === 'Escape') setNavOpen(false); };
    const onChange = () => { if (!mq.matches) setNavOpen(false); };
    document.addEventListener('keydown', onKey);
    mq.addEventListener('change', onChange);
    return () => {
      document.removeEventListener('keydown', onKey);
      mq.removeEventListener('change', onChange);
      if (main) main.inert = false;
    };
  }, [navOpen]);

  const sideProps = { open: navOpen, onClose: () => setNavOpen(false), sideRef };
  const shell = (
    <div className={`shell ${admin ? 'theme-admin' : 'theme-seller'}`}>
      <a href="#main" className="skip-link">Bỏ qua đến nội dung chính</a>
      {admin ? <AdminSidebar onLogout={() => logout()} {...sideProps} /> : <SellerSidebar {...sideProps} />}
      {navOpen && <div className="side-scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />}
      <div className="main" ref={mainRef}>
        <Topbar user={user} admin={admin} navOpen={navOpen} menuBtnRef={menuBtnRef} onMenu={() => setNavOpen(true)}
          onAddProduct={() => navigate('/products?new=1')} onLogout={() => logout()} />
        <main className="content" id="main" tabIndex={-1}><Suspense fallback={<SkeletonDetail />}><Outlet /></Suspense></main>
      </div>
      {!admin && <ChatWidget />}
    </div>
  );
  return admin ? shell : <ChatProvider>{shell}</ChatProvider>;
}
