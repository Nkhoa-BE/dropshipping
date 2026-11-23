// Thông tin cá nhân (#59, #60, Contract V2.9 mục A.1.7): kiểm tra trước khi gửi và cách hiện tên.
// Quy tắc theo đúng Contract: bỏ khoảng trắng hai đầu, rỗng → null; họ tên, tên cửa hàng ≤ 100 ký tự;
// số điện thoại chỉ gồm chữ số, có thể bắt đầu bằng một dấu +, 8–19 chữ số.

export const NAME_MAX = 100;
export const PHONE_RE = /^\+?[0-9]{8,19}$/;
export const PHONE_HINT = 'Chỉ gồm chữ số, có thể bắt đầu bằng +, từ 8 đến 19 chữ số. Ví dụ 0912345678 hoặc +84912345678.';

const clean = (v) => {
  const s = (v ?? '').trim();
  return s === '' ? null : s;
};

/**
 * Chuẩn hóa như Backend và kiểm tra. Trả { body, errors }: body là 3 trường đã chuẩn hóa để gửi #60,
 * errors là { tênTrường: thông báo } (rỗng khi hợp lệ).
 */
export function validateProfile(form) {
  const body = { fullName: clean(form.fullName), phone: clean(form.phone), shopName: clean(form.shopName) };
  const errors = {};
  if (body.fullName && body.fullName.length > NAME_MAX) errors.fullName = `Họ tên tối đa ${NAME_MAX} ký tự`;
  if (body.shopName && body.shopName.length > NAME_MAX) errors.shopName = `Tên cửa hàng tối đa ${NAME_MAX} ký tự`;
  if (body.phone && !PHONE_RE.test(body.phone)) {
    errors.phone = 'Số điện thoại không hợp lệ: chỉ gồm chữ số (có thể có + ở đầu), 8–19 chữ số, không dấu cách, chấm hay gạch';
  }
  return { body, errors };
}

/** Tên hiện trên thanh trên: họ tên nếu có, không thì email. */
export function displayName(user) {
  return clean(user?.fullName) || user?.email || '';
}

/** Chữ trong vòng tròn đại diện: chữ đầu của tên (từ cuối của họ tên, "Nguyễn Văn Khoa" → K), không có thì chữ đầu email. */
export function initialOf(user) {
  const name = clean(user?.fullName);
  const word = name ? name.split(/\s+/).pop() : user?.email || '?';
  return word.charAt(0).toLocaleUpperCase('vi-VN') || '?';
}
