import { useCallback, useState } from 'react';
import { adminApi } from '../../api/admin';
import { useAsync } from '../../hooks/useAsync';
import RangePicker, { presetRange } from '../../components/RangePicker';
import PageHeader from '../../components/PageHeader';
import KpiCard from '../../components/KpiCard';
import TrendChart from '../../components/TrendChart';
import Badge from '../../components/Badge';
import Icon from '../../components/Icon';
import { SkeletonStats } from '../../components/Skeleton';
import ErrorState from '../../components/ErrorState';
import { formatDate, formatDecimal, formatInt, formatPercent } from '../../utils/format';
import { bucketLabel, changeOf, previousRange } from '../../utils/periods';
import { durationChange, failRate, featurePoints, featureStatus, secondsText, weightedAvgMs } from '../../utils/adminOverview';
import { AI_COLOR, CALL_SERIES, FEATURES, SUCCESS_RATE_DISPLAY_THRESHOLD, sumUsage, useUsageSeries } from './adminData';

/**
 * Thống kê AI (#43), cùng kiểu Tổng quan quản trị: 4 thẻ (so với kỳ trước) → lượt gọi theo thời gian + lỗi theo chức năng
 * → lưới 2×2 hiệu suất từng chức năng. Chỉ dùng #43: kỳ đang xem, kỳ trước (previousRange) và chuỗi useUsageSeries.
 * Màu chức năng (--ai-*) chỉ để phân loại; thanh tỷ lệ thành công dùng màu trạng thái (xanh lá đạt ngưỡng, vàng dưới ngưỡng).
 */
const FEATURE_INFO = {
  PRODUCT_RESEARCH: { icon: 'search', text: 'So sánh sản phẩm với bộ tham chiếu để chấm điểm cạnh tranh và xếp hạng.' },
  CONTENT_GENERATION: { icon: 'pen', text: 'Viết tiêu đề, mô tả, từ khóa và hashtag cho tin đăng.' },
  COMPLIANCE_CHECK: { icon: 'shield', text: 'Rà nội dung tin đăng theo bộ quy tắc đang bật, cảnh báo đoạn có rủi ro.' },
  CHATBOT: { icon: 'chat', text: 'Trả lời câu hỏi của người bán về cách dùng ứng dụng, điểm AI, lãi lỗ và sản phẩm trong Kho.' },
  COMPLIANCE_SUGGEST: { icon: 'sparkle', text: 'Viết lại câu vi phạm thành câu gợi ý khi người bán bấm "Gợi ý sửa".' },
};
const EMPTY = { total: 0, success: 0, failed: 0, successRate: null, avgDurationMs: null };
const pct1 = (v) => `${formatDecimal(v, 1)}%`;
const T = SUCCESS_RATE_DISPLAY_THRESHOLD;

/** Thanh tỷ lệ thành công: màu trạng thái + vạch ngưỡng hiển thị. */
function RateBar({ rate, big = false }) {
  const low = rate != null && rate < T;
  return (
    <span className={`adm-rate-track ${big ? 'is-big' : ''}`} aria-hidden="true">
      {rate != null && <span className={`adm-rate-fill ${low ? 'is-low' : 'is-ok'}`} style={{ width: `${rate}%` }} />}
      <span className="adm-rate-mark" style={{ left: `${T}%` }} />
    </span>
  );
}

/** Khối phải: tỷ lệ thành công chung + số lỗi và tỷ lệ lỗi từng chức năng. */
function FailPanel({ all, byFeature }) {
  const low = all.rate != null && all.rate < T;
  return (
    <section className="card adm-fail" aria-labelledby="adm-fail-title">
      <div className="block-head"><h2 id="adm-fail-title">Lỗi theo chức năng</h2></div>
      <div className="adm-fail-all">
        <span className="muted small">Tỷ lệ thành công chung</span>
        <strong className={`adm-fail-rate ${low ? 'adm-low-text' : ''}`}>{all.rate == null ? '—' : formatPercent(all.rate)}</strong>
        <RateBar rate={all.rate} big />
        <span className="muted small">{all.rate == null ? 'Chưa có lượt gọi trong kỳ' : `${formatInt(all.failed)} lỗi / ${formatInt(all.total)} lượt gọi`}</span>
      </div>
      <ul className="adm-fail-list">
        {FEATURES.map((f) => {
          const a = byFeature[f.key] || EMPTY;
          const fr = failRate(a);
          return (
            <li key={f.key}>
              <span className="adm-fail-name"><i className="adm-key" style={{ background: AI_COLOR[f.key] }} aria-hidden="true" />{f.label}</span>
              {fr == null ? <span className="muted small">Chưa có lượt gọi</span> : (
                <span className="adm-fail-n">
                  <strong className={a.failed ? 'text-red' : ''}>{formatInt(a.failed)} lỗi</strong>
                  <span className="muted"> · {pct1(fr)}</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="muted small adm-rate-note"><span className="adm-mark-key" aria-hidden="true" />Vạch dọc: ngưỡng hiển thị {T}%</p>
    </section>
  );
}

/** Thẻ hiệu suất một chức năng (lưới 2×2). */
function FeatureCard({ feature, usage, allTotal, series, range }) {
  const info = FEATURE_INFO[feature.key];
  const a = usage || EMPTY;
  const status = featureStatus(a, T);
  const rate = status ? Number(a.successRate) : null;
  const color = AI_COLOR[feature.key];
  const fs = [{ key: feature.key, label: 'Lượt gọi', color }];
  return (
    <section className="card adm-fc" aria-labelledby={`fc-${feature.key}`}>
      <header className="adm-fc-head">
        <span className="adm-fc-icon" style={{ color }} aria-hidden="true"><Icon name={info.icon} size={18} /></span>
        <div className="adm-fc-title">
          <h3 id={`fc-${feature.key}`}>{feature.label}</h3>
          <p className="muted small">{info.text}</p>
        </div>
        {status === 'ok' && <Badge tone="green">Ổn định</Badge>}
        {status === 'low' && <Badge tone="amber">Dưới ngưỡng</Badge>}
      </header>

      {!a.total ? <p className="adm-fc-none muted">Chưa có lượt gọi trong kỳ</p> : (
        <>
          <dl className="adm-fc-nums">
            <div><dt>Tổng lượt gọi</dt><dd><strong>{formatInt(a.total)}</strong>
              <span className="muted small">{allTotal ? `chiếm ${pct1((a.total * 100) / allTotal)}` : ''}</span></dd></div>
            <div><dt>Thành công</dt><dd><strong>{formatInt(a.success)}</strong></dd></div>
          </dl>
          {series.error ? (
            <p className="muted small">Không tải được biểu đồ. <button type="button" className="link-btn" onClick={series.reload}>Thử lại</button></p>
          ) : !series.data ? <span className="sk adm-fc-sk" aria-hidden="true" /> : (
            <TrendChart kind="bar" compact integer height={120} size={series.data.size} series={fs}
              points={featurePoints(series.data.points)}
              caption={`${feature.label}: lượt gọi ${bucketLabel(series.data.size)} từ ${formatDate(range.from)} đến ${formatDate(range.to)}`}
              axisFormat={(v) => formatInt(v)} valueFormat={(v) => `${formatInt(v)} lượt`} emptyText="Chưa có lượt gọi" />
          )}
          <div className="adm-fc-rate">
            <div className="adm-rate-top">
              <span className="small">Tỷ lệ thành công</span>
              <strong className={status === 'low' ? 'adm-low-text' : ''}>{formatPercent(rate)}</strong>
            </div>
            <RateBar rate={rate} />
          </div>
          <div className="adm-fc-time">
            <span className="small muted">Thời gian phản hồi TB</span>
            <strong>{secondsText(a.avgDurationMs)}</strong>
          </div>
        </>
      )}
    </section>
  );
}

export default function AdminStatsPage() {
  const [range, setRange] = useState(presetRange(30));
  const onRange = useCallback((r) => setRange(r), []);
  const { data, loading, error, reload } = useAsync(() => adminApi.stats(range), [range.from, range.to]);
  const prev = useAsync(() => adminApi.stats(previousRange(range)), [range.from, range.to]);
  const series = useUsageSeries(range);

  const usage = data?.aiUsage || [];
  const all = sumUsage(usage);
  const byFeature = Object.fromEntries(usage.map((a) => [a.feature, a]));
  const before = prev.data ? sumUsage(prev.data.aiUsage || []) : null;
  const avgMs = weightedAvgMs(usage);
  const prevAvgMs = prev.data ? weightedAvgMs(prev.data.aiUsage || []) : null;
  const days = Math.round((new Date(range.to) - new Date(range.from)) / 864e5) + 1;

  return (
    <div className="page adm-stats">
      <PageHeader title="Thống kê AI"
        description={`Lượt dùng ${FEATURES.length} chức năng AI từ ${formatDate(range.from)} đến ${formatDate(range.to)} (${formatInt(days)} ngày), so với ${formatInt(days)} ngày liền trước.`}
        actions={<RangePicker onChange={onRange} />} />
      {loading && !data ? <SkeletonStats /> : error ? <ErrorState error={error} onRetry={reload} /> : (
        <>
          <div className="kpi-row">
            <KpiCard label="Tổng lượt gọi AI" icon="sparkle" value={formatInt(all.total)}
              change={before ? changeOf(all.total, before.total) : null} note={`Cộng cả ${FEATURES.length} chức năng`} />
            <KpiCard label="Thành công" icon="check" value={formatInt(all.success)}
              change={before ? changeOf(all.success, before.success) : null}
              note={all.total ? `${pct1(all.rate)} tổng lượt gọi` : 'Chưa có lượt gọi'} />
            <KpiCard label="Lỗi" icon="alert" iconTone={all.failed > 0 ? 'red' : undefined} value={formatInt(all.failed)}
              change={before ? changeOf(all.failed, before.failed, false) : null}
              note={all.total ? `${pct1((all.failed * 100) / all.total)} tổng lượt gọi` : 'Chưa có lượt gọi'} />
            <KpiCard label="Phản hồi trung bình" icon="clock" value={secondsText(avgMs)}
              change={durationChange(avgMs, prevAvgMs, !!prev.data)}
              note={avgMs == null ? 'Chưa có lượt gọi' : `Trung bình ${FEATURES.length} chức năng`} />
          </div>

          <div className="adm-main">
            <section className="card adm-chart" aria-labelledby="adm-time-title">
              <div className="block-head">
                <h2 id="adm-time-title">Lượt gọi AI theo thời gian</h2>
                <p className="muted">Cột {series.data?.size === 1 ? 'mỗi ngày' : series.data?.size === 7 ? 'mỗi tuần' : `mỗi ${series.data?.size || 7} ngày`} · thành công và lỗi · đơn vị: lượt</p>
              </div>
              {series.error ? (
                <ErrorState error={series.error} onRetry={series.reload} />
              ) : !series.data ? <span className="sk adm-chart-sk" aria-hidden="true" /> : (
                <TrendChart kind="bar" integer height={300} size={series.data.size} series={CALL_SERIES} points={series.data.points}
                  caption={`Lượt gọi AI ${bucketLabel(series.data.size)} từ ${formatDate(range.from)} đến ${formatDate(range.to)}, chia thành công và lỗi`}
                  axisFormat={(v) => formatInt(v)} legendValue={(x) => formatInt(all[x.key])}
                  tipMain={(p) => `Tổng ${formatInt(p.success + p.failed)} lượt`}
                  tipExtra={(p) => [['Tỷ lệ thành công', p.success + p.failed ? pct1((p.success * 100) / (p.success + p.failed)) : '—']]}
                  emptyText="Chưa có lượt gọi AI trong khoảng đã chọn" />
              )}
            </section>
            <FailPanel all={all} byFeature={byFeature} />
          </div>

          <section className="stack" aria-labelledby="adm-fc-title">
            <div className="block-head">
              <h2 id="adm-fc-title">Hiệu suất theo chức năng</h2>
              <p className="muted">"Ổn định" khi tỷ lệ thành công từ {T}% (ngưỡng hiển thị của giao diện, không phải cam kết chất lượng).</p>
            </div>
            <div className="adm-fc-grid">
              {FEATURES.map((f) => (
                <FeatureCard key={f.key} feature={f} usage={byFeature[f.key]} allTotal={all.total} series={series} range={range} />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
