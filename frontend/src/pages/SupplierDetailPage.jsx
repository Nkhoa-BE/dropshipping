import { Link, useParams } from 'react-router-dom';
import { supplierApi } from '../api/suppliers';
import { useAsync } from '../hooks/useAsync';
import SupplierProfile from '../components/SupplierProfile';
import ErrorState from '../components/ErrorState';
import Icon from '../components/Icon';
import { SkeletonDetail } from '../components/Skeleton';

/** /suppliers/:id (#52): người bán chỉ xem hồ sơ nhà cung cấp và số sản phẩm của mình đang gắn. */
export default function SupplierDetailPage() {
  const { id } = useParams();
  const { data: s, loading, error, reload } = useAsync(() => supplierApi.get(id), [id]);

  const crumbs = (
    <nav className="crumbs" aria-label="Đường dẫn">
      <Link to="/suppliers">Danh bạ nhà cung cấp</Link><span aria-hidden="true">/</span>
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

  return (
    <div className="page sup-page">
      {crumbs}
      {!s.active && (
        <div className="alert alert-amber" role="status">
          <span className="row"><Icon name="info" size={18} />Nhà cung cấp này đã ngừng hợp tác: không gắn được nguồn hàng mới; các nguồn bạn đã gắn vẫn sửa giá, gỡ và áp giá vốn được.</span>
        </div>
      )}
      <SupplierProfile supplier={s} />
      <p className="muted small">Thông tin nhà cung cấp do quản trị viên quản lý. Gắn nhà cung cấp cho sản phẩm ở bước <strong>Nguồn hàng</strong> trong trang chi tiết sản phẩm.</p>
    </div>
  );
}
