import { useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { productApi } from '../api/products';
import { useAsync } from '../hooks/useAsync';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import CategoryThumb from '../components/CategoryThumb';
import { ContentCell, ScoreCell, matchQuery } from './ProductsPage';

const TOOLS = {
  research: { tab: 'research', icon: 'search', title: 'Phân tích sản phẩm', text: 'Chọn sản phẩm để phân tích độ cạnh tranh bằng AI.', action: 'Phân tích' },
  content: { tab: 'content', icon: 'pen', title: 'Nội dung AI', text: 'Chọn sản phẩm để tạo và quản lý nội dung bán hàng.', action: 'Mở nội dung' },
  compliance: { tab: 'compliance', icon: 'shield', title: 'Kiểm tra tuân thủ', text: 'Chọn sản phẩm có nội dung để kiểm tra theo quy định quảng cáo.', action: 'Kiểm tra' },
};

/** Lối tắt cho 3 công cụ AI: danh sách sản phẩm (#4), bấm vào mở đúng tab chi tiết. */
export default function ToolsPage() {
  const { tool } = useParams();
  const cfg = TOOLS[tool];
  const { data, loading, error, reload } = useAsync(() => productApi.list(), []);
  const [q, setQ] = useState('');
  const items = useMemo(() => (data || []).filter((p) => matchQuery(p, q)), [data, q]);
  if (!cfg) return <Navigate to="/tools/research" replace />;

  return (
    <div className="page">
      <header className="page-head">
        <div><h1>{cfg.title}</h1><p className="muted">{cfg.text}</p></div>
        <label className="inline-select">Lọc<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tên sản phẩm" /></label>
      </header>
      {loading && !data ? <LoadingState /> : error ? <ErrorState error={error} onRetry={reload} /> :
        !data.length ? <EmptyState icon={cfg.icon} title="Chưa có sản phẩm" action={<Link className="btn btn-primary" to="/products?new=1">Thêm sản phẩm</Link>} /> : (
          <ul className="tool-list">
            {items.map((p) => (
              <li key={p.id}>
                <Link to={`/products/${p.id}/${cfg.tab}`} className="card tool-row">
                  <CategoryThumb category={p.category} name={p.name} size={40} />
                  <span className="grow"><strong>{p.name}</strong><span className="muted small block">{p.category || 'Chưa phân loại'}</span></span>
                  <span className="tool-meta">{tool === 'research' ? <ScoreCell p={p} /> : <ContentCell status={p.latestContentStatus} />}</span>
                  <span className="btn btn-secondary">{cfg.action}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
