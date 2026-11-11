import { useState } from 'react';
import { Link } from 'react-router-dom';
import { researchApi } from '../../api/research';
import { errorMessage, isRetryable } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useCatalogIndex } from '../../hooks/useCatalogImages';
import { useToast } from '../../components/Toast';
import Button from '../../components/Button';
import Spinner from '../../components/Spinner';
import AiNote from '../../components/AiNote';
import Icon from '../../components/Icon';
import ProductVisual from '../../components/ProductVisual';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import { SkeletonPanels } from '../../components/Skeleton';
import { formatDateTime, formatPercent, formatScore } from '../../utils/format';

/**
 * Tab Phân tích AI (#17 phân tích, #18 xem kết quả). Chỉ hiện số liệu API trả về: overallScore,
 * competitivenessScore, rank, analyzedAt, similarProducts; mẫu số thứ hạng lấy từ analyzedCount của #5.
 * Không hiện điểm thành phần P, D (API không trả) và không có nhận định "điểm mạnh/rủi ro" (AI không sinh ra).
 */
const LOW_SIMILARITY = 0.5;

/**
 * V2.5 dòng 12: lần phân tích gần nhất bị chặn vì sản phẩm thuộc nhóm cấm. Backend đã xóa kết quả cũ (#18 trả 404),
 * nên Frontend tự nhớ câu báo trong phiên (sessionStorage) để sau khi tải lại vẫn ưu tiên hiện khung đỏ,
 * thay vì ô "chưa phân tích" như sản phẩm bình thường. Phân tích thành công thì xóa.
 */
const blockKey = (id) => `da.researchBlocked.${id}`;
const readBlocked = (id) => { try { return sessionStorage.getItem(blockKey(id)); } catch { return null; } };
const writeBlocked = (id, msg) => {
  try { if (msg) sessionStorage.setItem(blockKey(id), msg); else sessionStorage.removeItem(blockKey(id)); } catch { /* bỏ qua */ }
};

/** Thẻ điểm có ô biểu tượng và nút "?" mở/đóng một câu giải thích (dùng được bằng bàn phím). */
function ScoreCard({ icon, tone, label, value, of, help, featured, children }) {
  const [open, setOpen] = useState(false);
  const id = `help-${label.replace(/\s+/g, '-')}`;
  return (
    <div className={`card rs-card ${featured ? 'rs-featured' : ''}`}>
      <div className="rs-top">
        <span className={`stat-icon tint-${tone}`} aria-hidden="true"><Icon name={icon} size={20} /></span>
        <span className="stat-label">{label}</span>
        <button type="button" className="rs-help" aria-expanded={open} aria-controls={id} aria-label={`Giải thích ${label}`} onClick={() => setOpen(!open)}>
          <Icon name="help" size={16} />
        </button>
      </div>
      <p className="rs-value">{value}<span className="rs-of">{of}</span></p>
      {open && <p id={id} className="rs-explain">{help}</p>}
      {children}
    </div>
  );
}

export default function ResearchTab({ product, productId, onChanged }) {
  const toast = useToast();
  const { data, loading, error, reload, setData } = useAsync(() => researchApi.get(productId), [productId]);
  const [busy, setBusy] = useState(false);
  const [runError, setRunError] = useState(null);
  const [blocked, setBlocked] = useState(() => readBlocked(productId));
  // Ảnh sản phẩm (nếu chọn từ kho) và danh mục của sản phẩm tham chiếu đều lấy từ chỉ mục kho #49
  const index = useCatalogIndex(true);

  const analyze = async () => {
    setBusy(true);
    setRunError(null);
    try {
      const res = await researchApi.analyze(productId);
      setData(res);
      setBlocked(null);
      writeBlocked(productId, null);
      toast('Đã phân tích xong', 'success');
      onChanged?.();
    } catch (e) {
      if (e.error === 'PRODUCT_PROHIBITED') {
        // Kết quả cũ đã bị Backend xóa: bỏ dữ liệu đang hiện và cập nhật đầu trang (điểm, hạng)
        setData(null);
        setBlocked(e.message);
        writeBlocked(productId, e.message);
        onChanged?.();
      } else {
        setRunError(e);
      }
    } finally {
      setBusy(false);
    }
  };

  const notAnalyzed = error?.status === 404;

  if (blocked && !data) {
    return (
      <div className="stack">
        <div className="alert alert-red rs-blocked" role="alert">
          <Icon name="shield" size={22} />
          <div>
            <strong>Không phân tích được sản phẩm này.</strong> {blocked}
            <p className="muted small">Sản phẩm thuộc nhóm cấm đăng bán nên không được chấm điểm và không nằm trong bảng xếp hạng. Hãy kiểm tra lại tên, danh mục, mô tả của sản phẩm (nút “Sửa” ở đầu trang).</p>
          </div>
        </div>
        <AiNote>Cảnh báo dựa trên bộ quy tắc tuân thủ của hệ thống, không phải kết luận pháp lý.</AiNote>
      </div>
    );
  }
  if (loading && !data) return <SkeletonPanels count={3} className="grid-3" />;
  if (error && !notAnalyzed && !data) return <ErrorState error={error} onRetry={reload} />;

  const runBox = (
    <>
      {busy && <div className="progress-note"><Spinner small />Đang phân tích bằng AI, thường dưới 15 giây…</div>}
      {runError && (
        <div className="alert alert-amber" role="alert">
          <span>{runError.status ? `(${runError.status}) ` : ''}{errorMessage(runError)}</span>
          {isRetryable(runError) && <Button variant="secondary" onClick={analyze}>Thử lại</Button>}
        </div>
      )}
    </>
  );

  if (notAnalyzed && !data) {
    return (
      <div className="stack">
        <EmptyState art="chart" title="Sản phẩm chưa được phân tích"
          text="AI so sánh sản phẩm với bộ dữ liệu tham chiếu để ước lượng mức cạnh tranh và xếp hạng trong các sản phẩm của bạn."
          action={<Button onClick={analyze} loading={busy}><Icon name="sparkle" size={16} />Phân tích bằng AI</Button>}
          secondaryAction={<Link className="btn btn-secondary" to={`/products/${productId}/sources`}>Xem nguồn hàng</Link>} />
        {runBox}
      </div>
    );
  }

  const similar = data.similarProducts || [];
  const avgSim = similar.length ? similar.reduce((s, x) => s + Number(x.similarityScore), 0) / similar.length : null;
  const lowSimilarity = avgSim == null || avgSim < LOW_SIMILARITY;
  const nearest = [...similar].sort((a, b) => Number(b.similarityScore) - Number(a.similarityScore)).slice(0, 3);
  const total = product?.analyzedCount;
  const rank = data.rank;
  const imageUrl = product?.referenceId ? index[product.referenceId]?.imageUrl : null;

  // Tóm tắt chỉ ghép từ số liệu thật: điểm, hạng, thời điểm phân tích
  const summary = [
    `Điểm tổng ${formatScore(data.overallScore)}/100, xếp hạng ${rank ?? '—'}${total ? `/${total}` : ''} trong các sản phẩm đã phân tích của bạn (phân tích lúc ${formatDateTime(data.analyzedAt)}).`,
    rank === 1 ? 'Đây là sản phẩm có điểm tổng cao nhất của bạn hiện tại.'
      : rank > 1 ? `Có ${rank - 1} sản phẩm của bạn đang có điểm tổng cao hơn.` : null,
  ].filter(Boolean).join(' ');

  return (
    <div className="stack">
      <div className="row-between rs-bar">
        <span className="muted small">Phân tích lúc {formatDateTime(data.analyzedAt)} · mỗi sản phẩm chỉ giữ kết quả mới nhất</span>
        <div className="rs-actions">
          <Link className="btn btn-secondary" to={`/products/${productId}/sources`}><Icon name="truck" size={16} />Xem nguồn hàng</Link>
          <Link className="btn btn-secondary" to={`/products/${productId}/content`}><Icon name="pen" size={16} />Tạo nội dung</Link>
          <Button onClick={analyze} loading={busy}><Icon name="refresh" size={16} />Phân tích lại</Button>
        </div>
      </div>
      {runBox}

      <section className="card rs-head" aria-labelledby="rs-name">
        <div className="rs-media"><ProductVisual imageUrl={imageUrl} category={product?.category} name={product?.name} seed={productId} /></div>
        <div className="rs-main">
          {product?.category && <span className="badge badge-gray rs-cat">{product.category}</span>}
          <h2 id="rs-name" className="rs-name">{product?.name}</h2>
          {product?.description && <p className="muted rs-desc clamp-2">{product.description}</p>}
          <div className="rs-cards">
            <ScoreCard featured icon="trophy" tone="orange" label="Điểm tổng" value={formatScore(data.overallScore)} of="/100"
              help="Điểm dùng để xếp hạng các sản phẩm của bạn với nhau, kết hợp biên lợi nhuận, mức độ phổ biến và độ cạnh tranh." />
            <ScoreCard icon="chart" tone="blue" label="Điểm cạnh tranh" value={formatScore(data.competitivenessScore)} of="/100"
              help="Càng cao nghĩa là càng ít sản phẩm giống sản phẩm của bạn trong bộ tham chiếu.">
              {lowSimilarity && (
                <p className="rs-warn" role="note"><Icon name="alert" size={14} />Chưa tìm thấy sản phẩm đủ tương tự trong bộ tham chiếu. Điểm cạnh tranh chỉ mang tính tham khảo.</p>
              )}
            </ScoreCard>
            <ScoreCard icon="award" tone="purple" label="Thứ hạng" value={rank ?? '—'} of={total ? `/${total}` : ''}
              help="Vị trí theo điểm tổng trong các sản phẩm đã phân tích của bạn; bằng điểm thì cùng hạng." />
          </div>
        </div>
      </section>

      <section className="card rs-summary" aria-labelledby="rs-sum">
        <span className="stat-icon tint-orange" aria-hidden="true"><Icon name="sparkle" size={18} /></span>
        <div><h2 id="rs-sum">Tóm tắt</h2><p>{summary}</p></div>
      </section>

      <details className="card rs-method">
        <summary><Icon name="info" size={18} /><span>Phương pháp đánh giá</span><Icon name="chevronDown" size={18} className="rs-chev" /></summary>
        <div className="rs-method-body">
          <p><strong>Cách tính:</strong> điểm tổng kết hợp ba yếu tố theo trọng số khởi tạo: biên lợi nhuận 10%, mức độ phổ biến 45% và độ khác biệt so với sản phẩm tương tự 45%.
            Điểm cạnh tranh bằng 100 trừ đi độ tương đồng trung bình (tính theo %) của 5 sản phẩm tham chiếu giống nhất.</p>
          <div>
            <p className="strong">Sản phẩm tham chiếu gần nhất{avgSim != null ? ` · tương đồng trung bình ${formatPercent(avgSim * 100)}` : ''}</p>
            {!nearest.length ? <p className="muted">Không tìm thấy sản phẩm tương tự.</p> : (
              <ul className="rs-near">
                {nearest.map((s) => (
                  <li key={s.referenceId}>
                    <span className="rs-near-name"><span className="clamp-1" title={s.name}>{s.name}</span>
                      <span className="muted small">{index[s.referenceId]?.category || 'Nhóm tham chiếu khác'}</span></span>
                    <span className="meter" aria-hidden="true"><span style={{ width: `${Number(s.similarityScore) * 100}%` }} /></span>
                    <strong className="num">{formatPercent(Number(s.similarityScore) * 100)}</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="muted small">Nguồn dữ liệu: bộ tham chiếu 99 sản phẩm (49 sản phẩm trang sức thật từ CJdropshipping và 50 sản phẩm tổng hợp); trọng số chưa được kiểm chứng thực nghiệm, điểm không phải dự báo doanh số.</p>
        </div>
      </details>

      <AiNote />
    </div>
  );
}
