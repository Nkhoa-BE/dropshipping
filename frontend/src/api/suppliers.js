// API suppliers (số # theo bảng mục A của Contract).
import { api } from './client';

export const supplierApi = {
  create: (body) => api.post('/api/suppliers', body), // #8
  list: () => api.get('/api/suppliers'), // #9 (kèm productCount)
  update: (id, body) => api.put(`/api/suppliers/${id}`, body), // #10
  remove: (id) => api.del(`/api/suppliers/${id}`), // #11
};
