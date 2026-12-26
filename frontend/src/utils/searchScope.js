/**
 * Ô tìm kiếm ở thanh trên cùng tìm theo trang đang mở (không còn ô chọn phạm vi).
 * Hàm thuần: đường dẫn + query hiện tại → { scope, placeholder, buildUrl(q) }.
 * Mỗi trang đích đọc tham số q có sẵn của nó và giữ bộ lọc đang chọn (KEEP): Kho giữ nhóm và danh mục (group, category),
 * Nhà cung cấp giữ nhóm, danh mục và cách sắp xếp (group, cat, sort), 3 trang Công cụ AI tìm ngay trên trang đó và giữ tab đang xem (tab).
 */
const SCOPES = {
  catalog: { path: '/catalog', placeholder: 'Tìm trong Kho sản phẩm… ( / )' },
  suppliers: { path: '/suppliers', placeholder: 'Tìm nhà cung cấp… ( / )' },
  products: { path: '/products', placeholder: 'Tìm sản phẩm của bạn… ( / )' },
  research: { path: '/tools/research', placeholder: 'Tìm trong Phân tích sản phẩm… ( / )' },
  content: { path: '/tools/content', placeholder: 'Tìm trong Nội dung AI… ( / )' },
  compliance: { path: '/tools/compliance', placeholder: 'Tìm trong Kiểm tra tuân thủ… ( / )' },
};
/** Tham số bộ lọc được giữ lại khi tìm (chỉ khi đang ở đúng trang danh sách). */
const KEEP = { catalog: ['group', 'category'], suppliers: ['group', 'cat', 'sort'], research: ['tab', 'group', 'category'], content: ['tab', 'group', 'category'], compliance: ['tab', 'group', 'category'] };

const under = (pathname, base) => pathname === base || pathname.startsWith(`${base}/`);

/** Tên phạm vi theo đường dẫn: catalog | suppliers | research | content | compliance | products (mọi trang người bán khác). */
export function scopeOf(pathname = '/') {
  if (under(pathname, '/catalog')) return 'catalog';
  if (under(pathname, '/suppliers')) return 'suppliers';
  for (const t of ['research', 'content', 'compliance']) if (pathname === `/tools/${t}`) return t;
  return 'products';
}

/** search: chuỗi query hiện tại ("?category=Nhẫn&q=…") hoặc URLSearchParams. */
export function searchScope(pathname = '/', search = '') {
  const scope = scopeOf(pathname);
  const { path, placeholder } = SCOPES[scope];
  const current = new URLSearchParams(search);
  // Chỉ điền sẵn q khi đang ở đúng trang danh sách của phạm vi đó
  const onList = pathname === path;
  const keep = onList ? (KEEP[scope] || []).map((k) => [k, current.get(k)]).filter(([, v]) => v) : [];
  return {
    scope,
    placeholder,
    initialQuery: onList ? current.get('q') || '' : '',
    buildUrl(q) {
      const p = new URLSearchParams();
      keep.forEach(([k, v]) => p.set(k, v));
      const term = String(q ?? '').trim();
      if (term) p.set('q', term);
      const qs = p.toString();
      return qs ? `${path}?${qs}` : path;
    },
  };
}
