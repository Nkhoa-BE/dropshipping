// API compliance (số # theo bảng mục A của Contract).
import { api } from './client';

export const complianceApi = {
  check: (contentId) => api.post(`/api/contents/${contentId}/compliance-check`, undefined, { timeoutMs: 20000 }), // #25
  history: (contentId) => api.get(`/api/contents/${contentId}/compliance-checks`), // #26
  // #61 (V2.13) Gợi ý sửa: Backend chờ AI Service tới 60 giây nên phía trình duyệt chờ 75 giây (mục E). Không lưu ComplianceCheck.
  suggestFixes: (contentId) => api.post(`/api/contents/${contentId}/compliance-suggestions`, undefined, { timeoutMs: 75000 }),
};
