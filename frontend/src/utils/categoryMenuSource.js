// Nguồn dữ liệu của menu "Danh mục" trên thanh trên, theo ngữ cảnh (hàm thuần, test bằng node --test).
// Một component menu (CategoryMenu) dùng chung; phần khác nhau giữa các trang nằm ở đây:
// - 'catalog' (mọi trang trừ /products): đếm trên Kho (#49), đích /catalog?group=|category=, có 3 ảnh điểm AI cao nhất.
// - 'products' (/products, kể cả có query): đếm trên sản phẩm của người bán (#4), ở lại /products và giữ q/filter/sort,
//   ẩn nhóm/danh mục 0 sản phẩm, không có khối ảnh.
// - 'suppliers' (/suppliers, kể cả có query): đếm số nhà cung cấp (#9) theo danh mục hàng, ở lại /suppliers
//   (?group= / ?cat=, giữ q và sort), ẩn mục 0, cột phải liệt kê nhà cung cấp của nhóm thay cho khối ảnh.
// - 'tools' (/tools/research, /tools/content, /tools/compliance): đếm trên sản phẩm của người bán (#4), ở lại đúng trang
//   công cụ (?group= / ?category=, giữ q và tab), ẩn mục 0, chỉ có thẻ danh mục (không khối ảnh / tình trạng).
import { groupOf } from './categoryGroups.js';
import { NONE, pickParams } from './productFilters.js';

/** Ngữ cảnh menu theo đường dẫn: chỉ đúng trang danh sách /products (không phải /products/:id). */
export const TOOL_PATHS = ['/tools/research', '/tools/content', '/tools/compliance'];
export const menuContext = (pathname) => (pathname === '/products' ? 'products' : pathname === '/suppliers' ? 'suppliers'
  : TOOL_PATHS.includes(pathname) ? 'tools' : 'catalog');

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
  if (context === 'tools') {
    // Ở lại trang công cụ đang xem; pickParams giữ q, tab (bỏ page), chọn nhóm thì bỏ category và ngược lại
    const path = TOOL_PATHS.includes(pathname) ? pathname : TOOL_PATHS[0];
    const category = sp.get('category') || '';
    return {
      context,
      allLabel: 'Tất cả sản phẩm của bạn',
      allUrl: `${path}${qs(pickParams(sp, {}))}`,
      groupUrl: (k) => `${path}${qs(pickParams(sp, { group: k }))}`,
      catUrl: (c) => `${path}${qs(pickParams(sp, { category: c }))}`,
      current: { group: category ? groupOf(category === NONE ? '' : category) : sp.get('group') || '', category },
      tops: false,
      hideEmpty: true,
    };
  }
  if (context === 'suppliers') {
    const cat = sp.get('cat') || '';
    // Giữ q và sort; chọn nhóm thì bỏ cat, chọn danh mục thì bỏ group
    const url = (k, v) => { const p = new URLSearchParams(); ['q', 'sort'].forEach((x) => sp.get(x) && p.set(x, sp.get(x))); if (k) p.set(k, v); return `/suppliers${qs(p)}`; };
    return {
      context,
      allLabel: 'Tất cả nhà cung cấp',
      allUrl: url(),
      groupUrl: (k) => url('group', k),
      catUrl: (c) => url('cat', c),
      current: { group: cat ? groupOf(cat) : sp.get('group') || '', category: cat },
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
