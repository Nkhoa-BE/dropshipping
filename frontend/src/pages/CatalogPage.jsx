import { Link, useSearchParams } from 'react-router-dom';
import { catalogApi, CATALOG_CATEGORIES } from '../api/catalog';
import { useAsync } from '../hooks/useAsync';
import Button from '../components/Button';
import ProductVisual from '../components/ProductVisual';
import PageHeader from '../components/PageHeader';
import Icon from '../components/Icon';
import { SkeletonCards } from '../components/Skeleton';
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

/**
 * Thẻ sản phẩm kiểu sàn bán sỉ: ảnh vuông, tên 2 dòng, số cửa hàng đang bán, giá. Cả thẻ là một liên kết
 * tới trang chi tiết; nút "Chọn bán" chỉ đặt ở trang chi tiết để người dùng xem đủ thông tin trước khi chọn.
 * Giá lớn là giá nhập (giá nguồn CJ) như cách sàn sỉ trình bày; giá gợi ý bán để dòng nhỏ.
 */
export function CatalogCard({ item }) {
  return (
    <Link to={`/catalog/${item.id}`} className="cat-card">
      <div className="cat-media">
        <ProductVisual imageUrl={item.imageUrl} category={item.category} name={item.name} seed={item.id} />
        <span className="cat-rank" title="Hạng điểm AI trong kho">#{item.catalogRank}</span>
        {item.adoptedProductId && <span className="cat-adopted">Đã chọn</span>}
      </div>
      <div className="cat-body">
        <p className="cat-name clamp-2" title={item.name}>{item.name}</p>
        <p className="cat-price"><strong>{formatVnd(item.sourceCost)}</strong><span className="cat-meta">giá nhập</span></p>
        <p className="cat-meta clamp-1">Gợi ý bán {formatVnd(item.suggestedPrice)}</p>
        <p className="cat-foot">
          <span className="cat-ai" title="Điểm AI tổng (0–100)"><Icon name="sparkle" size={13} />{formatScore(item.overallScore)}</span>
          <span className="cat-meta">{formatInt(item.listedNum)} cửa hàng bán</span>
        </p>
      </div>
    </Link>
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

  const list = useAsync(() => catalogApi.list({ category, q, sort }), [category, q, sort]);
  const top = useAsync(() => catalogApi.list({ sort: 'score' }), []);

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  const data = list.data;
  const size = data?.catalogSize ?? top.data?.catalogSize ?? 0;
  const filtered = !!(q || category);
  const top5 = (top.data?.items || []).filter((i) => i.catalogRank <= 5).slice(0, 5);
  // Số sản phẩm mỗi danh mục đếm từ lần gọi không lọc (#49), hiện trên nút lọc
  const counts = (top.data?.items || []).reduce((m, i) => ({ ...m, [i.category]: (m[i.category] || 0) + 1 }), {});

  return (
    <div className="page">
      <PageHeader title="Kho sản phẩm"
        description={`Chưa biết bán gì? Chọn một trong ${size || 'các'} sản phẩm trang sức thật từ CJ đã được AI chấm điểm, rồi đi tiếp luồng phân tích, nội dung, tài chính như sản phẩm tự nhập.`}
        actions={<Link className="btn btn-secondary" to="/products?new=1"><Icon name="plus" size={16} />Tự thêm sản phẩm</Link>} />

      {!filtered && (top.loading && !top.data ? <SkeletonCards count={5} className="cat-grid cat-grid-5" /> : top5.length > 0 && (
        <section className="cat-section" aria-labelledby="top5">
          <div className="section-head">
            <span className="stat-icon tint-amber" aria-hidden="true"><Icon name="sparkle" size={18} /></span>
            <div><h2 id="top5">Top 5 điểm AI cao nhất</h2><p className="muted small">Xếp theo điểm AI tổng của toàn kho, không đổi theo bộ lọc.</p></div>
          </div>
          <div className="cat-grid cat-grid-5">
            {top5.map((i) => <CatalogCard key={i.id} item={i} />)}
          </div>
        </section>
      ))}

      <section className="cat-section" aria-labelledby="all">
      <div className="section-head">
        <span className="stat-icon tint-orange" aria-hidden="true"><Icon name="grid" size={18} /></span>
        <div><h2 id="all">{filtered ? 'Kết quả' : 'Tất cả sản phẩm'}</h2>
          {data && <p className="muted small">{filtered ? `${data.items.length}/${size}` : size} sản phẩm</p>}</div>
      </div>
      <div className="toolbar">
        <div className="chips-filter" role="group" aria-label="Lọc theo danh mục">
          <button type="button" className={!category ? 'on' : ''} aria-pressed={!category} onClick={() => setParam('category', '')}>
            Tất cả{top.data ? <span className="chip-n">{size}</span> : null}</button>
          {CATALOG_CATEGORIES.map((c) => (
            <button key={c} type="button" className={category === c ? 'on' : ''} aria-pressed={category === c} onClick={() => setParam('category', c)}>
              {c}{counts[c] != null && <span className="chip-n">{counts[c]}</span>}</button>
          ))}
        </div>
        <label className="inline-select toolbar-end">Sắp xếp
          <select value={sort} onChange={(e) => setParam('sort', e.target.value === 'score' ? '' : e.target.value)}>
            {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        {q && (
          <span className="filter-chip">Tìm: “{q}”
            <button type="button" aria-label="Bỏ lọc tìm kiếm" onClick={() => setParam('q', '')}>×</button>
          </span>
        )}
      </div>

      {list.loading && !data ? <SkeletonCards count={10} /> : list.error ? <ErrorState error={list.error} onRetry={list.reload} /> :
        !size ? (
          <EmptyState art="store" title="Kho đang trống" text="Chưa nạp dữ liệu kho sản phẩm. Bạn vẫn có thể tự thêm sản phẩm của mình."
            action={<Link className="btn btn-primary" to="/products?new=1">Tự thêm sản phẩm</Link>} />
        ) : !data.items.length ? (
          <EmptyState art="search" title="Không có sản phẩm phù hợp" text="Tên sản phẩm trong kho là tiếng Anh gốc từ CJ, thử từ khóa tiếng Anh như “ring”, “necklace”."
            action={<button type="button" className="btn btn-secondary" onClick={() => setParams(new URLSearchParams(), { replace: true })}>Xóa bộ lọc</button>} />
        ) : (
          <div className="cat-grid">
            {data.items.map((i) => <CatalogCard key={i.id} item={i} />)}
          </div>
        )}
      </section>

      <RateNote data={data || top.data} />
    </div>
  );
}
