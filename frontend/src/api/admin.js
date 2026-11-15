// API admin (số # theo bảng mục A của Contract).
import { api } from './client';

export const adminApi = {
  users: () => api.get('/api/admin/users'), // #37
  lock: (id) => api.patch(`/api/admin/users/${id}/lock`), // #38
  unlock: (id) => api.patch(`/api/admin/users/${id}/unlock`), // #39
  rules: () => api.get('/api/admin/compliance-rules'), // #40
  createRule: (body) => api.post('/api/admin/compliance-rules', body), // #41
  updateRule: (id, body) => api.put(`/api/admin/compliance-rules/${id}`, body), // #42
  stats: (range) => api.get('/api/admin/stats', { query: range }), // #43
};

/**
 * Nhà cung cấp (V2.6, rút gọn ở V2.7). Quản trị viên gọi /api/suppliers sẽ nhận 403, nên khu quản trị CHỈ dùng các API này.
 * list({ active: 'true' | 'false' | '', q }): q tìm theo tên, mới nhất trước, kèm linkedProductCount.
 * create/update gửi đúng 17 trường của V2.7 (SupplierForm lo phần dựng body).
 * deactivate/activate gọi lặp lại vẫn 200.
 */
export const adminSupplierApi = {
  list: (query = {}) => api.get('/api/admin/suppliers', { query }), // #53
  get: (id) => api.get(`/api/admin/suppliers/${id}`), // #54
  create: (body) => api.post('/api/admin/suppliers', body), // #55 → 201
  update: (id, body) => api.put(`/api/admin/suppliers/${id}`, body), // #56
  deactivate: (id) => api.patch(`/api/admin/suppliers/${id}/deactivate`), // #57
  activate: (id) => api.patch(`/api/admin/suppliers/${id}/activate`), // #58
};
