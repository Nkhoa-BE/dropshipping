// API auth (số # theo bảng mục A của Contract).
import { api } from './client';

const PUBLIC = { skipAuthHandling: true }; // 401/403 ở đây là kết quả bình thường, hiện tại chỗ

export const authApi = {
  register: (body) => api.post('/api/auth/register', body, PUBLIC), // #1
  login: (body) => api.post('/api/auth/login', body, PUBLIC), // #2
  features: () => api.get('/api/auth/features', PUBLIC), // #44 (V2.4 dòng 18)
  forgotPassword: (email) => api.post('/api/auth/forgot-password', { email }, PUBLIC), // #45 (dòng 19)
  resetPassword: (token, newPassword) => api.post('/api/auth/reset-password', { token, newPassword }, PUBLIC), // #46
  google: (idToken) => api.post('/api/auth/google', { idToken }, PUBLIC), // #47 (dòng 21)
};
