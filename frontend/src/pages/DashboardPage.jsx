import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardApi } from '../api/dashboard';
import { productApi } from '../api/products';
import { catalogApi } from '../api/catalog';
import ProductVisual from '../components/ProductVisual';
import { useAsync } from '../hooks/useAsync';
import RangePicker, { presetRange } from '../components/RangePicker';
import StatCard from '../components/StatCard';
import Badge from '../components/Badge';
import Icon from '../components/Icon';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { formatDate, formatPercent, formatScore, formatVnd } from '../utils/format';
import { ALERT_TYPE, labelOf } from '../utils/labels';

/**
 * "Việc cần làm": mỗi dòng là một số đếm có thật, bấm vào mở đúng danh sách đã lọc.
 * - Từ #4 (trạng thái hiện tại, không theo khoảng ngày): chưa phân tích, chưa có nội dung, nội dung nháp, chưa có nguồn hàng.
 * - Từ #36 (theo khoảng ngày đang chọn): số cảnh báo tài chính theo loại.
 * Dòng có số 0 thì ẩn; không còn việc nào thì báo "Không có việc tồn đọng".
 */
function TodoBlock({ alerts }) {
  const { data, loading, error, reload } = useAsync(() => productApi.list(), []);
  if (loading && !data) return null;
  if (error) return <ErrorState error={error} onRetry={reload} title="Không tải được danh sách việc cần làm" />;
  const count = (fn) => data.filter(fn).length;
  const alertCount = (type) => (alerts || []).filter((a) => a.type === type).length;
  const rows = [
    { n: count((p) => p.overallScore == null), text: 'sản phẩm chưa phân tích AI', to: '/products?filter=unanalyzed', icon: 'search' },
    { n: count((p) => !p.sourceCount), text: 'sản phẩm chưa có nguồn hàng', to: '/products?filter=nosource', icon: 'truck' },
    { n: count((p) => !p.latestContentStatus), text: 'sản phẩm chưa có nội dung', to: '/products?filter=nocontent', icon: 'pen' },
    { n: count((p) => !!p.latestContentStatus && !p.readyContentId), text: 'sản phẩm có nội dung nhưng chưa có bản sẵn sàng', to: '/products?filter=notready', icon: 'pen' },
    { n: alertCount('LOSS'), text: 'sản phẩm đang lỗ trong kỳ', to: '#alerts', icon: 'alert', tone: 'red' },
    { n: alertCount('LOW_MARGIN'), text: 'sản phẩm biên lợi nhuận thấp trong kỳ', to: '#alerts', icon: 'alert', tone: 'amber' },
    { n: alertCount('NO_REVENUE'), text: 'sản phẩm có chi phí nhưng chưa có doanh thu', to: '#alerts', icon: 'alert' },
  ].filter((r) => r.n > 0);
  return (
    <section className="card todo" aria-labelledby="todo">
      <div className="card-head">
        <h2 id="todo">Việc cần làm</h2>
        <span className="muted small">{data.length} sản phẩm · {data.filter((p) => p.overallScore != null).length} đã phân tích · {data.filter((p) => p.readyContentId).length} sản phẩm có bản sẵn sàng</span>
      </div>
      {!rows.length ? <p className="muted"><Icon name="check" size={16} /> Không có việc tồn đọng.</p> : (
        <ul className="todo-list">
          {rows.map((r) => {
            const inner = (<><span className={`todo-icon todo-${r.tone || 'base'}`}><Icon name={r.icon} size={16} /></span>
              <span className="grow"><strong>{r.n}</strong> {r.text}</span><span aria-hidden="true">→</span></>);
            return (
              <li key={r.text}>
                {r.to.startsWith('#') ? <a href={r.to} className="todo-row">{inner}</a> : <Link to={r.to} className="todo-row">{inner}</Link>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/**
 * "Gợi ý từ kho" (V2.5): 3 món điểm cao nhất mà người dùng CHƯA chọn, lấy từ #49 (adoptedProductId = null).
 * Thẻ phụ nên lỗi hoặc đã chọn hết thì ẩn, không chiếm chỗ của số liệu kinh doanh.
 */
function CatalogSuggest() {
  const { data } = useAsync(() => catalogApi.list({ sort: 'score' }), []);
  const picks = (data?.items || []).filter((i) => !i.adoptedProductId).slice(0, 3);
  if (!picks.length) return null;
  return (
    <section className="card" aria-labelledby="suggest">
      <div className="card-head">
        <h2 id="suggest">Gợi ý từ kho</h2>
        <Link to="/catalog" className="small">Xem cả kho {data.catalogSize} sản phẩm →</Link>
      </div>
      <ul className="todo-list">
        {picks.map((i) => (
          <li key={i.id}>
            <Link to={`/catalog/${i.id}`} className="todo-row">
              <span className="pv-mini"><ProductVisual imageUrl={i.imageUrl} category={i.category} name={i.name} seed={i.id} label={false} /></span>
              <span className="grow suggest-text"><span className="strong clamp-1">{i.name}</span>
                <span className="muted small">Hạng #{i.catalogRank} · {formatScore(i.overallScore)} điểm</span></span>
              <span aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const profitTone = (v) => (v == null ? undefined : Number(v) < 0 ? 'red' : Number(v) > 0 ? 'green' : undefined);

/** Biểu đồ cột ngang dựng bằng div: doanh thu và chi phí của từng sản phẩm, chung một thang đo. */
function BarChart({ items }) {
  const active = items.filter((r) => Number(r.totalRevenue) > 0 || Number(r.totalCost) > 0);
  const rows = active.slice(0, 8);
  if (!rows.length) return <p className="muted">Chưa có sản phẩm nào phát sinh chi phí hoặc doanh thu trong kỳ.</p>;
  const max = Math.max(1, ...rows.flatMap((r) => [Number(r.totalRevenue), Number(r.totalCost)]));
  const pct = (v) => `${Math.max(0, (Number(v) / max) * 100)}%`;
  return (
    <div className="bars" role="img" aria-label="Biểu đồ doanh thu và chi phí theo sản phẩm">
      <div className="legend"><span><i className="dot dot-rev" />Doanh thu</span><span><i className="dot dot-cost" />Chi phí</span></div>
      {rows.map((r) => (
        <div key={r.productId} className="bar-row">
          <span className="bar-name" title={r.name}>{r.name}</span>
          <div className="bar-pair">
            <div className="bar bar-rev" style={{ width: pct(r.totalRevenue) }} title={`Doanh thu ${formatVnd(r.totalRevenue)}`} />
            <div className="bar bar-cost" style={{ width: pct(r.totalCost) }} title={`Chi phí ${formatVnd(r.totalCost)}`} />
          </div>
          <span className={`bar-val text-${profitTone(r.profit) || 'muted'}`}>{formatVnd(r.profit)}</span>
        </div>
      ))}
      <p className="muted small">
        {active.length > rows.length ? `Hiện 8/${active.length} sản phẩm có phát sinh trong kỳ. ` : ''}
        {items.length > active.length ? `${items.length - active.length} sản phẩm chưa phát sinh không hiển thị. ` : ''}
        <a href="#perf-table">Xem tất cả</a>
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const [range, setRange] = useState(presetRange(30));
  const [sort, setSort] = useState('profit');

  const overview = useAsync(() => dashboardApi.overview(range), [range.from, range.to]);
  const products = useAsync(() => dashboardApi.products(range, sort), [range.from, range.to, sort]);
  const alerts = useAsync(() => dashboardApi.alerts(range), [range.from, range.to]);
  const onRange = useCallback((r) => setRange(r), []);

  const o = overview.data;
  const perfItems = products.data?.items;
  const revenueCount = perfItems ? perfItems.filter((r) => Number(r.totalRevenue) > 0).length : null;
  const costCount = perfItems ? perfItems.filter((r) => Number(r.totalCost) > 0).length : null;
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Tổng quan</h1>
          <p className="muted">Hiệu quả kinh doanh {o ? `từ ${formatDate(o.from)} đến ${formatDate(o.to)}` : 'trong khoảng thời gian đã chọn'}</p>
        </div>
        <RangePicker onChange={onRange} />
      </header>

      <TodoBlock alerts={alerts.data?.items} />
      <CatalogSuggest />

      <h2 className="section-title">Hiệu quả kinh doanh</h2>
      {overview.loading && !o ? <LoadingState /> : overview.error ? <ErrorState error={overview.error} onRetry={overview.reload} /> : (
        <section className="grid-4" aria-label="Chỉ số chính">
          <StatCard label="Doanh thu" value={formatVnd(o.totalRevenue)} sub={revenueCount == null ? '' : `từ ${revenueCount} sản phẩm có doanh thu`} />
          <StatCard label="Chi phí" value={formatVnd(o.totalCost)} sub={costCount == null ? '' : `từ ${costCount} sản phẩm có chi phí`} />
          <StatCard label="Lợi nhuận" value={formatVnd(o.profit)} tone={profitTone(o.profit)} sub="Doanh thu − chi phí" />
          <StatCard label="Biên lợi nhuận" value={formatPercent(o.profitMargin)} sub={o.profitMargin == null ? 'Chưa có doanh thu trong kỳ' : 'Lợi nhuận / doanh thu'} />
        </section>
      )}

      <div className="split">
        <section className="card grow" aria-labelledby="perf">
          <div className="card-head">
            <h2 id="perf">Hiệu quả theo sản phẩm</h2>
            <label className="inline-select">Sắp xếp
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="profit">Lợi nhuận</option>
                <option value="name">Tên</option>
              </select>
            </label>
          </div>
          {products.loading && !products.data ? <LoadingState /> : products.error ? <ErrorState error={products.error} onRetry={products.reload} /> :
            !products.data.items.length ? (
              <EmptyState icon="chart" title="Chưa có sản phẩm" text="Thêm sản phẩm và ghi chi phí, doanh thu để xem hiệu quả."
                action={<Link className="btn btn-primary" to="/products?new=1">Thêm sản phẩm</Link>} />
            ) : <BarChart items={products.data.items} />}
        </section>

        <section className="card side-card" aria-labelledby="alerts">
          <h2 id="alerts">Cảnh báo</h2>
          {alerts.loading && !alerts.data ? <LoadingState /> : alerts.error ? <ErrorState error={alerts.error} onRetry={alerts.reload} /> :
            !alerts.data.items.length ? <EmptyState icon="check" title="Không có cảnh báo" text="Chưa có sản phẩm lỗ hoặc biên lợi nhuận thấp trong kỳ." /> : (
              <ul className="alert-list">
                {alerts.data.items.map((a) => {
                  const t = labelOf(ALERT_TYPE, a.type);
                  return (
                    <li key={`${a.productId}-${a.type}`} className={`alert-item alert-item-${t.tone}`}>
                      <Badge tone={t.tone}>{t.label}</Badge>
                      <Link to={`/products/${a.productId}/finance`} className="strong">{a.productName}</Link>
                      <span className="muted small">{a.message}</span>
                      <span className="small">Lợi nhuận {formatVnd(a.profit)} · Biên {formatPercent(a.profitMargin)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          <p className="muted small">Cảnh báo chỉ mang tính hỗ trợ quyết định.</p>
        </section>
      </div>

      {products.data?.items?.length > 0 && (
        <section className="card table-wrap" aria-labelledby="perf-table">
          <h2 id="perf-table" className="card-title table-caption">Chi tiết theo sản phẩm</h2>
          <table className="table">
            <thead><tr><th>Sản phẩm</th><th className="num">Doanh thu</th><th className="num">Chi phí</th><th className="num">Lợi nhuận</th><th className="num">Biên LN</th></tr></thead>
            <tbody>
              {products.data.items.map((r) => (
                <tr key={r.productId}>
                  <td><Link to={`/products/${r.productId}/finance`}>{r.name}</Link></td>
                  <td className="num">{formatVnd(r.totalRevenue)}</td>
                  <td className="num">{formatVnd(r.totalCost)}</td>
                  <td className={`num strong text-${profitTone(r.profit) || 'body'}`}>{formatVnd(r.profit)}</td>
                  <td className="num">{formatPercent(r.profitMargin)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
