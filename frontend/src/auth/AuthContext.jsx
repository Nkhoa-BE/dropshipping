import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { setAuthHandlers, storage } from '../api/client';
import { authApi } from '../api/auth';
import { useToast } from '../components/Toast';

const AuthContext = createContext(null);

// Quản trị viên vào trang Tổng quan hệ thống sau khi đăng nhập
export const homeFor = (role) => (role === 'ADMIN' ? '/admin' : '/dashboard');

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [user, setUser] = useState(() => (storage.getToken() ? storage.getUser() : null));
  const handling = useRef(false); // nhiều request cùng nhận 401 → chỉ xử lý một lần

  /** Lưu kết quả đăng nhập (#2 hoặc #47) vào trình duyệt và trạng thái. */
  const completeLogin = useCallback((res) => {
    storage.setToken(res.accessToken);
    storage.setUser(res.user);
    setUser(res.user);
    handling.current = false;
    return res.user;
  }, []);

  const login = useCallback(async (email, password) => completeLogin(await authApi.login({ email, password })), [completeLogin]);
  const loginWithGoogle = useCallback(async (idToken) => completeLogin(await authApi.google(idToken)), [completeLogin]);

  /** Gộp thêm thông tin vào người dùng đang đăng nhập (vd fullName từ #59/#60), lưu cả trong trình duyệt. */
  const updateUser = useCallback((patch) => {
    setUser((u) => {
      if (!u) return u;
      const next = { ...u, ...patch };
      storage.setUser(next);
      return next;
    });
  }, []);

  const logout = useCallback((state) => {
    storage.clear();
    setUser(null);
    navigate('/login', { replace: true, state });
  }, [navigate]);

  useEffect(() => {
    setAuthHandlers({
      onUnauthorized: () => {
        if (handling.current) return;
        handling.current = true;
        toast('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại', 'error');
        logout();
      },
      onLocked: () => {
        if (handling.current) return;
        handling.current = true;
        toast('Tài khoản của bạn đã bị khóa', 'error');
        logout({ locked: true });
      },
      onForbidden: () => {
        navigate(homeFor(storage.getUser()?.role), { replace: true });
      },
    });
  }, [logout, navigate, toast]);

  const value = useMemo(() => ({ user, login, loginWithGoogle, logout, updateUser }), [user, login, loginWithGoogle, logout, updateUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
