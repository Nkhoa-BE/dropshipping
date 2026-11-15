import { Link, useNavigate, useParams } from 'react-router-dom';
import { adminSupplierApi } from '../../api/admin';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import PageHeader from '../../components/PageHeader';
import SupplierForm from '../../components/SupplierForm';
import ErrorState from '../../components/ErrorState';
import { SkeletonDetail } from '../../components/Skeleton';
import { isCjSupplier } from '../../utils/supplier';

/**
 * /admin/suppliers/new (#55) và /admin/suppliers/:id/edit (#54 tải, #56 lưu).
 * Lưu xong chuyển sang trang chi tiết; Hủy quay lại trang trước đó trong khu quản trị (có hỏi nếu còn thay đổi).
 */
export default function AdminSupplierFormPage() {
  const { id } = useParams();
  const editing = !!id;
  const navigate = useNavigate();
  const toast = useToast();
  const current = useAsync(() => (editing ? adminSupplierApi.get(id) : Promise.resolve(null)), [id]);
  const s = current.data;

  const submit = async (body, { allowNext }) => {
    const saved = editing ? await adminSupplierApi.update(id, body) : await adminSupplierApi.create(body);
    toast(editing ? 'Đã lưu nhà cung cấp' : 'Đã thêm nhà cung cấp', 'success');
    allowNext();
    // Thay mục lịch sử của trang form: bấm Quay lại từ trang chi tiết không mở lại form vừa lưu
    navigate(`/admin/suppliers/${saved?.id ?? id}`, { replace: true });
  };
  const cancel = () => navigate(editing ? `/admin/suppliers/${id}` : '/admin/suppliers');

  const crumbs = (
    <nav className="crumbs" aria-label="Đường dẫn">
      <Link to="/admin/suppliers">Nhà cung cấp</Link><span aria-hidden="true">/</span>
      {editing && s && <><Link to={`/admin/suppliers/${id}`} className="clamp-1">{s.name}</Link><span aria-hidden="true">/</span></>}
      <span aria-current="page">{editing ? 'Sửa' : 'Thêm mới'}</span>
    </nav>
  );

  if (editing && current.loading && !s) return <div className="page sup-page">{crumbs}<SkeletonDetail /></div>;
  if (editing && current.error) {
    return (
      <div className="page sup-page">{crumbs}
        <ErrorState error={current.error} onRetry={current.reload}
          title={current.error.status === 404 ? 'Không tìm thấy nhà cung cấp' : 'Không tải được nhà cung cấp'} />
      </div>
    );
  }

  return (
    <div className="page sup-page">
      {crumbs}
      <PageHeader title={editing ? `Sửa ${s.name}` : 'Thêm nhà cung cấp'}
        description={editing
          ? (isCjSupplier(s) ? 'Nhà cung cấp của Kho sản phẩm: sửa được mọi thông tin trừ tên.' : 'Thay đổi áp dụng ngay cho người bán đang xem danh bạ.')
          : 'Chỉ cần tên doanh nghiệp và ít nhất một thông tin liên hệ; các thông tin khác bổ sung sau cũng được.'} />
      <SupplierForm initial={s} onSubmit={submit} onCancel={cancel} submitLabel={editing ? 'Lưu thay đổi' : 'Thêm nhà cung cấp'} />
    </div>
  );
}
