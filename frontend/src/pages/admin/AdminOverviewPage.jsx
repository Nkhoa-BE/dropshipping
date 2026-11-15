import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, adminSupplierApi } from '../../api/admin';
import { useAsync } from '../../hooks/useAsync';
import RangePicker, { presetRange } from '../../components/RangePicker';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import TrendChart from '../../components/TrendChart';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import Icon from '../../components/Icon';
import { SkeletonList, SkeletonStats } from '../../components/Skeleton';
import { formatDate, formatInt, formatPercent } from '../../utils/format';
import { bucketLabel, changeOf, previousRange } from '../../utils/periods';
import {
  CALL_SERIES, FEATURES, SUCCESS_RATE_DISPLAY_THRESHOLD, seconds, sellerSignups, sumUsage, useUsageSeries,
} from './adminData';

/**
 * Tổng quan hệ thống (/admin, trang mặc định của quản trị viên). Thể hiện 3 vai trò:
 * quản lý tài khoản người bán (#37), quản lý bộ quy tắc tuân thủ (#40), theo dõi mức sử dụng AI (#43),
 * và (V2.6) số nhà cung cấp đang hoạt động (#53 ?active=true). Lỗi riêng của #53 không chặn cả hàng chỉ số.
 * Không có dữ liệu kinh doanh của người bán, không có nhật ký hoạt động hay tình trạng máy chủ (không có API).
 */
const SELLER_SERIES = [{ key: 'sellers', label: 'Người bán mới', color: 'var(--rev)' }];
const pct1 = (v) => `${Number(v).toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

function changeSub(change) {
  if (!change) return null;
  if (change.noBase) return change.text;
  return `${change.dir > 0 ? '▲' : change.dir < 0 ? '▼' : ''} ${change.text} so với kỳ trước`.trim();
}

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
        <EmptyState compact art="check" title="Hệ thống ổn định"
          text={`Mọi chức năng AI đạt từ ${SUCCESS_RATE_DISPLAY_THRESHOLD}% thành công trở lên, không có quy tắc mức cao nào đang tắt và không có tài khoản bị khóa.`} />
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

/** Tỷ lệ thành công theo chức năng: thanh ngang có vạch ngưỡng hiển thị + thời gian phản hồi trung bình. */
function SuccessByFeature({ usage }) {
  return (
    <section className="card adm-rates" aria-labelledby="adm-rates-title">
      <h2 id="adm-rates-title" className="adm-h2">Tỷ lệ thành công theo chức năng</h2>
      <ul className="adm-rate-list">
        {FEATURES.map((f) => {
          const a = usage.find((x) => x.feature === f.key) || { total: 0 };
          const rate = a.total ? Number(a.successRate) : null;
          const low = rate != null && rate < SUCCESS_RATE_DISPLAY_THRESHOLD;
          return (
            <li key={f.key}>
              <div className="adm-rate-top">
                <span className="strong">{f.label}</span>
                <span className={`adm-rate-val ${low ? 'is-low' : ''}`}>{rate == null ? 'Chưa có lượt gọi' : formatPercent(rate)}</span>
              </div>
              <span className="adm-rate-track" aria-hidden="true">
                {rate != null && <span className={`adm-rate-fill ${low ? 'is-low' : ''}`} style={{ width: `${rate}%` }} />}
                <span className="adm-rate-mark" style={{ left: `${SUCCESS_RATE_DISPLAY_THRESHOLD}%` }} />
              </span>
              <span className="muted small">
                {a.total ? `${formatInt(a.success)}/${formatInt(a.total)} thành công · TB ${seconds(a.avgDurationMs)}` : 'Không có lượt gọi trong khoảng này'}
                {low && <strong className="adm-low-text"> · Dưới ngưỡng</strong>}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="muted small adm-rate-note"><span className="adm-mark-key" aria-hidden="true" />Vạch dọc: ngưỡng hiển thị {SUCCESS_RATE_DISPLAY_THRESHOLD}%</p>
    </section>
  );
}

/** Bộ quy tắc tuân thủ: bật/tắt, mức độ, loại; nút tới trang quản lý quy tắc. */
function RuleSummary({ rules }) {
  const on = rules.filter((r) => r.active).length;
  const by = (k, v) => rules.filter((r) => r[k] === v);
  const rows = [
    { label: 'Mức cao (ERROR)', all: by('severity', 'ERROR'), to: '/admin/rules?severity=ERROR' },
    { label: 'Cần xem lại (WARNING)', all: by('severity', 'WARNING'), to: '/admin/rules?severity=WARNING' },
    { label: 'Từ khóa', all: by('ruleType', 'KEYWORD'), to: '/admin/rules?type=KEYWORD' },
    { label: 'Regex', all: by('ruleType', 'REGEX'), to: '/admin/rules?type=REGEX' },
  ];
  return (
    <section className="card adm-rules" aria-labelledby="adm-rules-title">
      <div className="card-head"><h2 id="adm-rules-title" className="adm-h2">Bộ quy tắc tuân thủ</h2>
        <Link to="/admin/rules" className="btn btn-secondary btn-sm">Quản lý quy tắc<Icon name="arrowRight" size={14} /></Link></div>
      <div className="ready-meter">
        <span className="small"><strong>{formatInt(on)}/{formatInt(rules.length)}</strong> quy tắc đang bật, áp dụng cho mọi lần kiểm tra tuân thủ của người bán</span>
        <span className="ready-track" aria-hidden="true"><span className="ready-fill adm-fill" style={{ width: `${rules.length ? (on * 100) / rules.length : 0}%` }} /></span>
      </div>
      <dl className="adm-rule-grid">
        {rows.map((r) => (
          <div key={r.label}>
            <dt>{r.label}</dt>
            <dd><Link to={r.to}><strong>{formatInt(r.all.length)}</strong></Link> <span className="muted small">· {formatInt(r.all.filter((x) => x.active).length)} đang bật</span></dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function AdminOverviewPage() {
  const [range, setRange] = useState(presetRange(30));
  const prevRange = useMemo(() => previousRange(range), [range]);
  const onRange = useCallback((r) => setRange(r), []);

  const stats = useAsync(() => adminApi.stats(range), [range.from, range.to]);
  const prev = useAsync(() => adminApi.stats(prevRange), [prevRange.from, prevRange.to]);
  const series = useUsageSeries(range);
  const users = useAsync(() => adminApi.users(), []);
  const rules = useAsync(() => adminApi.rules(), []);
  const suppliers = useAsync(() => adminSupplierApi.list({ active: 'true' }), []);

  const cur = stats.data ? sumUsage(stats.data.aiUsage) : null;
  const before = prev.data && !prev.loading ? sumUsage(prev.data.aiUsage) : null;
  const sellers = (users.data || []).filter((u) => u.role !== 'ADMIN');
  const activeSellers = sellers.filter((u) => u.status === 'ACTIVE').length;
  const locked = (users.data || []).filter((u) => u.status === 'LOCKED').length;
  const rulesOn = (rules.data || []).filter((r) => r.active).length;
  const errorOff = (rules.data || []).filter((r) => r.severity === 'ERROR' && !r.active).length;
  const signups = users.data ? sellerSignups(users.data, range) : null;
  const ready = stats.data && users.data && rules.data && (suppliers.data || suppliers.error);
  const loadError = stats.error || users.error || rules.error;

  return (
    <div className="page">
      <PageHeader title="Tổng quan hệ thống"
        description="Quản lý tài khoản người bán, bộ quy tắc tuân thủ và theo dõi mức sử dụng AI."
        actions={<RangePicker onChange={onRange} />}>
        <p className="muted small">Lượt gọi AI và người bán mới tính từ {formatDate(range.from)} đến {formatDate(range.to)}; số tài khoản và quy tắc là số hiện tại.</p>
      </PageHeader>

      {loadError ? <ErrorState error={loadError} onRetry={() => { stats.reload(); users.reload(); rules.reload(); }} />
        : !ready ? <SkeletonStats count={5} /> : (
          <section className="adm-kpis adm-kpis-5" aria-label="Chỉ số chính">
            <StatCard label="Người bán đang hoạt động" icon="userCheck" iconTone="green" value={formatInt(activeSellers)}
              sub={`Trên ${formatInt(sellers.length)} tài khoản người bán · số hiện tại`} />
            <StatCard label="Tài khoản bị khóa" icon="lock" iconTone="red" value={formatInt(locked)} tone={locked ? 'red' : undefined}
              sub={locked ? 'Không đăng nhập được cho tới khi mở khóa' : 'Không có tài khoản nào bị khóa'} />
            <StatCard label="Quy tắc đang bật" icon="shield" iconTone="blue" value={`${formatInt(rulesOn)}/${formatInt(rules.data.length)}`}
              sub={errorOff ? `${errorOff} quy tắc mức cao đang tắt` : 'Mọi quy tắc mức cao đều đang bật'} subTone={errorOff ? 'text-red' : 'muted'} />
            <StatCard label="Lượt gọi AI trong kỳ" icon="sparkle" iconTone="purple" value={formatInt(cur.total)}
              sub={[cur.rate == null ? 'Chưa có lượt gọi' : `Thành công ${pct1(cur.rate)}`, before ? changeSub(changeOf(cur.total, before.total)) : null].filter(Boolean).join(' · ')} />
            <StatCard label="Nhà cung cấp đang hoạt động" icon="truck" iconTone="amber"
              value={suppliers.data ? formatInt(suppliers.data.length) : '—'}
              sub={suppliers.data ? 'Người bán chọn được khi gắn nguồn hàng · số hiện tại' : 'Không tải được số nhà cung cấp'}
              subTone={suppliers.data ? 'muted' : 'text-red'} />
          </section>
        )}

      {ready && <Attention usage={stats.data.aiUsage || []} rules={rules.data} users={users.data} />}

      <div className="adm-main">
        <section className="card adm-chart" aria-labelledby="adm-calls-title">
          <div className="rev-chart-head">
            <h2 id="adm-calls-title" className="adm-h2">Lượt gọi AI {series.data ? bucketLabel(series.data.size) : 'theo tuần'}</h2>
            <span className="muted small">3 chức năng cộng lại · đơn vị: lượt</span>
          </div>
          {series.error ? <ErrorState error={series.error} onRetry={series.reload} title="Không tải được biểu đồ" />
            : !series.data ? <span className="sk rev-chart-sk" aria-hidden="true" /> : (
              <TrendChart kind="bar" integer points={series.data.points} series={CALL_SERIES} size={series.data.size}
                caption={`Lượt gọi AI ${bucketLabel(series.data.size)} từ ${formatDate(range.from)} đến ${formatDate(range.to)}, chia thành công và lỗi`}
                axisFormat={(v) => formatInt(v)} tipMain={(p) => `${formatInt(p.total)} lượt`}
                emptyText="Chưa có lượt gọi AI trong khoảng đã chọn" />
            )}
        </section>
        {stats.data ? <SuccessByFeature usage={stats.data.aiUsage || []} /> : <SkeletonList rows={3} />}
      </div>

      <div className="adm-row">
        <section className="card adm-chart" aria-labelledby="adm-new-title">
          <div className="rev-chart-head">
            <h2 id="adm-new-title" className="adm-h2">Người bán mới {signups ? bucketLabel(signups.size) : 'theo tuần'}</h2>
            {signups && <span className="muted small">{formatInt(signups.total)} tài khoản trong khoảng</span>}
          </div>
          {users.error ? null : !signups ? <span className="sk rev-chart-sk" aria-hidden="true" /> : (
            <TrendChart kind="bar" compact integer points={signups.points} series={SELLER_SERIES} size={signups.size}
              caption={`Người bán mới ${bucketLabel(signups.size)} từ ${formatDate(range.from)} đến ${formatDate(range.to)}`}
              axisFormat={(v) => formatInt(v)} valueFormat={(v) => `${formatInt(v)} tài khoản`}
              emptyText="Chưa có người bán mới trong khoảng này" />
          )}
        </section>
        {rules.data ? <RuleSummary rules={rules.data} /> : rules.error ? null : <SkeletonList rows={3} />}
      </div>
    </div>
  );
}
