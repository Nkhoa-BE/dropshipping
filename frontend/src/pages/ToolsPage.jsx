import { useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { productApi } from '../api/products';
import Icon from '../components/Icon';
import { useAsync } from '../hooks/useAsync';
import PageHeader from '../components/PageHeader';
import { SkeletonPanels } from '../components/Skeleton';
import { useCatalogImages } from '../hooks/useCatalogImages';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import ProductThumb from '../components/ProductThumb';
import ScoreBar from '../components/ScoreBar';
import { ContentCell, matchQuery } from './ProductsPage';

/**
 * Lối tắt cho 3 công cụ AI: danh sách sản phẩm (#4), bấm mở đúng tab chi tiết.
 * Nút đổi theo trạng thái để người bán biết việc tiếp theo; thứ tự đưa sản phẩm cần xử lý lên trước.
 */
const TOOLS = {
  research: {
    tab: 'research', icon: 'search', title: 'Phân tích sản phẩm',
    text: 'Xếp theo điểm AI giảm dần; sản phẩm chưa phân tích ở cuối danh sách.',
    sort: (a, b) => (b.overallScore ?? -1) - (a.overallScore ?? -1),
    meta: (p) => <ScoreBar p={p} />,
    action: (p) => (p.overallScore == null ? ['Phân tích', true] : ['Xem kết quả', false]),
  },
  content: {
    tab: 'content', icon: 'pen', title: 'Nội dung AI',
    text: 'Sản phẩm chưa có nội dung hoặc chưa có bản sẵn sàng được đưa lên đầu.',
    sort: (a, b) => rankContent(a) - rankContent(b),
    meta: (p) => <ContentCell status={p.latestContentStatus} readyId={p.readyContentId} prefix />,
    action: (p) => (!p.latestContentStatus ? ['Tạo nội dung', true] : ['Mở nội dung', false]),
  },
  compliance: {
    tab: 'compliance', icon: 'shield', title: 'Kiểm tra tuân thủ',
    text: 'Chỉ kiểm tra được sản phẩm đã có nội dung; sản phẩm chưa có nội dung ở cuối danh sách.',
    sort: (a, b) => (a.latestContentStatus ? 0 : 1) - (b.latestContentStatus ? 0 : 1),
    meta: (p) => <ContentCell status={p.latestContentStatus} readyId={p.readyContentId} prefix />,
    action: (p) => (p.latestContentStatus ? ['Kiểm tra', true] : ['Tạo nội dung trước', false]),
    tabFor: (p) => (p.latestContentStatus ? 'compliance' : 'content'),
  },
};
// Chưa có nội dung → có nội dung nhưng chưa có bản sẵn sàng → đã có bản sẵn sàng
function rankContent(p) { return !p.latestContentStatus ? 0 : p.readyContentId ? 2 : 1; }

export default function ToolsPage() {
  const { tool } = useParams();
  const cfg = TOOLS[tool];
  const { data, loading, error, reload } = useAsync(() => productApi.list(), []);
  const [q, setQ] = useState('');
  const images = useCatalogImages((data || []).some((p) => p.referenceId));
  const items = useMemo(() => (cfg ? (data || []).filter((p) => matchQuery(p, q)).sort(cfg.sort) : []), [data, q, cfg]);
  if (!cfg) return <Navigate to="/tools/research" replace />;

  return (
    <div className="page">
      <PageHeader title={cfg.title} description={cfg.text}
        actions={<label className="inline-select">Lọc<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tên sản phẩm" /></label>} />
      <p className="ai-note"><Icon name="info" size={16} />AI chỉ gợi ý để bạn tham khảo; quyết định cuối cùng là của bạn.</p>
      {loading && !data ? <SkeletonPanels count={4} className="tool-list" /> : error ? <ErrorState error={error} onRetry={reload} /> :
        !data.length ? <EmptyState art="box" title="Chưa có sản phẩm" text="Thêm sản phẩm hoặc chọn từ kho để dùng công cụ AI."
          action={<Link className="btn btn-primary" to="/catalog">Chọn từ kho</Link>}
          secondaryAction={<Link className="btn btn-secondary" to="/products?new=1">Tự thêm sản phẩm</Link>} /> :
        !items.length ? <EmptyState art="search" title="Không có sản phẩm phù hợp" action={<button type="button" className="btn btn-secondary" onClick={() => setQ('')}>Xóa bộ lọc</button>} /> : (
          <ul className="tool-list">
            {items.map((p) => {
              const [label, primary] = cfg.action(p);
              return (
                <li key={p.id}>
                  <Link to={`/products/${p.id}/${cfg.tabFor ? cfg.tabFor(p) : cfg.tab}`} className="card card-link tool-row">
                    <ProductThumb product={p} images={images} size={44} />
                    <span className="grow"><strong>{p.name}</strong><span className="muted small block">{p.category || 'Chưa phân loại'}</span></span>
                    <span className="tool-meta">{cfg.meta(p)}</span>
                    <span className={`btn ${primary ? 'btn-primary' : 'btn-secondary'}`}>{label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
    </div>
  );
}
