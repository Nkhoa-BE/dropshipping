// API products (số # theo bảng mục A của Contract).
import { api } from './client';

export const productApi = {
  create: (body) => api.post('/api/products', body), // #3
  list: () => api.get('/api/products'), // #4 (kèm 5 trường tóm tắt)
  get: (id) => api.get(`/api/products/${id}`), // #5
  update: (id, body) => api.put(`/api/products/${id}`, body), // #6
  remove: (id) => api.del(`/api/products/${id}`), // #7
};
