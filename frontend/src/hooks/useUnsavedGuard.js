import { useEffect, useRef } from 'react';
import { useBlocker } from 'react-router-dom';

/** Tải lại / đóng tab khi còn thay đổi chưa lưu thì trình duyệt hỏi lại. */
export function useBeforeUnload(dirty) {
  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);
}

/**
 * Chặn chuyển trang trong ứng dụng (menu, nút Quay lại, đổi tab, đổi ?content=…) khi còn thay đổi chưa lưu,
 * đồng thời bật cảnh báo của trình duyệt khi tải lại. Cần router dạng data router (createBrowserRouter).
 * Trả { blocker, allowNext }: hiện <UnsavedDialog blocker={blocker} />; gọi allowNext() ngay trước một lần
 * điều hướng chủ động (ví dụ vừa lưu xong rồi chuyển sang tab khác) để lần đó không bị chặn.
 */
export function useUnsavedGuard(dirty) {
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const bypass = useRef(false);
  const blocker = useBlocker(() => {
    if (bypass.current) { bypass.current = false; return false; }
    return dirtyRef.current;
  });
  useBeforeUnload(dirty);
  // Chỉ có hiệu lực cho điều hướng gọi ngay sau đó (cùng lượt xử lý); không dùng tới thì tự hết, để lần rời trang
  // sau đó khi lại có thay đổi chưa lưu vẫn được hỏi
  return { blocker, allowNext: () => { bypass.current = true; setTimeout(() => { bypass.current = false; }, 0); } };
}
