import { useEffect, useRef } from 'react';
import Icon from './Icon';

/**
 * Hộp thoại dùng chung. variant="drawer" là ngăn trượt bên phải (form thêm/sửa).
 * Esc hoặc bấm nền để đóng; focus vào hộp khi mở để bàn phím dùng được ngay.
 */
export default function Modal({ open, title, onClose, children, footer, variant = 'center', width }) {
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    boxRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className={`overlay overlay-${variant}`} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={`modal modal-${variant}`} role="dialog" aria-modal="true" aria-label={title}
        tabIndex={-1} ref={boxRef} style={width ? { maxWidth: width } : undefined}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng"><Icon name="close" /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}
