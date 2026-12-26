import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminSupplierApi } from '../../api/admin';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import Button from '../../components/Button';
import Badge from '../../components/Badge';
import Icon from '../../components/Icon';
import SupplierProfile from '../../components/SupplierProfile';
import ErrorState from '../../components/ErrorState';
import { SkeletonDetail } from '../../components/Skeleton';
import { isCjSupplier } from '../../utils/supplier';
import SupplierStatusDialog from './SupplierStatusDialog';

/** /admin/suppliers/:id (#54): hồ sơ đầy đủ + Sửa, Ngừng/Kích hoạt (CJ Dropshipping không ngừng được). */
export default function AdminSupplierDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const { data: s, loading, error, reload, setData } = useAsync(() => adminSupplierApi.get(id), [id]);
  const [confirm, setConfirm] = useState(null);

  const crumbs = (
    <nav className="crumbs" aria-label="Đường dẫn">
      <Link to="/admin/suppliers">Nhà cung cấp</Link><span aria-hidden="true">/</span>
      <span aria-current="page" className="clamp-1">{s?.name || 'Chi tiết'}</span>
    </nav>
  );
  if (loading && !s) return <div className="page sup-page">{crumbs}<SkeletonDetail /></div>;
  if (error) {
    return (
      <div className="page sup-page">{crumbs}
        <ErrorState error={error} onRetry={reload} title={error.status === 404 ? 'Không tìm thấy nhà cung cấp' : 'Không tải được nhà cung cấp'} />
      </div>
    );
  }

  const cj = isCjSupplier(s);
  const actions = (
    <>
      <Link to={`/admin/suppliers/${s.id}/edit`} className="btn btn-primary"><Icon name="pen" size={16} />Sửa</Link>
      {cj ? <Badge tone="blue" title="Không ngừng được: Kho sản phẩm dùng nhà cung cấp này">Nhà cung cấp của Kho sản phẩm</Badge>
        : s.active
          ? <Button variant="secondary" className="text-red" onClick={() => setConfirm({ supplier: s, action: 'deactivate' })}><Icon name="ban" size={16} />Ngừng sử dụng</Button>
          : <Button variant="secondary" onClick={() => setConfirm({ supplier: s, action: 'activate' })}><Icon name="refresh" size={16} />Kích hoạt lại</Button>}
    </>
  );

  return (
    <div className="page sup-page">
      {crumbs}
      {!s.active && (
        <div className="alert alert-amber" role="status">
          <span className="row"><Icon name="info" size={18} />Nhà cung cấp đã ngừng sử dụng: người bán không chọn được khi gắn nguồn mới; {s.linkedProductCount || 0} nguồn hàng đã gắn vẫn giữ nguyên.</span>
        </div>
      )}
      <SupplierProfile supplier={s} admin actions={actions} />
      <SupplierStatusDialog confirm={confirm} onCancel={() => setConfirm(null)}
        onDone={(next, action) => { setData((old) => ({ ...old, ...next })); setConfirm(null); toast(action === 'deactivate' ? 'Đã ngừng sử dụng nhà cung cấp' : 'Đã kích hoạt lại nhà cung cấp', 'success'); }} />
    </div>
  );
}
