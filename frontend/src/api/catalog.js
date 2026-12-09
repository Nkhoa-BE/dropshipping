// API kho sản phẩm tham khảo (Contract V2.5, A.12; V2.12: 15 danh mục).
import { api } from './client';

export const catalogApi = {
  /** #49. query: { category, q, sort } (đều tùy chọn); sort = score | price | name. */
  list: (query) => api.get('/api/catalog', { query }),
  get: (id) => api.get(`/api/catalog/${id}`), // #50
  /** #51. price null → Backend dùng giá gợi ý CJ. Trả Product (cost = null, có referenceId). */
  adopt: (id, price) => api.post(`/api/catalog/${id}/adopt`, { price: price ?? null }),
};

// Danh mục (15 tên) khai báo ở api/categories.js, nhóm hiển thị ở utils/categoryGroups.js (không gọi API nên test được bằng node --test); xuất lại ở đây.
export { JEWELRY, INDUSTRIES, CATALOG_CATEGORIES, isIndustry, countByCategory } from './categories.js';
