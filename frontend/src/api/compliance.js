// API compliance (số # theo bảng mục A của Contract).
import { api } from './client';

export const complianceApi = {
  check: (contentId) => api.post(`/api/contents/${contentId}/compliance-check`, undefined, { timeoutMs: 20000 }), // #25
  history: (contentId) => api.get(`/api/contents/${contentId}/compliance-checks`), // #26
};
