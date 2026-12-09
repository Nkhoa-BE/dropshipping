// Bộ lọc danh mục dùng chung cho Kho sản phẩm và Nhà cung cấp (hàm thuần, test bằng node --test).
// Gom nhóm theo bảng duy nhất utils/categoryGroups.js (5 nhóm + "Khác").
// URL: danh mục nằm ở tham số riêng của từng trang (Kho: ?category=, Nhà cung cấp: ?cat=);
// ?group=<khóa nhóm> chỉ để nhớ nhóm đang xem, KHÔNG gửi lên API. Khóa cũ không còn (vd ?group=industries) → "Tất cả".
import { CATEGORY_GROUPS, GROUP_KEYS, categoriesIn, groupOf, visibleGroups } from './categoryGroups.js';

export { GROUP_KEYS, groupOf };
const ALL = 'all';

/** 15 danh mục cố định theo thứ tự nhóm, cộng thêm các tên lạ có trong dữ liệu (nhóm Khác, A–Z). */
export function categoryNames(counts = {}) {
  return [...CATEGORY_GROUPS.flatMap((g) => g.items), ...categoriesIn('other', counts)];
}

/** Nhóm đang xem: danh mục đang chọn quyết định nhóm; không thì theo ?group=, sai/thiếu/khóa cũ → 'all'. */
export function activeGroup(category, group) {
  if (category) return groupOf(category);
  return GROUP_KEYS.includes(group) ? group : ALL;
}

/** ?group= có giá trị không còn hợp lệ (vd liên kết cũ ?group=industries) → URL mới đã bỏ group; hợp lệ/không có → null. */
export function cleanGroupParam(params) {
  const g = params.get('group');
  if (g === null || GROUP_KEYS.includes(g)) return null;
  const next = new URLSearchParams(params);
  next.delete('group');
  return next;
}

/**
 * Dữ liệu hiển thị của bộ lọc.
 * counts: { tên danh mục: số }; total: số của "Tất cả" (mặc định = tổng counts);
 * groupTotals: { khóa nhóm: số } khi tổng nhóm không phải tổng cộng dồn (vd một nhà cung cấp có nhiều danh mục);
 * hideEmpty: ẩn nhóm 0 mục ("Khác" luôn ẩn khi 0).
 * chips: danh mục CỦA NHÓM ĐANG XEM (tab "Tất cả" không có chip).
 */
export function filterModel({ counts = {}, total, groupTotals, category = '', group = '', hideEmpty = false } = {}) {
  const n = (c) => counts[c] || 0;
  const current = activeGroup(category, group);
  const shown = visibleGroups(counts, { hideEmpty, totals: groupTotals });
  const groups = [
    { key: ALL, label: 'Tất cả', count: total ?? Object.values(counts).reduce((s, v) => s + (Number(v) || 0), 0) },
    ...shown.map((g) => ({ key: g.key, label: g.label, count: g.count })),
  ];
  const chips = current === ALL ? [] : categoriesIn(current, counts).map((c) => ({ name: c, count: n(c) }));
  return { group: current, groups, chips };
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

/** Lọc theo nhóm phía Frontend (khi chọn nhóm mà chưa chọn danh mục). categories: mảng tên danh mục của mục. */
export function inGroup(group, categories) {
  if (!GROUP_KEYS.includes(group)) return true;
  return (categories || []).some((c) => groupOf(c) === group);
}
