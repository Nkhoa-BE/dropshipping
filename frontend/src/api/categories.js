// Danh mục cố định của kho (Contract F.8, V2.12 dòng 2): 15 tên = 5 trang sức + 10 ngành, đúng chính tả và thứ tự của Contract.
// API không có trường "nhóm": gom nhóm là việc hiển thị của Frontend. Dùng cho bộ lọc, menu Danh mục, không cần gọi API.
export const JEWELRY = ['Nhẫn', 'Bông tai', 'Dây chuyền & mặt dây', 'Vòng tay', 'Bộ trang sức'];
export const INDUSTRIES = [
  'Đồ gia dụng nhà bếp', 'Đồ gia đình', 'Mỹ phẩm và chăm sóc da', 'Thời trang nam', 'Thời trang nữ',
  'Đồ chơi trẻ em', 'Thể thao và dã ngoại', 'Điện tử nhỏ', 'Văn phòng phẩm', 'Thú cưng',
];
export const CATALOG_CATEGORIES = [...JEWELRY, ...INDUSTRIES];
/** Hai nhóm hiển thị; số sản phẩm của nhóm luôn đếm từ dữ liệu #49, không viết cứng. */
export const CATEGORY_GROUPS = [
  { key: 'jewelry', label: 'Trang sức', items: JEWELRY },
  { key: 'industries', label: 'Ngành hàng khác', items: INDUSTRIES },
];
export const isIndustry = (category) => INDUSTRIES.includes(category);

/** Đếm số sản phẩm theo danh mục từ items của #49 gọi không lọc (#49 trả cả kho, phân trang ở Frontend). */
export function countByCategory(items) {
  const m = {};
  (items || []).forEach((i) => { m[i.category] = (m[i.category] || 0) + 1; });
  return m;
}
