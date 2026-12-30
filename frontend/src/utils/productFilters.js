// Lọc danh sách "Sản phẩm của tôi" ở Frontend (#4 không có tham số lọc/tìm; hàm thuần, test bằng node --test).
// Tham số URL của /products: q (tìm, dùng chung với ô tìm của trang), group, category, filter (trạng thái), sort, page.
// ?category=__none = sản phẩm chưa có danh mục. Mọi tham số này CHỈ dùng lọc ở Frontend, không gửi lên API nào.
import { CATEGORY_GROUPS, GROUP_KEYS, OTHER, categoriesIn, groupOf } from './categoryGroups.js';
import { filterTest } from './productSteps.js';
import { fold } from './supplier.js';

export const NONE = '__none';
export const NONE_LABEL = 'Chưa phân loại';

/** Khóa danh mục để đếm/lọc: rỗng → NONE (thuộc nhóm Khác). */
export const catKey = (p) => (p.category && String(p.category).trim() ? p.category : NONE);
export const categoryLabel = (c) => (c === NONE ? NONE_LABEL : c);

/** Tìm theo tên, danh mục, mô tả; không phân biệt hoa thường và dấu, như Kho sản phẩm và Nhà cung cấp. */
export function matchQuery(p, q) {
  const s = fold(q);
  return !s || [p.name, p.category, p.description].some((v) => fold(v).includes(s));
}

/** Danh mục đang chọn thắng nhóm; nhóm sai/khóa cũ thì bỏ qua. */
export function matchCategory(p, { group = '', category = '' } = {}) {
  if (category) return catKey(p) === category;
  if (GROUP_KEYS.includes(group)) return groupOf(catKey(p)) === group;
  return true;
}

export function filterProducts(list, { q = '', group = '', category = '', filter = '' } = {}) {
  const test = filterTest(filter);
  return (list || []).filter((p) => matchQuery(p, q) && matchCategory(p, { group, category }) && test(p));
}

/** { khóa danh mục: số } trên sản phẩm của người bán. */
export function countCategories(list) {
  const m = {};
  (list || []).forEach((p) => { const k = catKey(p); m[k] = (m[k] || 0) + 1; });
  return m;
}

/**
 * Nhóm → danh mục CÓ sản phẩm (ẩn nhóm/danh mục 0), theo thứ tự bảng nhóm; nhóm Khác: tên lạ A–Z rồi "Chưa phân loại".
 * [{ key, label, icon, count, cats: [{ name, label, count }] }]
 */
export function ownedGroups(counts = {}) {
  return [...CATEGORY_GROUPS, OTHER].map((g) => {
    const names = g.key === OTHER.key
      ? [...categoriesIn(OTHER.key, counts).filter((c) => c !== NONE), ...(counts[NONE] ? [NONE] : [])]
      : g.items;
    const cats = names.filter((c) => counts[c] > 0).map((c) => ({ name: c, label: categoryLabel(c), count: counts[c] }));
    return { key: g.key, label: g.label, icon: g.icon, count: cats.reduce((s, c) => s + c.count, 0), cats };
  }).filter((g) => g.count > 0);
}

/** Tình trạng hiện ở menu Danh mục (ngữ cảnh /products): khóa ?filter= của STATUS_FILTERS + nhãn ngắn. */
export const GROUP_STATUS = [
  { filter: 'ready', label: 'Sẵn sàng bán', tone: 'ok' },
  { filter: 'nosource', label: 'Chưa có giá vốn', tone: 'warn' },
  { filter: 'unanalyzed', label: 'Chưa phân tích', tone: 'muted' },
];

/** Số sản phẩm theo từng tình trạng trong một nhóm: [{ filter, label, tone, count }]. */
export function groupStatus(list, group) {
  const inG = filterProducts(list, { group });
  return GROUP_STATUS.map((s) => ({ ...s, count: inG.filter(filterTest(s.filter)).length }));
}

/** URL mới khi chọn nhóm/danh mục trên /products: giữ q, filter, sort; xóa page; pick = { group } | { category } | {}. */
export function pickParams(params, pick = {}) {
  const next = new URLSearchParams(params);
  next.delete('page');
  next.delete('group');
  next.delete('category');
  if (pick.category) next.set('category', pick.category);
  else if (GROUP_KEYS.includes(pick.group)) next.set('group', pick.group);
  return next;
}
