import { useCallback, useState } from 'react';
import { adminApi } from '../../api/admin';
import { useAsync } from '../../hooks/useAsync';
import RangePicker, { presetRange } from '../../components/RangePicker';
import StatCard from '../../components/StatCard';
import PageHeader from '../../components/PageHeader';
import TrendChart from '../../components/TrendChart';
import { SkeletonStats } from '../../components/Skeleton';
import ErrorState from '../../components/ErrorState';
import { formatDate, formatInt, formatPercent } from '../../utils/format';
import { bucketLabel } from '../../utils/periods';
import { CALL_SERIES, FEATURES, SUCCESS_RATE_DISPLAY_THRESHOLD, seconds, useUsageSeries } from './adminData';

/**
 * Thống kê AI (#43): tài khoản (số hiện tại + mới trong khoảng) và 3 chức năng AI, mỗi chức năng có biểu đồ cột theo tuần
 * (gọi #43 cho từng tuần bằng Promise.all, dùng chung với trang Tổng quan).
 */
export default function AdminStatsPage() {
  const [range, setRange] = useState(presetRange(30));
  const onRange = useCallback((r) => setRange(r), []);
  const { data, loading, error, reload } = useAsync(() => adminApi.stats(range), [range.from, range.to]);
  const series = useUsageSeries(range);

  const byFeature = Object.fromEntries((data?.aiUsage || []).map((a) => [a.feature, a]));
  return (
    <div className="page">
      <PageHeader title="Thống kê AI"
        description={`Tài khoản và lượt dùng 3 chức năng AI từ ${formatDate(range.from)} đến ${formatDate(range.to)}.`}
        actions={<RangePicker onChange={onRange} />} />
      {loading && !data ? <SkeletonStats /> : error ? <ErrorState error={error} onRetry={reload} /> : (
        <>
          <section className="stack" aria-labelledby="u">
            <h2 id="u" className="adm-h2">Tài khoản</h2>
            <div className="adm-kpis">
              <StatCard label="Tổng tài khoản" icon="users" iconTone="blue" value={formatInt(data.users.total)} sub="Số hiện tại, gồm cả quản trị viên" />
              <StatCard label="Đang hoạt động" icon="userCheck" iconTone="green" value={formatInt(data.users.active)} sub="Số hiện tại" />
              <StatCard label="Bị khóa" icon="lock" iconTone="red" value={formatInt(data.users.locked)} tone={data.users.locked ? 'red' : undefined} sub="Số hiện tại" />
              <StatCard label="Mới trong khoảng" icon="userPlus" iconTone="purple" value={formatInt(data.users.newInPeriod)} sub="Theo khoảng ngày đã chọn" />
            </div>
          </section>
          <section className="stack" aria-labelledby="ai">
            <h2 id="ai" className="adm-h2">Sử dụng AI</h2>
            <div className="adm-features">
              {FEATURES.map(({ key, label }) => {
                const a = byFeature[key] || { total: 0, success: 0, failed: 0, successRate: null, avgDurationMs: null };
                const okPct = a.total ? (a.success / a.total) * 100 : 0;
                const low = a.total > 0 && Number(a.successRate) < SUCCESS_RATE_DISPLAY_THRESHOLD;
                return (
                  <section key={key} className="card stack-sm adm-feature" aria-labelledby={`f-${key}`}>
                    <h3 id={`f-${key}`} className="strong">{label}</h3>
                    <div className="row small muted wrap">
                      <span>Tổng <b className="text-body">{formatInt(a.total)}</b></span>
                      <span>Thành công <b className="text-green">{formatInt(a.success)}</b></span>
                      <span>Lỗi <b className="text-red">{formatInt(a.failed)}</b></span>
                    </div>
                    <div className={`split-bar ${a.total ? '' : 'split-empty'}`} role="img" aria-label={`Thành công ${formatPercent(a.successRate)}`}>
                      {a.total > 0 && <div style={{ width: `${okPct}%` }} />}
                    </div>
                    <div className="row-between small wrap">
                      <span>Tỷ lệ thành công <strong className={low ? 'adm-low-text' : ''}>{formatPercent(a.successRate)}</strong>{low && <span className="adm-low-text"> · dưới ngưỡng hiển thị {SUCCESS_RATE_DISPLAY_THRESHOLD}%</span>}</span>
                      <span className="muted">{a.total ? `TB ${seconds(a.avgDurationMs)}` : 'Chưa có lượt gọi'}</span>
                    </div>
                    <div className="adm-feature-chart">
                      <p className="muted small">Xu hướng {series.data ? bucketLabel(series.data.size) : 'theo tuần'}</p>
                      {series.error ? <p className="muted small">Không tải được biểu đồ. <button type="button" className="link-btn" onClick={series.reload}>Thử lại</button></p>
                        : !series.data ? <span className="sk adm-chart-sk" aria-hidden="true" /> : (
                          <TrendChart kind="bar" compact integer size={series.data.size}
                            points={series.data.points.map((p) => ({ ...p, success: p[`${key}_success`] || 0, failed: p[`${key}_failed`] || 0 }))}
                            series={CALL_SERIES}
                            caption={`${label}: lượt gọi ${bucketLabel(series.data.size)} từ ${formatDate(range.from)} đến ${formatDate(range.to)}`}
                            axisFormat={(v) => formatInt(v)} tipMain={(p) => `${formatInt(p.success + p.failed)} lượt`}
                            emptyText="Chưa có lượt gọi" />
                        )}
                    </div>
                  </section>
                );
              })}
            </div>
            <p className="muted small">Số tài khoản tổng/hoạt động/khóa là số hiện tại; khoảng ngày áp dụng cho lượt dùng AI và tài khoản mới.</p>
          </section>
        </>
      )}
    </div>
  );
}
