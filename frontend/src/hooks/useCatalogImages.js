import { useEffect, useState } from 'react';
import { catalogApi } from '../api/catalog';

/**
 * Ảnh CJ của sản phẩm đã chọn từ kho: Product (#4, #5) chỉ có referenceId, không có ảnh,
 * nên ghép referenceId với imageUrl của #49 ngay ở Frontend (không sửa API).
 * Gọi #49 một lần cho cả phiên và dùng chung giữa các trang; lỗi thì trả map rỗng (dùng ảnh minh họa).
 */
let cache = null;
let pending = null;

function load() {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = catalogApi.list({})
      .then((d) => { cache = Object.fromEntries(d.items.filter((i) => i.imageUrl).map((i) => [i.referenceId, i.imageUrl])); return cache; })
      .catch(() => { pending = null; return {}; });
  }
  return pending;
}

/** Xóa bộ nhớ đệm khi đăng xuất hoặc kho được nạp lại (gọi từ nơi cần). */
export function resetCatalogImages() { cache = null; pending = null; }

export function useCatalogImages(enabled = true) {
  const [map, setMap] = useState(cache || {});
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    load().then((m) => { if (alive) setMap(m); });
    return () => { alive = false; };
  }, [enabled]);
  return map;
}
