// Định dạng hiển thị: tiền "1.250.000 ₫", ngày dd/MM/yyyy, % "54,81%", null → "—".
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

/** Điểm AI thang 0–100, 2 chữ số lẻ dạng 78.40 như bản thiết kế. */
export function formatScore(v) {
  return isEmpty(v) ? DASH : Number(v).toFixed(2);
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
