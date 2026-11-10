import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { catalogApi, CATALOG_CATEGORIES } from '../api/catalog';
import { useAsync } from '../hooks/useAsync';
import Button from '../components/Button';
import CategoryThumb from '../components/CategoryThumb';
import AdoptDialog from '../components/AdoptDialog';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { formatDate, formatInt, formatScore, formatVnd } from '../utils/format';

const SORTS = [
  { key: 'score', label: 'Điểm AI cao nhất' },
  { key: 'price', label: 'Giá gợi ý thấp nhất' },
  { key: 'name', label: 'Tên A–Z' },
];

/** Dòng ghi chú nguồn dữ liệu và tỷ giá, dùng ở trang kho, trang chi tiết và thẻ Tổng quan. */
export function RateNote({ data }) {
  if (!data) return null;
  return (
    <p className="muted small">
      Dữ liệu sản phẩm thật từ CJ Dropshipping. Giá quy đổi theo tỷ giá {formatInt(data.usdVndRate)} ₫/USD
      (Vietcombank, {formatDate(data.rateDate)}), làm tròn đến 1.000 ₫. Điểm AI tính sẵn khi so với các sản phẩm còn lại trong kho.
    </p>
  );
}

/** Nút hành động của một món kho: đã chọn → mở sản phẩm của mình; chưa → mở hộp xác nhận giá. */
export function AdoptAction({ item, onAdopt, size }) {
  if (item.adoptedProductId) {
    return <Link className={`btn btn-secondary ${size || ''}`} to={`/products/${item.adoptedProductId}/research`}>{size ? 'Đã chọn' : 'Đã chọn · Mở sản phẩm'}</Link>;
  }
  return <Button className={size} onClick={() => onAdopt(item)}>Chọn bán</Button>;
}

function CatalogCard({ item, size, onAdopt }) {
  return (
    <article className="card product-card catalog-card">
      <div className="pc-top">
        <span className="row"><CategoryThumb category={item.category} name={item.name} />
          <span className="small muted">{item.category}</span></span>
        <span className="rank-pill" title={`Hạng ${item.catalogRank} trong ${size} sản phẩm kho`}>#{item.catalogRank}</span>
      </div>
      <h2 className="pc-name clamp-2"><Link to={`/catalog/${item.id}`} className="stretched">{item.name}</Link></h2>
      <div className="pc-price">
        <strong>{formatVnd(item.suggestedPrice)}</strong>
        <span className="muted small">Giá nguồn: {formatVnd(item.sourceCost)} · {formatInt(item.listedNum)} cửa hàng đang bán</span>
      </div>
      <span className="scorebar">
        <span className="scorebar-top"><strong>{formatScore(item.overallScore)}</strong><span className="muted small">Hạng {item.catalogRank}/{size}</span></span>
        <span className="meter" aria-hidden="true"><span style={{ width: `${Math.max(0, Math.min(100, Number(item.overallScore)))}%` }} /></span>
      </span>
      <div className="catalog-actions"><AdoptAction item={item} onAdopt={onAdopt} /></div>
    </article>
  );
}

/**
 * Kho sản phẩm (UC35, #49): điểm bắt đầu cho người chưa biết bán gì. Lọc, tìm, sắp xếp làm ở Backend;
 * ô tìm kiếm trên thanh trên cùng chuyển tới đây với ?q= như trang Sản phẩm.
 * Top 5 lấy từ một lần gọi không lọc để luôn là 5 món điểm cao nhất toàn kho, không đổi theo bộ lọc.
 */
export default function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const sort = params.get('sort') || 'score';
  const [adopting, setAdopting] = useState(null);

  const list = useAsync(() => catalogApi.list({ category, q, sort }), [category, q, sort]);
  const top = useAsync(() => catalogApi.list({ sort: 'score' }), []);

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };
  const reloadAll = () => { list.reload(); top.reload(); };

  const data = list.data;
  const size = data?.catalogSize ?? top.data?.catalogSize ?? 0;
  const filtered = !!(q || category);
  const top5 = (top.data?.items || []).filter((i) => i.catalogRank <= 5).slice(0, 5);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Kho sản phẩm</h1>
          <p className="muted">Chưa biết bán gì? Chọn một trong {size || 'các'} sản phẩm trang sức đã được AI chấm điểm, rồi đi tiếp luồng phân tích, nội dung, tài chính như sản phẩm tự nhập.</p>
        </div>
      </header>

      {!filtered && top5.length > 0 && (
        <section aria-labelledby="top5">
          <h2 id="top5" className="section-title">Top 5 điểm AI cao nhất</h2>
          <ol className="top5">
            {top5.map((i) => (
              <li key={i.id} className="card top5-item">
                <span className="top5-rank">#{i.catalogRank}</span>
                <span className="grow">
                  <Link to={`/catalog/${i.id}`} className="strong clamp-2 top5-name">{i.name}</Link>
                  <span className="muted small">{i.category} · {formatScore(i.overallScore)} điểm · {formatVnd(i.suggestedPrice)}</span>
                </span>
                <AdoptAction item={i} onAdopt={setAdopting} size="btn-sm" />
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="toolbar">
        <label className="inline-select">Danh mục
          <select value={category} onChange={(e) => setParam('category', e.target.value)}>
            <option value="">Tất cả</option>
            {CATALOG_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="inline-select">Sắp xếp
          <select value={sort} onChange={(e) => setParam('sort', e.target.value === 'score' ? '' : e.target.value)}>
            {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        {q && (
          <span className="filter-chip">Tìm: “{q}”
            <button type="button" aria-label="Bỏ lọc tìm kiếm" onClick={() => setParam('q', '')}>×</button>
          </span>
        )}
        {data && <span className="muted small toolbar-end">{filtered ? `${data.items.length}/${size}` : size} sản phẩm</span>}
      </div>

      {list.loading && !data ? <LoadingState /> : list.error ? <ErrorState error={list.error} onRetry={list.reload} /> :
        !size ? (
          <EmptyState title="Kho đang trống" text="Chưa nạp dữ liệu kho sản phẩm. Bạn vẫn có thể tự thêm sản phẩm."
            action={<Link className="btn btn-primary" to="/products?new=1">Thêm sản phẩm</Link>} />
        ) : !data.items.length ? (
          <EmptyState icon="search" title="Không có sản phẩm phù hợp" text="Tên sản phẩm trong kho là tiếng Anh gốc từ CJ, thử từ khóa tiếng Anh như “ring”, “necklace”." />
        ) : (
          <div className="grid-cards">
            {data.items.map((i) => <CatalogCard key={i.id} item={i} size={size} onAdopt={setAdopting} />)}
          </div>
        )}

      <RateNote data={data || top.data} />
      <AdoptDialog item={adopting} onClose={() => setAdopting(null)} onAlreadyAdopted={reloadAll} />
    </div>
  );
}
