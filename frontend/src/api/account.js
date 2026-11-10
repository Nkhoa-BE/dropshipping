// API tài khoản (V2.4 dòng 20).
import { api } from './client';

export const accountApi = {
  remove: (password) => api.del('/api/account', { body: { password } }), // #48
};
