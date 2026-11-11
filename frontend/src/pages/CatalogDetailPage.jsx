import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { catalogApi } from '../api/catalog';
import { useAsync } from '../hooks/useAsync';
import ProductVisual from '../components/ProductVisual';
import AdoptDialog from '../components/AdoptDialog';
import { SkeletonDetail } from '../components/Skeleton';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { AdoptAction, RateNote } from './CatalogPage';
import { formatInt, formatScore, formatVnd } from '../utils/format';

/** Chi tiết một món kho (UC35, #50): đủ thông tin để quyết định có chọn bán hay không. */
export default function CatalogDetailPage() {
  const { id } = useParams();
  const item = useAsync(() => catalogApi.get(id), [id]);
  const [adopting, setAdopting] = useState(null);

  if (item.loading && !item.data) return <SkeletonDetail />;
  if (item.error) {
    if (item.error.status === 404) {
      return <EmptyState art="store" title="Không tìm thấy sản phẩm trong kho" text="Sản phẩm không tồn tại hoặc kho đã được nạp lại."
        action={<Link className="btn btn-primary" to="/catalog">Về kho sản phẩm</Link>} />;
    }
    return <ErrorState error={item.error} onRetry={item.reload} />;
  }

  const c = item.data;
  const gap = Number(c.suggestedPrice) - Number(c.sourceCost);
  return (
    <div className="page">
      <nav className="crumbs" aria-label="Đường dẫn"><Link to="/catalog">Kho sản phẩm</Link><span>/</span><span>{c.name}</span></nav>
      <header className="card cd-head">
        <div className="cd-media"><ProductVisual imageUrl={c.imageUrl} category={c.category} name={c.name} seed={c.id} /></div>
        <div className="cd-info">
          <p className="muted small">{c.category} · Mã CJ {c.referenceId}</p>
          <h1 className="cd-name">{c.name}</h1>
          <div className="cd-price">
            <span><span className="muted small">Giá nhập (nguồn CJ)</span><strong>{formatVnd(c.sourceCost)}</strong></span>
            <span><span className="muted small">Giá bán lẻ CJ gợi ý</span><strong className="cd-sub">{formatVnd(c.suggestedPrice)}</strong></span>
          </div>
          <dl className="cd-stats">
            <div><dt>Điểm AI tổng</dt><dd>{formatScore(c.overallScore)}</dd></div>
            <div><dt>Điểm cạnh tranh</dt><dd>{formatScore(c.competitivenessScore)}</dd></div>
            <div><dt>Hạng trong kho</dt><dd>#{c.catalogRank}</dd></div>
            <div><dt>Chênh lệch theo giá gợi ý</dt><dd className={gap > 0 ? 'text-green' : 'text-red'}>{formatVnd(gap)}</dd></div>
            <div><dt>Cửa hàng đang bán</dt><dd>{formatInt(c.listedNum)}</dd></div>
          </dl>
          <div className="cd-actions"><AdoptAction item={c} onAdopt={setAdopting} /></div>
        </div>
      </header>

      <section className="card" aria-labelledby="desc">
        <h2 id="desc" className="card-title">Mô tả gốc từ CJ</h2>
        {c.description ? <p className="pre">{c.description}</p> : <p className="muted">CJ không cung cấp mô tả.</p>}
        <p className="muted small">Sau khi chọn bán, bạn có thể sửa tên, mô tả sang tiếng Việt và dùng “Nội dung AI” để viết mô tả bán hàng.</p>
      </section>

      <RateNote data={c} />
      <AdoptDialog item={adopting} onClose={() => setAdopting(null)} onAlreadyAdopted={item.reload} />
    </div>
  );
}
