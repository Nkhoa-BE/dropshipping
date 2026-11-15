// Nhãn, định dạng và quy tắc kiểm tra dùng chung cho nhà cung cấp (Contract V2.6).
import { formatInt } from './format';

export const EMPTY_TEXT = 'Chưa cập nhật';

/** Phương thức thanh toán theo đúng thứ tự hiển thị trong form. */
export const PAYMENT_METHODS = [
  { key: 'BANK_TRANSFER', label: 'Chuyển khoản' },
  { key: 'CASH', label: 'Tiền mặt' },
  { key: 'LC', label: 'Thư tín dụng L/C' },
  { key: 'COD', label: 'Thu hộ COD' },
];
export const paymentLabel = (key) => PAYMENT_METHODS.find((m) => m.key === key)?.label || key;

/** 4 phần thông tin, dùng chung cho form và trang chi tiết (cùng thứ tự, cùng tên). */
export const SUPPLIER_SECTIONS = [
  { key: 'legal', title: 'Định danh & pháp lý', icon: 'shield' },
  { key: 'contact', title: 'Liên hệ & giao dịch', icon: 'phone' },
  { key: 'finance', title: 'Tài chính & thanh toán', icon: 'wallet' },
  { key: 'capacity', title: 'Năng lực cung ứng', icon: 'truck' },
];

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

/** "028 3823 4567" → "02838234567" cho liên kết tel:. */
export const telHref = (v) => `tel:${String(v).replace(/[^\d+]/g, '')}`;

/** Chữ cái đại diện cho ô avatar: ưu tiên tên viết tắt. */
export const initialOf = (s) => (s.shortName || s.name || '?').trim()[0]?.toUpperCase() || '?';

/**
 * Độ dài tối đa (ký tự) của từng trường chuỗi, khớp Backend V2.6. Form đọc từ đây cho cả maxLength của ô nhập
 * lẫn kiểm tra trước khi gửi. taxCode không có giới hạn riêng: 14 là độ dài dài nhất khớp regex RE.taxCode.
 */
export const MAX_LEN = {
  name: 255, englishName: 255, shortName: 100, taxCode: 14,
  registeredAddress: 500, address: 500, legalRepName: 150, legalRepTitle: 100, businessLicenseUrl: 1000,
  contactName: 150, contactTitle: 100, phone: 20, landline: 20, email: 150, link: 1000,
  bankAccountNumber: 30, bankAccountName: 255, bankName: 150, bankBranch: 150,
  paymentTerms: 255, invoiceEmail: 150, taxNote: 500,
  supplyCapacity: 500, afterSalesPolicy: 5000,
};

/** Giới hạn của các trường dạng mảng (chip), khớp Backend V2.6. */
export const LIMITS = {
  categories: 20, categoryItem: 100,
  certs: 20, certItem: 150,
};
export const RE = {
  taxCode: /^\d{10}(-\d{3})?$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  url: /^https?:\/\/\S+$/i,
  digits: /^\d+$/,
};
