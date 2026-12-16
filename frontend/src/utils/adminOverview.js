// Tổng quan quản trị: hàm thuần (test bằng node --test). Chỉ dùng dữ liệu #37 (người dùng) và chuỗi #43 đã tải.

/** Chức năng AI theo đúng thứ tự cố định của aiUsage #43: V2.13 thêm COMPLIANCE_SUGGEST, V2.15 thêm CHATBOT ở cuối. Nguồn duy nhất cho khu quản trị. */
export const FEATURE_KEYS = ['PRODUCT_RESEARCH', 'CONTENT_GENERATION', 'COMPLIANCE_CHECK', 'COMPLIANCE_SUGGEST', 'CHATBOT'];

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
 * Điểm của chuỗi useUsageSeries → thêm khóa <FEATURE> = thành công + lỗi của chức năng đó (cột chồng, mỗi chức năng một phần).
 * Tổng các phần của mỗi điểm bằng total của điểm.
 */
export const featurePoints = (points = []) => points.map((p) => ({
  ...p,
  ...Object.fromEntries(FEATURE_KEYS.map((k) => [k, (Number(p[`${k}_success`]) || 0) + (Number(p[`${k}_failed`]) || 0)])),
}));

// ===== Thống kê AI (#43): hàm thuần =====
const d1 = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * Thời gian phản hồi trung bình chung: trung bình avgDurationMs có trọng số theo total của từng chức năng.
 * Bỏ chức năng 0 lượt hoặc avgDurationMs null; không còn chức năng nào → null.
 */
export function weightedAvgMs(aiUsage = []) {
  const rows = aiUsage.filter((a) => Number(a.total) > 0 && a.avgDurationMs != null);
  const n = rows.reduce((s, a) => s + Number(a.total), 0);
  return n ? rows.reduce((s, a) => s + Number(a.avgDurationMs) * Number(a.total), 0) / n : null;
}

/** Giây 1 số lẻ: "3,9 giây"; dưới 0,1 giây → "< 0,1 giây"; null → "—". */
export function secondsText(ms) {
  if (ms == null || !Number.isFinite(Number(ms))) return '—';
  const s = Number(ms) / 1000;
  return s < 0.1 ? '< 0,1 giây' : `${d1.format(s)} giây`;
}

/**
 * So thời gian phản hồi với kỳ trước (thấp hơn là tốt), cùng dạng kết quả với changeOf để KpiCard hiển thị.
 * prevLoaded=false → null (chưa tải kỳ trước); kỳ này không có lượt gọi → null; kỳ trước không có → "Kỳ trước chưa có dữ liệu".
 */
export function durationChange(curMs, prevMs, prevLoaded = true) {
  if (!prevLoaded || curMs == null) return null;
  if (prevMs == null) return { dir: 0, tone: 'neutral', text: 'Kỳ trước chưa có dữ liệu', noBase: true };
  const d = (Number(curMs) - Number(prevMs)) / 1000;
  if (Math.abs(d) < 0.05) return { dir: 0, tone: 'neutral', text: 'không đổi', sr: 'Không đổi' };
  const text = `${d < 0 ? 'nhanh hơn' : 'chậm hơn'} ${d1.format(Math.abs(d))} giây`;
  return { dir: d < 0 ? -1 : 1, tone: d < 0 ? 'good' : 'bad', text, sr: text };
}

/** Tỷ lệ lỗi (%) = failed / total; 0 lượt → null. */
export const failRate = (a) => (a && Number(a.total) > 0 ? ((Number(a.failed) || 0) * 100) / Number(a.total) : null);

/** Trạng thái chức năng theo ngưỡng hiển thị: 'ok' (≥ ngưỡng), 'low' (dưới ngưỡng), null khi 0 lượt. */
export function featureStatus(a, threshold) {
  if (!a || !(Number(a.total) > 0) || a.successRate == null) return null;
  return Number(a.successRate) >= threshold ? 'ok' : 'low';
}
