import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon from './Icon';

const ToastContext = createContext(() => {});

// Thông báo thường tự ẩn sau 5 giây; lỗi giữ lâu hơn (10 giây) và có nút đóng. Rê chuột/focus vào thì tạm dừng đếm.
const LIFETIME = { info: 5000, success: 5000, error: 10000 };
const ICON = { success: 'check', error: 'alert', info: 'info' };
// Thanh tiêu đề cố định: Topbar (.top) trong khu đăng nhập, .lp-top ở Landing. Trang không có thì sát mép trên.
const HEADER = '.top, .lp-top';
const GAP = 12;

/**
 * Khoảng cách từ mép trên màn hình tới ngay dưới thanh tiêu đề (đo thật, vì chiều cao header đổi theo
 * bề rộng màn hình và khi mở ô tìm kiếm trên điện thoại). Đang mở menu thả xuống của header (.pop: menu
 * tài khoản, menu danh mục) mà nằm cùng phía với thông báo → hạ thông báo xuống dưới menu để không che.
 * Chỉ đo khi đang có thông báo.
 */
function useHeaderOffset(count, stackRef) {
  const [top, setTop] = useState(null);
  useLayoutEffect(() => {
    if (!count) return undefined;
    const header = document.querySelector(HEADER);
    const measure = () => {
      let bottom = header ? header.getBoundingClientRect().bottom : 0;
      const stack = stackRef.current && stackRef.current.getBoundingClientRect();
      if (header && stack) {
        header.querySelectorAll('.pop').forEach((pop) => {
          const r = pop.getBoundingClientRect();
          if (r.height && r.left < stack.right && r.right > stack.left) bottom = Math.max(bottom, r.bottom);
        });
      }
      setTop(Math.max(0, Math.round(bottom)) + GAP);
    };
    measure();
    const ro = header && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro) ro.observe(header);
    // Mở/đóng menu thả xuống thêm/bớt phần tử; mở ô tìm kiếm trên điện thoại đổi class của header
    const mo = header && typeof MutationObserver !== 'undefined' ? new MutationObserver(measure) : null;
    if (mo) mo.observe(header, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', measure);
    return () => {
      if (ro) ro.disconnect();
      if (mo) mo.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [count, stackRef]);
  return top;
}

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
 * Thông báo nhanh ở góc trên bên phải, ngay dưới thanh tiêu đề (điện thoại: giữa phía trên), để không che
 * các nút thao tác ở cuối trang như "Tiếp tục: …". Thông báo mới nhất nằm trên cùng. type: info | success | error.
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

  const stackRef = useRef(null);
  const top = useHeaderOffset(items.length, stackRef);
  // Mới nhất lên trên cùng
  const errors = items.filter((t) => t.type === 'error').reverse();
  const others = items.filter((t) => t.type !== 'error').reverse();

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-stack" ref={stackRef} style={top == null ? undefined : { '--toast-top': `${top}px` }}>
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
