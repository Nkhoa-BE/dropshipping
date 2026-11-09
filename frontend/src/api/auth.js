// API auth (số # theo bảng mục A của Contract).
import { api } from './client';

export const authApi = {
  register: (body) => api.post('/api/auth/register', body, { skipAuthHandling: true }), // #1
  login: (body) => api.post('/api/auth/login', body, { skipAuthHandling: true }), // #2
};
