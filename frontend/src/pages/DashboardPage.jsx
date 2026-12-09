import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardApi } from '../api/dashboard';
import { productApi } from '../api/products';
import { catalogApi } from '../api/catalog';
import { useAsync } from '../hooks/useAsync';
import RangePicker, { presetRange } from '../components/RangePicker';
import Button from '../components/Button';
import Icon from '../components/Icon';
import PageHeader from '../components/PageHeader';
import ProductThumb from '../components/ProductThumb';
import RevenueChart from '../components/RevenueChart';
import Sparkline from '../components/Sparkline';
import DonutChart from '../components/DonutChart';
import FinanceAdvisor from '../components/FinanceAdvisor';
import { SkeletonCards, SkeletonList, SkeletonStats, SkeletonTable } from '../components/Skeleton';
import { useCatalogImages } from '../hooks/useCatalogImages';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { CatalogCard } from './CatalogPage';
import { formatDate, formatDecimal, formatInt, formatPercent, formatVnd } from '../utils/format';
import { bucketLabel, changeOf, dayMonth, marginChangeOf, previousRange, shortVnd, splitRange } from '../utils/periods';
import { isQuietPeriod, revenueByCategory, sparkSeries, todoList, topProfit } from '../utils/dashboardData';
import { nextAction } from '../utils/productSteps';

/**
 * Trang chủ người bán – bố cục dashboard:
 * 1. Đầu trang (kỳ đang xem + bộ chọn kỳ) → 2. 4 thẻ chỉ số có sparkline
 * 3. Doanh thu + lợi nhuận theo tuần/ngày (2/3) | Doanh thu theo danh mục (1/3)
 * 4. Cố vấn tài chính | Việc cần làm → 5. Top lợi nhuận | Cảnh báo hiệu quả
 * 6. Hiệu quả theo sản phẩm (thu gọn) → 7. Gợi ý từ kho.
 * Chỉ dùng API có sẵn: #34 (kỳ đang chọn, kỳ liền trước, và 1 lần cho mỗi điểm biểu đồ – sparkline dùng lại chính các điểm này),
 * #35, #36, #4, #49. Dữ liệu dẫn xuất ở utils/dashboardData.js.
 */

const isLoss = (v) => v != null && Number(v) < 0;

/** Dòng so với kỳ trước: mũi tên + màu + chữ cho trình đọc màn hình (không chỉ dựa vào màu). */
function ChangeLine({ change }) {
  if (!change) return <span className="kpi-chg muted">&nbsp;</span>;
  if (change.noBase) return <span className="kpi-chg muted">{change.text}</span>;
  return (
    <span className="kpi-chg">
      <span className={`chg chg-${change.tone}`}>
        {change.dir !== 0 && <span aria-hidden="true">{change.dir > 0 ? '▲' : '▼'}</span>}
        <span className="sr-only">{change.sr}</span><span aria-hidden="true">{change.text}</span>
      </span>
      <span className="muted">so với kỳ trước</span>
    </span>
  );
}

function KpiCard({ label, value, big = false, loss = false, change, spark, sparkLabel }) {
  return (
    <div className={`card kpi ${big ? 'kpi-big' : ''}`}>
      <span className="kpi-label">{label}</span>
      <span className={`kpi-value ${loss ? 'text-red' : ''}`}>{value}</span>
      <ChangeLine change={change} />
      <div className="kpi-spark">{spark && <Sparkline values={spark} label={sparkLabel} />}</div>
    </div>
  );
}

/** Câu tóm tắt cho sparkline: đầu kỳ, cuối kỳ, cao nhất (bảng số đầy đủ ở biểu đồ Doanh thu và lợi nhuận). */
function sparkText(name, values, fmt, unit) {
  const v = values.filter((x) => x !== null);
  if (v.length < 2) return undefined;
  return `Xu hướng ${name} ${unit}: đầu kỳ ${fmt(v[0])}, cuối kỳ ${fmt(v[v.length - 1])}, cao nhất ${fmt(Math.max(...v))}`;
}

/** Hàng 4 thẻ: Doanh thu (số lớn nhất), Chi phí (tăng là xấu), Lợi nhuận, Biên lợi nhuận; sparkline từ điểm biểu đồ #34. */
function KpiRow({ cur, prev, series, split }) {
  const sp = series.data ? sparkSeries(series.data) : null;
  const unit = bucketLabel(split.size);
  const pct = (v) => `${formatDecimal(v, 1)}%`;
  return (
    <section className="kpi-row" aria-label="Chỉ số kinh doanh trong kỳ">
      <KpiCard big label="Doanh thu" value={formatVnd(cur.totalRevenue)} change={changeOf(cur.totalRevenue, prev?.totalRevenue)}
        spark={sp?.revenue} sparkLabel={sp && sparkText('doanh thu', sp.revenue, formatVnd, unit)} />
      <KpiCard label="Chi phí" value={formatVnd(cur.totalCost)} change={changeOf(cur.totalCost, prev?.totalCost, false)}
        spark={sp?.cost} sparkLabel={sp && sparkText('chi phí', sp.cost, formatVnd, unit)} />
      <KpiCard label={isLoss(cur.profit) ? 'Lợi nhuận (đang lỗ)' : 'Lợi nhuận'} value={formatVnd(cur.profit)} loss={isLoss(cur.profit)}
        change={changeOf(cur.profit, prev?.profit)} spark={sp?.profit} sparkLabel={sp && sparkText('lợi nhuận', sp.profit, formatVnd, unit)} />
      <KpiCard label="Biên lợi nhuận" value={formatPercent(cur.profitMargin)} loss={isLoss(cur.profitMargin)}
        change={cur.profitMargin == null ? { noBase: true, text: 'Chưa có doanh thu trong kỳ' } : marginChangeOf(cur.profitMargin, prev?.profitMargin, !!prev)}
        spark={sp?.margin} sparkLabel={sp && sparkText('biên lợi nhuận', sp.margin, pct, unit)} />
    </section>
  );
}

/** Biểu đồ vùng Doanh thu + đường Lợi nhuận nét đứt theo tuần/ngày. */
function TrendCard({ range, series, split }) {
  const caption = `Doanh thu và lợi nhuận ${bucketLabel(split.size)} từ ${formatDate(range.from)} đến ${formatDate(range.to)}`;
  return (
    <section className="card home-card" aria-labelledby="trend-title">
      <div className="home-head">
        <h2 id="trend-title">Doanh thu và lợi nhuận {bucketLabel(split.size)}</h2>
        <span className="muted small">Đơn vị: ₫ (trục rút gọn: tr = triệu)</span>
      </div>
      {series.error ? (
        <div className="rev-chart-msg" role="alert">
          <span>Không tải được dữ liệu biểu đồ.</span>
          <Button variant="secondary" onClick={series.reload}>Thử lại</Button>
        </div>
      ) : !series.data ? (
        <div className="rev-chart-msg" role="status"><span className="sk rev-chart-sk" aria-hidden="true" /><span className="sr-only">Đang tải biểu đồ…</span></div>
      ) : (
        <RevenueChart points={series.data} caption={caption} size={split.size} />
      )}
    </section>
  );
}

/** Vòng doanh thu theo danh mục: #35 (doanh thu từng sản phẩm) cộng theo danh mục của #4. */
function CategoryCard({ perf, products }) {
  const data = useMemo(() => (perf.data && products ? revenueByCategory(perf.data.items, products) : null), [perf.data, products]);
  return (
    <section className="card home-card" aria-labelledby="cat-title">
      <div className="home-head"><h2 id="cat-title">Doanh thu theo danh mục</h2></div>
      {perf.error ? <ErrorState error={perf.error} onRetry={perf.reload} />
        : !data ? <SkeletonList rows={3} title={false} />
          : !data.total ? (
            <EmptyState compact art="chart" title="Chưa có doanh thu theo danh mục" text="Khi sản phẩm có doanh thu trong kỳ, tỷ lệ theo danh mục hiện ở đây." />
          ) : (
            <DonutChart slices={data.slices} caption="Doanh thu theo danh mục trong kỳ" nameHeader="Danh mục"
              centerLabel="Tổng doanh thu" centerValue={`${shortVnd(data.total)} ₫`} valueFormat={formatVnd} />
          )}
    </section>
  );
}

/** Việc cần làm: tối đa 5 sản phẩm chưa xong 4 bước, mỗi dòng một nút theo bước tiếp theo (như thẻ trang Sản phẩm). */
function TodoCard({ products, images }) {
  const { items, total } = todoList(products, 5);
  return (
    <section className="card home-card" aria-labelledby="todo-title">
      <div className="home-head">
        <h2 id="todo-title">Việc cần làm</h2>
        {total > 0 && <span className="muted small">{formatInt(total)} sản phẩm chưa xong 4 bước</span>}
      </div>
      {!items.length ? (
        <EmptyState compact art="check" title="Mọi sản phẩm đã xong 4 bước chuẩn bị" />
      ) : (
        <ul className="todo-list">
          {items.map(({ p, progress }) => {
            const act = nextAction(p);
            return (
              <li key={p.id} className="todo-row">
                <ProductThumb product={p} images={images} size={36} />
                <span className="todo-body">
                  <Link to={`/products/${p.id}`} className="todo-name clamp-1" title={p.name}>{p.name}</Link>
                  <span className="small muted" title={`Đã xong ${progress.done}/${progress.total} bước`}>Tiếp: <strong>Bước {progress.next.no}</strong> – {progress.next.label}</span>
                </span>
                <Link className="btn btn-secondary btn-sm todo-btn" to={act.to} aria-label={`${act.label}: ${p.name}`}>{act.label}</Link>
              </li>
            );
          })}
        </ul>
      )}
      {total > 0 && <Link className="home-more" to="/products?filter=notready">Xem tất cả<Icon name="arrowRight" size={14} /></Link>}
    </section>
  );
}

/** Top 5 sản phẩm lợi nhuận cao nhất trong kỳ (#35, chỉ lợi nhuận > 0), thanh ngang so với sản phẩm đứng đầu. */
function TopProfitCard({ items, products, images }) {
  const byId = Object.fromEntries((products || []).map((p) => [p.id, p]));
  const top = topProfit(items, 5);
  return (
    <section className="card home-card" aria-labelledby="top-title">
      <div className="home-head"><h2 id="top-title">Top sản phẩm theo lợi nhuận</h2></div>
      {!top.length ? (
        <EmptyState compact art="chart" title="Chưa có sản phẩm có lãi trong kỳ"
          text="Xem các sản phẩm đang lỗ hoặc biên thấp ở khối Cảnh báo hiệu quả." />
      ) : (
        <ol className="top-profit">
          {top.map((r, i) => (
            <li key={r.productId}>
              <Link to={`/products/${r.productId}`} className="tp-row" aria-label={`Hạng ${i + 1}: ${r.name}, lợi nhuận ${formatVnd(r.profit)}`}>
                <ProductThumb product={byId[r.productId] || { name: r.name }} images={images} size={36} />
                <span className="tp-body">
                  <span className="tp-name clamp-1" title={r.name}>{r.name}</span>
                  <span className="tp-track" aria-hidden="true"><span className="tp-fill" style={{ width: `${Math.max(2, r.ratio * 100)}%` }} /></span>
                </span>
                <span className="tp-value">{formatVnd(r.profit)}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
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
const ALERT_STYLE = {
  LOSS: { tone: 'red', icon: 'alert', group: 'đang lỗ' },
  NO_REVENUE: { tone: 'slate', icon: 'receipt', group: 'chưa có doanh thu' },
  LOW_MARGIN: { tone: 'amber', icon: 'percent', group: 'biên thấp' },
};
const ALERT_LIMIT = 5;

/** "Cảnh báo hiệu quả": #36 theo kỳ đang chọn; mỗi dòng biểu tượng theo loại + tên + lý do + mũi tên mở sản phẩm. */
function BusinessAlerts({ alerts, range }) {
  const [all, setAll] = useState(false);
  const shown = all ? alerts : alerts.slice(0, ALERT_LIMIT);
  return (
    <section className="card home-card" aria-labelledby="alerts">
      <div className="home-head">
        <h2 id="alerts">Cảnh báo hiệu quả</h2>
        {alerts.length > 0 && <span className="muted small">{formatInt(alerts.length)} sản phẩm</span>}
      </div>
      {!alerts.length ? (
        <EmptyState compact art="check" title="Kinh doanh ổn định"
          text={`Không có sản phẩm nào đang lỗ hoặc có biên lợi nhuận thấp từ ${formatDate(range.from)} đến ${formatDate(range.to)}.`} />
      ) : (
        <ul className="al-list">
          {shown.map((a) => {
            const s = ALERT_STYLE[a.type] || { tone: 'slate', icon: 'info', group: '' };
            return (
              <li key={`${a.productId}-${a.type}`}>
                <Link to={`/products/${a.productId}/finance`} className="al-row" title={a.message}>
                  <span className={`step-ico tint-${s.tone}`} aria-hidden="true"><Icon name={s.icon} size={16} /></span>
                  <span className="al-body">
                    <strong className="clamp-1">{a.productName}</strong>
                    <span className={`al-reason al-${s.tone}`}>{s.group && <span className="sr-only">{s.group}: </span>}{reasonOf(a)}</span>
                  </span>
                  <Icon name="arrowRight" size={16} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {alerts.length > ALERT_LIMIT && (
        <button type="button" className="link-btn home-more" aria-expanded={all} onClick={() => setAll(!all)}>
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
const profitTone = (v) => (v == null ? '' : Number(v) < 0 ? 'text-red' : Number(v) > 0 ? 'text-green' : '');

/**
 * Bảng hiệu quả theo sản phẩm, thu gọn mặc định (chi phí, biên của từng sản phẩm và sản phẩm chưa phát sinh).
 * Mặc định chỉ hiện sản phẩm có phát sinh; chế độ khác hiện dần PAGE dòng.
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

  return (
    <details className="card perf">
      <summary className="perf-summary">
        <Icon name="chevronRight" size={18} />
        <span className="perf-title">Hiệu quả theo sản phẩm</span>
        <span className="muted small">{formatInt(active.length)} có phát sinh · {formatInt(idle.length)} chưa phát sinh</span>
      </summary>
      <div className="perf-inner">
        <div className="perf-tools">
          <div className="seg seg-small" role="group" aria-label="Lọc sản phẩm">
            {FILTERS.map((f) => (
              <button key={f.key} type="button" className={filter === f.key ? 'on' : ''} aria-pressed={filter === f.key}
                onClick={() => { setFilter(f.key); setShown(PAGE); }}>{f.label} ({counts[f.key]})</button>
            ))}
          </div>
          <div className="legend"><span><i className="dot dot-rev" />Doanh thu</span><span><i className="dot dot-cost" />Chi phí</span>
            <span className="muted">Thanh dài = so với giá trị lớn nhất trong bảng</span></div>
        </div>
        {!visible.length ? (
          <EmptyState compact art="chart" title={filter === 'active' ? 'Chưa có phát sinh trong kỳ' : 'Không có sản phẩm'}
            text={filter === 'active' ? 'Ghi chi phí, doanh thu ở tab Tài chính của từng sản phẩm để xem hiệu quả tại đây.' : undefined} />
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
      </div>
    </details>
  );
}

/** Kỳ không có doanh thu lẫn chi phí: 1 khối hướng dẫn thay cho hàng thẻ 0 ₫ và biểu đồ phẳng. */
function QuietPeriod({ range }) {
  return (
    <section className="card home-guide home-guide-sm" aria-labelledby="quiet-title">
      <span className="home-guide-ico" aria-hidden="true"><Icon name="chart" size={22} /></span>
      <span className="home-guide-text">
        <h2 id="quiet-title">Chưa có doanh thu trong kỳ</h2>
        <span className="muted">Từ {formatDate(range.from)} đến {formatDate(range.to)} chưa ghi doanh thu hay chi phí nào. Mở một sản phẩm, ghi số liệu ở tab Tài chính để thấy chỉ số và biểu đồ tại đây, hoặc chọn kỳ dài hơn.</span>
      </span>
      <Link className="btn btn-secondary" to="/products">Ghi doanh thu ở tab Tài chính<Icon name="arrowRight" size={16} /></Link>
    </section>
  );
}

export default function DashboardPage() {
  const [range, setRange] = useState(presetRange(30));
  const prevRange = useMemo(() => previousRange(range), [range]);
  const split = useMemo(() => splitRange(range), [range]);

  const overview = useAsync(() => dashboardApi.overview(range), [range.from, range.to]);
  const prev = useAsync(() => dashboardApi.overview(prevRange), [prevRange.from, prevRange.to]);
  // Biểu đồ + sparkline: 1 lần gọi #34 cho mỗi nhóm ngày (tối đa 13), chạy song song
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
      <div className="page home-page">
        <PageHeader title="Trang chủ" description="Bắt đầu bằng sản phẩm đầu tiên của bạn." />
        <section className="card home-guide" aria-labelledby="start-title">
          <span className="home-guide-ico" aria-hidden="true"><Icon name="store" size={26} /></span>
          <span className="home-guide-text">
            <h2 id="start-title">Chưa có sản phẩm nào</h2>
            <span className="muted">Chọn một sản phẩm đã được AI chấm điểm trong kho, hoặc tự thêm sản phẩm của bạn. Doanh thu, lợi nhuận và gợi ý sẽ hiện ở đây khi bạn bắt đầu bán.</span>
          </span>
          <span className="home-guide-actions">
            <Link className="btn btn-primary" to="/catalog">Khám phá Kho sản phẩm</Link>
            <Link className="btn btn-secondary" to="/products?new=1">Thêm sản phẩm</Link>
          </span>
        </section>
        <CatalogSuggest />
      </div>
    );
  }

  const prevData = prev.error || prev.loading ? null : prev.data;
  const quiet = isQuietPeriod(o);

  return (
    <div className="page home-page">
      <PageHeader title="Trang chủ"
        description={`Hiệu quả kinh doanh ${dayMonth(range.from)} – ${formatDate(range.to)}, so với ${dayMonth(prevRange.from)} – ${formatDate(prevRange.to)}`}
        actions={<RangePicker onChange={onRange} />} />

      {overview.loading && !o ? <SkeletonStats count={4} />
        : overview.error ? <ErrorState error={overview.error} onRetry={overview.reload} />
          : quiet ? <QuietPeriod range={range} />
            : (
              <>
                <KpiRow cur={o} prev={prevData} series={series} split={split} />
                <div className="home-row">
                  <TrendCard range={range} series={series} split={split} />
                  <CategoryCard perf={perf} products={products.data} />
                </div>
              </>
            )}

      <div className="home-row">
        {/* Cố vấn tài chính: dùng lại #35 (perf) và #4 (products) đã tải, lỗi thì các khối kia đã báo */}
        {perf.data && products.data ? <FinanceAdvisor perfItems={perf.data.items} products={products.data} images={images} />
          : perf.error ? <ErrorState error={perf.error} onRetry={perf.reload} /> : <SkeletonList rows={3} />}
        {products.error ? <ErrorState error={products.error} onRetry={products.reload} title="Không tải được danh sách sản phẩm" />
          : products.data ? <TodoCard products={products.data} images={images} /> : <SkeletonList rows={3} />}
      </div>

      {!quiet && (
        <div className="home-row">
          {perf.error ? <ErrorState error={perf.error} onRetry={perf.reload} />
            : perf.data ? <TopProfitCard items={perf.data.items} products={products.data} images={images} /> : <SkeletonList rows={3} />}
          {alerts.error ? <ErrorState error={alerts.error} onRetry={alerts.reload} />
            : alerts.data ? <BusinessAlerts alerts={alerts.data.items} range={range} /> : <SkeletonList rows={2} />}
        </div>
      )}

      {!quiet && (perf.loading && !perf.data ? <SkeletonTable rows={3} cols={6} />
        : perf.data && <Performance items={perf.data.items} products={products.data} images={images} />)}

      <CatalogSuggest />
    </div>
  );
}
