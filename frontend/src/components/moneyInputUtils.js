const fmt = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const LEADING_MINUS_RE = /^\s*[-−–—]/;
const MAX_DIGITS = 13;

/** Kiểm tra chuỗi tiền có dấu âm ở đầu (dấu trừ ASCII hoặc Unicode: -, −, –, —). */
export function isNegativeMoney(value) {
  if (value === '' || value == null) return false;
  return LEADING_MINUS_RE.test(String(value));
}

/**
 * Chuẩn hóa chuỗi người dùng nhập/dán vào ô tiền.
 * Giữ lại dấu âm ở đầu thay vì âm thầm loại bỏ (tránh biến -100 thành 100);
 * phần chữ số giữ tối đa 13 ký tự và bỏ số 0 thừa ở đầu khi còn chữ số khác.
 */
export function parseMoneyInput(raw) {
  const text = String(raw ?? '');
  const negative = LEADING_MINUS_RE.test(text);
  const digits = text.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, MAX_DIGITS);
  if (negative) return digits ? `-${digits}` : '-';
  return digits;
}

/** Định dạng giá trị tiền hiển thị kiểu Việt Nam ("2.000.000"), giữ nguyên dấu âm ("-100.000", "-0", "-"). */
export function formatMoneyDisplay(value) {
  if (value === '' || value == null) return '';
  const text = String(value);
  if (isNegativeMoney(text)) {
    const digits = text.replace(/\D/g, '');
    if (!digits) return '-';
    return `-${fmt.format(Math.round(Number(digits)))}`;
  }
  const num = Number(value);
  if (Number.isNaN(num)) return '';
  return fmt.format(Math.round(num));
}

/** Đếm số token (dấu âm ở đầu + chữ số) đứng trước con trỏ để giữ vị trí khi định dạng lại. */
export function countCaretTokens(raw, selectionStart) {
  const prefix = String(raw ?? '').slice(0, selectionStart ?? String(raw ?? '').length);
  const hasLeadingMinus = LEADING_MINUS_RE.test(prefix) ? 1 : 0;
  const digits = prefix.replace(/\D/g, '').length;
  return hasLeadingMinus + digits;
}
