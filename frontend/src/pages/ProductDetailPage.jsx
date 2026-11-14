import { Suspense, lazy, useState } from 'react';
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
import Icon from '../components/Icon';
import { usePopover } from '../hooks/usePopover';
import { DASH, formatScore, formatVnd } from '../utils/format';
import { SkeletonPanels } from '../components/Skeleton';

// Mỗi tab là một gói riêng, chỉ tải khi mở tab
const ResearchTab = lazy(() => import('./product/ResearchTab'));
const SourcesTab = lazy(() => import('./product/SourcesTab'));
const ContentTab = lazy(() => import('./product/ContentTab'));
const ComplianceTab = lazy(() => import('./product/ComplianceTab'));
const FinanceTab = lazy(() => import('./product/FinanceTab'));

export const TABS = [
  { key: 'research', label: 'Phân tích AI', Comp: ResearchTab },
  { key: 'sources', label: 'Nguồn hàng', Comp: SourcesTab },
  { key: 'content', label: 'Nội dung', Comp: ContentTab },
  { key: 'compliance', label: 'Tuân thủ', Comp: ComplianceTab },
  { key: 'finance', label: 'Tài chính', Comp: FinanceTab },
];

/** Menu "…" cho thao tác ít dùng và khó hoàn tác (Xóa), tách khỏi nút Sửa để khó bấm nhầm. */
function MoreMenu({ onDelete }) {
  const { open, setOpen, toggle, ref } = usePopover();
  return (
    <div className="pop-wrap" ref={ref}>
      <button type="button" className="icon-btn more-btn" aria-label="Thao tác khác" aria-expanded={open} aria-controls="more-menu" onClick={toggle}><Icon name="more" /></button>
      {open && (
        <div className="pop more-menu" id="more-menu">
          <button type="button" className="more-item" onClick={() => { setOpen(false); onDelete(); }}><Icon name="trash" size={16} />Xóa sản phẩm</button>
        </div>
      )}
    </div>
  );
}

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
      <nav className="crumbs" aria-label="Đường dẫn"><Link to="/products">Sản phẩm</Link><span>/</span><span aria-current="page">{p.name}</span></nav>
      <header className="card product-head">
        <div className="ph-main row">
          <ProductThumb product={p} images={images} size={64} />
          <div><h1>{p.name}</h1><p className="muted row">{p.category || 'Chưa phân loại'}<CjBadge referenceId={p.referenceId} /></p></div>
        </div>
        <div className="ph-actions">
          <Button variant="secondary" onClick={() => setEditing(true)}><Icon name="pen" size={16} />Sửa</Button>
          <MoreMenu onDelete={() => setDeleting(true)} />
        </div>
        <dl className="ph-stats">
          <div><dt>Giá bán</dt><dd>{formatVnd(p.price)}</dd></div>
          <div><dt>Giá vốn</dt><dd>{p.cost == null ? <span className="muted">Chưa chọn</span> : formatVnd(p.cost)}</dd></div>
          <div><dt>Chênh lệch giá</dt><dd className={tone(gap)}>{gap == null ? DASH : formatVnd(gap)}</dd></div>
          <div><dt>Điểm AI</dt><dd>{p.overallScore == null ? <span className="muted">Chưa phân tích</span> : formatScore(p.overallScore)}</dd></div>
        </dl>
        <div className="ph-steps">
          <ProgressSteps steps={productSteps(p, eff.data || { totalRevenue: 0 })} basePath={`/products/${id}`} />
        </div>
      </header>

      <nav className="tabs" aria-label="Chức năng sản phẩm">
        {TABS.map((t) => (
          <NavLink key={t.key} to={`/products/${id}/${t.key}`} aria-current={t.key === tab ? 'page' : undefined}
            className={({ isActive }) => `tab ${isActive ? 'tab-on' : ''}`}>{t.label}</NavLink>
        ))}
      </nav>

      <section aria-label={current.label}>
        <Suspense fallback={<SkeletonPanels count={3} className="grid-3" />}>
          <Comp key={`${id}-${tab}`} product={p} productId={Number(id)} onChanged={refresh} />
        </Suspense>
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
