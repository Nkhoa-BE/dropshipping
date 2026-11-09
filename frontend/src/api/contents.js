// API contents (số # theo bảng mục A của Contract).
import { api } from './client';

const CONTENT_TIMEOUT_MS = 70000; // #19: AI Service tối đa 50s, Backend chờ 60s

export const contentApi = {
  generate: (productId) =>
    api.post(`/api/products/${productId}/contents`, { contentType: 'generate' }, { timeoutMs: CONTENT_TIMEOUT_MS }), // #19
  list: (productId) => api.get(`/api/products/${productId}/contents`), // #20
  update: (id, body) => api.put(`/api/contents/${id}`, body), // #21
  ready: (id) => api.post(`/api/contents/${id}/ready`), // #22
  archive: (id) => api.post(`/api/contents/${id}/archive`), // #23
  restore: (id) => api.post(`/api/contents/${id}/restore`), // #24
};
