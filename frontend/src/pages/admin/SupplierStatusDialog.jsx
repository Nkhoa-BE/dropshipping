import ConfirmDialog from '../../components/ConfirmDialog';
import { adminSupplierApi } from '../../api/admin';

/**
 * Xác nhận ngừng sử dụng (#57) hoặc kích hoạt lại (#58) một nhà cung cấp. Dùng chung cho bảng và trang chi tiết.
 * confirm: { supplier, action: 'deactivate' | 'activate' } | null. Lỗi (vd 400 INVALID_STATE với CJ Dropshipping)
 * hiện ngay trong hộp. onDone(supplierMới, action) sau khi Backend trả SupplierDetail.
 */
export default function SupplierStatusDialog({ confirm, onCancel, onDone }) {
  const off = confirm?.action === 'deactivate';
  const name = confirm?.supplier.name;
  return (
    <ConfirmDialog open={!!confirm} danger={off}
      title={off ? 'Ngừng sử dụng nhà cung cấp?' : 'Kích hoạt lại nhà cung cấp?'}
      confirmLabel={off ? 'Ngừng sử dụng' : 'Kích hoạt lại'}
      message={off
        ? `Ngừng sử dụng “${name}”? Người bán không chọn được nhà cung cấp này nữa; các nguồn hàng đã gắn vẫn giữ nguyên. Bạn có thể kích hoạt lại bất cứ lúc nào.`
        : `Kích hoạt lại “${name}”? Người bán chọn lại được nhà cung cấp này khi gắn nguồn hàng.`}
      onCancel={onCancel}
      onConfirm={async () => {
        const { supplier, action } = confirm;
        const updated = await adminSupplierApi[action](supplier.id);
        onDone(updated || { ...supplier, active: action === 'activate' }, action);
      }} />
  );
}
