import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminApi, adminSupplierApi } from '../../api/admin';
import { useAsync } from '../../hooks/useAsync';
import RangePicker, { presetRange } from '../../components/RangePicker';
import PageHeader from '../../components/PageHeader';
import KpiCard from '../../components/KpiCard';
import TrendChart from '../../components/TrendChart';
import Badge from '../../components/Badge';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import Icon from '../../components/Icon';
import { SkeletonList, SkeletonStats } from '../../components/Skeleton';
import { formatDate, formatInt, formatPercent } from '../../utils/format';
import { USER_STATUS, labelOf } from '../../utils/labels';
import { bucketLabel, changeOf, previousRange } from '../../utils/periods';
import { activeSellers, featurePoints, greetingOf, latestSellers, todayLabel } from '../../utils/adminOverview';
import { FEATURES, SUCCESS_RATE_DISPLAY_THRESHOLD, seconds, sellerSignups, sumUsage, useUsageSeries } from './adminData';

/**
 * Tổng quan quản trị (/admin), cùng kiểu Trang chủ người bán: 4 thẻ KpiCard → lượt gọi AI theo chức năng (cột chồng) +
 * hiệu suất theo chức năng → Cần chú ý + Người bán mới (kèm số nhà cung cấp đang hoạt động).
 * Chỉ dùng #37 (người dùng), #40 (quy tắc), #43 (thống kê, kỳ này + kỳ trước + chuỗi theo ngày/tuần), #53 (?active=true).
 * Lỗi riêng của #53 không chặn trang. Không hiển thị số không có API (uptime, chi phí, token…).
 */
const SELLER_SERIES = [{ key: 'sellers', label: 'Người bán mới', color: 'var(--rev)' }];
// 4 màu phân loại (không mang nghĩa trạng thái), biến trong admin.css có giá trị cho cả sáng và tối
const AI_COLOR = { PRODUCT_RESEARCH: 'var(--ai-research)', CONTENT_GENERATION: 'var(--ai-content)', COMPLIANCE_CHECK: 'var(--ai-check)', COMPLIANCE_SUGGEST: 'var(--ai-suggest)' };
const AI_SERIES = FEATURES.map((f) => ({ key: f.key, label: f.label, color: AI_COLOR[f.key] }));

/** "Cần chú ý": chỉ từ dữ liệu thật, mỗi dòng có liên kết xử lý. */
function Attention({ usage, rules, users }) {
  const rows = [];
  FEATURES.forEach((f) => {
    const a = usage.find((x) => x.feature === f.key);
    if (a && a.total > 0 && a.successRate != null && Number(a.successRate) < SUCCESS_RATE_DISPLAY_THRESHOLD) {
      rows.push({ key: f.key, tone: 'amber', icon: 'activity',
        text: <><strong>{f.label}</strong>: tỷ lệ thành công {formatPercent(a.successRate)} ({formatInt(a.failed)}/{formatInt(a.total)} lượt lỗi), dưới ngưỡng hiển thị {SUCCESS_RATE_DISPLAY_THRESHOLD}%</>,
        to: '/admin/stats', action: 'Xem thống kê AI' });
    }
  });
  const errorOff = rules.filter((r) => r.severity === 'ERROR' && !r.active);
  if (errorOff.length) {
    rows.push({ key: 'rules', tone: 'red', icon: 'shield',
      text: <><strong>{errorOff.length} quy tắc mức cao đang tắt</strong>: {errorOff.slice(0, 3).map((r) => r.ruleCode).join(', ')}{errorOff.length > 3 ? '…' : ''}. Người bán sẽ không được cảnh báo các vi phạm này.</>,
      to: '/admin/rules?status=off&severity=ERROR', action: 'Xem quy tắc' });
  }
  const locked = users.filter((u) => u.status === 'LOCKED');
  if (locked.length) {
    rows.push({ key: 'locked', tone: 'gray', icon: 'lock',
      text: <><strong>{locked.length} tài khoản đang bị khóa</strong>: {locked.slice(0, 2).map((u) => u.email).join(', ')}{locked.length > 2 ? '…' : ''}</>,
      to: '/admin/users?status=LOCKED', action: 'Xem tài khoản' });
  }
  return (
    <section className="card adm-attn" aria-labelledby="adm-attn-title">
      <div className="block-head">
        <h2 id="adm-attn-title">Cần chú ý</h2>
        <p className="muted">Tự động liệt kê từ số liệu hiện có; ngưỡng hiển thị tỷ lệ thành công AI là {SUCCESS_RATE_DISPLAY_THRESHOLD}%.</p>
      </div>
      {!rows.length ? (
        <EmptyState compact art="check" title="Không có vấn đề cần xử lý"
          text={`Không có chức năng AI nào dưới ${SUCCESS_RATE_DISPLAY_THRESHOLD}% thành công trong kỳ, không có quy tắc mức cao nào đang tắt và không có tài khoản bị khóa.`} />
      ) : (
        <ul className="adm-attn-list">
          {rows.map((r) => (
            <li key={r.key}>
              <Link to={r.to} className={`adm-attn-row adm-edge-${r.tone}`}>
                <span className={`step-ico tint-${r.tone === 'gray' ? 'slate' : r.tone}`} aria-hidden="true"><Icon name={r.icon} size={18} /></span>
                <span className="adm-attn-text">{r.text}</span>
                <span className="step-action">{r.action}<Icon name="arrowRight" size={16} /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Hiệu suất theo chức năng: số lượt, thanh tỷ lệ thành công (vạch ngưỡng hiển thị), thời gian phản hồi trung bình. */
function Performance({ usage }) {
  return (
    <section className="card adm-perf" aria-labelledby="adm-perf-title">
      <div className="block-head"><h2 id="adm-perf-title">Hiệu suất theo chức năng</h2></div>
      <ul className="adm-rate-list">
        {FEATURES.map((f) => {
          const a = usage.find((x) => x.feature === f.key) || { total: 0 };
          const rate = a.total && a.successRate != null ? Number(a.successRate) : null;
          const low = rate != null && rate < SUCCESS_RATE_DISPLAY_THRESHOLD;
          return (
            <li key={f.key} className={low ? 'is-low' : ''}>
              <div className="adm-rate-top">
                <span className="strong"><i className="adm-key" style={{ background: AI_COLOR[f.key] }} aria-hidden="true" />{f.label}</span>
                <span className="adm-rate-n">{formatInt(a.total || 0)} lượt</span>
              </div>
              <span className="adm-rate-track" aria-hidden="true">
                {rate != null && <span className={`adm-rate-fill ${low ? 'is-low' : ''}`} style={{ width: `${rate}%` }} />}
                <span className="adm-rate-mark" style={{ left: `${SUCCESS_RATE_DISPLAY_THRESHOLD}%` }} />
              </span>
              <span className="small adm-rate-sub">
                {rate == null ? <span className="muted">Chưa có lượt gọi</span> : (
                  <>
                    <span className={`adm-rate-val ${low ? 'is-low' : ''}`}>{formatPercent(rate)} thành công</span>
                    <span className="muted"> · TB {seconds(a.avgDurationMs)}</span>
                    {low && <strong className="adm-low-text"> · Dưới ngưỡng {SUCCESS_RATE_DISPLAY_THRESHOLD}%</strong>}
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="muted small adm-rate-note"><span className="adm-mark-key" aria-hidden="true" />Vạch dọc: ngưỡng hiển thị {SUCCESS_RATE_DISPLAY_THRESHOLD}%</p>
      <Link to="/admin/stats" className="adm-more">Xem thống kê chi tiết<Icon name="arrowRight" size={14} /></Link>
    </section>
  );
}

/** Người bán mới: biểu đồ nhỏ theo kỳ + 5 tài khoản mới nhất + số nhà cung cấp đang hoạt động (#53, lỗi không chặn). */
function NewSellers({ users, signups, range, suppliers }) {
  const latest = latestSellers(users, 5);
  return (
    <section className="card adm-new" aria-labelledby="adm-new-title">
      <div className="adm-block-top">
        <div className="block-head">
          <h2 id="adm-new-title">Người bán mới</h2>
          <p className="muted">{formatInt(signups.total)} tài khoản {bucketLabel(signups.size)} trong kỳ</p>
        </div>
        <Link to="/admin/users" className="adm-more">Xem tất cả<Icon name="arrowRight" size={14} /></Link>
      </div>
      <TrendChart kind="bar" compact integer points={signups.points} series={SELLER_SERIES} size={signups.size}
        caption={`Người bán mới ${bucketLabel(signups.size)} từ ${formatDate(range.from)} đến ${formatDate(range.to)}`}
        axisFormat={(v) => formatInt(v)} valueFormat={(v) => `${formatInt(v)} tài khoản`}
        emptyText="Chưa có người bán mới trong khoảng này" />
      <h3 className="adm-sub">5 tài khoản mới nhất</h3>
      {!latest.length ? <p className="muted small">Chưa có tài khoản người bán.</p> : (
        <ul className="adm-new-list">
          {latest.map((u) => {
            const st = labelOf(USER_STATUS, u.status, { label: u.status, tone: 'gray' });
            return (
              <li key={u.id}>
                <span className="adm-new-email clamp-1" title={u.email}>{u.email}</span>
                <span className="muted small">{formatDate(u.createdAt)}</span>
                <Badge tone={st.tone}>{st.label}</Badge>
              </li>
            );
          })}
        </ul>
      )}
      <div className="adm-sup-line">
        <Icon name="truck" size={16} />
        {suppliers.data ? (
          <Link to="/admin/suppliers">Nhà cung cấp đang hoạt động: <strong>{formatInt(suppliers.data.length)}</strong><Icon name="arrowRight" size={14} /></Link>
        ) : suppliers.error ? (
          <span className="adm-sup-err">Không tải được số nhà cung cấp.
            <button type="button" className="link-btn" onClick={suppliers.reload}>Thử lại</button></span>
        ) : <span className="muted">Đang tải số nhà cung cấp…</span>}
      </div>
    </section>
  );
}

export default function AdminOverviewPage() {
  const navigate = useNavigate();
  const [range, setRange] = useState(presetRange(30));
  const prevRange = useMemo(() => previousRange(range), [range]);
  const onRange = useCallback((r) => setRange(r), []);
  const now = useMemo(() => new Date(), []);
  const narrow = typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 600px)').matches;

  const stats = useAsync(() => adminApi.stats(range), [range.from, range.to]);
  const prev = useAsync(() => adminApi.stats(prevRange), [prevRange.from, prevRange.to]);
  const series = useUsageSeries(range);
  const users = useAsync(() => adminApi.users(), []);
  const rules = useAsync(() => adminApi.rules(), []);
  const suppliers = useAsync(() => adminSupplierApi.list({ active: 'true' }), []);

  const cur = stats.data ? sumUsage(stats.data.aiUsage) : null;
  const before = prev.data && !prev.loading ? sumUsage(prev.data.aiUsage) : null;
  const signups = users.data ? sellerSignups(users.data, range) : null;
  const ready = stats.data && users.data && rules.data;
  const loadError = stats.error || users.error || rules.error;
  const usage = stats.data?.aiUsage || [];
  const totalOf = (key) => usage.find((a) => a.feature === key)?.total || 0;
  const points = series.data ? featurePoints(series.data.points) : null;
  const unit = series.data ? bucketLabel(series.data.size) : '';
  // Sparkline chỉ khi kỳ có lượt gọi (đường phẳng toàn 0 trông như có dữ liệu)
  const spark = points && points.some((p) => p.total > 0) ? points.map((p) => p.total) : null;

  const header = (
    <PageHeader title={greetingOf(now)}
      description={`${todayLabel(now)} · Theo dõi tài khoản người bán, bộ quy tắc tuân thủ và mức sử dụng AI.`}
      actions={<RangePicker onChange={onRange} />} />
  );

  if (loadError) {
    return <div className="page adm-overview">{header}<ErrorState error={loadError} onRetry={() => { stats.reload(); users.reload(); rules.reload(); }} /></div>;
  }

  const locked = stats.data?.users?.locked ?? 0;
  const rulesOn = (rules.data || []).filter((r) => r.active).length;
  const errorOff = (rules.data || []).filter((r) => r.severity === 'ERROR' && !r.active).length;

  return (
    <div className="page adm-overview">
      {header}

      {!ready ? <SkeletonStats count={4} /> : (
        <section className="kpi-row adm-kpi-row" aria-label="Chỉ số chính">
          <KpiCard icon="userCheck" label="Người bán đang hoạt động" value={formatInt(activeSellers(users.data))}
            sub={`+${formatInt(signups.total)} mới trong kỳ`} />
          <KpiCard icon="lock" label="Tài khoản bị khóa" value={formatInt(locked)} sub="hiện tại" tone={locked > 0 ? 'red' : undefined}
            onClick={locked > 0 ? () => navigate('/admin/users?status=LOCKED') : undefined} />
          <KpiCard icon="shield" label="Quy tắc đang bật" value={`${formatInt(rulesOn)}/${formatInt(rules.data.length)}`}
            sub={errorOff ? `${formatInt(errorOff)} quy tắc mức cao đang tắt` : 'Mọi quy tắc mức cao đều bật'} onClick={() => navigate('/admin/rules')} />
          <KpiCard icon="sparkle" label="Lượt gọi AI trong kỳ" value={formatInt(cur.total)}
            change={before ? changeOf(cur.total, before.total) : null} spark={spark}
            sparkLabel={spark && spark.length > 1 ? `Xu hướng lượt gọi AI ${unit}: đầu kỳ ${formatInt(spark[0])}, cuối kỳ ${formatInt(spark[spark.length - 1])}, cao nhất ${formatInt(Math.max(...spark))}` : undefined} />
        </section>
      )}

      <div className="adm-main">
        <section className="card adm-chart" aria-labelledby="adm-calls-title">
          <div className="block-head">
            <h2 id="adm-calls-title">Lượt gọi AI theo chức năng</h2>
            <p className="muted">{unit ? `Cột ${unit.replace('theo ', 'mỗi ')}` : 'Theo kỳ'} từ {formatDate(range.from)} đến {formatDate(range.to)} · đơn vị: lượt</p>
          </div>
          {series.error ? <ErrorState error={series.error} onRetry={series.reload} title="Không tải được biểu đồ" />
            : !points ? <span className="sk rev-chart-sk" aria-hidden="true" /> : (
              <TrendChart kind="bar" integer height={narrow ? 220 : 320} points={points} series={AI_SERIES} size={series.data.size}
                caption={`Lượt gọi AI ${unit} từ ${formatDate(range.from)} đến ${formatDate(range.to)}, chia theo 4 chức năng`}
                axisFormat={(v) => formatInt(v)} tipMain={(p) => `Tổng ${formatInt(p.total)} lượt`}
                legendValue={stats.data ? (s) => formatInt(totalOf(s.key)) : undefined}
                emptyText="Chưa có lượt gọi AI trong khoảng đã chọn" />
            )}
        </section>
        {stats.data ? <Performance usage={usage} /> : <SkeletonList rows={4} />}
      </div>

      <div className="adm-row">
        {ready ? <Attention usage={usage} rules={rules.data} users={users.data} /> : <SkeletonList rows={3} />}
        {signups ? <NewSellers users={users.data} signups={signups} range={range} suppliers={suppliers} /> : <SkeletonList rows={4} />}
      </div>
    </div>
  );
}
