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
import { PROHIBITED_TEXT, STEP_DONE, flowState } from '../utils/productSteps';

/**
 * Lối tắt cho 3 công cụ AI: danh sách MỌI sản phẩm (#4). Sản phẩm đủ điều kiện (bước của công cụ đã mở khóa theo
 * utils/productSteps.js) bấm mở đúng bước; chưa đủ thì làm mờ, không chọn được, ghi "Cần xong bước: …" kèm liên kết
 * tới bước còn thiếu. Không tự chuyển trang. Sản phẩm dùng được đưa lên trước, sau đó theo thứ tự riêng của từng công cụ.
 */
const TOOLS = {
  research: {
    step: 'research', icon: 'search', title: 'Phân tích sản phẩm',
    text: 'Dùng được khi sản phẩm đã có nguồn hàng và giá vốn. Xếp theo điểm AI giảm dần.',
    sort: (a, b) => (b.overallScore ?? -1) - (a.overallScore ?? -1),
    meta: (p) => <ScoreBar p={p} />,
    action: (p) => (p.overallScore == null ? ['Phân tích', true] : ['Xem kết quả', false]),
  },
  content: {
    step: 'content', icon: 'pen', title: 'Nội dung AI',
    text: 'Dùng được khi sản phẩm đã có giá vốn và đã phân tích AI. Sản phẩm chưa có nội dung được đưa lên đầu.',
    sort: (a, b) => rankContent(a) - rankContent(b),
    meta: (p) => <ContentCell status={p.latestContentStatus} readyId={p.readyContentId} prefix />,
    action: (p) => (!STEP_DONE.content(p) ? ['Tạo nội dung', true] : ['Mở nội dung', false]),
  },
  compliance: {
    step: 'compliance', icon: 'shield', title: 'Kiểm tra tuân thủ',
    text: 'Dùng được khi sản phẩm đã có nội dung (các bước trước đã xong). Sản phẩm chưa có bản sẵn sàng được đưa lên đầu.',
    sort: (a, b) => (a.readyContentId ? 1 : 0) - (b.readyContentId ? 1 : 0),
    meta: (p) => <ContentCell status={p.latestContentStatus} readyId={p.readyContentId} prefix />,
    action: (p) => (p.readyContentId ? ['Xem kết quả', false] : ['Kiểm tra', true]),
  },
};
// Chưa có nội dung → có nội dung nhưng chưa có bản sẵn sàng → đã có bản sẵn sàng
function rankContent(p) { return !STEP_DONE.content(p) ? 0 : p.readyContentId ? 2 : 1; }
/** Bước của công cụ trong luồng sản phẩm: unlocked = dùng được; blockedBy = bước còn thiếu. */
const stepFor = (p, key) => flowState(p).steps.find((s) => s.key === key);

export default function ToolsPage() {
  const { tool } = useParams();
  const cfg = TOOLS[tool];
  const { data, loading, error, reload } = useAsync(() => productApi.list(), []);
  const [q, setQ] = useState('');
  const images = useCatalogImages((data || []).some((p) => p.referenceId));
  const items = useMemo(() => (cfg ? (data || []).filter((p) => matchQuery(p, q))
    .map((p) => ({ p, st: stepFor(p, cfg.step) }))
    .sort((a, b) => (b.st.unlocked - a.st.unlocked) || cfg.sort(a.p, b.p)) : []), [data, q, cfg]);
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
            {items.map(({ p, st }) => {
              const body = (
                <>
                  <ProductThumb product={p} images={images} size={44} />
                  <span className="grow tool-name"><strong>{p.name}</strong><span className="muted small block">{p.category || 'Chưa phân loại'}</span></span>
                  <span className="tool-meta">{cfg.meta(p)}</span>
                </>
              );
              if (!st.unlocked) {
                const b = st.blockedBy;
                const banned = b.checks.some((c) => c.danger);
                return (
                  <li key={p.id}>
                    <div className="card tool-row tool-locked">
                      {body}
                      <span className="tool-need">
                        <span className="tool-need-text"><Icon name="lock" size={14} />{banned ? PROHIBITED_TEXT : <>Cần xong bước: <strong>{b.label}</strong></>}</span>
                        <Link to={`/products/${p.id}/${b.key}`} aria-label={`${banned ? 'Xem' : 'Mở'} Bước ${b.no} – ${b.label} của ${p.name}`}>
                          {banned ? 'Xem phân tích' : `Mở Bước ${b.no}`}<Icon name="arrowRight" size={14} /></Link>
                      </span>
                    </div>
                  </li>
                );
              }
              const [label, primary] = cfg.action(p);
              return (
                <li key={p.id}>
                  <Link to={`/products/${p.id}/${cfg.step}`} className="card card-link tool-row">
                    {body}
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
