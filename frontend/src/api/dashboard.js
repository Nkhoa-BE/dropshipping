// API dashboard (số # theo bảng mục A của Contract).
import { api } from './client';

export const dashboardApi = {
  overview: (range) => api.get('/api/dashboard/overview', { query: range }), // #34
  products: (range, sort) => api.get('/api/dashboard/products', { query: { ...range, sort } }), // #35
  alerts: (range) => api.get('/api/dashboard/alerts', { query: range }), // #36
};
