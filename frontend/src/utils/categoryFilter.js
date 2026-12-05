// Bộ lọc danh mục dùng chung cho Kho sản phẩm và Nhà cung cấp (hàm thuần, test bằng node --test).
// API không có trường "nhóm": gom nhóm Trang sức / Ngành hàng khác là việc của Frontend (api/categories.js).
// URL: danh mục nằm ở tham số riêng của từng trang (Kho: ?category=, Nhà cung cấp: ?cat=);
// ?group=jewelry|industries chỉ để nhớ nhóm đang xem, KHÔNG gửi lên API.
import { CATEGORY_GROUPS, JEWELRY } from '../api/categories.js';

export const GROUP_KEYS = CATEGORY_GROUPS.map((g) => g.key);
const ALL = 'all';

/** Nhóm của một danh mục: 5 tên trang sức → jewelry; mọi tên khác (10 ngành, tên tự do của nhà cung cấp) → industries. */
export const groupOf = (category) => (JEWELRY.includes(category) ? 'jewelry' : 'industries');

/** 15 danh mục cố định, cộng thêm các tên lạ có trong dữ liệu (xếp vào Ngành hàng khác, A–Z). */
export function categoryNames(counts = {}) {
  const fixed = CATEGORY_GROUPS.flatMap((g) => g.items);
  const extra = Object.keys(counts).filter((c) => c && !fixed.includes(c)).sort((a, b) => a.localeCompare(b, 'vi'));
  return [...fixed, ...extra];
}

/** Nhóm đang xem: danh mục đang chọn quyết định nhóm; không thì theo ?group=, sai/thiếu → 'all'. */
export function activeGroup(category, group) {
  if (category) return groupOf(category);
  return GROUP_KEYS.includes(group) ? group : ALL;
}

/**
 * Dữ liệu hiển thị của bộ lọc.
 * counts: { tên danh mục: số }; total: số của "Tất cả" (mặc định = tổng counts);
 * groupTotals: { jewelry, industries } khi tổng nhóm không phải tổng cộng dồn (vd một nhà cung cấp có nhiều danh mục).
 */
export function filterModel({ counts = {}, total, groupTotals, category = '', group = '' } = {}) {
  const names = categoryNames(counts);
  const n = (c) => counts[c] || 0;
  const sum = (list) => list.reduce((s, c) => s + n(c), 0);
  const current = activeGroup(category, group);
  const groups = [
    { key: ALL, label: 'Tất cả', count: total ?? sum(names) },
    ...CATEGORY_GROUPS.map((g) => ({
      key: g.key,
      label: g.label,
      count: groupTotals?.[g.key] ?? sum(names.filter((c) => groupOf(c) === g.key)),
    })),
  ];
  const chips = names.filter((c) => current === ALL || groupOf(c) === current).map((c) => ({ name: c, count: n(c) }));
  return { group: current, groups, chips, showNote: current === 'industries' };
}

/**
 * URL mới sau khi chọn. pick = { group } (bấm nút nhóm) hoặc { category } (bấm chip; bấm lại chip đang chọn thì bỏ chọn).
 * catKey: tên tham số danh mục của trang ('category' ở Kho, 'cat' ở Nhà cung cấp). Luôn về trang 1 (xóa page).
 */
export function applyPick(params, pick, catKey = 'category') {
  const next = new URLSearchParams(params);
  next.delete('page');
  if ('group' in pick) {
    next.delete(catKey);
    if (GROUP_KEYS.includes(pick.group)) next.set('group', pick.group); else next.delete('group');
    return next;
  }
  const c = pick.category || '';
  if (!c || next.get(catKey) === c) {
    next.delete(catKey);
    if (c) next.set('group', groupOf(c)); // bỏ chọn chip: vẫn ở nhóm của chip đó
  } else {
    next.set(catKey, c);
    next.set('group', groupOf(c));
  }
  return next;
}

/** Lọc theo nhóm phía Frontend (khi chọn nhóm mà chưa chọn danh mục). categoriesOf(item) → mảng tên danh mục. */
export function inGroup(group, categories) {
  if (!GROUP_KEYS.includes(group)) return true;
  return (categories || []).some((c) => groupOf(c) === group);
}
