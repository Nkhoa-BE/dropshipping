// API tài khoản (số # theo bảng mục A của Contract). #59, #60 chỉ dành cho người bán; Admin gọi → 403 (V2.14, mục A.1.7).
import { api } from './client';

export const accountApi = {
  getProfile: () => api.get('/api/account/profile'), // #59
  // PUT thay toàn bộ 3 trường: trường không gửi thành null, nên luôn gửi đủ fullName, phone, shopName
  updateProfile: ({ fullName, phone, shopName }) => api.put('/api/account/profile', { fullName, phone, shopName }), // #60
};
