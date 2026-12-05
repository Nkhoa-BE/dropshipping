import { useCallback, useState } from 'react';
import { adminApi } from '../../api/admin';
import { useAsync } from '../../hooks/useAsync';
import RangePicker, { presetRange } from '../../components/RangePicker';
import StatCard from '../../components/StatCard';
import MetricTile from '../../components/MetricTile';
import PageHeader from '../../components/PageHeader';
import TrendChart from '../../components/TrendChart';
import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import { SkeletonStats } from '../../components/Skeleton';
import ErrorState from '../../components/ErrorState';
import { formatDate, formatDecimal, formatInt, formatPercent } from '../../utils/format';
import { bucketLabel } from '../../utils/periods';
import { CALL_SERIES, FEATURES, SUCCESS_RATE_DISPLAY_THRESHOLD, sumUsage, useUsageSeries } from './adminData';

/**
 * Thống kê AI (#43). Thứ tự: Tổng quan AI (cộng dồn 4 chức năng) → Tài khoản → mỗi chức năng một khối rộng
 * (5 ô số liệu + biểu đồ cột chồng theo tuần từ các lần gọi #43 theo tuần, dùng chung với trang Tổng quan).
 * Mọi số đều lấy từ aiUsage của #43; "chiếm x%" = lượt của chức năng / tổng lượt 4 chức năng trong cùng khoảng.
 */
const FEATURE_INFO = {
  PRODUCT_RESEARCH: { icon: 'search', tone: 'blue', text: 'AI so sánh sản phẩm của người bán với bộ tham chiếu để chấm điểm cạnh tranh và xếp hạng.' },
  CONTENT_GENERATION: { icon: 'pen', tone: 'purple', text: 'AI viết tiêu đề, mô tả, từ khóa và hashtag cho tin đăng của người bán.' },
  COMPLIANCE_CHECK: { icon: 'shield', tone: 'green', text: 'AI rà nội dung tin đăng theo bộ quy tắc tuân thủ đang bật và cảnh báo đoạn có rủi ro.' },
  COMPLIANCE_SUGGEST: { icon: 'sparkle', tone: 'amber', text: 'AI (Gemini) viết lại câu vi phạm thành câu gợi ý thay thế khi người bán bấm "Gợi ý sửa"; người bán tự áp dụng và lưu.' },
};
const EMPTY = { total: 0, success: 0, failed: 0, successRate: null, avgDurationMs: null };
const num1 = { format: (v) => formatDecimal(v, 1) };
const isLow = (rate) => rate != null && Number(rate) < SUCCESS_RATE_DISPLAY_THRESHOLD;

/** Một chức năng AI: tiêu đề + mô tả, 5 ô số liệu, biểu đồ xu hướng rộng hết khối. */
function FeatureBlock({ feature, usage, allTotal, series, range }) {
  const info = FEATURE_INFO[feature.key];
  const a = usage || EMPTY;
  const low = a.total > 0 && isLow(a.successRate);
  const share = allTotal ? (a.total * 100) / allTotal : null;
  return (
    <section className="card adm-feature" aria-labelledby={`f-${feature.key}`}>
      <header className="adm-feature-head">
        <span className={`stat-icon tint-${info.tone}`} aria-hidden="true"><Icon name={info.icon} size={20} /></span>
        <div><h3 id={`f-${feature.key}`}>{feature.label}</h3><p className="muted">{info.text}</p></div>
      </header>

      <div className="metric-grid">
        <MetricTile label="Tổng lượt gọi" value={formatInt(a.total)}
          note={share == null ? 'Chưa có lượt gọi AI nào trong khoảng này' : `Chiếm ${num1.format(share)}% tổng lượt gọi AI`} />
        <MetricTile label="Thành công" value={formatInt(a.success)} tone="green" note="Lượt gọi AI trả kết quả bình thường" />
        <MetricTile label="Lỗi" value={formatInt(a.failed)} tone="red" note="Lượt gọi không thành công, mọi nguyên nhân" />
        <MetricTile label="Tỷ lệ thành công" value={a.total ? formatPercent(a.successRate) : '—'}
          progress={a.total ? Number(a.successRate) : null}
          flag={low ? `Dưới ngưỡng ${SUCCESS_RATE_DISPLAY_THRESHOLD}%` : null}
          note={a.total ? `Ngưỡng hiển thị ${SUCCESS_RATE_DISPLAY_THRESHOLD}%` : 'Chưa có lượt gọi'} />
        <MetricTile label="Thời gian phản hồi TB" value={a.avgDurationMs == null ? '—' : num1.format(Number(a.avgDurationMs) / 1000)}
          unit={a.avgDurationMs == null ? null : 'giây'} note={a.avgDurationMs == null ? 'Chưa có lượt gọi' : 'Trung bình mỗi lượt gọi'} />
      </div>

      <div className="adm-feature-chart">
        <h4 className="muted small">Xu hướng {series.data ? bucketLabel(series.data.size) : 'theo tuần'}</h4>
        {!a.total ? (
          <EmptyState compact art="chart" title="Chưa có lượt gọi trong khoảng đã chọn" text="Biểu đồ hiện khi chức năng này có lượt gọi." />
        ) : series.error ? (
          <p className="muted small">Không tải được biểu đồ. <button type="button" className="link-btn" onClick={series.reload}>Thử lại</button></p>
        ) : !series.data ? <span className="sk adm-chart-sk" aria-hidden="true" /> : (
          <TrendChart kind="bar" integer height={240} size={series.data.size} series={CALL_SERIES}
            points={series.data.points.map((p) => ({ ...p, success: p[`${feature.key}_success`] || 0, failed: p[`${feature.key}_failed`] || 0 }))}
            caption={`${feature.label}: lượt gọi ${bucketLabel(series.data.size)} từ ${formatDate(range.from)} đến ${formatDate(range.to)}, chia thành công và lỗi`}
            axisFormat={(v) => formatInt(v)} tipMain={(p) => `${formatInt(p.success + p.failed)} lượt`}
            emptyText="Chưa có lượt gọi" />
        )}
      </div>
    </section>
  );
}

export default function AdminStatsPage() {
  const [range, setRange] = useState(presetRange(30));
  const onRange = useCallback((r) => setRange(r), []);
  const { data, loading, error, reload } = useAsync(() => adminApi.stats(range), [range.from, range.to]);
  const series = useUsageSeries(range);

  const usage = data?.aiUsage || [];
  const all = sumUsage(usage);
  const byFeature = Object.fromEntries(usage.map((a) => [a.feature, a]));
  return (
    <div className="page">
      <PageHeader title="Thống kê AI"
        description={`Tài khoản và lượt dùng 4 chức năng AI từ ${formatDate(range.from)} đến ${formatDate(range.to)}.`}
        actions={<RangePicker onChange={onRange} />} />
      {loading && !data ? <SkeletonStats /> : error ? <ErrorState error={error} onRetry={reload} /> : (
        <>
          <section className="stack" aria-labelledby="ai-sum">
            <h2 id="ai-sum" className="adm-h2">Tổng quan AI</h2>
            <div className="adm-kpis">
              <StatCard label="Tổng lượt gọi AI" icon="sparkle" iconTone="purple" value={formatInt(all.total)} sub="Cộng cả 4 chức năng" />
              <StatCard label="Thành công" icon="check" iconTone="green" value={formatInt(all.success)} tone="green" sub="Lượt gọi AI trả kết quả bình thường" />
              <StatCard label="Lỗi" icon="alert" iconTone="red" value={formatInt(all.failed)} tone="red" sub="Lượt gọi không thành công, mọi nguyên nhân" />
              <StatCard label="Tỷ lệ thành công chung" icon="percent" iconTone="blue"
                value={all.rate == null ? '—' : `${num1.format(all.rate)}%`}
                sub={all.rate == null ? 'Chưa có lượt gọi' : isLow(all.rate) ? `Dưới ngưỡng hiển thị ${SUCCESS_RATE_DISPLAY_THRESHOLD}%` : 'Thành công / tổng lượt gọi'}
                subTone={isLow(all.rate) ? 'adm-low-text' : 'muted'} />
            </div>
          </section>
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
            <h2 id="ai" className="adm-h2">Theo từng chức năng</h2>
            {FEATURES.map((f) => (
              <FeatureBlock key={f.key} feature={f} usage={byFeature[f.key]} allTotal={all.total} series={series} range={range} />
            ))}
            <p className="muted small">Số tài khoản tổng/hoạt động/khóa là số hiện tại; khoảng ngày áp dụng cho lượt dùng AI và tài khoản mới.</p>
          </section>
        </>
      )}
    </div>
  );
}
