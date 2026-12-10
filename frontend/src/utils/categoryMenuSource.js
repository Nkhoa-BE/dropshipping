// Nguồn dữ liệu của menu "Danh mục" trên thanh trên, theo ngữ cảnh (hàm thuần, test bằng node --test).
// Một component menu (CategoryMenu) dùng chung; phần khác nhau giữa các trang nằm ở đây:
// - 'catalog' (mọi trang trừ /products): đếm trên Kho (#49), đích /catalog?group=|category=, có 3 ảnh điểm AI cao nhất.
// - 'products' (/products, kể cả có query): đếm trên sản phẩm của người bán (#4), ở lại /products và giữ q/filter/sort,
//   ẩn nhóm/danh mục 0 sản phẩm, không có khối ảnh.
import { groupOf } from './categoryGroups.js';
import { NONE, pickParams } from './productFilters.js';

/** Ngữ cảnh menu theo đường dẫn: chỉ đúng trang danh sách /products (không phải /products/:id). */
export const menuContext = (pathname) => (pathname === '/products' ? 'products' : 'catalog');

const qs = (p) => { const s = p.toString(); return s ? `?${s}` : ''; };

/** { allLabel, allUrl, groupUrl(k), catUrl(c), current: { group, category } | null, tops, hideEmpty } */
export function menuSource(context, pathname = '/', search = '') {
  const sp = new URLSearchParams(search);
  if (context === 'products') {
    const category = sp.get('category') || '';
    const group = category ? groupOf(category === NONE ? '' : category) : sp.get('group') || '';
    return {
      context,
      allLabel: 'Tất cả sản phẩm của bạn',
      allUrl: `/products${qs(pickParams(sp, {}))}`,
      groupUrl: (k) => `/products${qs(pickParams(sp, { group: k }))}`,
      catUrl: (c) => `/products${qs(pickParams(sp, { category: c }))}`,
      // Nhóm + tình trạng (vd Sẵn sàng bán trong nhóm Trang sức): ghi đè ?filter=, giữ q và sort
      statusUrl: (k, filter) => { const p = pickParams(sp, { group: k }); p.set('filter', filter); return `/products?${p.toString()}`; },
      current: { group, category },
      tops: false,
      hideEmpty: true,
    };
  }
  const onCatalog = pathname === '/catalog';
  const category = onCatalog ? sp.get('category') || '' : '';
  return {
    context: 'catalog',
    allLabel: 'Tất cả sản phẩm',
    allUrl: '/catalog',
    groupUrl: (k) => `/catalog?group=${k}`,
    catUrl: (c) => `/catalog?category=${encodeURIComponent(c)}`,
    current: onCatalog ? { group: category ? groupOf(category) : sp.get('group') || '', category } : null,
    tops: true,
    hideEmpty: false,
  };
}
