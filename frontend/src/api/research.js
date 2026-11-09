// API research (số # theo bảng mục A của Contract).
import { api } from './client';

const RESEARCH_TIMEOUT_MS = 25000; // #17: Backend chờ AI 15s

export const researchApi = {
  analyze: (productId) => api.post(`/api/products/${productId}/analyze`, undefined, { timeoutMs: RESEARCH_TIMEOUT_MS }), // #17
  get: (productId) => api.get(`/api/products/${productId}/analysis`), // #18
};
