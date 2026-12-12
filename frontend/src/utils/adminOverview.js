// Tổng quan quản trị: hàm thuần (test bằng node --test). Chỉ dùng dữ liệu #37 (người dùng) và chuỗi #43 đã tải.

const FEATURE_KEYS = ['PRODUCT_RESEARCH', 'CONTENT_GENERATION', 'COMPLIANCE_CHECK', 'COMPLIANCE_SUGGEST'];

/** Lời chào theo giờ máy: trước 11 giờ sáng, từ 11 đến trước 18 giờ chiều, từ 18 giờ tối. */
export function greetingOf(date = new Date()) {
  const h = date.getHours();
  return h < 11 ? 'Chào buổi sáng' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
}

const WEEKDAY = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
const p2 = (n) => String(n).padStart(2, '0');
/** "Chủ nhật, 13/12/2026". */
export const todayLabel = (date = new Date()) => `${WEEKDAY[date.getDay()]}, ${p2(date.getDate())}/${p2(date.getMonth() + 1)}/${date.getFullYear()}`;

const isSeller = (u) => u.role !== 'ADMIN';
/** Người bán đang hoạt động: tài khoản không phải Admin và không bị khóa (#37 không liệt kê tài khoản đã xóa). */
export const activeSellers = (users = []) => users.filter((u) => isSeller(u) && u.status !== 'LOCKED').length;

/** n người bán tạo gần nhất (createdAt giảm dần, trùng thì id lớn trước). */
export function latestSellers(users = [], n = 5) {
  return users.filter(isSeller)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || (b.id || 0) - (a.id || 0))
    .slice(0, n);
}

/**
 * Điểm của chuỗi useUsageSeries → thêm khóa <FEATURE> = thành công + lỗi của chức năng đó (cột chồng 4 phần).
 * Tổng 4 phần của mỗi điểm bằng total của điểm.
 */
export const featurePoints = (points = []) => points.map((p) => ({
  ...p,
  ...Object.fromEntries(FEATURE_KEYS.map((k) => [k, (Number(p[`${k}_success`]) || 0) + (Number(p[`${k}_failed`]) || 0)])),
}));
