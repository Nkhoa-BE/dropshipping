import { Link, useSearchParams } from 'react-router-dom';
import { catalogApi, CATALOG_CATEGORIES } from '../api/catalog';
import { useAsync } from '../hooks/useAsync';
import Button from '../components/Button';
import ProductVisual from '../components/ProductVisual';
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
        <span className="cat-score" title="Điểm AI tổng (0–100)">{formatScore(item.overallScore)} điểm</span>
        {item.adoptedProductId && <span className="cat-adopted">Đã chọn</span>}
      </div>
      <div className="cat-body">
        <p className="cat-name clamp-2" title={item.name}>{item.name}</p>
        <p className="cat-meta clamp-1">{item.category} · {formatInt(item.listedNum)} cửa hàng bán</p>
        <p className="cat-price"><strong>{formatVnd(item.sourceCost)}</strong><span className="cat-meta">gợi ý bán {formatVnd(item.suggestedPrice)}</span></p>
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
          <div className="cat-grid cat-grid-5">
            {top5.map((i) => <CatalogCard key={i.id} item={i} />)}
          </div>
        </section>
      )}

      <h2 className="section-title">{filtered ? 'Kết quả' : 'Tất cả sản phẩm'}</h2>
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
          <div className="cat-grid">
            {data.items.map((i) => <CatalogCard key={i.id} item={i} />)}
          </div>
        )}

      <RateNote data={data || top.data} />
    </div>
  );
}
