import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supplierApi } from '../api/suppliers';
import { useAsync } from '../hooks/useAsync';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import SupplierForm from '../components/SupplierForm';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Icon from '../components/Icon';
import PageHeader from '../components/PageHeader';
import { SkeletonPanels } from '../components/Skeleton';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';

const match = (s, q) => !q || [s.name, s.phone, s.email, s.address, s.link].some((v) => v && v.toLowerCase().includes(q.toLowerCase()));

export default function SuppliersPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const { data, loading, error, reload } = useAsync(() => supplierApi.list(), []);
  const [editing, setEditing] = useState(null); // null: đóng; {}: thêm; supplier: sửa
  const [deleting, setDeleting] = useState(null);
  const items = useMemo(() => (data || []).filter((s) => match(s, q)), [data, q]);

  const submit = async (body) => {
    if (editing.id) await supplierApi.update(editing.id, body);
    else await supplierApi.create(body);
    toast(editing.id ? 'Đã lưu nhà cung cấp' : 'Đã thêm nhà cung cấp', 'success');
    setEditing(null);
    reload();
  };

  return (
    <div className="page">
      <PageHeader title="Nhà cung cấp"
        description={`${data ? `${data.length} nhà cung cấp · ` : ''}Danh bạ nguồn hàng: gắn vào sản phẩm để so giá và chọn giá vốn.`}
        actions={<Button onClick={() => setEditing({})}><Icon name="plus" size={16} />Thêm nhà cung cấp</Button>} />
      {q && (
        <div className="toolbar"><span className="filter-chip">Tìm: “{q}”<button type="button" aria-label="Bỏ lọc" onClick={() => setParams({}, { replace: true })}><Icon name="close" size={12} /></button></span></div>
      )}
      {loading && !data ? <SkeletonPanels count={6} /> : error ? <ErrorState error={error} onRetry={reload} /> :
        !data.length ? <EmptyState art="list" title="Chưa có nhà cung cấp" text="Thêm nhà cung cấp để gắn nguồn hàng và chọn giá vốn."
          action={<Button onClick={() => setEditing({})}>Thêm nhà cung cấp</Button>} /> :
        !items.length ? <EmptyState art="search" title="Không có nhà cung cấp phù hợp" text="Thử từ khóa khác."
          action={<Button variant="secondary" onClick={() => setParams({}, { replace: true })}>Xóa tìm kiếm</Button>} /> : (
          <ul className="grid-cards">
            {items.map((s) => (
              <li key={s.id} className="card supplier-card">
                <div className="row-between">
                  <span className="row sup-name"><span className="sup-avatar" aria-hidden="true">{s.name.trim()[0]?.toUpperCase()}</span>
                    <h2 className="card-title">{s.name}</h2></span>
                  {s.productCount ? <Badge tone="blue">{s.productCount} sản phẩm</Badge> : <Badge tone="gray">Chưa gắn sản phẩm</Badge>}
                </div>
                <dl className="contact">
                  {s.phone && <div><dt>Điện thoại</dt><dd>{s.phone}</dd></div>}
                  {s.email && <div><dt>Email</dt><dd>{s.email}</dd></div>}
                  {s.link && <div><dt>Link</dt><dd><a href={s.link} target="_blank" rel="noopener noreferrer">{s.link}</a></dd></div>}
                  {s.address && <div><dt>Địa chỉ</dt><dd>{s.address}</dd></div>}
                </dl>
                <div className="row">
                  <Button variant="secondary" onClick={() => setEditing(s)}>Sửa</Button>
                  <Button variant="ghost" className="text-red" onClick={() => setDeleting(s)}>Xóa</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      <Modal open={!!editing} variant="drawer" title={editing?.id ? 'Sửa nhà cung cấp' : 'Thêm nhà cung cấp'} onClose={() => setEditing(null)}>
        <SupplierForm initial={editing?.id ? editing : null} onSubmit={submit} onCancel={() => setEditing(null)} />
      </Modal>
      <ConfirmDialog open={!!deleting} title="Xóa nhà cung cấp?" confirmLabel="Xóa"
        message={`Xóa “${deleting?.name}”? Các liên kết nguồn sẽ bị gỡ, giá vốn đã chọn giữ nguyên.`}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => { await supplierApi.remove(deleting.id); setDeleting(null); toast('Đã xóa nhà cung cấp', 'success'); reload(); }} />
    </div>
  );
}
