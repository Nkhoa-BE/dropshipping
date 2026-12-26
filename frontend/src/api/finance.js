// API finance (số # theo bảng mục A của Contract).
import { api } from './client';

export const financeApi = {
  addCost: (productId, body) => api.post(`/api/products/${productId}/costs`, body), // #27
  costs: (productId) => api.get(`/api/products/${productId}/costs`), // #28
  removeCost: (id) => api.del(`/api/costs/${id}`), // #29
  addRevenue: (productId, body) => api.post(`/api/products/${productId}/revenues`, body), // #30
  revenues: (productId) => api.get(`/api/products/${productId}/revenues`), // #31
  removeRevenue: (id) => api.del(`/api/revenues/${id}`), // #32
  effectiveness: (productId) => api.get(`/api/products/${productId}/effectiveness`), // #33
};
