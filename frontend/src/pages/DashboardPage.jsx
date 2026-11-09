import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardApi } from '../api/dashboard';
import { productApi } from '../api/products';
import { useAsync } from '../hooks/useAsync';
import RangePicker, { presetRange } from '../components/RangePicker';
import StatCard from '../components/StatCard';
import Badge from '../components/Badge';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { formatDate, formatInt, formatPercent, formatVnd } from '../utils/format';
import { ALERT_TYPE, labelOf } from '../utils/labels';

/**
 * Hàng chỉ số AI: chỉ đếm từ 5 trường tóm tắt của #4 (overallScore, latestContentStatus), không suy đoán thêm.
 * Không phụ thuộc khoảng ngày vì #4 trả trạng thái hiện tại của từng sản phẩm.
 */
function AiSummary() {
  const { data, loading, error, reload } = useAsync(() => productApi.list(), []);
  if (loading && !data) return null;
  if (error) return <ErrorState error={error} onRetry={reload} title="Không tải được chỉ số AI" />;
  const total = data.length;
  const analyzed = data.filter((p) => p.overallScore != null).length;
  const ready = data.filter((p) => p.latestContentStatus === 'READY').length;
  const noContent = data.filter((p) => !p.latestContentStatus).length;
  const items = [
    { label: 'Sản phẩm', value: total, to: '/products' },
    { label: 'Đã phân tích AI', value: analyzed, to: '/tools/research' },
    { label: 'Chưa phân tích', value: total - analyzed, to: '/tools/research', warn: total - analyzed > 0 },
    { label: 'Nội dung mới nhất Sẵn sàng', value: ready, to: '/tools/content' },
    { label: 'Chưa có nội dung', value: noContent, to: '/tools/content', warn: noContent > 0 },
  ];
  return (
    <section className="stack-sm" aria-labelledby="ai-sum">
      <div className="row-between">
        <h2 id="ai-sum">Trợ lý AI</h2>
        <span className="muted small">Tính trên toàn bộ sản phẩm hiện có, không theo khoảng ngày</span>
      </div>
      <div className="grid-5">
        {items.map((it) => (
          <Link key={it.label} to={it.to} className="card stat stat-link">
            <span className="stat-label">{it.label}</span>
            <span className={`stat-value ${it.warn ? 'text-amber' : ''}`}>{it.value}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

const profitTone = (v) => (v == null ? undefined : Number(v) < 0 ? 'red' : Number(v) > 0 ? 'green' : undefined);

/** Biểu đồ cột ngang dựng bằng div: doanh thu và chi phí của từng sản phẩm, chung một thang đo. */
function BarChart({ items }) {
  const rows = items.slice(0, 8);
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
      {items.length > rows.length && <p className="muted small">Hiện 8 sản phẩm đầu theo thứ tự sắp xếp.</p>}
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
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Tổng quan</h1>
          <p className="muted">Hiệu quả kinh doanh {o ? `từ ${formatDate(o.from)} đến ${formatDate(o.to)}` : 'trong khoảng thời gian đã chọn'}</p>
        </div>
        <RangePicker onChange={onRange} />
      </header>

      <AiSummary />

      <h2 className="section-title">Hiệu quả kinh doanh</h2>
      {overview.loading && !o ? <LoadingState /> : overview.error ? <ErrorState error={overview.error} onRetry={overview.reload} /> : (
        <section className="grid-4" aria-label="Chỉ số chính">
          <StatCard label="Doanh thu" value={formatVnd(o.totalRevenue)} />
          <StatCard label="Chi phí" value={formatVnd(o.totalCost)} />
          <StatCard label="Lợi nhuận" value={formatVnd(o.profit)} tone={profitTone(o.profit)} />
          <StatCard label="Biên lợi nhuận" value={formatPercent(o.profitMargin)} sub={`${formatInt(o.productCount)} sản phẩm`} />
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
