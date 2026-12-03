import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardApi } from '../api/dashboard';
import { productApi } from '../api/products';
import { catalogApi } from '../api/catalog';
import { useAsync } from '../hooks/useAsync';
import RangePicker, { presetRange } from '../components/RangePicker';
import Button from '../components/Button';
import Icon from '../components/Icon';
import StatCard from '../components/StatCard';
import PageHeader from '../components/PageHeader';
import ProductThumb from '../components/ProductThumb';
import RevenueChart from '../components/RevenueChart';
import FinanceAdvisor from '../components/FinanceAdvisor';
import { SkeletonCards, SkeletonHero, SkeletonList, SkeletonTable } from '../components/Skeleton';
import { useCatalogImages } from '../hooks/useCatalogImages';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { CatalogCard } from './CatalogPage';
import { formatDate, formatInt, formatPercent, formatVnd } from '../utils/format';
import { filterTest } from '../utils/productSteps';
import { bucketLabel, changeOf, dayMonth, marginChangeOf, previousRange, splitRange } from '../utils/periods';

/**
 * Trang chủ – bố cục sau góp ý: doanh thu là thông tin nổi bật nhất.
 * 1. Khối Doanh thu (số lớn + % so với kỳ trước, 3 chỉ số phụ, biểu đồ đường theo tuần/ngày)
 * 2. Sản phẩm cần hoàn thiện | Cảnh báo hiệu quả kinh doanh (điều gì đang sai)
 * 3. Cố vấn tài chính (nên làm gì: nhóm khuyến nghị từ điểm AI + #35, mở đúng tab cần làm)
 * 4. Hiệu quả theo sản phẩm → 5. Gợi ý từ kho.
 * Chỉ dùng API có sẵn: #34 (kỳ đang chọn, kỳ liền trước, và 1 lần cho mỗi điểm biểu đồ), #35, #36, #4, #49.
 */

const profitTone = (v) => (v == null ? '' : Number(v) < 0 ? 'text-red' : Number(v) > 0 ? 'text-green' : '');

/** Viên % so với kỳ trước: mũi tên + màu + chữ cho trình đọc màn hình (không chỉ dựa vào màu). */
function ChangePill({ change, big = false }) {
  if (!change) return null;
  return (
    <span className={`chg chg-${change.tone} ${big ? 'chg-big' : ''}`}>
      {change.dir !== 0 && <span aria-hidden="true">{change.dir > 0 ? '▲' : '▼'}</span>}
      {change.sr ? <><span className="sr-only">{change.sr}</span><span aria-hidden="true">{change.text}</span></> : change.text}
    </span>
  );
}

const subText = (change) => (!change ? undefined : change.noBase ? change.text : `${change.dir > 0 ? '▲' : change.dir < 0 ? '▼' : ''} ${change.text} so với kỳ trước`.trim());
const subTone = (change) => (!change || change.tone === 'neutral' ? 'muted' : change.tone === 'good' ? 'text-green' : 'text-red');

/** Khối Doanh thu: số lớn nhất trang, so sánh kỳ trước, 3 chỉ số phụ (StatCard), biểu đồ đường. */
function RevenueHero({ range, cur, prev, prevRange, series, split }) {
  const p = prev || null;
  const revChange = changeOf(cur.totalRevenue, p?.totalRevenue);
  const costChange = changeOf(cur.totalCost, p?.totalCost, false);
  const profitChange = changeOf(cur.profit, p?.profit);
  const marginChange = cur.profitMargin == null ? null : marginChangeOf(cur.profitMargin, p?.profitMargin, !!p);
  const caption = `Doanh thu ${bucketLabel(split.size)} từ ${formatDate(range.from)} đến ${formatDate(range.to)}`;

  return (
    <section className="card rev-hero" aria-labelledby="rev-title">
      <div className="rev-top">
        <div className="rev-main">
          <div className="rev-label">
            <span className="stat-icon tint-blue" aria-hidden="true"><Icon name="wallet" size={20} /></span>
            <h2 id="rev-title">Doanh thu</h2>
            <span className="rev-period">{dayMonth(range.from)} – {formatDate(range.to)}</span>
          </div>
          <p className="rev-value">{formatVnd(cur.totalRevenue)}</p>
          <p className="rev-compare">
            <ChangePill change={revChange} big />
            {revChange && !revChange.noBase && <span className="muted">so với kỳ trước ({dayMonth(prevRange.from)} – {formatDate(prevRange.to)})</span>}
          </p>
        </div>
        <div className="rev-side" aria-label="Chỉ số phụ">
          <StatCard label="Chi phí" icon="receipt" iconTone="slate" value={formatVnd(cur.totalCost)} sub={subText(costChange)} subTone={subTone(costChange)} />
          <StatCard label="Lợi nhuận" icon="trendUp" iconTone={Number(cur.profit) < 0 ? 'red' : 'green'} value={formatVnd(cur.profit)}
            tone={profitTone(cur.profit).replace('text-', '') || undefined} sub={subText(profitChange)} subTone={subTone(profitChange)} />
          <StatCard label="Biên lợi nhuận" icon="percent" iconTone="amber" value={formatPercent(cur.profitMargin)}
            sub={cur.profitMargin == null ? 'Chưa có doanh thu trong kỳ' : subText(marginChange)} subTone={subTone(marginChange)} />
        </div>
      </div>

      <div className="rev-chart">
        <div className="rev-chart-head">
          <h3>Xu hướng doanh thu {bucketLabel(split.size)}</h3>
          <span className="muted small">Đơn vị: ₫ · {split.buckets.length} điểm</span>
        </div>
        {series.error ? (
          <div className="rev-chart-msg" role="alert">
            <span>Không tải được dữ liệu biểu đồ.</span>
            <Button variant="secondary" onClick={series.reload}>Thử lại</Button>
          </div>
        ) : !series.data ? (
          <div className="rev-chart-msg" role="status"><span className="sk rev-chart-sk" aria-hidden="true" /><span className="sr-only">Đang tải biểu đồ…</span></div>
        ) : series.data.every((p) => !Number(p.revenue)) ? (
          // Cả khoảng không có doanh thu: khung thấp kèm việc cần làm, thay cho biểu đồ phẳng cao ~250px
          <div className="rev-chart-empty" role="status">
            <span className="rev-chart-empty-ico" aria-hidden="true"><Icon name="chart" size={20} /></span>
            <span className="rev-chart-empty-text">
              <strong>Chưa có doanh thu trong khoảng đã chọn</strong>
              <span className="muted small">Mở một sản phẩm, ghi doanh thu ở tab Tài chính để thấy xu hướng tại đây.</span>
            </span>
            <Link className="btn btn-secondary" to="/products">Ghi doanh thu ở tab Tài chính<Icon name="arrowRight" size={16} /></Link>
          </div>
        ) : (
          <RevenueChart points={series.data} caption={caption} size={split.size} />
        )}
      </div>
    </section>
  );
}

/** Các bước theo đúng thứ tự quy trình. key = tham số ?filter= của trang Sản phẩm; điều kiện lấy từ utils/productSteps.js. */
const STEPS = [
  { key: 'nosource', step: 'Nguồn hàng', icon: 'truck', tone: 'orange', text: 'chưa có nguồn hàng hoặc giá vốn', action: 'Gắn nguồn' },
  { key: 'unanalyzed', step: 'Phân tích AI', icon: 'sparkle', tone: 'blue', text: 'chưa phân tích AI', action: 'Phân tích ngay' },
  { key: 'nocontent', step: 'Nội dung', icon: 'pen', tone: 'purple', text: 'chưa có nội dung', action: 'Tạo nội dung' },
  { key: 'notready', step: 'Sẵn sàng', icon: 'check', tone: 'amber', text: 'có nội dung nhưng chưa sẵn sàng', action: 'Duyệt nội dung' },
];

/** "Sản phẩm cần hoàn thiện": đếm từ #4 (trạng thái hiện tại, không theo khoảng ngày). Dòng 0 thì ẩn. */
function ProductReadiness({ products }) {
  const total = products.length;
  const ready = products.filter(filterTest('ready')).length;
  const rows = STEPS.map((s, i) => ({ ...s, no: i + 1, n: products.filter(filterTest(s.key)).length })).filter((s) => s.n > 0);
  const pct = total ? Math.round((ready / total) * 100) : 0;
  return (
    <section className="card home-col" aria-labelledby="readiness">
      <div className="block-head">
        <h2 id="readiness">Sản phẩm cần hoàn thiện</h2>
        <p className="muted">Các bước còn thiếu để sản phẩm sẵn sàng đăng bán</p>
      </div>
      <div className="ready-meter">
        <span className="small"><strong>{formatInt(ready)}/{formatInt(total)}</strong> sản phẩm đã sẵn sàng đăng bán</span>
        <span className="ready-track" aria-hidden="true"><span className="ready-fill" style={{ width: `${pct}%` }} /></span>
      </div>
      {!rows.length ? (
        <EmptyState compact art="check" title="Tất cả sản phẩm đã sẵn sàng đăng bán"
          text="Mọi sản phẩm đã có nguồn hàng và giá vốn, đã phân tích AI và có nội dung sẵn sàng." />
      ) : (
        <ol className="step-list">
          {rows.map((s) => (
            <li key={s.key}>
              <Link to={`/products?filter=${s.key}`} className="step-row">
                <span className={`step-ico tint-${s.tone}`} aria-hidden="true"><Icon name={s.icon} size={18} /></span>
                <span className="step-body">
                  <span className="step-name">Bước {s.no} · {s.step}</span>
                  <span className="step-text"><strong>{formatInt(s.n)}</strong> sản phẩm {s.text}</span>
                </span>
                <span className="step-action">{s.action}<Icon name="arrowRight" size={16} /></span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      {rows.length > 1 && <p className="muted small home-note">Một sản phẩm có thể thiếu nhiều bước nên được đếm ở nhiều dòng.</p>}
    </section>
  );
}

const pct2 = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const signedPct = (v) => `${Number(v) < 0 ? '−' : ''}${pct2.format(Math.abs(Number(v)))}%`;

/** Lý do cảnh báo bằng lời, dựng từ type + số liệu của #36 (không tự đặt ngưỡng). Loại lạ → dùng message của API. */
function reasonOf(a) {
  switch (a.type) {
    case 'LOSS': return `Đang lỗ ${formatVnd(Math.abs(Number(a.profit)))}${a.profitMargin != null ? ` (biên ${signedPct(a.profitMargin)})` : ''}`;
    case 'LOW_MARGIN': return `Biên lợi nhuận ${signedPct(a.profitMargin)}, thấp hơn ngưỡng`;
    case 'NO_REVENUE': return `Đã có chi phí ${formatVnd(a.totalCost)} nhưng chưa có doanh thu`;
    default: return a.message;
  }
}
const ALERT_STYLE = { LOSS: { tone: 'red', group: 'đang lỗ' }, NO_REVENUE: { tone: 'gray', group: 'chưa có doanh thu' }, LOW_MARGIN: { tone: 'amber', group: 'biên thấp' } };
const ALERT_LIMIT = 5;

/** "Cảnh báo hiệu quả kinh doanh": #36 theo khoảng ngày đang chọn, mỗi dòng dẫn tới tab Tài chính. */
function BusinessAlerts({ alerts, products, images, range }) {
  const [all, setAll] = useState(false);
  const byId = Object.fromEntries((products || []).map((p) => [p.id, p]));
  const shown = all ? alerts : alerts.slice(0, ALERT_LIMIT);
  const groups = Object.entries(ALERT_STYLE).map(([type, s]) => ({ ...s, type, n: alerts.filter((a) => a.type === type).length })).filter((g) => g.n);
  return (
    <section className="card home-col" aria-labelledby="alerts">
      <div className="block-head">
        <h2 id="alerts">Cảnh báo hiệu quả kinh doanh</h2>
        <p className="muted">Sản phẩm đang lỗ hoặc có biên lợi nhuận thấp trong khoảng thời gian đã chọn</p>
      </div>
      {groups.length > 0 && (
        <p className="alert-sum small">{groups.map((g) => <span key={g.type} className={`alert-chip chip-${g.tone}`}>{g.n} {g.group}</span>)}</p>
      )}
      {!alerts.length ? (
        <EmptyState compact art="check" title="Kinh doanh ổn định"
          text={`Không có sản phẩm nào đang lỗ hoặc có biên lợi nhuận thấp từ ${formatDate(range.from)} đến ${formatDate(range.to)}.`} />
      ) : (
        <ul className="alert-rows">
          {shown.map((a) => {
            const s = ALERT_STYLE[a.type] || { tone: 'gray' };
            return (
              <li key={`${a.productId}-${a.type}`}>
                <Link to={`/products/${a.productId}/finance`} className={`alert-row alert-${s.tone}-edge`}>
                  <ProductThumb product={byId[a.productId] || { name: a.productName }} images={images} size={40} />
                  <span className="alert-body">
                    <strong className="clamp-2" title={a.productName}>{a.productName}</strong>
                    <span className={`alert-reason reason-${s.tone}`} title={a.message}>{reasonOf(a)}</span>
                    <span className="muted small">Doanh thu {formatVnd(a.totalRevenue)} · Chi phí {formatVnd(a.totalCost)}</span>
                  </span>
                  <span className="step-action">Xem tài chính<Icon name="arrowRight" size={16} /></span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {alerts.length > ALERT_LIMIT && (
        <button type="button" className="link-btn alert-more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Thu gọn' : `Xem thêm ${alerts.length - ALERT_LIMIT} cảnh báo`}
        </button>
      )}
      <p className="muted small home-note">Cảnh báo chỉ mang tính hỗ trợ quyết định. <a href="#advisor">Xem hướng xử lý ở Cố vấn tài chính</a></p>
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
              <Link to={`/products/${best.productId}/finance`} className="clamp-2" title={best.name}>{best.name}</Link>
              <span className={`small strong ${profitTone(best.profit)}`}>{formatVnd(best.profit)}</span></div>
            {worst && (
              <div className="sum-pick"><span className="muted small">{Number(worst.profit) < 0 ? 'Lỗ nhiều nhất' : 'Lợi nhuận thấp nhất'}</span>
                <Link to={`/products/${worst.productId}/finance`} className="clamp-2" title={worst.name}>{worst.name}</Link>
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
  const split = useMemo(() => splitRange(range), [range]);

  const overview = useAsync(() => dashboardApi.overview(range), [range.from, range.to]);
  const prev = useAsync(() => dashboardApi.overview(prevRange), [prevRange.from, prevRange.to]);
  // Biểu đồ: 1 lần gọi #34 cho mỗi nhóm ngày (tối đa 13), chạy song song
  const series = useAsync(async () => {
    const res = await Promise.all(split.buckets.map((b) => dashboardApi.overview(b)));
    return split.buckets.map((b, i) => ({
      ...b, revenue: Number(res[i].totalRevenue) || 0, cost: Number(res[i].totalCost) || 0, profit: Number(res[i].profit) || 0,
    }));
  }, [range.from, range.to]);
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
    <div className="page home-page">
      <PageHeader title="Trang chủ"
        description={`Hiệu quả kinh doanh từ ${formatDate(range.from)} đến ${formatDate(range.to)}`}
        actions={<RangePicker onChange={onRange} />} />

      {overview.loading && !o ? <SkeletonHero /> : overview.error ? <ErrorState error={overview.error} onRetry={overview.reload} />
        : <RevenueHero range={range} cur={o} prev={prev.error || prev.loading ? null : prev.data} prevRange={prevRange} series={series} split={split} />}

      <div className="home-cols">
        {products.error ? <ErrorState error={products.error} onRetry={products.reload} title="Không tải được danh sách sản phẩm" />
          : products.data ? <ProductReadiness products={products.data} /> : <SkeletonList rows={3} />}
        {alerts.error ? <ErrorState error={alerts.error} onRetry={alerts.reload} />
          : alerts.data ? <BusinessAlerts alerts={alerts.data.items} products={products.data} images={images} range={range} /> : <SkeletonList rows={2} />}
      </div>

      {/* Cố vấn tài chính: dùng lại #35 (perf) và #4 (products) đã tải, lỗi thì các khối kia đã báo */}
      {perf.data && products.data ? <FinanceAdvisor perfItems={perf.data.items} products={products.data} images={images} />
        : !perf.error && !products.error && <SkeletonList rows={3} />}

      {perf.loading && !perf.data ? <SkeletonTable rows={4} cols={6} /> : perf.error ? <ErrorState error={perf.error} onRetry={perf.reload} />
        : <Performance items={perf.data.items} products={products.data} images={images} />}

      <CatalogSuggest />
    </div>
  );
}
