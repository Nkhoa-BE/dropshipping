import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { catalogApi } from '../api/catalog';
import { useAsync } from '../hooks/useAsync';
import CategoryThumb from '../components/CategoryThumb';
import AdoptDialog from '../components/AdoptDialog';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { AdoptAction, RateNote } from './CatalogPage';
import { formatInt, formatScore, formatVnd } from '../utils/format';

/** Chi tiết một món kho (UC35, #50): đủ thông tin để quyết định có chọn bán hay không. */
export default function CatalogDetailPage() {
  const { id } = useParams();
  const item = useAsync(() => catalogApi.get(id), [id]);
  const [adopting, setAdopting] = useState(null);

  if (item.loading && !item.data) return <LoadingState />;
  if (item.error) {
    if (item.error.status === 404) {
      return <EmptyState title="Không tìm thấy sản phẩm trong kho" text="Sản phẩm không tồn tại hoặc kho đã được nạp lại."
        action={<Link className="btn btn-primary" to="/catalog">Về kho sản phẩm</Link>} />;
    }
    return <ErrorState error={item.error} onRetry={item.reload} />;
  }

  const c = item.data;
  const gap = Number(c.suggestedPrice) - Number(c.sourceCost);
  return (
    <div className="page">
      <nav className="crumbs" aria-label="Đường dẫn"><Link to="/catalog">Kho sản phẩm</Link><span>/</span><span>{c.name}</span></nav>
      <header className="card product-head">
        <div className="ph-main row">
          <CategoryThumb category={c.category} name={c.name} size={56} />
          <div><h1>{c.name}</h1><p className="muted">{c.category} · Mã CJ {c.referenceId}</p></div>
        </div>
        <div className="ph-actions"><AdoptAction item={c} onAdopt={setAdopting} /></div>
        <dl className="ph-stats">
          <div><dt>Điểm AI tổng</dt><dd>{formatScore(c.overallScore)}</dd></div>
          <div><dt>Điểm cạnh tranh</dt><dd>{formatScore(c.competitivenessScore)}</dd></div>
          <div><dt>Hạng trong kho</dt><dd>#{c.catalogRank}</dd></div>
          <div><dt>Giá gợi ý CJ</dt><dd>{formatVnd(c.suggestedPrice)}</dd></div>
          <div><dt>Giá nguồn</dt><dd>{formatVnd(c.sourceCost)}</dd></div>
          <div><dt>Chênh lệch (theo giá gợi ý)</dt><dd className={gap > 0 ? 'text-green' : 'text-red'}>{formatVnd(gap)}</dd></div>
          <div><dt>Cửa hàng đang bán</dt><dd>{formatInt(c.listedNum)}</dd></div>
        </dl>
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
