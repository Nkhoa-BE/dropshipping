// API productSources (số # theo bảng mục A của Contract).
import { api } from './client';

export const sourceApi = {
  add: (productId, body) => api.post(`/api/products/${productId}/suppliers`, body), // #12
  list: (productId) => api.get(`/api/products/${productId}/suppliers`), // #13
  update: (id, body) => api.put(`/api/product-suppliers/${id}`, body), // #14
  remove: (id) => api.del(`/api/product-suppliers/${id}`), // #15
  applyCost: (id) => api.post(`/api/product-suppliers/${id}/apply-cost`), // #16
};
