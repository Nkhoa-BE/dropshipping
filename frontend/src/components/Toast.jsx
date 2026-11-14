import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Icon from './Icon';

const ToastContext = createContext(() => {});

// Thông báo thường tự ẩn sau 5 giây; lỗi giữ lâu hơn (10 giây) và có nút đóng. Rê chuột/focus vào thì tạm dừng đếm.
const LIFETIME = { info: 5000, success: 5000, error: 10000 };
const ICON = { success: 'check', error: 'alert', info: 'info' };

function ToastItem({ toast, onClose }) {
  const timer = useRef(null);
  const remaining = useRef(LIFETIME[toast.type] || 5000);
  const startedAt = useRef(0);

  const start = useCallback(() => {
    clearTimeout(timer.current);
    startedAt.current = Date.now();
    timer.current = setTimeout(() => onClose(toast.id), remaining.current);
  }, [onClose, toast.id]);
  const pause = () => {
    clearTimeout(timer.current);
    remaining.current = Math.max(1500, remaining.current - (Date.now() - startedAt.current));
  };

  useEffect(() => { start(); return () => clearTimeout(timer.current); }, [start]);

  return (
    <div className={`toast toast-${toast.type}`} onMouseEnter={pause} onMouseLeave={start} onFocus={pause} onBlur={start}>
      <span className="toast-ico" aria-hidden="true"><Icon name={ICON[toast.type] || 'info'} size={14} /></span>
      <span className="toast-msg">{toast.message}</span>
      <button type="button" className="toast-close" aria-label="Đóng thông báo" onClick={() => onClose(toast.id)}>
        <Icon name="close" size={14} />
      </button>
    </div>
  );
}

/**
 * Thông báo nhanh góc màn hình. type: info | success | error.
 * Lỗi nằm trong vùng role="alert" (đọc ngay), còn lại trong role="status" (đọc khi rảnh).
 */
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const nextId = useRef(1);

  const close = useCallback((id) => setItems((list) => list.filter((t) => t.id !== id)), []);
  const show = useCallback((message, type = 'info') => {
    const id = nextId.current++;
    setItems((list) => [...list, { id, message, type }]);
  }, []);

  const errors = items.filter((t) => t.type === 'error');
  const others = items.filter((t) => t.type !== 'error');

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-stack">
        <div role="alert" aria-live="assertive" className="toast-group">
          {errors.map((t) => <ToastItem key={t.id} toast={t} onClose={close} />)}
        </div>
        <div role="status" aria-live="polite" className="toast-group">
          {others.map((t) => <ToastItem key={t.id} toast={t} onClose={close} />)}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
