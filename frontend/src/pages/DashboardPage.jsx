import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardApi } from '../api/dashboard';
import { productApi } from '../api/products';
import { catalogApi } from '../api/catalog';
import { useAsync } from '../hooks/useAsync';
import RangePicker, { presetRange } from '../components/RangePicker';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Icon from '../components/Icon';
import StatCard from '../components/StatCard';
import PageHeader from '../components/PageHeader';
import ProductThumb from '../components/ProductThumb';
import { SkeletonCards, SkeletonList, SkeletonStats, SkeletonTable } from '../components/Skeleton';
import { useCatalogImages } from '../hooks/useCatalogImages';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { CatalogCard } from './CatalogPage';
import { formatDate, formatInt, formatPercent, formatVnd } from '../utils/format';
import { ALERT_TYPE, labelOf } from '../utils/labels';

/**
 * Trang chủ – phương án A "bảng điều hành" (bản thiết kế đã chốt):
 * 1. 4 chỉ số tiền + so với kỳ trước → 2. Việc cần ưu tiên | Cần chú ý → 3. Gợi ý từ kho →
 * 4. Hiệu quả theo sản phẩm (biểu đồ trong bảng, lọc Có phát sinh / Chưa phát sinh / Tất cả) + Tóm tắt.
 * Chỉ dùng API có sẵn: #34 (gọi 2 lần: kỳ đang chọn và kỳ liền trước), #35, #36, #4, #49. Không sửa Backend.
 */

/** Kỳ liền trước cùng độ dài: [from − n, from − 1]. Tính theo UTC để không lệch ngày do múi giờ. */
export function previousRange({ from, to }) {
  const d = (s) => { const [y, m, dd] = s.split('-').map(Number); return Date.UTC(y, m - 1, dd); };
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  const day = 86400000;
  const days = Math.round((d(to) - d(from)) / day) + 1;
  const prevTo = d(from) - day;
  return { from: iso(prevTo - (days - 1) * day), to: iso(prevTo) };
}

const fmtPct1 = (v) => `${Math.abs(v).toFixed(1).replace('.', ',')}%`;

/** Chênh lệch so với kỳ trước. higherIsBetter=false cho Chi phí (tăng là xấu). */
function delta(cur, prev, higherIsBetter = true) {
  const c = Number(cur);
  const p = Number(prev);
  if (prev == null || !p) return { text: 'Kỳ trước chưa có số liệu', tone: '' };
  const pct = ((c - p) / Math.abs(p)) * 100;
  if (Math.abs(pct) < 0.05) return { text: 'Không đổi so với kỳ trước', tone: '' };
  const up = pct > 0;
  return { text: `${up ? '▲' : '▼'} ${fmtPct1(pct)} so với kỳ trước`, tone: up === higherIsBetter ? 'text-green' : 'text-red' };
}

function marginDelta(cur, prev) {
  if (cur == null || prev == null) return { text: 'Kỳ trước chưa có số liệu', tone: '' };
  const d = Number(cur) - Number(prev);
  if (Math.abs(d) < 0.005) return { text: 'Không đổi so với kỳ trước', tone: '' };
  return { text: `${d > 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(2).replace('.', ',')} điểm % so với kỳ trước`, tone: d > 0 ? 'text-green' : 'text-red' };
}

const profitTone = (v) => (v == null ? '' : Number(v) < 0 ? 'text-red' : Number(v) > 0 ? 'text-green' : '');

function Kpis({ cur, prev }) {
  const profitNeg = Number(cur.profit) < 0;
  const cards = [
    { label: 'Doanh thu', icon: 'wallet', iconTone: 'blue', value: formatVnd(cur.totalRevenue), d: delta(cur.totalRevenue, prev?.totalRevenue) },
    { label: 'Chi phí', icon: 'receipt', iconTone: 'slate', value: formatVnd(cur.totalCost), d: delta(cur.totalCost, prev?.totalCost, false) },
    { label: 'Lợi nhuận', icon: 'trendUp', iconTone: profitNeg ? 'red' : 'green', value: formatVnd(cur.profit), tone: profitTone(cur.profit).replace('text-', ''), d: delta(cur.profit, prev?.profit) },
    { label: 'Biên lợi nhuận', icon: 'percent', iconTone: 'amber', value: formatPercent(cur.profitMargin), d: cur.profitMargin == null ? { text: 'Chưa có doanh thu trong kỳ', tone: '' } : marginDelta(cur.profitMargin, prev?.profitMargin) },
  ];
  return (
    <section className="kpis" aria-label="Chỉ số chính">
      {cards.map((c) => (
        <StatCard key={c.label} label={c.label} value={c.value} tone={c.tone || undefined} icon={c.icon} iconTone={c.iconTone}
          sub={c.d.text} subTone={c.d.tone || 'muted'} />
      ))}
    </section>
  );
}

const TASKS = [
  { key: 'unanalyzed', label: 'Chưa phân tích AI', icon: 'search', tone: 'blue', test: (p) => p.overallScore == null },
  { key: 'nosource', label: 'Chưa có nguồn hàng', icon: 'truck', tone: 'orange', test: (p) => !p.sourceCount },
  { key: 'nocontent', label: 'Chưa có nội dung', icon: 'pen', tone: 'purple', test: (p) => !p.latestContentStatus },
  { key: 'notready', label: 'Có nội dung, chưa sẵn sàng', icon: 'info', tone: 'amber', test: (p) => !!p.latestContentStatus && !p.readyContentId },
];

/** "Việc cần ưu tiên": đếm từ #4 (trạng thái hiện tại, không theo khoảng ngày). Dòng 0 thì ẩn. */
function PriorityTasks({ products }) {
  const rows = TASKS.map((t) => ({ ...t, n: products.filter(t.test).length })).filter((t) => t.n > 0);
  return (
    <section className="card home-col" aria-labelledby="tasks">
      <div className="card-head"><h2 id="tasks">Việc cần ưu tiên</h2>
        <span className="muted small">{products.length} sản phẩm · {products.filter((p) => p.readyContentId).length} sẵn sàng đăng</span></div>
      {!rows.length ? <EmptyState compact art="check" title="Không có việc tồn đọng" text="Mọi sản phẩm đã có nguồn hàng, phân tích AI và nội dung sẵn sàng." /> : (
        <ul className="task-list">
          {rows.map((t) => (
            <li key={t.key}>
              <Link to={`/products?filter=${t.key}`} className="task-row card-link">
                <span className={`task-ico tint-${t.tone}`}><Icon name={t.icon} size={16} /></span>
                <span className="grow clamp-1">{t.label}</span>
                <span className="task-count">{formatInt(t.n)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** "Cần chú ý": cảnh báo tài chính #36 theo khoảng ngày đang chọn. */
function Attention({ alerts, products, images }) {
  const byId = Object.fromEntries((products || []).map((p) => [p.id, p]));
  return (
    <section className="card home-col" aria-labelledby="attention">
      <div className="card-head"><h2 id="attention">Cần chú ý</h2>
        {alerts.length > 0 && <Badge tone="red">{alerts.length}</Badge>}</div>
      {!alerts.length ? <EmptyState compact art="check" title="Không có gì cần chú ý" text="Chưa có sản phẩm lỗ hoặc biên lợi nhuận thấp trong kỳ." /> : (
        <ul className="task-list">
          {alerts.map((a) => {
            const t = labelOf(ALERT_TYPE, a.type);
            return (
              <li key={`${a.productId}-${a.type}`}>
                <Link to={`/products/${a.productId}/finance`} className={`task-row card-link attn attn-${t.tone}`}>
                  <ProductThumb product={byId[a.productId] || { name: a.productName }} images={images} size={40} />
                  <span className="grow attn-body">
                    <span className="attn-top"><strong className="clamp-1">{a.productName}</strong><Badge tone={t.tone}>{t.label}</Badge></span>
                    <span className="muted small">Lợi nhuận <strong className={profitTone(a.profit)}>{formatVnd(a.profit)}</strong> · Biên {formatPercent(a.profitMargin)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <p className="muted small home-note">Cảnh báo chỉ mang tính hỗ trợ quyết định.</p>
    </section>
  );
}

/** "Gợi ý từ kho": 4 món điểm cao nhất CHƯA chọn (#49). Lỗi hoặc đã chọn hết thì ẩn khối. */
function CatalogSuggest() {
  const { data, loading } = useAsync(() => catalogApi.list({ sort: 'score' }), []);
  const picks = (data?.items || []).filter((i) => !i.adoptedProductId).slice(0, 4);
  if (loading && !data) {
    return <section className="card" aria-label="Gợi ý từ kho"><SkeletonCards count={4} className="cat-grid cat-grid-home" /></section>;
  }
  if (!picks.length) return null;
  return (
    <section className="card" aria-labelledby="suggest">
      <div className="card-head"><h2 id="suggest">Gợi ý từ kho</h2><Link to="/catalog" className="small strong">Xem cả kho {data.catalogSize} sản phẩm →</Link></div>
      <div className="cat-grid cat-grid-home">{picks.map((i) => <CatalogCard key={i.id} item={i} />)}</div>
    </section>
  );
}

const FILTERS = [
  { key: 'active', label: 'Có phát sinh' },
  { key: 'idle', label: 'Chưa phát sinh' },
  { key: 'all', label: 'Tất cả' },
];
const PAGE = 8;
const isActive = (r) => Number(r.totalRevenue) > 0 || Number(r.totalCost) > 0;

/**
 * Bảng hiệu quả có thanh so sánh doanh thu/chi phí ngay trong dòng (thay biểu đồ tách rời).
 * Mặc định chỉ hiện sản phẩm có phát sinh: tránh hàng chục dòng "0 ₫". Chế độ khác hiện dần PAGE dòng.
 */
function Performance({ items, products, images }) {
  const byId = Object.fromEntries((products || []).map((p) => [p.id, p]));
  const [filter, setFilter] = useState('active');
  const [shown, setShown] = useState(PAGE);
  const active = items.filter(isActive);
  const idle = items.filter((r) => !isActive(r));
  const list = filter === 'active' ? active : filter === 'idle' ? idle : items;
  const visible = filter === 'active' ? list : list.slice(0, shown);
  const max = Math.max(1, ...items.map((r) => Math.max(Number(r.totalRevenue), Number(r.totalCost))));
  const w = (v) => `${Math.max(0, (Number(v) / max) * 100)}%`;
  const counts = { active: active.length, idle: idle.length, all: items.length };
  // Tóm tắt: chỉ tính trên sản phẩm có phát sinh; "thấp nhất" là lỗ nếu có sản phẩm lỗ
  const byProfit = [...active].sort((a, b) => Number(b.profit) - Number(a.profit));
  const best = byProfit[0];
  const worst = byProfit.length > 1 ? byProfit[byProfit.length - 1] : null;
  const totalProfit = active.reduce((s, r) => s + Number(r.profit), 0);

  return (
    <div className="perf-wrap">
      <section className="card perf" aria-labelledby="perf">
        <div className="card-head">
          <h2 id="perf">Hiệu quả theo sản phẩm</h2>
          <div className="seg seg-small" role="group" aria-label="Lọc sản phẩm">
            {FILTERS.map((f) => (
              <button key={f.key} type="button" className={filter === f.key ? 'on' : ''} aria-pressed={filter === f.key}
                onClick={() => { setFilter(f.key); setShown(PAGE); }}>{f.label} ({counts[f.key]})</button>
            ))}
          </div>
        </div>
        <div className="legend"><span><i className="dot dot-rev" />Doanh thu</span><span><i className="dot dot-cost" />Chi phí</span>
          <span className="muted">Thanh dài = so với giá trị lớn nhất trong bảng</span></div>
        {!visible.length ? (
          <EmptyState compact art="chart" title={filter === 'active' ? 'Chưa có phát sinh trong kỳ' : 'Không có sản phẩm'}
            text={filter === 'active' ? 'Ghi chi phí, doanh thu ở tab Tài chính của từng sản phẩm để xem hiệu quả tại đây.' : undefined}
            action={filter === 'active' ? <Link className="btn btn-secondary" to="/products">Mở danh sách sản phẩm</Link> : undefined} />
        ) : (
          <div className="table-wrap">
            <table className="table perf-table">
              <thead><tr><th>Sản phẩm</th><th className="perf-cmp">So sánh</th><th className="num">Doanh thu</th><th className="num">Chi phí</th><th className="num">Lợi nhuận</th><th className="num">Biên LN</th></tr></thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.productId}>
                    <td><Link to={`/products/${r.productId}/finance`} className="row perf-name">
                      <ProductThumb product={byId[r.productId] || { name: r.name }} images={images} size={36} />
                      <span className="clamp-2" title={r.name}>{r.name}</span></Link></td>
                    <td className="perf-cmp"><span className="cmp" aria-label={`Doanh thu ${formatVnd(r.totalRevenue)}, chi phí ${formatVnd(r.totalCost)}`}>
                      <span className="cmp-bar bar-rev" style={{ width: w(r.totalRevenue) }} />
                      <span className="cmp-bar bar-cost" style={{ width: w(r.totalCost) }} /></span></td>
                    <td className="num">{formatVnd(r.totalRevenue)}</td>
                    <td className="num">{formatVnd(r.totalCost)}</td>
                    <td className={`num strong ${profitTone(r.profit)}`}>{formatVnd(r.profit)}</td>
                    <td className="num">{formatPercent(r.profitMargin)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {filter !== 'active' && list.length > shown && (
          <Button variant="secondary" className="perf-more" onClick={() => setShown(shown + PAGE)}>Xem thêm ({list.length - shown})</Button>
        )}
      </section>
      <aside className="card perf-sum" aria-label="Tóm tắt">
        <h2>Tóm tắt</h2>
        <div className="sum-row"><span className="muted">Có phát sinh</span><strong>{formatInt(active.length)}</strong></div>
        <div className="sum-row"><span className="muted">Chưa phát sinh</span><strong>{formatInt(idle.length)}</strong></div>
        {active.length > 0 && (
          <>
            <div className="sum-row"><span className="muted">Lợi nhuận các sản phẩm này</span><strong className={profitTone(totalProfit)}>{formatVnd(totalProfit)}</strong></div>
            <div className="sum-pick"><span className="muted small">Lợi nhuận cao nhất</span>
              <Link to={`/products/${best.productId}/finance`} className="clamp-1" title={best.name}>{best.name}</Link>
              <span className={`small strong ${profitTone(best.profit)}`}>{formatVnd(best.profit)}</span></div>
            {worst && (
              <div className="sum-pick"><span className="muted small">{Number(worst.profit) < 0 ? 'Lỗ nhiều nhất' : 'Lợi nhuận thấp nhất'}</span>
                <Link to={`/products/${worst.productId}/finance`} className="clamp-1" title={worst.name}>{worst.name}</Link>
                <span className={`small strong ${profitTone(worst.profit)}`}>{formatVnd(worst.profit)}</span></div>
            )}
          </>
        )}
        <Link to="/products" className="btn btn-secondary">Xem toàn bộ sản phẩm</Link>
      </aside>
    </div>
  );
}

export default function DashboardPage() {
  const [range, setRange] = useState(presetRange(30));
  const prevRange = useMemo(() => previousRange(range), [range]);

  const overview = useAsync(() => dashboardApi.overview(range), [range.from, range.to]);
  const prev = useAsync(() => dashboardApi.overview(prevRange), [prevRange.from, prevRange.to]);
  const perf = useAsync(() => dashboardApi.products(range, 'profit'), [range.from, range.to]);
  const alerts = useAsync(() => dashboardApi.alerts(range), [range.from, range.to]);
  const products = useAsync(() => productApi.list(), []);
  const onRange = useCallback((r) => setRange(r), []);

  const o = overview.data;
  const hasCatalogProducts = (products.data || []).some((p) => p.referenceId);
  const images = useCatalogImages(hasCatalogProducts);

  if (products.data && products.data.length === 0) {
    return (
      <div className="page">
        <PageHeader title="Trang chủ" description="Bắt đầu bằng sản phẩm đầu tiên của bạn." />
        <EmptyState art="store" title="Chưa có sản phẩm" text="Chọn một sản phẩm đã được AI chấm điểm trong kho, hoặc tự thêm sản phẩm của bạn."
          action={<Link className="btn btn-primary" to="/catalog">Chọn từ kho</Link>}
          secondaryAction={<Link className="btn btn-secondary" to="/products?new=1">Tự thêm sản phẩm</Link>} />
        <CatalogSuggest />
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader title="Trang chủ"
        description={`Hiệu quả kinh doanh từ ${formatDate(range.from)} đến ${formatDate(range.to)}`}
        actions={<RangePicker onChange={onRange} />} />

      {overview.loading && !o ? <SkeletonStats /> : overview.error ? <ErrorState error={overview.error} onRetry={overview.reload} />
        : <Kpis cur={o} prev={prev.error ? null : prev.data} />}

      <div className="home-cols">
        {products.error ? <ErrorState error={products.error} onRetry={products.reload} title="Không tải được việc cần làm" />
          : products.data ? <PriorityTasks products={products.data} /> : <SkeletonList rows={3} />}
        {alerts.error ? <ErrorState error={alerts.error} onRetry={alerts.reload} />
          : alerts.data ? <Attention alerts={alerts.data.items} products={products.data} images={images} /> : <SkeletonList rows={2} />}
      </div>

      <CatalogSuggest />

      {perf.loading && !perf.data ? <SkeletonTable rows={4} cols={6} /> : perf.error ? <ErrorState error={perf.error} onRetry={perf.reload} />
        : <Performance items={perf.data.items} products={products.data} images={images} />}
    </div>
  );
}
