import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { productApi } from '../api/products';
import { contentApi } from '../api/contents';
import { useAsync } from '../hooks/useAsync';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import ProductForm from '../components/ProductForm';
import Button from '../components/Button';
import ProductThumb from '../components/ProductThumb';
import { SkeletonDetail, SkeletonPanels } from '../components/Skeleton';
import { useCatalogImages } from '../hooks/useCatalogImages';
import CjBadge from '../components/CjBadge';
import ProgressSteps from '../components/ProgressSteps';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import Icon from '../components/Icon';
import { usePopover } from '../hooks/usePopover';
import { DASH, formatScore, formatVnd } from '../utils/format';
import { FLOW, flowState, readBlocked } from '../utils/productSteps';
import { ownContents, ownProduct } from '../utils/contentSync';
import { useChatProduct } from '../components/chat/ChatProvider';

// Mỗi bước là một gói riêng, chỉ tải khi mở bước đó
const COMPONENTS = {
  sources: lazy(() => import('./product/SourcesTab')),
  research: lazy(() => import('./product/ResearchTab')),
  content: lazy(() => import('./product/ContentTab')),
  compliance: lazy(() => import('./product/ComplianceTab')),
  finance: lazy(() => import('./product/FinanceTab')),
};

/** Menu "…" cho thao tác ít dùng và khó hoàn tác (Xóa), tách khỏi nút Sửa để khó bấm nhầm. */
function MoreMenu({ onDelete }) {
  const { open, setOpen, toggle, ref } = usePopover();
  return (
    <div className="pop-wrap" ref={ref}>
      <button type="button" className="icon-btn more-btn" aria-label="Thao tác khác" aria-expanded={open} aria-controls="more-menu" onClick={toggle}><Icon name="more" /></button>
      {open && (
        <div className="pop more-menu" id="more-menu">
          <button type="button" className="more-item" onClick={() => { setOpen(false); onDelete(); }}><Icon name="trash" size={16} />Xóa sản phẩm</button>
        </div>
      )}
    </div>
  );
}

const tone = (v) => (v == null ? '' : Number(v) < 0 ? 'text-red' : Number(v) > 0 ? 'text-green' : '');

/** Đầu khung bước: "Bước n/5 – …", mục đích, điều kiện hoàn thành (✓ / ○). */
function StepHead({ step, headingRef }) {
  return (
    <header className="flow-head">
      <div className="flow-title">
        <h2 id="flow-step-title" ref={headingRef} tabIndex={-1}>Bước {step.no}/{FLOW.length} – {step.title}</h2>
        <p className="muted">{step.purpose}</p>
      </div>
      {step.checks.length > 0 && (
        <div className="flow-checks">
          <span className={`flow-status ${step.done ? 'is-done' : ''}`}>{step.done ? <><Icon name="check" size={14} />Đã xong</> : 'Chưa xong'}</span>
          <ul aria-label="Điều kiện hoàn thành">
            {step.checks.map((c) => (
              <li key={c.text} className={c.ok ? 'is-ok' : c.danger ? 'is-bad' : ''}>
                <span className="flow-check-ico" aria-hidden="true">{c.ok ? <Icon name="check" size={12} /> : c.danger ? <Icon name="close" size={12} /> : null}</span>
                {c.text}<span className="sr-only">{c.ok ? ': đạt' : ': chưa đạt'}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </header>
  );
}

/** Chân khung bước: ← Bước trước | Tiếp tục → (vô hiệu kèm lý do khi bước hiện tại chưa xong). */
function StepFoot({ step, prev, next, base }) {
  const missing = step.checks.filter((c) => !c.ok);
  const why = missing.some((c) => c.danger)
    ? `${missing.find((c) => c.danger).text}. Sửa tên, danh mục hoặc mô tả rồi phân tích lại.`
    : `Chưa thể tiếp tục: ${missing.map((c) => c.miss).join(', ')}.`;
  return (
    <footer className="flow-foot">
      {prev ? <Link className="btn btn-secondary" to={`${base}/${prev.key}`}><Icon name="arrowRight" size={16} className="flip" />Bước trước</Link> : <span />}
      {next ? (
        <div className="flow-next">
          {!step.done && <p id="flow-why" className="flow-why">{why}</p>}
          {step.done ? (
            <Link className="btn btn-primary" to={`${base}/${next.key}`}>Tiếp tục: {next.label}<Icon name="arrowRight" size={16} /></Link>
          ) : (
            <button type="button" className="btn btn-primary" aria-disabled="true" aria-describedby="flow-why">Tiếp tục<Icon name="arrowRight" size={16} /></button>
          )}
        </div>
      ) : (
        <Link className="btn btn-secondary" to="/products">Về danh sách sản phẩm</Link>
      )}
    </footer>
  );
}

export default function ProductDetailPage() {
  const { id, tab } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const product = useAsync(() => productApi.get(id), [id]);
  const contents = useAsync(() => contentApi.list(id), [id]); // #20: điều kiện bước 3 (nội dung chưa lưu trữ)
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [noticeKey, setNoticeKey] = useState(null); // đóng thông báo "bước đang khóa"
  const headingRef = useRef(null);
  const firstStep = useRef(true);
  const images = useCatalogImages(!!product.data?.referenceId);

  // Chuyển từ sản phẩm này sang sản phẩm khác, useAsync còn giữ dữ liệu cũ trong lúc tải: không dùng nó, kẻo đầu trang
  // hiện tên/giá của sản phẩm trước cùng các bước của sản phẩm mới
  const p = ownProduct(product.data, id);
  useChatProduct(p ? id : null, p?.name); // trợ lý AI: dòng "Đang hỏi về: <tên>" (V2.15)
  const productContents = ownContents(contents.data, id);
  const flow = p && productContents ? flowState(p, { contents: productContents, blocked: !!readBlocked(id) }) : null;
  const current = flow?.steps.find((s) => s.key === tab) || null;
  const base = `/products/${id}`;

  // Không có bước trên URL (hoặc sai) → bước đầu tiên chưa xong. Bước đang khóa → về bước đó, kèm thông báo ngắn.
  const target = !flow ? null : !current ? flow.firstOpen.key : !current.unlocked ? flow.firstOpen.key : null;
  useEffect(() => {
    if (!target) return;
    const state = current && !current.unlocked ? { locked: { no: current.no, label: current.label, reason: current.lockReason } } : undefined;
    navigate(`${base}/${target}${location.search}`, { replace: true, state });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, base]);

  // Đổi bước: về đầu trang để thấy thanh bước, đưa focus vào tiêu đề bước (trình đọc màn hình đọc "Bước n/5 – …")
  useEffect(() => {
    if (!current) return;
    if (firstStep.current) { firstStep.current = false; return; }
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [current?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // ?edit=1 (vd nút "Sửa giá" của Cố vấn tài chính ở Trang chủ): mở sẵn ngăn kéo Sửa sản phẩm rồi bỏ tham số khỏi địa chỉ
  const wantEdit = new URLSearchParams(location.search).get('edit') === '1';
  useEffect(() => {
    if (!wantEdit || !p || !current) return;
    setEditing(true);
    const qs = new URLSearchParams(location.search);
    qs.delete('edit');
    navigate(`${location.pathname}${qs.toString() ? `?${qs}` : ''}`, { replace: true, state: location.state });
  }, [wantEdit, !!p, current?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  if ((!product.error && !p) || (!contents.error && !productContents)) return <SkeletonDetail />;
  if (product.error) {
    if (product.error.status === 404) {
      return <EmptyState art="search" title="Không tìm thấy sản phẩm" text="Sản phẩm không tồn tại hoặc không thuộc tài khoản của bạn."
        action={<Link className="btn btn-primary" to="/products">Về danh sách</Link>} />;
    }
    return <ErrorState error={product.error} onRetry={product.reload} />;
  }
  if (contents.error) return <ErrorState error={contents.error} onRetry={contents.reload} />;
  if (!current || !current.unlocked) return <SkeletonDetail />; // đang chuyển hướng

  const gap = p.cost == null ? null : Number(p.price) - Number(p.cost);
  // Sau mỗi thao tác đổi điều kiện (gắn nguồn, áp giá vốn, phân tích, tạo/sửa nội dung, sẵn sàng) → tải lại để thanh bước cập nhật
  const refresh = () => { product.reload(); contents.reload(); };

  const save = async (body) => {
    await productApi.update(id, body);
    toast('Đã lưu sản phẩm', 'success');
    setEditing(false);
    product.reload();
  };
  const remove = async () => {
    await productApi.remove(id); // 409 → ConfirmDialog hiện message của Backend
    toast('Đã xóa sản phẩm', 'success');
    navigate('/products', { replace: true });
  };

  const idx = flow.steps.indexOf(current);
  const prev = flow.steps[idx - 1] || null;
  const next = flow.steps[idx + 1] || null;
  const stepperItems = flow.steps.map((s) => ({
    label: s.label, to: `${base}/${s.key}`, current: s === current, lockReason: s.lockReason,
    state: !s.unlocked ? 'locked' : s.done ? 'done' : s.open ? 'open' : 'todo',
  }));
  const locked = location.state?.locked;
  const Comp = COMPONENTS[current.key];

  return (
    <div className="page">
      <nav className="crumbs" aria-label="Đường dẫn"><Link to="/products">Sản phẩm</Link><span>/</span><span aria-current="page">{p.name}</span></nav>
      <header className="card product-head">
        <div className="ph-main row">
          <ProductThumb product={p} images={images} size={64} />
          <div><h1>{p.name}</h1><p className="muted row">{p.category || 'Chưa phân loại'}<CjBadge referenceId={p.referenceId} /></p></div>
        </div>
        <div className="ph-actions">
          <Button variant="secondary" className="ph-edit" onClick={() => setEditing(true)}><Icon name="pen" size={16} /><span className="ph-edit-text">Sửa</span></Button>
          <MoreMenu onDelete={() => setDeleting(true)} />
        </div>
        <dl className="ph-stats">
          <div><dt>Giá bán</dt><dd>{formatVnd(p.price)}</dd></div>
          <div><dt>Giá vốn</dt><dd>{p.cost == null ? <span className="muted">Chưa chọn</span> : formatVnd(p.cost)}</dd></div>
          <div><dt>Chênh lệch giá</dt><dd className={tone(gap)}>{gap == null ? DASH : formatVnd(gap)}</dd></div>
          <div><dt>Điểm AI</dt><dd>{p.overallScore == null ? <span className="muted">Chưa phân tích</span> : formatScore(p.overallScore)}</dd></div>
        </dl>
        <div className="ph-steps"><ProgressSteps steps={stepperItems} /></div>
      </header>

      {locked && noticeKey !== location.key && (
        <div className="alert alert-blue flow-notice" role="status">
          <Icon name="lock" size={18} />
          <span><strong>Bước {locked.no} – {locked.label} đang khóa.</strong> {locked.reason} Đã chuyển bạn về Bước {current.no} – {current.label}.</span>
          <button type="button" className="icon-btn" aria-label="Đóng thông báo" onClick={() => setNoticeKey(location.key)}><Icon name="close" size={16} /></button>
        </div>
      )}

      <section className="flow-step" aria-labelledby="flow-step-title">
        <StepHead step={current} headingRef={headingRef} />
        <div className="flow-body" key={current.key}>
          <Suspense fallback={<SkeletonPanels count={3} className="grid-3" />}>
            <Comp key={`${id}-${current.key}`} product={p} productId={Number(id)} onChanged={refresh} onEdit={() => setEditing(true)} />
          </Suspense>
        </div>
        <StepFoot step={current} prev={prev} next={next} base={base} />
      </section>

      <Modal open={editing} variant="drawer" title="Sửa sản phẩm" onClose={() => setEditing(false)}>
        <ProductForm initial={p} onSubmit={save} onCancel={() => setEditing(false)} />
      </Modal>
      <ConfirmDialog open={deleting} title="Xóa sản phẩm?" confirmLabel="Xóa"
        message={`Xóa “${p.name}”? Thao tác này không hoàn tác được.`}
        onConfirm={remove} onCancel={() => setDeleting(false)} />
    </div>
  );
}
