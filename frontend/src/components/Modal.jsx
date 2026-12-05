import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';
import Button from './Button';
import { useBeforeUnload } from '../hooks/useUnsavedGuard';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const ModalContext = createContext(null);

/**
 * Form nằm trong Modal gọi hook này với trạng thái "đang có thay đổi chưa lưu".
 * Khi dirty, đóng hộp bằng Esc, bấm nền, nút Đóng hay nút Hủy đều hỏi xác nhận trước; tải lại trang cũng được cảnh báo.
 * Trả hàm requestClose để gắn vào nút Hủy (undefined nếu không nằm trong Modal).
 */
export function useModalGuard(dirty) {
  const ctx = useContext(ModalContext);
  useEffect(() => {
    ctx?.setDirty(dirty);
    return () => ctx?.setDirty(false);
  }, [ctx, dirty]);
  useBeforeUnload(dirty);
  return ctx?.requestClose;
}

/**
 * Hộp thoại dùng chung. variant="drawer" là ngăn trượt bên phải (form thêm/sửa).
 * - Esc hoặc bấm nền để đóng (tắt khi dismissible=false, ví dụ đang gửi yêu cầu).
 * - Có form chưa lưu bên trong (useModalGuard) thì hỏi "Bỏ thay đổi?" trước khi đóng.
 * - Focus vào hộp khi mở, Tab/Shift+Tab xoay vòng trong hộp, đóng xong trả focus về nút đã mở hộp.
 * - Khóa cuộn trang nền trong lúc mở; tên hộp lấy từ tiêu đề qua aria-labelledby.
 */
export default function Modal({ open, title, onClose, children, footer, variant = 'center', width, dismissible = true }) {
  const boxRef = useRef(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  const dirtyRef = useRef(false);
  const [asking, setAsking] = useState(false);
  const canDismiss = dismissible && !asking;
  const dismissRef = useRef(canDismiss);
  closeRef.current = onClose;
  dismissRef.current = canDismiss;

  const requestClose = useCallback(() => {
    if (dirtyRef.current) setAsking(true);
    else closeRef.current?.();
  }, []);
  const ctx = useMemo(() => ({ setDirty: (v) => { dirtyRef.current = v; }, requestClose }), [requestClose]);
  const requestRef = useRef(requestClose);
  requestRef.current = requestClose;

  useEffect(() => { if (!open) setAsking(false); }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement;
    const box = boxRef.current;
    // Không có autoFocus bên trong thì focus vào chính hộp
    if (box && !box.contains(document.activeElement)) box.focus();

    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (dismissRef.current) requestRef.current();
        return;
      }
      if (e.key !== 'Tab' || !box) return;
      const items = [...box.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) { e.preventDefault(); box.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) opener.focus();
    };
  }, [open]);

  if (!open) return null;
  // Gắn thẳng vào <body>: hộp thoại mở từ trong trang (vd form Bước 4) không bị khối cha có transform/animation
  // giam lại trong vùng trang, không nằm dưới thanh trên và thanh "Bước trước / Tiếp tục" (sticky, z-index riêng)
  return createPortal(
    <ModalContext.Provider value={ctx}>
      <div className={`overlay overlay-${variant}`} onMouseDown={(e) => { if (canDismiss && e.target === e.currentTarget) requestClose(); }}>
        <div className={`modal modal-${variant}`} role="dialog" aria-modal="true" aria-labelledby={titleId}
          tabIndex={-1} ref={boxRef} style={width ? { maxWidth: width } : undefined}>
          <div className="modal-head">
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="icon-btn" onClick={requestClose} disabled={!dismissible} aria-label="Đóng"><Icon name="close" /></button>
          </div>
          <div className="modal-body">{children}</div>
          {footer && <div className="modal-foot">{footer}</div>}
        </div>
      </div>
      {asking && (
        <ModalContext.Provider value={null}>
          <Modal open title="Bỏ thay đổi chưa lưu?" width={440} onClose={() => setAsking(false)}
            footer={<>
              <Button variant="secondary" onClick={() => setAsking(false)}>Tiếp tục chỉnh sửa</Button>
              <Button variant="danger" onClick={() => { setAsking(false); dirtyRef.current = false; closeRef.current?.(); }}>Bỏ thay đổi</Button>
            </>}>
            <p>Các thay đổi bạn vừa nhập chưa được lưu và sẽ mất nếu đóng.</p>
          </Modal>
        </ModalContext.Provider>
      )}
    </ModalContext.Provider>,
    document.body,
  );
}
