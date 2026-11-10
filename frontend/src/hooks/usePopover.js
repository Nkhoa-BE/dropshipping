import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Trạng thái mở/đóng cho menu thả xuống: bấm ra ngoài, nhấn Esc hoặc chuyển trang thì đóng.
 * Trả { open, setOpen, toggle, ref } — gắn ref vào phần tử bọc cả nút và menu.
 */
export function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const location = useLocation();

  useEffect(() => { setOpen(false); }, [location.pathname, location.search]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return { open, setOpen, toggle: () => setOpen((v) => !v), ref };
}
