// Danh bạ nhà cung cấp của người bán (#9 SupplierSummary): lọc, sắp xếp, thống kê và dòng liên hệ.
// Hàm thuần, test bằng node --test. Chỉ dùng trường có trong #9 (và sourceCount của #4 cho thẻ "Sản phẩm đã có nguồn").
// URL của /suppliers: q (tìm theo tên, ô tìm ở thanh trên), group (nhóm danh mục), cat (một danh mục), sort (name | mặc định).
import { groupOf } from './categoryGroups.js';
import { formatInt } from './format.js';
import { fold, siteLabel, telHref } from './supplier.js';

/** Cách sắp xếp: key rỗng = mặc định (không ghi vào URL). */
export const SUPPLIER_SORTS = [
  { key: '', label: 'Đang dùng nhiều nhất' },
  { key: 'name', label: 'Tên A–Z' },
];
export const sortKey = (v) => (SUPPLIER_SORTS.some((x) => x.key === v) ? v : '');

const has = (v) => v !== null && v !== undefined && String(v).trim() !== '';
const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'vi', { sensitivity: 'base' }) || (a.id ?? 0) - (b.id ?? 0);

/** q: so tên không phân biệt hoa thường/dấu; group: nhà cung cấp có ít nhất 1 danh mục thuộc nhóm; cat: có đúng danh mục đó. */
export function filterSuppliers(list, { q = '', group = 'all', cat = '' } = {}) {
  const k = fold(q);
  return (list || []).filter((s) => {
    const cats = s.productCategories || [];
    if (k && !fold(s.name).includes(k)) return false;
    if (cat) return cats.includes(cat);
    if (group && group !== 'all') return cats.some((c) => groupOf(c) === group);
    return true;
  });
}

/** Mặc định: productCount giảm dần, bằng nhau thì tên A–Z; 'name': tên A–Z. Không đổi mảng gốc. */
export function sortSuppliers(list, sort = '') {
  const out = [...(list || [])];
  if (sort === 'name') return out.sort(byName);
  return out.sort((a, b) => (b.productCount || 0) - (a.productCount || 0) || byName(a, b));
}

/** Thẻ thống kê từ #9: tổng nhà cung cấp; thời gian giao TB chỉ trên nhà cung cấp có leadTimeDays (null khi không ai có). */
export function supplierStats(list) {
  const all = list || [];
  const lead = all.map((s) => s.leadTimeDays).filter((v) => typeof v === 'number' && Number.isFinite(v));
  return {
    total: all.length,
    leadN: lead.length,
    leadAvg: lead.length ? lead.reduce((x, y) => x + y, 0) / lead.length : null,
  };
}

/** Thẻ "Sản phẩm đã có nguồn" từ #4: số sản phẩm có sourceCount > 0 trên tổng. */
export function sourceStats(products) {
  const all = products || [];
  return { withSource: all.filter((p) => (p.sourceCount || 0) > 0).length, total: all.length };
}

/**
 * Dòng liên hệ của một hàng: chỉ các trường có dữ liệu, theo thứ tự điện thoại, email, website, địa chỉ, giao hàng, tối thiểu.
 * href có ở điện thoại/email/website (bấm riêng được); external = mở tab mới.
 */
export function contactItems(s) {
  if (!s) return [];
  return [
    has(s.phone) && { key: 'phone', icon: 'phone', text: s.phone, href: telHref(s.phone), label: `Gọi ${s.phone}` },
    has(s.email) && { key: 'email', icon: 'mail', text: s.email, href: `mailto:${s.email}`, label: `Gửi email tới ${s.email}` },
    has(s.link) && { key: 'link', icon: 'globe', text: siteLabel(s.link), href: s.link, external: true, label: `Website ${siteLabel(s.link)}` },
    has(s.address) && { key: 'address', icon: 'store', text: s.address },
    s.leadTimeDays != null && { key: 'lead', icon: 'truck', text: `Giao ${formatInt(s.leadTimeDays)} ngày` },
    s.moq != null && { key: 'moq', icon: 'box', text: `Tối thiểu ${formatInt(s.moq)}` },
  ].filter(Boolean);
}

/** Menu Danh mục (ngữ cảnh /suppliers): số nhà cung cấp theo từng danh mục { [danh mục]: n }. */
export function countSupplierCategories(list) {
  const out = {};
  (list || []).forEach((s) => new Set(s.productCategories || []).forEach((c) => { out[c] = (out[c] || 0) + 1; }));
  return out;
}

/** Nhà cung cấp có ít nhất 1 danh mục thuộc nhóm, sắp như mặc định của trang (đang dùng nhiều nhất trước). */
export const suppliersInGroup = (list, group) => sortSuppliers(filterSuppliers(list, { group }));
