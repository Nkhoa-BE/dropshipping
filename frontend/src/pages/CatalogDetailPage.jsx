import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { catalogApi } from '../api/catalog';
import { useAsync } from '../hooks/useAsync';
import ProductVisual from '../components/ProductVisual';
import AdoptDialog from '../components/AdoptDialog';
import CopyButton from '../components/CopyButton';
import AiNote from '../components/AiNote';
import Icon from '../components/Icon';
import { SkeletonDetail } from '../components/Skeleton';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { CatalogCard, RateNote } from './CatalogPage';
import { isIndustry } from '../api/catalog';
import { formatDate, formatInt, formatPercent, formatScore, formatVnd } from '../utils/format';
import { displayDescription, displayName, hasVi } from '../utils/displayText';

/**
 * Chi tiết một món kho (UC35, #50), bố cục kiểu trang sản phẩm của sàn (Shopee/Lazada/CJ):
 * ảnh lớn bên trái; bên phải tên, dòng chỉ số, khối giá, các dòng thông tin "nhãn – giá trị", nút hành động.
 * Bên dưới: điểm AI có giải thích, mô tả, sản phẩm cùng danh mục (#49 lọc theo category).
 * Tên, mô tả hiển thị (V2.11 dòng 4): nameVi, descriptionVi nếu có, không có thì bản gốc tiếng Anh; có tên Việt thì kèm tên gốc CJ.
 * Chỉ hiện dữ liệu #50 trả về: API có 1 ảnh nên không làm dải ảnh nhỏ; không có đánh giá/lượt bán.
 */

// Tách mô tả CJ (một đoạn liền) thành các đoạn trước những tiêu đề hay gặp, chỉ để dễ đọc
const HEADINGS = ['Thông tin sản phẩm', 'Tổng quan sản phẩm', 'Thông số kỹ thuật', 'Danh sách đóng gói', 'Lưu ý',
  'Product information', 'Product Information', 'Specifications', 'Packing list', 'Package Included', 'Note'];
function splitDescription(text) {
  let t = ` ${text}`;
  HEADINGS.forEach((h) => { t = t.split(` ${h}`).join(`\n${h}`); });
  return t.split('\n').map((s) => s.trim()).filter(Boolean);
}

/**
 * Mô tả dài (thường là một khối chữ liền của nguồn dữ liệu): giữ xuống dòng có sẵn, thu gọn còn khoảng 6 dòng
 * kèm "Xem thêm"; mô tả ngắn thì hiện đủ, không có nút.
 */
function Description({ paragraphs }) {
  const id = useId();
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && !open) setLong(el.scrollHeight > el.clientHeight + 2);
  }, [paragraphs, open]);
  return (
    <>
      <div ref={ref} id={id} className={`cd-desc${open ? '' : ' cd-desc-clamp'}${long && !open ? ' is-long' : ''}`}>
        {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      </div>
      {(long || open) && (
        <button type="button" className="link-btn cd-desc-more" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          {open ? 'Thu gọn' : 'Xem thêm'}<Icon name="chevronDown" size={14} />
        </button>
      )}
    </>
  );
}

function Meter({ label, value, hint }) {
  const v = Math.max(0, Math.min(100, Number(value)));
  return (
    <div className="cd-meter">
      <div className="cd-meter-top"><span className="strong">{label}</span><strong className="cd-meter-val">{formatScore(value)}<span className="muted small">/100</span></strong></div>
      <span className="meter" aria-hidden="true"><span style={{ width: `${v}%` }} /></span>
      <p className="muted small">{hint}</p>
    </div>
  );
}

function Related({ item }) {
  const { data } = useAsync(() => catalogApi.list({ category: item.category, sort: 'score' }), [item.category]);
  const others = (data?.items || []).filter((i) => i.id !== item.id).slice(0, 5);
  if (!others.length) return null;
  return (
    <section className="cat-section" aria-labelledby="related">
      <div className="section-head">
        <span className="stat-icon tint-orange" aria-hidden="true"><Icon name="grid" size={18} /></span>
        <div><h2 id="related">Cùng danh mục {item.category}</h2><p className="muted small">Xếp theo điểm AI, để so trước khi chọn bán.</p></div>
        <Link to={`/catalog?category=${encodeURIComponent(item.category)}`} className="small strong section-more">Xem tất cả →</Link>
      </div>
      <div className="cat-grid cat-grid-5">{others.map((i) => <CatalogCard key={i.id} item={i} />)}</div>
    </section>
  );
}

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
  const gapPct = Number(c.suggestedPrice) > 0 ? (gap * 100) / Number(c.suggestedPrice) : null;
  const name = displayName(c);
  const viDesc = hasVi(c, 'description');
  const desc = displayDescription(c);
  const paragraphs = desc ? splitDescription(desc) : [];

  return (
    <div className="page">
      <nav className="crumbs" aria-label="Đường dẫn">
        <Link to="/catalog">Kho sản phẩm</Link><span>/</span>
        <Link to={`/catalog?category=${encodeURIComponent(c.category)}`}>{c.category}</Link><span>/</span>
        <span className="clamp-1">{name}</span>
      </nav>

      <section className="card pd" aria-labelledby="pd-name">
        <div className="pd-media">
          <ProductVisual imageUrl={c.imageUrl} category={c.category} name={name} seed={c.id} />
          <span className="cat-rank">#{c.catalogRank}</span>
          {c.adoptedProductId && <span className="cat-adopted">Đã chọn</span>}
        </div>

        <div className="pd-info">
          <div className="pd-tags"><span className="badge badge-blue">Kho sản phẩm</span><span className="badge badge-gray">{c.category}</span></div>
          <h1 id="pd-name" className="pd-name">{name}</h1>
          {hasVi(c) && c.name && <p className="muted small pd-orig">Tên gốc CJ: <span lang="en">{c.name}</span></p>}

          <ul className="pd-metrics" aria-label="Chỉ số">
            <li><strong className="pd-score">{formatScore(c.overallScore)}</strong><span className="muted">Điểm AI</span></li>
            <li><strong>#{c.catalogRank}</strong><span className="muted">Hạng trong kho</span></li>
            <li><strong>{formatInt(c.listedNum)}</strong><span className="muted">Cửa hàng đang bán</span></li>
          </ul>

          <div className="pd-price">
            <div>
              <span className="pd-price-label">Giá nguồn tham khảo</span>
              <strong className="pd-price-main">{formatVnd(c.sourceCost)}</strong>
            </div>
            <div className="pd-price-side">
              <span>Giá bán lẻ gợi ý <strong>{formatVnd(c.suggestedPrice)}</strong></span>
              <span>Chênh lệch nếu bán theo giá gợi ý <strong className={gap > 0 ? 'text-green' : 'text-red'}>{formatVnd(gap)}{gapPct != null && ` (${formatPercent(gapPct)})`}</strong></span>
            </div>
          </div>

          <dl className="pd-rows">
            <div><dt>Nguồn dữ liệu</dt><dd><Icon name="truck" size={16} /><span>CJdropshipping<span className="muted small block">Khi bạn chọn bán, nhà cung cấp “CJ Dropshipping” được gắn sẵn làm nguồn hàng; giá vốn bạn tự áp dụng ở tab Nguồn hàng.</span></span></dd></div>
            <div><dt>Mã sản phẩm nguồn</dt><dd><span className="mono">{c.referenceId}</span><CopyButton text={c.referenceId} label="Sao chép" what="mã sản phẩm nguồn" /></dd></div>
            <div><dt>Danh mục</dt><dd><Link to={`/catalog?category=${encodeURIComponent(c.category)}`}>{c.category}</Link></dd></div>
            <div><dt>Quy đổi giá</dt><dd>{formatInt(c.usdVndRate)} ₫/USD · Vietcombank {formatDate(c.rateDate)} · làm tròn 1.000 ₫</dd></div>
          </dl>

          <div className="pd-actions">
            {c.adoptedProductId ? (
              <>
                <Link className="btn btn-primary pd-btn" to={`/products/${c.adoptedProductId}`}><Icon name="box" size={18} />Mở sản phẩm của tôi</Link>
                <Link className="btn btn-secondary pd-btn" to="/catalog">Xem tiếp kho</Link>
              </>
            ) : (
              <>
                <button type="button" className="btn btn-primary pd-btn" onClick={() => setAdopting(c)}><Icon name="plus" size={18} />Chọn bán sản phẩm này</button>
                <Link className="btn btn-secondary pd-btn" to={`/catalog?category=${encodeURIComponent(c.category)}`}>So với cùng danh mục</Link>
              </>
            )}
          </div>
        </div>
      </section>

      <div className="pd-cols">
        <section className="card pd-desc" aria-labelledby="desc">
          <h2 id="desc">Mô tả sản phẩm <span className="muted small">{viDesc ? '(bản dịch tiếng Việt)' : '(bản gốc từ nguồn dữ liệu)'}</span></h2>
          {paragraphs.length ? <Description paragraphs={paragraphs} /> : <p className="muted">Nguồn dữ liệu không cung cấp mô tả.</p>}
          <p className="muted small">Sau khi chọn bán, bạn có thể sửa tên, mô tả và dùng “Nội dung AI” để viết mô tả bán hàng.</p>
        </section>
        <aside className="card pd-ai" aria-labelledby="ai">
          <h2 id="ai">Điểm AI</h2>
          <Meter label="Điểm tổng" value={c.overallScore} hint="Dùng để xếp hạng các sản phẩm trong kho." />
          <Meter label="Điểm cạnh tranh" value={c.competitivenessScore} hint="Càng cao càng ít sản phẩm tương tự trong bộ tham chiếu." />
          <AiNote>Điểm do AI tính sẵn khi so với các sản phẩm còn lại trong kho, chỉ để gợi ý. Sau khi chọn bán, phân tích lại sẽ tính theo giá bán và giá vốn của bạn.{isIndustry(c.category) && ' Ngành này có ít sản phẩm tham chiếu nên điểm chỉ mang tính minh họa.'}</AiNote>
        </aside>
      </div>

      <Related item={c} />
      <RateNote data={c} />
      <AdoptDialog item={adopting} onClose={() => setAdopting(null)} onAlreadyAdopted={item.reload} />
    </div>
  );
}
