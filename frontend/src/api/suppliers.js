// API suppliers phía người bán (số # theo bảng mục A của Contract V2.6).
// V2.6: người bán chỉ xem và chọn. #8/#10/#11 (thêm/sửa/xóa) đã bỏ (gọi sẽ nhận 405), quản trị viên quản lý ở api/admin.js.
import { api } from './client';

export const supplierApi = {
  list: () => api.get('/api/suppliers'), // #9: chỉ nhà cung cấp đang hoạt động, A–Z, kèm productCount
  get: (id) => api.get(`/api/suppliers/${id}`), // #52: SupplierDetail kèm productCount
};
