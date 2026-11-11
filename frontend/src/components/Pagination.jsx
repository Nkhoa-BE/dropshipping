import Icon from './Icon';

/** Dãy số trang có dấu … : luôn có trang đầu, trang cuối và 1 trang mỗi bên trang hiện tại. */
function pageList(page, pages) {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const set = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  const sorted = [...set].sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => { if (i && p - sorted[i - 1] > 1) out.push(`gap-${p}`); out.push(p); });
  return out;
}

/**
 * Phân trang phía Frontend dùng chung (Kho #49, Sản phẩm #4): API trả đủ danh sách, trang chỉ cắt phần hiển thị.
 * "Hiển thị x–y trong N", chọn số dòng mỗi trang, Trước/Sau và số trang. Cả thanh ẩn khi danh sách
 * không vượt cỡ trang nhỏ nhất; nút chuyển trang ẩn khi chỉ có 1 trang.
 */
export default function Pagination({ page, size, total, sizes, onPage, onSize, label = 'sản phẩm' }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (total <= Math.min(...sizes)) return null;
  const from = total ? (page - 1) * size + 1 : 0;
  const to = Math.min(total, page * size);
  return (
    <nav className="pager" aria-label="Phân trang">
      <p className="pager-info">Hiển thị <strong>{from}–{to}</strong> trong <strong>{total}</strong> {label}</p>
      <label className="inline-select pager-size">Mỗi trang
        <select value={size} onChange={(e) => onSize(Number(e.target.value))}>
          {sizes.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
      {pages > 1 && (
        <ul className="pager-pages">
          <li><button type="button" className="pager-btn" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Trang trước">
            <Icon name="chevronRight" size={16} className="flip" /><span className="pager-word">Trước</span></button></li>
          {pageList(page, pages).map((p) => (typeof p === 'string'
            ? <li key={p} className="pager-gap" aria-hidden="true">…</li>
            : <li key={p}><button type="button" className={`pager-btn ${p === page ? 'on' : ''}`} aria-current={p === page ? 'page' : undefined}
                aria-label={`Trang ${p}`} onClick={() => onPage(p)}>{p}</button></li>))}
          <li><button type="button" className="pager-btn" onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label="Trang sau">
            <span className="pager-word">Sau</span><Icon name="chevronRight" size={16} /></button></li>
        </ul>
      )}
    </nav>
  );
}

/**
 * Đọc/ghi page, size trên URL cho một danh sách. Trả { page, size, pageItems, setPage, setSize, resetParams }.
 * page bị kẹp vào [1, số trang] khi danh sách ngắn lại (vd sau khi lọc).
 */
export function usePaged(items, params, setParams, { sizes, defaultSize, anchorRef }) {
  const rawSize = Number(params.get('size'));
  const size = sizes.includes(rawSize) ? rawSize : defaultSize;
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, Number(params.get('page')) || 1), pages);
  const pageItems = items.slice((page - 1) * size, page * size);

  const scrollTop = () => {
    const el = anchorRef?.current;
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };
  const write = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => { if (v === '' || v == null) next.delete(k); else next.set(k, v); });
    setParams(next, { replace: false });
  };
  return {
    page, size, total, pageItems,
    setPage: (p) => { write({ page: p > 1 ? p : '' }); scrollTop(); },
    setSize: (s) => { write({ size: s === defaultSize ? '' : s, page: '' }); scrollTop(); },
  };
}
