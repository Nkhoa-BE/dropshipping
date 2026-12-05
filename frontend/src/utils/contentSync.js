// Giữ trang sản phẩm khớp dữ liệu đã lưu: thay bản vừa lưu trong danh sách, nhãn ô chọn, khóa phiên bản form,
// và bỏ dữ liệu còn sót của sản phẩm trước khi chuyển sang sản phẩm khác (useAsync giữ data cũ trong lúc tải).
import { CONTENT_STATUS, labelOf } from './labels.js';

export function sameId(a, b) {
  return a != null && b != null && String(a) === String(b);
}

/** #5 của đúng sản phẩm trên URL; dữ liệu của sản phẩm trước (đang tải lại) → null để hiện khung chờ. */
export function ownProduct(data, id) {
  return data && sameId(data.id, id) ? data : null;
}

/** #20 của đúng sản phẩm trên URL; còn phần tử của sản phẩm khác → null. */
export function ownContents(list, productId) {
  return Array.isArray(list) && list.every((c) => sameId(c.productId, productId)) ? list : null;
}

/** Thay bản vừa lưu (#21–#24) vào danh sách, giữ thứ tự; không có trong danh sách thì giữ nguyên. */
export function replaceContent(list, saved) {
  if (!Array.isArray(list) || !saved) return list;
  return list.map((c) => (sameId(c.id, saved.id) ? saved : c));
}

/** Khóa phiên bản: form chỉ nạp lại khi bản đã lưu thật sự đổi, không phải mỗi lần tải lại danh sách. */
export function contentKey(c) {
  return c ? `${c.id}|${c.updatedAt ?? ''}|${c.status ?? ''}` : '';
}

/** Nhãn ô "Chọn nội dung" ở Bước 4: #id · TRẠNG THÁI · tiêu đề (tối đa 50 ký tự). */
export function contentOptionLabel(c) {
  return `#${c.id} · ${labelOf(CONTENT_STATUS, c.status).label} · ${(c.title || '').slice(0, 50)}`;
}
