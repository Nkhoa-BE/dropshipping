import { useEffect, useState } from 'react';
import { catalogApi } from '../api/catalog';
import { displayName } from '../utils/displayText';

/**
 * Chỉ mục kho theo referenceId (pid nguồn): Product (#4, #5) và similarProducts (#17, #18) chỉ có referenceId,
 * nên ghép với #49 ngay ở Frontend để lấy ảnh và danh mục (không sửa API).
 * Gọi #49 một lần cho cả phiên và dùng chung giữa các trang; lỗi thì trả rỗng (dùng ảnh minh họa).
 */
let cache = null;
let pending = null;

function load() {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = catalogApi.list({})
      .then((d) => {
        cache = Object.fromEntries(d.items.map((i) => [i.referenceId, { imageUrl: i.imageUrl || null, category: i.category, name: displayName(i) }]));
        return cache;
      })
      .catch(() => { pending = null; return {}; });
  }
  return pending;
}

/** Xóa bộ nhớ đệm khi đăng xuất hoặc kho được nạp lại (gọi từ nơi cần). */
export function resetCatalogImages() { cache = null; pending = null; }

/** referenceId → { imageUrl, category, name } (name = tên hiển thị: nameVi nếu có, không có thì name gốc). */
export function useCatalogIndex(enabled = true) {
  const [index, setIndex] = useState(cache || {});
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    load().then((m) => { if (alive) setIndex(m); });
    return () => { alive = false; };
  }, [enabled]);
  return index;
}

/** referenceId → imageUrl (chỉ món có ảnh), dùng cho ProductThumb. */
export function useCatalogImages(enabled = true) {
  const index = useCatalogIndex(enabled);
  const map = {};
  Object.entries(index).forEach(([k, v]) => { if (v.imageUrl) map[k] = v.imageUrl; });
  return map;
}
