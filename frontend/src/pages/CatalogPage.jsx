import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { catalogApi, CATALOG_CATEGORIES, countByCategory } from '../api/catalog';
import { productApi } from '../api/products';
import { useAsync } from '../hooks/useAsync';
import Button from '../components/Button';
import ProductVisual from '../components/ProductVisual';
import Pagination, { usePaged } from '../components/Pagination';
import Icon from '../components/Icon';
import CategoryFilter from '../components/CategoryFilter';
import { SkeletonCards } from '../components/Skeleton';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { formatDate, formatInt, formatScore, formatVnd } from '../utils/format';
import { displayName } from '../utils/displayText';
import { activeGroup, applyPick, cleanGroupParam, inGroup } from '../utils/categoryFilter';
import { groupLabel as labelOfGroup } from '../utils/categoryGroups';

const SORTS = [
  { key: 'score', label: 'Điểm AI cao nhất' },
  { key: 'price', label: 'Giá gợi ý thấp nhất' },
  { key: 'name', label: 'Tên A–Z' },
];

/**
 * Ghi chú tỷ giá và cách tính điểm. Không nhắc tên nguồn ở phần giới thiệu (bản sắc riêng của hệ thống);
 * nguồn dữ liệu ghi minh bạch ở trang chi tiết (dòng "Nguồn dữ liệu").
 */
export function RateNote({ data }) {
  if (!data) return null;
  return (
    <p className="muted small">
      Giá tham khảo quy đổi theo tỷ giá {formatInt(data.usdVndRate)} ₫/USD (Vietcombank, {formatDate(data.rateDate)}),
      làm tròn đến 1.000 ₫. Điểm AI tính sẵn khi so với các sản phẩm còn lại trong kho, chỉ để tham khảo.
    </p>
  );
}

/** Nút hành động của một món kho: đã chọn → mở sản phẩm của mình; chưa → mở hộp xác nhận giá. */
export function AdoptAction({ item, onAdopt, size }) {
  if (item.adoptedProductId) {
    return <Link className={`btn btn-secondary ${size || ''}`} to={`/products/${item.adoptedProductId}`}>{size ? 'Đã chọn' : 'Đã chọn · Mở sản phẩm'}</Link>;
  }
  return <Button className={size} onClick={() => onAdopt(item)}>Chọn bán</Button>;
}

/**
 * Thẻ sản phẩm kiểu sàn bán sỉ: ảnh vuông, tên 2 dòng, số cửa hàng đang bán, giá. Cả thẻ là một liên kết
 * tới trang chi tiết; nút "Chọn bán" chỉ đặt ở trang chi tiết để người dùng xem đủ thông tin trước khi chọn.
 * Giá lớn là giá nguồn tham khảo như cách sàn sỉ trình bày; giá gợi ý bán để dòng nhỏ.
 * Tên hiển thị: nameVi nếu có, không có thì name gốc (V2.11 dòng 4).
 */
export function CatalogCard({ item }) {
  const name = displayName(item);
  return (
    <Link to={`/catalog/${item.id}`} className="cat-card">
      <div className="cat-media">
        <ProductVisual imageUrl={item.imageUrl} category={item.category} name={name} seed={item.id} />
        <span className="cat-rank" title="Hạng điểm AI trong kho">#{item.catalogRank}</span>
        {item.adoptedProductId && <span className="cat-adopted">Đã chọn</span>}
      </div>
      <div className="cat-body">
        <p className="cat-name clamp-2" title={name}>{name}</p>
        <p className="cat-price"><strong>{formatVnd(item.sourceCost)}</strong><span className="cat-meta">giá nguồn</span></p>
        <p className="cat-meta clamp-1">Gợi ý bán {formatVnd(item.suggestedPrice)}</p>
        <p className="cat-foot">
          <span className="cat-ai" title="Điểm AI tổng (0–100)"><Icon name="sparkle" size={13} />{formatScore(item.overallScore)}</span>
          <span className="cat-meta">{formatInt(item.listedNum)} cửa hàng bán</span>
        </p>
      </div>
    </Link>
  );
}

const SIZES = [12, 24, 48];

/**
 * Hero: slogan + giới thiệu, bên phải ghép 3 món điểm cao nhất (ảnh thật nếu có) với thẻ điểm AI nổi.
 * Mọi con số lấy từ #49 (không minh họa số giả).
 * Bản đầy đủ chỉ dành cho người chưa có sản phẩm nào (lần đầu vào kho). Người đã có sản phẩm thấy bản gọn
 * (một dải thấp: tiêu đề, số liệu, một nút) để danh sách sản phẩm lên cao hơn.
 */
function Hero({ top, size, compact }) {
  const best = top.slice(0, 3);
  if (compact) {
    return (
      <section className="hero hero-slim" aria-labelledby="hero-title">
        <h1 id="hero-title" className="hero-eyebrow"><Icon name="store" size={16} />Kho sản phẩm</h1>
        {size > 0 && (
          <ul className="hero-stats">
            <li><strong>{formatInt(size)}</strong><span>sản phẩm</span></li>
            <li><strong>{CATALOG_CATEGORIES.length}</strong><span>danh mục</span></li>
            {best[0] && <li><strong>{formatScore(best[0].overallScore)}</strong><span>điểm AI cao nhất</span></li>}
          </ul>
        )}
        <Link className="btn hero-btn hero-btn-ghost hero-slim-cta" to="/products?new=1"><Icon name="plus" size={16} />Tự thêm sản phẩm</Link>
      </section>
    );
  }
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-text">
        <h1 id="hero-title" className="hero-eyebrow"><Icon name="store" size={16} />Kho sản phẩm</h1>
        <p className="hero-slogan">Khám phá sản phẩm. <span>Đánh giá tiềm năng.</span> Tự tin lựa chọn.</p>
        <p className="hero-desc">Tham khảo các sản phẩm đã được phân tích bằng AI và tìm kiếm lựa chọn phù hợp với kế hoạch kinh doanh của bạn.</p>
        <div className="hero-actions">
          <a className="btn btn-primary hero-btn" href="#featured">Xem sản phẩm nổi bật</a>
          <Link className="btn hero-btn hero-btn-ghost" to="/products?new=1"><Icon name="plus" size={16} />Tự thêm sản phẩm</Link>
        </div>
        {size > 0 && (
          <ul className="hero-stats">
            <li><strong>{formatInt(size)}</strong><span>sản phẩm</span></li>
            <li><strong>{CATALOG_CATEGORIES.length}</strong><span>danh mục</span></li>
            {best[0] && <li><strong>{formatScore(best[0].overallScore)}</strong><span>điểm AI cao nhất</span></li>}
          </ul>
        )}
      </div>
      {best.length > 0 && (
        <div className="hero-art" aria-hidden="true">
          {best.map((i, n) => (
            <div key={i.id} className={`hero-tile hero-tile-${n}`}>
              <ProductVisual imageUrl={i.imageUrl} category={i.category} name={displayName(i)} seed={i.id} label={false} />
              <span className="hero-score"><Icon name="sparkle" size={13} />#{i.catalogRank} · {formatScore(i.overallScore)} điểm</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * Kho sản phẩm (UC35, #49): Hero → Bộ lọc danh mục gọn (CategoryFilter) → Sản phẩm nổi bật (Top 5) → Tất cả sản phẩm.
 * Lọc danh mục, tìm (?q= từ thanh trên cùng) và sắp xếp do Backend làm; phân trang cắt ở Frontend.
 * Trạng thái lọc/sắp xếp/trang nằm trên URL nên quay lại hoặc gửi liên kết vẫn giữ đúng chỗ.
 */
export default function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  // ?group= chỉ nhớ nhóm đang xem; lọc theo nhóm làm ở Frontend (#49 không có tham số nhóm)
  const group = activeGroup(category, params.get('group') || '');
  // Liên kết cũ ?group=industries (cách chia Trang sức / Ngành hàng khác trước đây): coi như Tất cả, tự bỏ khỏi URL
  useEffect(() => { const next = cleanGroupParam(params); if (next) setParams(next, { replace: true }); }, [params, setParams]);
  const sort = params.get('sort') || 'score';
  const listRef = useRef(null);

  const list = useAsync(() => catalogApi.list({ category, q, sort }), [category, q, sort]);
  const top = useAsync(() => catalogApi.list({ sort: 'score' }), []);
  const mine = useAsync(() => productApi.list(), []);

  // Đổi bộ lọc/sắp xếp/tìm kiếm thì về trang 1 (xóa page)
  const setFilter = (key, value, scroll = false) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    next.delete('page');
    setParams(next, { replace: true });
    if (scroll) listRef.current?.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };

  const data = list.data;
  const items = (data?.items || []).filter((i) => category || inGroup(group, [i.category]));
  const paged = usePaged(items, params, setParams, { sizes: SIZES, defaultSize: 24, anchorRef: listRef });
  const size = data?.catalogSize ?? top.data?.catalogSize ?? 0;
  const filtered = !!(q || category || group !== 'all');
  const groupLabel = labelOfGroup(group);
  const topItems = top.data?.items || [];
  const top5 = topItems.filter((i) => i.catalogRank <= 5).slice(0, 5);
  const counts = countByCategory(topItems); // #49 không lọc: đủ cả kho, đúng với mọi kích thước kho

  return (
    <div className="page">
      <Hero top={topItems} size={size} compact={!(mine.data && mine.data.length === 0)} />

      <CategoryFilter counts={counts} total={size} loaded={!!top.data} category={category} group={group}
        onPick={(pick) => setParams(applyPick(params, pick, 'category'), { replace: true })} />

      {!filtered && (top.loading && !top.data ? <SkeletonCards count={5} className="cat-grid cat-grid-5" /> : top5.length > 0 && (
        <section className="cat-section" id="featured" aria-labelledby="top5">
          <div className="section-head">
            <span className="stat-icon tint-amber" aria-hidden="true"><Icon name="sparkle" size={18} /></span>
            <div><h2 id="top5">Sản phẩm nổi bật</h2><p className="muted small">5 sản phẩm điểm AI cao nhất toàn kho, không đổi theo bộ lọc.</p></div>
          </div>
          <div className="cat-grid cat-grid-5">
            {top5.map((i) => <CatalogCard key={i.id} item={i} />)}
          </div>
        </section>
      ))}

      <section className="cat-section" aria-labelledby="all" ref={listRef}>
        <div className="section-head">
          <span className="stat-icon tint-orange" aria-hidden="true"><Icon name="box" size={18} /></span>
          <div><h2 id="all">{filtered ? 'Kết quả' : 'Tất cả sản phẩm'}{category ? ` · ${category}` : groupLabel ? ` · ${groupLabel}` : ''}</h2>
            {data && <p className="muted small">{filtered ? `${items.length}/${size}` : size} sản phẩm</p>}</div>
        </div>
        <div className="toolbar">
          {q && (
            <span className="filter-chip">Tìm: “{q}”
              <button type="button" aria-label="Bỏ lọc tìm kiếm" onClick={() => setFilter('q', '')}><Icon name="close" size={12} /></button>
            </span>
          )}
          {(category || groupLabel) && (
            <span className="filter-chip">{category ? `Danh mục: ${category}` : `Nhóm: ${groupLabel}`}
              <button type="button" aria-label={category ? 'Bỏ lọc danh mục' : 'Bỏ lọc nhóm'} onClick={() => setParams(applyPick(params, { group: 'all' }), { replace: true })}><Icon name="close" size={12} /></button>
            </span>
          )}
          <label className="inline-select toolbar-end">Sắp xếp
            <select value={sort} onChange={(e) => setFilter('sort', e.target.value === 'score' ? '' : e.target.value)}>
              {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </label>
        </div>

        {list.loading && !data ? <SkeletonCards count={10} /> : list.error ? <ErrorState error={list.error} onRetry={list.reload} /> :
          !size ? (
            <EmptyState art="store" title="Kho đang trống" text="Chưa nạp dữ liệu kho sản phẩm. Bạn vẫn có thể tự thêm sản phẩm của mình."
              action={<Link className="btn btn-primary" to="/products?new=1">Tự thêm sản phẩm</Link>} />
          ) : !items.length ? (
            <EmptyState art="search" title="Không có sản phẩm phù hợp" text="Thử từ khóa khác hoặc bỏ bớt bộ lọc."
              action={<button type="button" className="btn btn-secondary" onClick={() => setParams(new URLSearchParams(), { replace: true })}>Xóa bộ lọc</button>} />
          ) : (
            <>
              <div className="cat-grid">
                {paged.pageItems.map((i) => <CatalogCard key={i.id} item={i} />)}
              </div>
              <Pagination page={paged.page} size={paged.size} total={paged.total} sizes={SIZES} onPage={paged.setPage} onSize={paged.setSize} />
            </>
          )}
      </section>

      <RateNote data={data || top.data} />
    </div>
  );
}
