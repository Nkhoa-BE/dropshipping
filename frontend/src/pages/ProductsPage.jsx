import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { productApi } from '../api/products';
import { useAsync } from '../hooks/useAsync';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import ProductForm from '../components/ProductForm';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Icon from '../components/Icon';
import ProductThumb from '../components/ProductThumb';
import PageHeader from '../components/PageHeader';
import { SkeletonPanels } from '../components/Skeleton';
import { useCatalogImages } from '../hooks/useCatalogImages';
import CjBadge from '../components/CjBadge';
import ProgressSteps from '../components/ProgressSteps';
import { STATUS_FILTERS, nextAction, productSteps } from '../utils/productSteps';
import KpiCard from '../components/KpiCard';
import { productStats } from '../utils/productStats';
import { categoryLabel, filterProducts, pickParams } from '../utils/productFilters';
import { GROUP_KEYS, groupLabel } from '../utils/categoryGroups';
import ScoreBar from '../components/ScoreBar';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import Pagination, { usePaged } from '../components/Pagination';
import { DASH, formatDecimal, formatInt, formatScore, formatVnd } from '../utils/format';
import { CONTENT_STATUS, labelOf } from '../utils/labels';

const VIEW_KEY = 'da.productsView';
// null = người dùng chưa chọn: tự dùng dạng bảng khi danh sách dài (dễ so sánh), dạng lưới khi ngắn
const readView = () => { try { return localStorage.getItem(VIEW_KEY); } catch { return null; } };
const TABLE_ABOVE = 12;

export function ScoreCell({ p }) {
  if (p.overallScore == null) return <span className="muted">Chưa phân tích</span>;
  return <span><strong>{formatScore(p.overallScore)}</strong><span className="muted small"> · Hạng {p.rank}/{p.analyzedCount}</span></span>;
}

/**
 * Nhãn nội dung của sản phẩm (V2.4 dòng 16): có bản sẵn sàng thì ưu tiên báo "Sẵn sàng",
 * kể cả khi bản mới nhất là nháp; không thì hiện trạng thái bản mới nhất.
 */
export function ContentCell({ status, readyId, prefix = false }) {
  if (readyId) return <Badge tone="green">{prefix ? 'Nội dung: SẴN SÀNG' : 'SẴN SÀNG'}</Badge>;
  if (!status) return <span className="muted small">{prefix ? 'Nội dung: chưa có' : 'Chưa có'}</span>;
  const s = labelOf(CONTENT_STATUS, status);
  return <Badge tone={s.tone}>{prefix ? `Nội dung: ${s.label}` : s.label}</Badge>;
}

/** Lọc phía Frontend theo ?q= — Contract không có API tìm kiếm (hàm ở utils/productFilters.js). */
export { matchQuery } from '../utils/productFilters';

/**
 * 4 thẻ chỉ số. Số liệu tính trên TOÀN BỘ sản phẩm của người bán (#4 đã tải), KHÔNG theo bộ lọc/tìm kiếm đang chọn
 * (utils/productStats.js). Chỉ thẻ "Sẵn sàng bán" bấm được: áp/bỏ ?filter=ready ngay trên trang.
 */
function ProductKpis({ list, readyOn, onReady }) {
  const s = productStats(list);
  return (
    <section className="kpi-row pk-row" aria-label="Tổng quan sản phẩm của bạn">
      <KpiCard label="Tổng sản phẩm" value={formatInt(s.total)} sub={s.noCost ? `${formatInt(s.noCost)} chưa có giá vốn` : 'Đủ giá vốn'} />
      <KpiCard label="Sẵn sàng bán" value={formatInt(s.ready)} sub={`${formatInt(s.ready)}/${formatInt(s.total)} sản phẩm`}
        onClick={onReady} pressed={readyOn} />
      <KpiCard label="Điểm AI trung bình" value={s.avgScore == null ? DASH : formatScore(s.avgScore)}
        sub={s.analyzed ? `${formatInt(s.analyzed)} sản phẩm đã phân tích` : 'Chưa có sản phẩm nào được phân tích'} />
      <KpiCard label="Biên lợi nhuận tạm tính TB" value={s.avgMargin == null ? DASH : `${formatDecimal(s.avgMargin, 1)}%`}
        loss={s.avgMargin != null && s.avgMargin < 0}
        sub={s.withCost ? `Tính trên ${formatInt(s.withCost)} sản phẩm có giá vốn` : 'Chưa có sản phẩm có giá vốn'} />
    </section>
  );
}


const SORTS = {
  newest: { label: 'Mới nhất', fn: (a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || b.id - a.id },
  score: { label: 'Điểm AI', fn: (a, b) => (b.overallScore ?? -1) - (a.overallScore ?? -1) },
  price: { label: 'Giá bán', fn: (a, b) => Number(b.price) - Number(a.price) },
  name: { label: 'Tên A–Z', fn: (a, b) => a.name.localeCompare(b.name, 'vi') },
};

export default function ProductsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const filter = params.get('filter') || '';
  const creating = params.get('new') === '1';
  const [chosenView, setView] = useState(readView);
  // Bộ lọc, sắp xếp, trang đều nằm trên URL (giữ khi quay lại, gửi liên kết)
  const category = params.get('category') || ''; // __none = chưa phân loại; chỉ lọc ở Frontend, không gửi API
  const group = category ? '' : (GROUP_KEYS.includes(params.get('group')) ? params.get('group') : '');
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'newest';
  const listRef = useRef(null);
  const { data, loading, error, reload } = useAsync(() => productApi.list(), []);
  const images = useCatalogImages((data || []).some((p) => p.referenceId));
  const view = chosenView || ((data?.length || 0) > TABLE_ABOVE ? 'table' : 'grid');

  const items = useMemo(
    () => filterProducts(data, { q, group, category, filter }).sort(SORTS[sort].fn),
    [data, q, group, category, filter, sort],
  );
  const filtering = !!(q || group || category || filter);
  const clearFilters = () => {
    const next = pickParams(params, {});
    ['q', 'filter'].forEach((k) => next.delete(k));
    setParams(next, { replace: true });
  };

  // Thứ tự xử lý: lọc trạng thái/danh mục → tìm → sắp xếp (ở items) → cắt trang (usePaged).
  // Đổi bộ lọc, tìm hoặc sắp xếp thì về trang 1; mở/đóng form thêm thì giữ nguyên trang.
  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'new') next.delete('page');
    setParams(next, { replace: true });
  };
  const paged = usePaged(items, params, setParams, { sizes: [10, 20, 50], defaultSize: 20, anchorRef: listRef });
  const changeView = (v) => { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* bỏ qua */ } };

  const create = async (body) => {
    const p = await productApi.create(body);
    toast('Đã thêm sản phẩm. Hãy gắn nguồn hàng để chọn giá vốn.', 'success');
    navigate(`/products/${p.id}/sources`);
  };

  return (
    <div className="page">
      <PageHeader title="Sản phẩm của tôi"
        description="Theo dõi nguồn hàng, phân tích AI và nội dung của từng sản phẩm"
        actions={<>
          <Link className="btn btn-secondary" to="/catalog"><Icon name="store" size={16} />Chọn từ kho</Link>
          <Button onClick={() => setParam('new', '1')}><Icon name="plus" size={16} />Thêm sản phẩm</Button>
        </>} />

      {data && data.length > 0 && (
        <ProductKpis list={data} readyOn={filter === 'ready'} onReady={() => setParam('filter', filter === 'ready' ? '' : 'ready')} />
      )}

      {(!data || data.length > 0) && (
        <div className="toolbar" ref={listRef}>
          <label className="inline-select">Trạng thái
            <select value={filter} onChange={(e) => setParam('filter', e.target.value)}>
              {STATUS_FILTERS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
            </select>
          </label>
          <label className="inline-select">Sắp xếp
            <select value={sort} onChange={(e) => setParam('sort', e.target.value === 'newest' ? '' : e.target.value)}>
              {Object.entries(SORTS).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}
            </select>
          </label>
          {/* Lọc nhóm/danh mục bằng menu "Danh mục" ở góc trên (ngữ cảnh /products); ở đây chỉ hiện chip để bỏ lọc */}
          {(group || category) && (
            <span className="filter-chip">{category ? `Danh mục: ${categoryLabel(category)}` : `Nhóm: ${groupLabel(group)}`}
              <button type="button" aria-label={category ? 'Bỏ lọc danh mục' : 'Bỏ lọc nhóm'}
                onClick={() => setParams(pickParams(params, {}), { replace: true })}><Icon name="close" size={12} /></button>
            </span>
          )}
          {q && (
            <span className="filter-chip">Tìm: “{q}”
              <button type="button" aria-label="Bỏ lọc tìm kiếm" onClick={() => setParam('q', '')}><Icon name="close" size={12} /></button>
            </span>
          )}
          <div className="seg seg-icons" role="group" aria-label="Kiểu hiển thị">
            <button type="button" className={view === 'grid' ? 'on' : ''} aria-pressed={view === 'grid'} onClick={() => changeView('grid')} aria-label="Dạng lưới"><Icon name="grid" size={16} /></button>
            <button type="button" className={view === 'table' ? 'on' : ''} aria-pressed={view === 'table'} onClick={() => changeView('table')} aria-label="Dạng bảng"><Icon name="list" size={16} /></button>
          </div>
        </div>
      )}
      {data && data.length > 0 && (
        <p className="pf-count" role="status">
          <span>Hiển thị <strong>{formatInt(items.length)}</strong>{filtering ? `/${formatInt(data.length)}` : ''} sản phẩm</span>
          {filtering && <button type="button" className="link-btn" onClick={clearFilters}><Icon name="close" size={12} />Xóa bộ lọc</button>}
        </p>
      )}

      {loading && !data ? (view === 'grid' ? <SkeletonPanels count={6} /> : <SkeletonPanels count={4} className="sk-list" />) : error ? <ErrorState error={error} onRetry={reload} /> :
        !data.length ? (
          <EmptyState art="box" title="Chưa có sản phẩm" text="Chọn một sản phẩm đã được AI chấm điểm trong kho, hoặc tự thêm sản phẩm của bạn."
            action={<Link className="btn btn-primary" to="/catalog">Chọn từ kho</Link>}
            secondaryAction={<Button variant="secondary" onClick={() => setParam('new', '1')}>Tự thêm sản phẩm</Button>} />
        ) : !items.length ? (
          <EmptyState art="search" title="Không có sản phẩm phù hợp" text="Thử bộ lọc hoặc từ khóa khác."
            action={<Button variant="secondary" onClick={clearFilters}>Xóa bộ lọc</Button>} />
        ) : view === 'grid' ? (
          <div className="grid-cards">
            {/* Thẻ không còn là một liên kết lớn (không lồng nút vào liên kết): ảnh và tên mở trang chi tiết,
                nút chính theo bước tiếp theo. Ảnh là liên kết trùng với tên nên bỏ khỏi thứ tự Tab: mỗi thẻ 2 điểm dừng. */}
            {paged.pageItems.map((p) => {
              const act = nextAction(p);
              const done = act.to === `/products/${p.id}`;
              return (
              <article key={p.id} className="card product-card" aria-labelledby={`pc-${p.id}`}>
                <div className="pc-top">
                  <Link to={`/products/${p.id}`} className="pc-thumb" tabIndex={-1} aria-hidden="true"><ProductThumb product={p} images={images} size={48} /></Link>
                  <div className="pc-id">
                    <h2 className="pc-name clamp-2" id={`pc-${p.id}`}><Link to={`/products/${p.id}`}>{p.name}</Link></h2>
                    <p className="pc-meta small"><span className={p.category ? 'muted' : 'faint'}>{p.category || 'Chưa phân loại'}</span><CjBadge referenceId={p.referenceId} /></p>
                  </div>
                </div>
                <div className="pc-price">
                  <strong>{formatVnd(p.price)}</strong>
                  <span className="muted small">Giá vốn: {p.cost == null ? 'chưa chọn' : formatVnd(p.cost)} · {p.sourceCount ?? 0} nguồn</span>
                </div>
                <ScoreBar p={p} />
                <ProgressSteps steps={productSteps(p)} compact />
                <Link className={`btn ${done ? 'btn-secondary' : 'btn-primary'} pc-action`} to={act.to} aria-label={`${act.label}: ${p.name}`}>
                  {act.label}<Icon name="arrowRight" size={16} /></Link>
              </article>
              );
            })}
          </div>
        ) : (
          <div className="card table-wrap">
            <table className="table">
              <thead><tr><th>Sản phẩm</th><th>Danh mục</th><th className="num">Giá bán</th><th className="num">Giá vốn</th><th>Điểm AI</th><th className="num">Nguồn</th><th>Nội dung</th></tr></thead>
              <tbody>
                {paged.pageItems.map((p) => (
                  <tr key={p.id}>
                    <td><span className="row"><ProductThumb product={p} images={images} size={32} /><Link to={`/products/${p.id}`} className="strong">{p.name}</Link><CjBadge referenceId={p.referenceId} /></span></td>
                    <td>{p.category || <span className="faint">Chưa phân loại</span>}</td>
                    <td className="num">{formatVnd(p.price)}</td>
                    <td className="num">{p.cost == null ? <span className="muted">Chưa chọn</span> : formatVnd(p.cost)}</td>
                    <td><ScoreCell p={p} /></td>
                    <td className="num">{p.sourceCount ?? DASH}</td>
                    <td><ContentCell status={p.latestContentStatus} readyId={p.readyContentId} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      {data && items.length > 0 && (
        <Pagination page={paged.page} size={paged.size} total={paged.total} sizes={[10, 20, 50]} onPage={paged.setPage} onSize={paged.setSize} />
      )}

      <Modal open={creating} variant="drawer" title="Thêm sản phẩm" onClose={() => setParam('new', '')}>
        <ProductForm onSubmit={create} onCancel={() => setParam('new', '')} submitLabel="Thêm sản phẩm" />
      </Modal>
    </div>
  );
}
