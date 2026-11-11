import { useState } from 'react';
import { Link, NavLink, Navigate, useNavigate, useParams } from 'react-router-dom';
import { productApi } from '../api/products';
import { financeApi } from '../api/finance';
import { useAsync } from '../hooks/useAsync';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import ProductForm from '../components/ProductForm';
import Button from '../components/Button';
import ProductThumb from '../components/ProductThumb';
import { SkeletonDetail } from '../components/Skeleton';
import { useCatalogImages } from '../hooks/useCatalogImages';
import CjBadge from '../components/CjBadge';
import ProgressSteps, { productSteps } from '../components/ProgressSteps';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { ContentCell } from './ProductsPage';
import { DASH, formatScore, formatVnd } from '../utils/format';
import ResearchTab from './product/ResearchTab';
import SourcesTab from './product/SourcesTab';
import ContentTab from './product/ContentTab';
import ComplianceTab from './product/ComplianceTab';
import FinanceTab from './product/FinanceTab';

export const TABS = [
  { key: 'research', label: 'Phân tích AI', Comp: ResearchTab },
  { key: 'sources', label: 'Nguồn hàng', Comp: SourcesTab },
  { key: 'content', label: 'Nội dung', Comp: ContentTab },
  { key: 'compliance', label: 'Tuân thủ', Comp: ComplianceTab },
  { key: 'finance', label: 'Tài chính', Comp: FinanceTab },
];

const tone = (v) => (v == null ? '' : Number(v) < 0 ? 'text-red' : Number(v) > 0 ? 'text-green' : '');

export default function ProductDetailPage() {
  const { id, tab } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const product = useAsync(() => productApi.get(id), [id]);
  const eff = useAsync(() => financeApi.effectiveness(id), [id]);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const images = useCatalogImages(!!product.data?.referenceId);

  const current = TABS.find((t) => t.key === tab);
  if (!current) return <Navigate to={`/products/${id}/research`} replace />;

  if (product.loading && !product.data) return <SkeletonDetail />;
  if (product.error) {
    if (product.error.status === 404) {
      return <EmptyState art="search" title="Không tìm thấy sản phẩm" text="Sản phẩm không tồn tại hoặc không thuộc tài khoản của bạn."
        action={<Link className="btn btn-primary" to="/products">Về danh sách</Link>} />;
    }
    return <ErrorState error={product.error} onRetry={product.reload} />;
  }

  const p = product.data;
  const gap = p.cost == null ? null : Number(p.price) - Number(p.cost);
  // Tab con gọi lại khi dữ liệu tóm tắt thay đổi (giá vốn, điểm, trạng thái nội dung, lợi nhuận)
  const refresh = () => { product.reload(); eff.reload(); };

  const save = async (body) => {
    await productApi.update(id, body);
    toast('Đã lưu sản phẩm', 'success');
    setEditing(false);
    product.reload();
  };
  const remove = async () => {
    await productApi.remove(id); // 409 → ConfirmDialog hiện message của Backend
    toast('Đã xóa sản phẩm', 'success');
    navigate('/products', { replace: true });
  };

  const Comp = current.Comp;
  return (
    <div className="page">
      <nav className="crumbs" aria-label="Đường dẫn"><Link to="/products">Sản phẩm</Link><span>/</span><span>{p.name}</span></nav>
      <header className="card product-head">
        <div className="ph-main row">
          <ProductThumb product={p} images={images} size={64} />
          <div><h1>{p.name}</h1><p className="muted row">{p.category || 'Chưa phân loại'}<CjBadge referenceId={p.referenceId} /></p></div>
        </div>
        <div className="ph-actions">
          <Button variant="secondary" onClick={() => setEditing(true)}>Sửa</Button>
          <Button variant="ghost" className="text-red" onClick={() => setDeleting(true)}>Xóa</Button>
        </div>
        <dl className="ph-stats">
          <div><dt>Giá bán</dt><dd>{formatVnd(p.price)}</dd></div>
          <div><dt>Giá vốn</dt><dd>{p.cost == null ? <span className="muted">Chưa chọn</span> : formatVnd(p.cost)}</dd></div>
          <div><dt>Chênh lệch giá</dt><dd className={tone(gap)}>{gap == null ? DASH : formatVnd(gap)}</dd></div>
          <div><dt>Điểm AI</dt><dd>{p.overallScore == null ? <span className="muted">Chưa phân tích</span> : formatScore(p.overallScore)}</dd></div>
          <div><dt>Thứ hạng</dt><dd>{p.rank == null ? DASH : `${p.rank}/${p.analyzedCount}`}</dd></div>
          <div><dt>Bản sẵn sàng</dt><dd>{p.readyContentId
            ? <Link to={`/products/${id}/content?content=${p.readyContentId}`}>#{p.readyContentId}</Link>
            : <ContentCell status={p.latestContentStatus} />}</dd></div>
          <div><dt>Lợi nhuận</dt><dd className={tone(eff.data?.profit)}>{eff.data ? formatVnd(eff.data.profit) : DASH}</dd></div>
        </dl>
        <div className="ph-steps">
          <ProgressSteps steps={productSteps(p, eff.data || { totalRevenue: 0 })} />
        </div>
      </header>

      <div className="tabs" role="tablist" aria-label="Chức năng sản phẩm">
        {TABS.map((t) => (
          <NavLink key={t.key} to={`/products/${id}/${t.key}`} role="tab" aria-selected={t.key === tab}
            className={({ isActive }) => `tab ${isActive ? 'tab-on' : ''}`}>{t.label}</NavLink>
        ))}
      </div>

      <section role="tabpanel" aria-label={current.label}>
        <Comp key={`${id}-${tab}`} product={p} productId={Number(id)} onChanged={refresh} />
      </section>

      <Modal open={editing} variant="drawer" title="Sửa sản phẩm" onClose={() => setEditing(false)}>
        <ProductForm initial={p} onSubmit={save} onCancel={() => setEditing(false)} />
      </Modal>
      <ConfirmDialog open={deleting} title="Xóa sản phẩm?" confirmLabel="Xóa"
        message={`Xóa “${p.name}”? Thao tác này không hoàn tác được.`}
        onConfirm={remove} onCancel={() => setDeleting(false)} />
    </div>
  );
}
