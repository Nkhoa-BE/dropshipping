// Định dạng hiển thị: tiền "1.250.000 ₫", ngày dd/MM/yyyy, % "54,81%", điểm "33,04", null → "—".
// Mọi số lẻ không phải tiền dùng dấu phẩy thập phân kiểu Việt Nam (formatDecimal); giá trị gửi API không đổi.
export const DASH = '—';

const vnd = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const num2 = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const int = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });

const isEmpty = (v) => v === null || v === undefined || v === '';

/**
 * Khoảng trắng trước ₫ là khoảng trắng KHÔNG NGẮT (U+00A0): số tiền không bao giờ bị tách xuống dòng
 * kiểu "-100.000 / ₫" ở mọi nơi dùng hàm này (bảng, thẻ, khối Tóm tắt…). Dấu "-" đứng trước chữ số vốn không bị ngắt.
 */
const NBSP = ' ';
export function formatVnd(v) {
  return isEmpty(v) ? DASH : `${vnd.format(Number(v))}${NBSP}₫`;
}

export function formatPercent(v) {
  return isEmpty(v) ? DASH : `${num2.format(Number(v))}%`;
}

const margin2 = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
/** Biên lợi nhuận: tối đa 2 chữ số lẻ, bỏ số 0 thừa ("19,99%", "20%", "15,5%", "-4,55%"). Chỉ để hiển thị. */
export function formatMargin(v) {
  return isEmpty(v) ? DASH : `${margin2.format(Number(v))}%`;
}

const decimalFormats = {};
/**
 * Số lẻ không phải tiền theo kiểu Việt Nam: dấu phẩy thập phân, cố định `digits` chữ số lẻ, nhóm nghìn bằng dấu chấm
 * (33,04 · 52,9 · 1.234,50). Rỗng hoặc không phải số → "—".
 */
export function formatDecimal(v, digits = 2) {
  if (isEmpty(v) || !Number.isFinite(Number(v))) return DASH;
  const f = decimalFormats[digits]
    || (decimalFormats[digits] = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: digits, maximumFractionDigits: digits }));
  return f.format(Number(v));
}

/** Điểm AI thang 0–100, 2 chữ số lẻ, dấu phẩy thập phân: 78,40. */
export function formatScore(v) {
  return formatDecimal(v, 2);
}

export function formatInt(v) {
  return isEmpty(v) ? DASH : int.format(Number(v));
}

/** Backend trả LocalDate/LocalDateTime không múi giờ: cắt chuỗi thay vì new Date() để không lệch ngày. */
export function formatDate(v) {
  if (isEmpty(v)) return DASH;
  const [y, m, d] = String(v).slice(0, 10).split('-');
  return d && m && y ? `${d}/${m}/${y}` : DASH;
}

export function formatDateTime(v) {
  if (isEmpty(v)) return DASH;
  const s = String(v);
  return `${formatDate(s)} ${s.slice(11, 16)}`.trim();
}

/**
 * "vừa xong" / "5 phút trước" / "3 giờ trước" / "2 ngày trước"; từ 7 ngày trở lên → ngày (dd/MM/yyyy).
 * v: thời điểm dạng ISO không múi giờ (giờ địa phương như Backend trả); now: để test.
 */
export function timeAgo(v, now = new Date()) {
  if (isEmpty(v)) return DASH;
  const t = new Date(String(v)).getTime();
  if (Number.isNaN(t)) return DASH;
  const min = Math.floor((now.getTime() - t) / 60000);
  if (min < 1) return 'vừa xong';
  if (min < 60) return `${min} phút trước`;
  if (min < 1440) return `${Math.floor(min / 60)} giờ trước`;
  if (min < 10080) return `${Math.floor(min / 1440)} ngày trước`;
  return formatDate(v);
}

/** Ngày hôm nay theo giờ máy, dạng yyyy-MM-dd cho input type=date và query from/to. */
export function todayIso(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Biên lợi nhuận (%) khi API không trả sẵn; doanh thu 0 → null (hiện "—"). */
export function marginOf(profit, revenue) {
  const r = Number(revenue);
  if (!r) return null;
  return (Number(profit) * 100) / r;
}
