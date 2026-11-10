// API kho sản phẩm tham khảo (Contract V2.5, A.12).
import { api } from './client';

export const catalogApi = {
  /** #49. query: { category, q, sort } (đều tùy chọn); sort = score | price | name. */
  list: (query) => api.get('/api/catalog', { query }),
  get: (id) => api.get(`/api/catalog/${id}`), // #50
  /** #51. price null → Backend dùng giá gợi ý CJ. Trả Product (cost = null, có referenceId). */
  adopt: (id, price) => api.post(`/api/catalog/${id}/adopt`, { price: price ?? null }),
};

/** 5 danh mục cố định của kho (F.8); dùng cho bộ lọc, không cần gọi API. */
export const CATALOG_CATEGORIES = ['Nhẫn', 'Bông tai', 'Dây chuyền & mặt dây', 'Vòng tay', 'Bộ trang sức'];
