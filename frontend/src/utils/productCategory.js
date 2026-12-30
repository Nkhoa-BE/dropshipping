// Ô Danh mục của form sản phẩm: chọn 1 trong 15 danh mục của Kho (api/categories.js) hoặc "Khác" rồi tự nhập tên.
// Backend chỉ nhận một chuỗi category (tùy chọn, tối đa 100 ký tự, Contract A.4); mã OTHER chỉ dùng trong giao diện.
import { CATALOG_CATEGORIES } from '../api/categories.js';
import { fold } from './supplier.js';

export const OTHER = '__OTHER__';
export const MAX_CATEGORY = 100;
export const CATEGORY_REQUIRED = 'Nhập tên danh mục khác';

/** category đang lưu → { pick, custom }. Tên ngoài danh sách (dữ liệu cũ, tự nhập) → "Khác" kèm nguyên giá trị cũ. */
export function toCategoryChoice(category) {
  const value = category || '';
  if (!value.trim()) return { pick: '', custom: '' };
  return CATALOG_CATEGORIES.includes(value) ? { pick: value, custom: '' } : { pick: OTHER, custom: value };
}

/** Giá trị gửi API: tên danh mục đã chọn, tên tự nhập (bỏ khoảng trắng hai đầu), hoặc null khi để trống. */
export function categoryValue({ pick, custom }) {
  return (pick === OTHER ? custom.trim() : pick) || null;
}

/** Lỗi khi chọn "Khác": chưa nhập tên, hoặc chỉ nhập chữ "Khác". Giá trị cũ giữ nguyên thì luôn hợp lệ. '' = hợp lệ. */
export function categoryError(choice, original) {
  if (choice.pick !== OTHER) return '';
  const value = categoryValue(choice);
  if (value && value === (original || '').trim()) return '';
  return !value || fold(value) === 'khac' || value === OTHER ? CATEGORY_REQUIRED : '';
}
