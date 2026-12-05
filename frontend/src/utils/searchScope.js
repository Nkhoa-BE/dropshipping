/**
 * Ô tìm kiếm ở thanh trên cùng tìm theo trang đang mở (không còn ô chọn phạm vi).
 * Hàm thuần: đường dẫn + query hiện tại → { scope, placeholder, buildUrl(q) }.
 * Mỗi trang đích đọc tham số q có sẵn của nó; Kho giữ nguyên danh mục (category) đang lọc.
 */
const SCOPES = {
  catalog: { path: '/catalog', placeholder: 'Tìm trong Kho sản phẩm… ( / )' },
  suppliers: { path: '/suppliers', placeholder: 'Tìm nhà cung cấp… ( / )' },
  products: { path: '/products', placeholder: 'Tìm sản phẩm của bạn… ( / )' },
};

const under = (pathname, base) => pathname === base || pathname.startsWith(`${base}/`);

/** Tên phạm vi theo đường dẫn: catalog | suppliers | products (mọi trang người bán khác). */
export function scopeOf(pathname = '/') {
  if (under(pathname, '/catalog')) return 'catalog';
  if (under(pathname, '/suppliers')) return 'suppliers';
  return 'products';
}

/** search: chuỗi query hiện tại ("?category=Nhẫn&q=…") hoặc URLSearchParams. */
export function searchScope(pathname = '/', search = '') {
  const scope = scopeOf(pathname);
  const { path, placeholder } = SCOPES[scope];
  const current = new URLSearchParams(search);
  // Chỉ điền sẵn q khi đang ở đúng trang danh sách của phạm vi đó
  const onList = pathname === path;
  const keep = scope === 'catalog' && onList ? current.get('category') : null;
  return {
    scope,
    placeholder,
    initialQuery: onList ? current.get('q') || '' : '',
    buildUrl(q) {
      const p = new URLSearchParams();
      if (keep) p.set('category', keep);
      const term = String(q ?? '').trim();
      if (term) p.set('q', term);
      const qs = p.toString();
      return qs ? `${path}?${qs}` : path;
    },
  };
}
