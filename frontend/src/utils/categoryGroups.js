// Bảng gom nhóm danh mục DUY NHẤT của Frontend (API không có trường "nhóm"; bộ lọc vẫn theo 15 danh mục, Contract V2.12).
// Dùng cho menu "Danh mục" trên thanh trên, tab nhóm của Kho sản phẩm và Nhà cung cấp. Số lượng luôn đếm từ dữ liệu thật.
// Danh mục không có trong bảng (vd danh mục mới từ CJ khi bật đồng bộ F.11, tên tự do của nhà cung cấp) → nhóm "Khác",
// không bao giờ mất sản phẩm. Khóa nhóm nằm trên URL (?group=…), đổi khóa là gãy liên kết cũ.
import { CATALOG_CATEGORIES, JEWELRY } from '../api/categories.js';

export const CATEGORY_GROUPS = [
  { key: 'jewelry', label: 'Trang sức', icon: 'gem', items: JEWELRY },
  { key: 'fashion', label: 'Thời trang', icon: 'shirt', items: ['Thời trang nam', 'Thời trang nữ'] },
  { key: 'home', label: 'Nhà cửa & đời sống', icon: 'home',
    items: ['Đồ gia dụng nhà bếp', 'Đồ gia đình', 'Mỹ phẩm và chăm sóc da', 'Thú cưng'] },
  { key: 'outdoor', label: 'Giải trí & ngoài trời', icon: 'dumbbell', items: ['Đồ chơi trẻ em', 'Thể thao và dã ngoại'] },
  { key: 'electronics', label: 'Điện tử & văn phòng', icon: 'laptop', items: ['Điện tử nhỏ', 'Văn phòng phẩm'] },
];
export const OTHER = { key: 'other', label: 'Khác', icon: 'more', items: [] };
export const GROUP_KEYS = [...CATEGORY_GROUPS.map((g) => g.key), OTHER.key];

const BY_CATEGORY = Object.fromEntries(CATEGORY_GROUPS.flatMap((g) => g.items.map((c) => [c, g.key])));
const BY_KEY = Object.fromEntries([...CATEGORY_GROUPS, OTHER].map((g) => [g.key, g]));
const FIXED = new Set(CATALOG_CATEGORIES);

/** Khóa nhóm của một danh mục; tên ngoài bảng → 'other'. */
export const groupOf = (category) => BY_CATEGORY[category] || OTHER.key;
/** Thông tin nhóm theo khóa (label, icon); khóa lạ → null. */
export const groupMeta = (key) => BY_KEY[key] || null;
export const groupLabel = (key) => BY_KEY[key]?.label || '';

/** Danh mục của một nhóm: nhóm cố định theo bảng; "Khác" = các tên lạ có trong dữ liệu (counts), A–Z. */
export function categoriesIn(key, counts = {}) {
  if (key !== OTHER.key) return BY_KEY[key]?.items || [];
  return Object.keys(counts).filter((c) => c && !BY_CATEGORY[c]).sort((a, b) => a.localeCompare(b, 'vi'));
}

/** Đếm theo nhóm từ { danh mục: số }: { jewelry, fashion, home, outdoor, electronics, other }. */
export function groupCounts(counts = {}) {
  const out = Object.fromEntries(GROUP_KEYS.map((k) => [k, 0]));
  Object.entries(counts).forEach(([c, n]) => { out[groupOf(c)] += Number(n) || 0; });
  return out;
}

/**
 * Các nhóm hiển thị kèm số: 5 nhóm cố định luôn có; "Khác" chỉ khi có ít nhất 1 mục.
 * hideEmpty: ẩn cả nhóm cố định có 0 mục (Nhà cung cấp – ít mục, không để tab trống).
 * totals: { khóa: số } khi số nhóm không phải tổng cộng dồn theo danh mục (vd nhà cung cấp nhiều danh mục).
 */
export function visibleGroups(counts = {}, { hideEmpty = false, totals } = {}) {
  const n = totals || groupCounts(counts);
  return [...CATEGORY_GROUPS, OTHER]
    .map((g) => ({ ...g, count: n[g.key] || 0 }))
    .filter((g) => (g.key === OTHER.key || hideEmpty ? g.count > 0 : true));
}

/** 3 (n) sản phẩm điểm AI cao nhất của mỗi nhóm từ items của #49: hạng kho nhỏ trước, không có hạng thì theo điểm. */
export function topByGroup(items, n = 3) {
  const out = Object.fromEntries(GROUP_KEYS.map((k) => [k, []]));
  const score = (i) => (i.catalogRank != null ? -Number(i.catalogRank) : Number(i.overallScore) || -Infinity);
  [...(items || [])].sort((a, b) => score(b) - score(a)).forEach((i) => {
    const list = out[groupOf(i.category)];
    if (list.length < n) list.push(i);
  });
  return out;
}

/** Danh mục có trong Contract (15 tên) hay không – để kiểm tra bảng đủ và không thừa. */
export const isContractCategory = (c) => FIXED.has(c);
