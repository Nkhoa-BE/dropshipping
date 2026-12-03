// Tên, mô tả hiển thị theo Contract V2.11 (dòng 4–6): ưu tiên bản tiếng Việt (nameVi, descriptionVi), không có thì dùng
// bản gốc tiếng Anh (name, description). Dùng cho Kho (#49, #50, #51) và sản phẩm tham chiếu (similarProducts của #17, #18).
// similarProducts[].nameVi được Backend lưu nguyên mọi kiểu (số, object…), nên chỉ nhận chuỗi khác rỗng sau khi cắt khoảng trắng.

/** Chuỗi khác rỗng sau khi cắt khoảng trắng → chuỗi đã cắt; còn lại (null, số, object, chỉ khoảng trắng) → null. */
export function cleanText(v) {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t ? t : null;
}

/** Có bản tiếng Việt dùng được của trường 'name' hoặc 'description' không. */
export function hasVi(item, field = 'name') {
  return cleanText(item?.[`${field}Vi`]) !== null;
}

/** Tên hiển thị: nameVi nếu có, không có thì name (bản gốc). */
export function displayName(item) {
  return cleanText(item?.nameVi) ?? (item?.name ?? '');
}

/** Mô tả hiển thị: descriptionVi nếu có, không có thì description (bản gốc); không có cả hai → ''. */
export function displayDescription(item) {
  return cleanText(item?.descriptionVi) ?? (typeof item?.description === 'string' ? item.description : '');
}
