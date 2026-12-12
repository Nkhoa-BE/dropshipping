// Phần dùng chung của 3 trang Công cụ AI: đầu trang, thẻ sản phẩm nhỏ, dòng "Cần xong bước", tải #4, chạy giới hạn song song.
import { Link, useSearchParams } from 'react-router-dom';
import { productApi } from '../../api/products';
import { useAsync } from '../../hooks/useAsync';
import { useCatalogImages } from '../../hooks/useCatalogImages';
import PageHeader from '../../components/PageHeader';
import ProductThumb from '../../components/ProductThumb';
import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import { usePaged } from '../../components/Pagination';
import { PROHIBITED_TEXT } from '../../utils/productSteps';
import { categoryLabel, matchCategory, pickParams } from '../../utils/productFilters';
import { GROUP_KEYS, groupLabel } from '../../utils/categoryGroups';

/**
 * Đầu trang công cụ: icon tile màu riêng + tiêu đề, CÂU HỎI NGHIỆP VỤ ngay dưới tiêu đề, 1 câu mô tả, dòng nhắc AI.
 * Tìm theo tên dùng ô tìm kiếm ở thanh trên (?q=, utils/searchScope.js), không còn ô lọc riêng trong trang.
 * tool: research | content | compliance — quyết định màu nhấn (.tool-<tool> trong tools.css).
 */
export function ToolHeader({ icon, title, question, description, actions }) {
  // Không có question: đầu trang gọn tiêu đề + 1 dòng mô tả (Phân tích sản phẩm); actions: nút chính bên phải
  return (
    <PageHeader actions={actions}
      title={<span className="tool-title"><span className="tool-tile" aria-hidden="true"><Icon name={icon} size={22} /></span>{title}</span>}
      description={question ? <span className="tool-question">{question}</span> : description}>
      {question && <p className="tool-desc">{description}</p>}
      <p className="ai-note tool-note"><Icon name="info" size={16} />AI chỉ gợi ý, quyết định cuối cùng là của bạn.</p>
    </PageHeader>
  );
}

/**
 * Từ khóa (?q=, ô tìm ở thanh trên) và tab đang xem (?tab=) nằm trên URL: tìm kiếm giữ tab, quay lại giữ cả hai.
 * tabs: các khóa hợp lệ; tab không hợp lệ hoặc không có → fallback. Đổi tab/xóa tìm về trang 1.
 */
export function useToolParams(tabs, fallback) {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const raw = params.get('tab');
  const tab = tabs.includes(raw) ? raw : fallback;
  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    next.delete('page');
    setParams(next, { replace: true });
  };
  return { q, tab, hasTab: tabs.includes(raw), setTab: (v) => update('tab', v), clearQ: () => update('q', '') };
}

/**
 * Dải số liệu gọn một hàng (thay cho hàng thẻ số liệu lớn): mỗi mục { label, value, sub?, tone? }.
 * Màn hẹp xuống 2 cột. tone: red | green | amber — tô màu con số (chỉ dùng biến màu sẵn có).
 * flat: không viền/bóng riêng (đặt trong một thẻ khác).
 */
export function StatStrip({ items, label, flat = false }) {
  return (
    <dl className={`stat-strip ${flat ? 'stat-strip-flat' : ''}`} aria-label={label}>
      {items.map((x) => (
        <div key={x.label} className="ss-item">
          <dt>{x.label}</dt>
          <dd><strong className={x.tone ? `ss-${x.tone}` : ''}>{x.value}</strong>{x.sub && <span className="muted small clamp-1" title={x.sub}>{x.sub}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Tiêu đề khối mang màu nhấn của trang. */
export function BlockTitle({ id, children, extra }) {
  return <div className="tool-block-head"><h2 id={id}>{children}</h2>{extra}</div>;
}

/** Ảnh nhỏ + tên (liên kết tới bước tương ứng nếu có `to`) + danh mục. */
export function ProductMini({ p, images, to, size = 40, showCategory = true }) {
  return (
    <span className="tool-mini">
      <ProductThumb product={p} images={images} size={size} />
      <span className="tool-mini-text">
        {to ? <Link to={to} className="tool-mini-name clamp-2" title={p.name}>{p.name}</Link> : <strong className="tool-mini-name clamp-2" title={p.name}>{p.name}</strong>}
        {showCategory && <span className="muted small">{p.category || 'Chưa phân loại'}</span>}
      </span>
    </span>
  );
}

/**
 * "Cần xong bước: <tên bước>" + liên kết tới bước còn thiếu; step là một phần tử của flowState(p).steps (đang khóa).
 * Sản phẩm thuộc nhóm cấm: ghi rõ không thể tiếp tục, liên kết về bước Phân tích AI.
 */
export function NeedStep({ productId, step, banned }) {
  const b = step?.blockedBy;
  if (banned || b?.checks.some((c) => c.danger)) {
    return (
      <span className="tool-need"><span className="tool-need-text"><Icon name="lock" size={14} />{PROHIBITED_TEXT}</span>
        <Link to={`/products/${productId}/research`}>Xem phân tích<Icon name="arrowRight" size={14} /></Link></span>
    );
  }
  if (!b) return null;
  const miss = b.checks.find((c) => !c.ok);
  return (
    <span className="tool-need">
      <span className="tool-need-text"><Icon name="lock" size={14} />Cần xong bước: <strong>{b.label}</strong>{miss ? ` (${miss.miss})` : ''}</span>
      <Link to={`/products/${productId}/${b.key}`} aria-label={`Mở Bước ${b.no} – ${b.label}`}>Mở Bước {b.no}<Icon name="arrowRight" size={14} /></Link>
    </span>
  );
}

/** Danh sách sản phẩm (#4) + ảnh kho; lọc theo tên chỉ áp cho danh sách, KPI luôn tính trên toàn bộ. */
export function useToolProducts() {
  const products = useAsync(() => productApi.list(), []);
  const images = useCatalogImages((products.data || []).some((p) => p.referenceId));
  return { products, images };
}

export const PAGE_SIZES = [10, 20, 50];
/**
 * Phân trang danh sách của trang Công cụ: page, size trên URL cùng q, tab (sắp xếp để ở state).
 * items đã lọc → tìm → sắp xếp; trả thêm resetPage() (về trang 1, replace để không thêm bước lịch sử).
 */
export function useToolPaging(items, anchorRef) {
  const [params, setParams] = useSearchParams();
  const paged = usePaged(items, params, setParams, { sizes: PAGE_SIZES, defaultSize: 10, anchorRef });
  const resetPage = () => {
    if (!params.has('page')) return;
    const next = new URLSearchParams(params);
    next.delete('page');
    setParams(next, { replace: true });
  };
  return { ...paged, resetPage };
}

/**
 * Lọc theo nhóm/danh mục chọn ở menu "Danh mục" (ngữ cảnh 'tools', ?group= / ?category=, chỉ lọc ở Frontend).
 * Lọc danh sách của trang như ô tìm (?q=); thẻ số liệu, biểu đồ, số trên tab tính trên toàn bộ sản phẩm.
 * Trả { group, category, active, match(p), chip, clear } — chip: "Nhóm: …" / "Danh mục: …" kèm nút bỏ lọc.
 */
export function useCategoryScope() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const group = category ? '' : (GROUP_KEYS.includes(params.get('group')) ? params.get('group') : '');
  const clear = () => setParams(pickParams(params, {}), { replace: true });
  const active = !!(category || group);
  const chip = active ? (
    <span className="filter-chip">{category ? `Danh mục: ${categoryLabel(category)}` : `Nhóm: ${groupLabel(group)}`}
      <button type="button" aria-label="Bỏ lọc danh mục" onClick={clear}><Icon name="close" size={12} /></button>
    </span>
  ) : null;
  return { group, category, active, match: (p) => matchCategory(p, { group, category }), chip, clear };
}

export const matchName = (p, q) => !q || p.name.toLowerCase().includes(q.trim().toLowerCase());

/** Trạng thái rỗng chung khi tài khoản chưa có sản phẩm nào. */
export function NoProducts() {
  return (
    <EmptyState art="store" title="Chưa có sản phẩm" text="Thêm sản phẩm hoặc chọn một sản phẩm đã được AI chấm điểm trong kho để dùng công cụ AI."
      action={<Link className="btn btn-primary" to="/products?new=1">Thêm sản phẩm</Link>}
      secondaryAction={<Link className="btn btn-secondary" to="/catalog">Chọn từ kho</Link>} />
  );
}

/**
 * Chạy fn cho từng phần tử với tối đa `limit` lời gọi cùng lúc (không dồn hàng chục request lên Backend).
 * onEach(item, result, error) gọi ngay khi từng phần tử xong để giao diện hiện dần; isCancelled() = true thì dừng.
 */
export async function mapLimit(items, limit, fn, onEach, isCancelled = () => false) {
  let next = 0;
  const worker = async () => {
    while (next < items.length && !isCancelled()) {
      const item = items[next++];
      try { onEach(item, await fn(item), null); } catch (e) { onEach(item, null, e); }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}
