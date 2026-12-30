// Nhãn, định dạng và quy tắc kiểm tra dùng chung cho nhà cung cấp (Contract V2.7).
import { formatInt } from './format.js';

export const EMPTY_TEXT = 'Chưa cập nhật';

/** Phương thức thanh toán theo đúng thứ tự hiển thị trong form. */
export const PAYMENT_METHODS = [
  { key: 'BANK_TRANSFER', label: 'Chuyển khoản' },
  { key: 'CASH', label: 'Tiền mặt' },
  { key: 'LC', label: 'Thư tín dụng L/C' },
  { key: 'COD', label: 'Thu hộ COD' },
];
export const paymentLabel = (key) => PAYMENT_METHODS.find((m) => m.key === key)?.label || key;

/** 3 nhóm thông tin (V2.7), dùng chung cho form và trang chi tiết (cùng thứ tự, cùng tên). */
export const SUPPLIER_SECTIONS = [
  { key: 'general', title: 'Thông tin chung', icon: 'store' },
  { key: 'contact', title: 'Liên hệ & thanh toán', icon: 'phone' },
  { key: 'capacity', title: 'Năng lực cung ứng', icon: 'truck' },
];

/**
 * Tên hiện trong ô chọn nhà cung cấp: chỉ tên. Trùng tên (so như Backend: không phân biệt hoa thường, dấu) thì thêm mã
 * để phân biệt. Thời gian giao, số lượng tối thiểu… vẫn hiện bên dưới ô chọn sau khi chọn.
 */
export function supplierOptionLabel(supplier, list = []) {
  const key = fold(supplier.name);
  const same = list.filter((s) => fold(s.name) === key).length;
  return same > 1 ? `${supplier.name} (#${supplier.id})` : supplier.name;
}

/** Bỏ dấu, chữ thường: tìm "xuong a" ra "Xưởng A" (cũng là cách Backend so trùng tên). */
export function fold(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase().trim();
}

/**
 * Nhà cung cấp của Kho sản phẩm: tên cố định "CJ Dropshipping" (Backend chặn đổi tên và ngừng bằng 400 INVALID_STATE).
 * Contract không có cờ riêng nên nhận diện theo tên, so không phân biệt hoa thường, dấu và khoảng trắng.
 */
export const isCjSupplier = (s) => !!s && fold(s.name).replace(/\s+/g, '') === 'cjdropshipping';

export const leadTimeText = (v) => (v == null ? null : `${formatInt(v)} ngày`);
export const moqText = (v) => (v == null ? null : `${formatInt(v)} sản phẩm`);

/** Số tài khoản dạng che: "**** 4567". */
export const maskAccount = (v) => (v ? `**** ${String(v).slice(-4)}` : '');

/** "0912 345 678" → "tel:0912345678". */
export const telHref = (v) => `tel:${String(v).replace(/[^\d+]/g, '')}`;

/** "https://bachn.vn/" → "bachn.vn" (chữ hiển thị của nút Website). */
export const siteLabel = (v) => String(v).replace(/^https?:\/\//i, '').replace(/\/$/, '');

/**
 * Chữ đại diện cho ô avatar nhà cung cấp: chữ đầu của 2 từ đầu tiên ("CJ Dropshipping" → "CD", "xưởng bạc" → "XB");
 * tên 1 từ → 1 chữ; bỏ qua ký tự không phải chữ/số ở đầu từ ("(Hà Nội)" → "H"). Dùng chung cho danh sách và trang chi tiết.
 */
export function initialsOf(s) {
  const words = String(s?.name || '').trim().split(/\s+/)
    .map((w) => w.match(/[\p{L}\p{N}]/u)?.[0]).filter(Boolean);
  return words.slice(0, 2).join('').toLocaleUpperCase('vi') || '?';
}

/** Độ dài tối đa (ký tự) của từng trường chuỗi, khớp Backend V2.7: form dùng cho cả maxLength lẫn kiểm tra trước khi gửi. */
export const MAX_LEN = {
  name: 255, registeredAddress: 500, address: 500,
  contactName: 150, contactTitle: 100, phone: 20, email: 150, link: 1000,
  bankAccountNumber: 30, bankAccountName: 255, bankName: 150, bankBranch: 150,
  supplyCapacity: 500,
};

/** Giới hạn danh mục hàng (chip), khớp Backend V2.7. */
export const LIMITS = { categories: 20, categoryItem: 100 };

export const RE = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  url: /^https?:\/\/\S+$/i,
  digits: /^\d+$/,
};
