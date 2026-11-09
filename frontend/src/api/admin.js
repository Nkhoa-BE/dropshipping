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
