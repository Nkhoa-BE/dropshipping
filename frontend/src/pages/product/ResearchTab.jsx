import { useState } from 'react';
import { researchApi } from '../../api/research';
import { BASE_URL, isRetryable, runErrorText } from '../../api/client';
import { productImageUrl } from '../../utils/productImage';
import { useAsync } from '../../hooks/useAsync';
import { useCatalogIndex } from '../../hooks/useCatalogImages';
import { useToast } from '../../components/Toast';
import Button from '../../components/Button';
import Spinner from '../../components/Spinner';
import AiNote from '../../components/AiNote';
import Icon from '../../components/Icon';
import ProductVisual from '../../components/ProductVisual';
import ScoreRadar from '../../components/ScoreRadar';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import { SkeletonPanels } from '../../components/Skeleton';
import { formatDateTime, formatDecimal, formatInt, formatPercent, formatScore, formatVnd } from '../../utils/format';
import { explainScore, explanationsOf, fillLevel, isTip, priceChangedSince } from '../../utils/scoreBreakdown';
import { displayName, hasVi } from '../../utils/displayText';
import { PROHIBITED_TEXT, readBlocked, writeBlocked } from '../../utils/productSteps';

/**
 * Bước Phân tích AI (#17 phân tích, #18 xem kết quả): overallScore, competitivenessScore, rank, analyzedAt, similarProducts;
 * mẫu số thứ hạng lấy từ analyzedCount của #5.
 * Khối "Điểm được tính thế nào" lấy số qua explainScore (utils/scoreBreakdown.js):
 * - (V2.11) #17, #18 có scoreBreakdown → dùng nguyên số của AI Service (score, points, level); thanh tô màu theo
 *   points / maxPoints (ngưỡng 0,33 / 0,66), không theo chữ level vì với cạnh tranh level "Cao" là bất lợi;
 * - scoreBreakdown = null (kết quả trước V2.11 hoặc AI tắt giải thích) → như cũ: tính lại P từ giá, suy ngược D.
 * Khối "Vì sao có điểm này" chỉ hiện khi explanations khác null (câu ghép từ mẫu của AI Service, không gọi LLM).
 * Sản phẩm tham chiếu hiện nameVi (V2.11 dòng 6), không có thì name gốc.
 */
const LOW_SIMILARITY = 0.5;

// V2.5 dòng 12: ghi nhớ "bị chặn vì nhóm cấm" nằm ở utils/productSteps.js, dùng chung với thanh bước để bước 3–4 khóa theo.

/** Thẻ điểm có ô biểu tượng và nút "?" mở/đóng một câu giải thích (dùng được bằng bàn phím). */
function ScoreCard({ icon, tone, label, value, of, sub, help, featured, children }) {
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
      {sub && <p className="rs-sub">{sub}</p>}
      {open && <p id={id} className="rs-explain">{help}</p>}
      {children}
    </div>
  );
}

// Điểm và phần trăm đều dùng dấu phẩy thập phân kiểu Việt Nam (formatDecimal, formatScore, formatPercent)
const fmt1 = (v) => formatDecimal(v, 1);
const signedPct = (v) => `${v < 0 ? '−' : ''}${formatDecimal(Math.abs(v), 1)}%`;
const fmt2 = (v) => formatDecimal(v, 2);
// Nhãn mức của API (V2.11): level nói về chính đại lượng — với cạnh tranh "Cao" nghĩa là nhiều hàng giống (bất lợi)
const LEVEL_PREFIX = { profit: 'Mức', demand: 'Mức', competition: 'Mức cạnh tranh' };
const FILL_TEXT = { low: 'thấp', mid: 'trung bình', high: 'cao' };
const PART = {
  profit: {
    label: 'Lợi nhuận',
    // Số của API là của lần phân tích; giá hiện tại có thể đã đổi nên không ghép giá bán, giá vốn hiện tại vào câu
    explainApi: () => 'Tính từ giá bán và giá vốn lúc phân tích: biên lợi nhuận càng cao, phần này càng cao; chưa có giá vốn thì tính bằng 0.',
    explain: (x, p) => (x.margin == null
      ? 'Sản phẩm chưa có giá vốn nên phần lợi nhuận được tính bằng 0.'
      : `Giá bán ${formatVnd(p.price)}, giá vốn ${formatVnd(p.cost)}: biên lợi nhuận ${signedPct(x.margin * 100)}${x.margin < 0 ? ' (đang lỗ nên tính bằng 0)' : ''}. Biên càng cao, phần này càng cao.`),
  },
  demand: {
    label: 'Nhu cầu thị trường',
    explain: () => 'Dựa trên tốc độ được niêm yết của 5 sản phẩm tham chiếu giống nhất: tính theo mỗi tháng kể từ khi sản phẩm lên CJ, càng nhiều cửa hàng đưa về bán thì nhu cầu càng rõ. Hàng mới không bị thiệt so với hàng đã có lâu.',
  },
  competition: {
    label: 'Ít cạnh tranh',
    explain: () => 'Càng ít sản phẩm tham chiếu giống sản phẩm của bạn, phần này càng cao. Chính là Điểm cạnh tranh ở trên.',
  },
};

/**
 * "Điểm được tính thế nào": 3 thanh có trọng số + radar cùng số liệu; tổng đóng góp = (≈) Điểm tổng.
 * Số của API (V2.11): thanh màu theo points / maxPoints kèm nhãn mức bằng chữ, đóng góp 2 chữ số lẻ, tổng luôn "=".
 * Suy ngược (không có số API) mà dữ liệu không còn khớp (ok = false) thì chỉ hiện công thức và thông báo, không vẽ thanh lẫn radar.
 * Giá đổi sau lần phân tích (priceChangedSince, dùng chung với Công cụ Phân tích): số API vẫn hiện nhưng kèm cảnh báo
 * + nút Phân tích lại và ghi chú đây là số của lần phân tích trước.
 */
function ScoreBreakdown({ product, data, onReanalyze, busy }) {
  const b = explainScore(product, data);
  const api = b.source === 'api';
  const stale = priceChangedSince(product, data);
  return (
    <section className="card rs-break" aria-labelledby="rs-break-title">
      <div className="rs-break-head">
        <h2 id="rs-break-title">Điểm được tính thế nào</h2>
        <p className="rs-formula">Điểm tổng = 10% × Lợi nhuận + 45% × Nhu cầu thị trường + 45% × Ít cạnh tranh</p>
      </div>
      {!b.ok ? (
        <div className="alert alert-amber rs-stale" role="note">
          <span className="rs-stale-text"><Icon name="alert" size={18} />{stale?.text || 'Giá bán/giá vốn đã thay đổi sau lần phân tích'} – bấm Phân tích lại để xem chi tiết.</span>
          <Button variant="secondary" onClick={onReanalyze} loading={busy}><Icon name="refresh" size={16} />Phân tích lại</Button>
        </div>
      ) : (
        <>
          {stale && (
            <div className="alert alert-amber rs-stale" role="note">
              <span className="rs-stale-text"><Icon name="alert" size={18} />{stale.text}. Phần chia nhỏ bên dưới là của lần phân tích trước – bấm Phân tích lại để cập nhật.</span>
              <Button variant="secondary" onClick={onReanalyze} loading={busy}><Icon name="refresh" size={16} />Phân tích lại</Button>
            </div>
          )}
          <div className="rs-break-grid">
            <ul className="rs-parts">
              {b.parts.map((x) => {
                const lv = api ? fillLevel(x.points, x.maxPoints) : null;
                return (
                  <li key={x.key}>
                    <div className="rs-part-top">
                      <span className="rs-part-name">{PART[x.key].label}<span className="rs-weight">{Math.round(x.weight * 100)}%</span>
                        {api && x.level && <span className={`rs-level rs-level-${lv}`}>{LEVEL_PREFIX[x.key]}: {x.level}</span>}
                        {x.derived && <span className="rs-derived">Nhu cầu được suy ra từ công thức</span>}</span>
                      {api ? (
                        <span className="rs-part-val"><strong>{fmt1(x.score)}</strong>/100 · đóng góp <strong>{fmt2(x.points)}</strong>/{formatInt(x.maxPoints)} điểm
                          <span className="sr-only">, mức {FILL_TEXT[lv]} so với điểm tối đa</span></span>
                      ) : (
                        <span className="rs-part-val"><strong>{fmt1(x.score)}</strong>/100 · đóng góp <strong>{fmt1(x.points)}</strong> điểm</span>
                      )}
                    </div>
                    <span className="rs-track" aria-hidden="true">
                      <span className={api ? `rs-fill rs-fill-${lv}` : 'rs-fill'}
                        style={{ width: `${api ? Math.min(100, (x.points / x.maxPoints) * 100) : x.score}%` }} />
                    </span>
                    <p className="muted small">{api && PART[x.key].explainApi ? PART[x.key].explainApi() : PART[x.key].explain(x, product)}</p>
                  </li>
                );
              })}
            </ul>
            <div className="rs-radar">
              <ScoreRadar items={[{ key: 'product', label: product?.name || 'Sản phẩm', color: 'var(--rev)', parts: b.parts }]}
                caption={`Điểm từng thành phần của ${product?.name || 'sản phẩm'} trên thang 0–100`} />
            </div>
          </div>
          <p className="rs-sum">
            {b.parts.map((x) => (api ? fmt2 : fmt1)(x.points)).join(' + ')} {b.exact ? '=' : '≈'} <strong>{formatScore(b.overall)}</strong> (Điểm tổng)
            {!b.exact && <span className="muted small"> · lệch do làm tròn</span>}
          </p>
        </>
      )}
    </section>
  );
}

/** "Vì sao có điểm này" (V2.11): câu giải thích của AI Service; câu đầu là tóm tắt, câu "Gợi ý:" hiện kiểu gợi ý. null → ẩn. */
function ScoreReasons({ data }) {
  const list = explanationsOf(data);
  if (!list) return null;
  const [lead, ...rest] = list;
  return (
    <section className="card rs-why" aria-labelledby="rs-why-title">
      <h2 id="rs-why-title">Vì sao có điểm này</h2>
      <p className="rs-why-lead">{lead}</p>
      {rest.length > 0 && (
        <ul className="rs-why-list">
          {rest.map((t, i) => (isTip(t)
            ? <li key={i} className="rs-tip"><Icon name="sparkle" size={16} /><span>{t}</span></li>
            : <li key={i}>{t}</li>))}
        </ul>
      )}
      <p className="muted small">Tham khảo, dựa trên 140 sản phẩm CJ, không phải doanh số thật.</p>
    </section>
  );
}

export default function ResearchTab({ product, productId, onChanged, onEdit }) {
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
            <strong>{PROHIBITED_TEXT}.</strong> {blocked}
            <p className="muted small">Sản phẩm thuộc nhóm cấm đăng bán nên không được chấm điểm, không nằm trong bảng xếp hạng và không thể sang bước Nội dung. Nếu thông tin bị nhập nhầm, hãy sửa tên, danh mục hoặc mô tả rồi phân tích lại.</p>
            <div className="row wrap rs-blocked-actions">
              {onEdit && <Button variant="secondary" onClick={onEdit}><Icon name="pen" size={16} />Sửa thông tin sản phẩm</Button>}
              <Button variant="secondary" onClick={analyze} loading={busy}><Icon name="refresh" size={16} />Phân tích lại</Button>
            </div>
          </div>
        </div>
        {runError && (
          <div className="alert alert-amber" role="alert">
            <span>{runErrorText(runError, true)}</span>
          </div>
        )}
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
          <span>{runErrorText(runError, !!data)}</span>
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
          action={<Button onClick={analyze} loading={busy}><Icon name="sparkle" size={16} />Phân tích bằng AI</Button>} />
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
  const imageUrl = productImageUrl(product, { [product?.referenceId]: index[product?.referenceId]?.imageUrl }, BASE_URL);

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
              sub="Gộp lợi nhuận, nhu cầu và mức cạnh tranh, xem cách tính bên dưới"
              help="Điểm tổng = 10% Lợi nhuận + 45% Nhu cầu thị trường + 45% Ít cạnh tranh, dùng để xếp hạng các sản phẩm của bạn với nhau." />
            <ScoreCard icon="chart" tone="blue" label="Điểm cạnh tranh" value={formatScore(data.competitivenessScore)} of="/100"
              sub="Càng cao càng ít đối thủ tương tự"
              help="Bằng 100 × (1 − C), với C là độ giống trung bình (đã chuẩn hóa) với 5 sản phẩm tham chiếu giống nhất.">
              {lowSimilarity && (
                <p className="rs-warn" role="note"><Icon name="alert" size={14} />Điểm cao vì không tìm thấy sản phẩm đủ giống để so sánh, không có nghĩa là thị trường ít cạnh tranh.</p>
              )}
            </ScoreCard>
            <ScoreCard icon="award" tone="purple" label="Thứ hạng" value={rank ?? '—'} of={total ? `/${total}` : ''}
              sub={total ? `Trong ${total} sản phẩm đã phân tích của bạn, xếp theo điểm tổng` : 'Trong các sản phẩm đã phân tích của bạn, xếp theo điểm tổng'}
              help="Bằng điểm tổng thì cùng hạng." />
          </div>
        </div>
      </section>

      <ScoreBreakdown product={product} data={data} onReanalyze={analyze} busy={busy} />
      <ScoreReasons data={data} />

      <section className="card rs-summary" aria-labelledby="rs-sum">
        <span className="stat-icon tint-orange" aria-hidden="true"><Icon name="sparkle" size={18} /></span>
        <div><h2 id="rs-sum">Tóm tắt</h2><p>{summary}</p></div>
      </section>

      <details className="card rs-method">
        <summary><Icon name="info" size={18} /><span>Phương pháp đánh giá</span><Icon name="chevronDown" size={18} className="rs-chev" /></summary>
        <div className="rs-method-body">
          <p><strong>Công thức:</strong> Điểm tổng = (0,10 × P + 0,45 × D + 0,45 × (1 − C)) × 100</p>
          <div className="rs-table-wrap">
            <table className="rs-table">
              <caption className="sr-only">Ba tiêu chí chấm điểm</caption>
              <thead><tr><th scope="col">Tiêu chí</th><th scope="col">Trọng số</th><th scope="col">Cách tính</th><th scope="col">Nguồn dữ liệu</th></tr></thead>
              <tbody>
                <tr>
                  <th scope="row">P · Lợi nhuận</th><td data-label="Trọng số">10%</td>
                  <td data-label="Cách tính">(Giá bán − giá vốn) / giá bán, giới hạn 0–1; chưa có giá vốn thì P = 0.</td>
                  <td data-label="Nguồn dữ liệu">Giá bán và giá vốn của sản phẩm (Bước 1).</td>
                </tr>
                <tr>
                  <th scope="row">D · Nhu cầu thị trường</th><td data-label="Trọng số">45%</td>
                  <td data-label="Cách tính">Với mỗi sản phẩm trong 5 sản phẩm tham chiếu giống nhất: log(1 + số lượt niêm yết / số tháng tuổi), tuổi tính từ ngày CJ tạo sản phẩm tới ngày lấy dữ liệu (tối thiểu 1 tháng). D là trung bình 5 giá trị đó, chuẩn hóa 0–1 theo bộ tham chiếu.</td>
                  <td data-label="Nguồn dữ liệu">Số lượt niêm yết, ngày tạo sản phẩm trên CJ và ngày lấy dữ liệu của bộ tham chiếu.</td>
                </tr>
                <tr>
                  <th scope="row">C · Mức cạnh tranh</th><td data-label="Trọng số">45% (tính 1 − C)</td>
                  <td data-label="Cách tính">Độ giống trung bình với 5 sản phẩm đó, chuẩn hóa 0–1. Điểm cạnh tranh = (1 − C) × 100.</td>
                  <td data-label="Nguồn dữ liệu">Tên và mô tả sản phẩm, so với bộ tham chiếu.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div>
            <p className="strong">Sản phẩm tham chiếu gần nhất{avgSim != null ? ` · tương đồng trung bình ${formatPercent(avgSim * 100)}` : ''}</p>
            {!nearest.length ? <p className="muted">Không tìm thấy sản phẩm tương tự.</p> : (
              <ul className="rs-near">
                {nearest.map((s) => (
                  <li key={s.referenceId}>
                    <span className="rs-near-name"><span className="clamp-1" title={displayName(s)}>{displayName(s)}</span>
                      {hasVi(s) && s.name && <span className="muted small clamp-1" title={s.name} lang="en">{s.name}</span>}
                      <span className="muted small">{index[s.referenceId]?.category || 'Nhóm tham chiếu khác'}</span></span>
                    <span className="meter" aria-hidden="true"><span style={{ width: `${Number(s.similarityScore) * 100}%` }} /></span>
                    <strong className="num">{formatPercent(Number(s.similarityScore) * 100)}</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <ul className="rs-notes">
            <li>Điểm được so với 140 sản phẩm CJ tham chiếu (trang sức và 10 ngành hàng); Kho gồm 132 trong số đó. Điểm ở các ngành ngoài trang sức chỉ mang tính minh họa.</li>
            <li>Sản phẩm thuộc nhóm hàng cấm không được chấm điểm.</li>
            <li>Trọng số là giá trị khởi tạo, chưa được kiểm chứng thực nghiệm; điểm không phải dự báo doanh số.</li>
          </ul>
        </div>
      </details>

      <AiNote />
    </div>
  );
}
