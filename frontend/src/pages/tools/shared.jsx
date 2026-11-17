// Phần dùng chung của 3 trang Công cụ AI: đầu trang, thẻ sản phẩm nhỏ, dòng "Cần xong bước", tải #4, chạy giới hạn song song.
import { Link, useSearchParams } from 'react-router-dom';
import { productApi } from '../../api/products';
import { useAsync } from '../../hooks/useAsync';
import { useCatalogImages } from '../../hooks/useCatalogImages';
import PageHeader from '../../components/PageHeader';
import SearchInput from '../../components/SearchInput';
import ProductThumb from '../../components/ProductThumb';
import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import { usePaged } from '../../components/Pagination';
import { PROHIBITED_TEXT } from '../../utils/productSteps';

/**
 * Đầu trang công cụ: icon tile màu riêng + tiêu đề, CÂU HỎI NGHIỆP VỤ ngay dưới tiêu đề, 1 câu mô tả, dòng nhắc AI, ô lọc theo tên.
 * tool: research | content | compliance — quyết định màu nhấn (.tool-<tool> trong tools.css).
 */
export function ToolHeader({ icon, title, question, description, q, onQ }) {
  return (
    <PageHeader
      title={<span className="tool-title"><span className="tool-tile" aria-hidden="true"><Icon name={icon} size={22} /></span>{title}</span>}
      description={<span className="tool-question">{question}</span>}
      actions={<SearchInput className="tool-search" label="Lọc theo tên sản phẩm" placeholder="Lọc theo tên sản phẩm" value={q} onChange={(e) => onQ(e.target.value)} />}>
      <p className="tool-desc">{description}</p>
      <p className="ai-note tool-note"><Icon name="info" size={16} />AI chỉ gợi ý, quyết định cuối cùng là của bạn.</p>
    </PageHeader>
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
 * Phân trang danh sách của trang Công cụ: chỉ page, size lên URL (q, tab, sort để ở state, vì Topbar đọc ?q= trên mọi trang).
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
