import { useState } from 'react';
import { adminApi } from '../../api/admin';
import { useAsync } from '../../hooks/useAsync';
import StatCard from '../../components/StatCard';
import PageHeader from '../../components/PageHeader';
import { SkeletonStats } from '../../components/Skeleton';
import ErrorState from '../../components/ErrorState';
import { DASH, formatDate, formatInt, formatPercent } from '../../utils/format';
import { AI_FEATURE } from '../../utils/labels';

const ORDER = ['PRODUCT_RESEARCH', 'CONTENT_GENERATION', 'COMPLIANCE_CHECK'];
const seconds = (ms) => (ms == null ? DASH : `${(Number(ms) / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} giây`);

export default function AdminStatsPage() {
  const [draft, setDraft] = useState({ from: '', to: '' });
  const [range, setRange] = useState({});
  const [err, setErr] = useState('');
  const { data, loading, error, reload } = useAsync(() => adminApi.stats(range), [range.from, range.to]);

  const apply = (e) => {
    e.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) { setErr('Từ ngày phải trước hoặc bằng đến ngày'); return; }
    setErr('');
    setRange({ from: draft.from || undefined, to: draft.to || undefined });
  };

  const byFeature = Object.fromEntries((data?.aiUsage || []).map((a) => [a.feature, a]));
  return (
    <div className="page">
      <PageHeader title="Thống kê hệ thống"
        description={data && (data.from || data.to) ? `Tài khoản và lượt dùng AI từ ${formatDate(data.from)} đến ${formatDate(data.to)}` : 'Tài khoản và lượt dùng AI. Để trống khoảng ngày để xem toàn bộ thời gian.'}
        actions={<form className="range-custom" onSubmit={apply}>
          <label>Từ ngày<input type="date" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} /></label>
          <label>Đến ngày<input type="date" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /></label>
          <button type="submit" className="btn btn-primary">Xem</button>
          {(range.from || range.to) && <button type="button" className="btn btn-ghost" onClick={() => { setDraft({ from: '', to: '' }); setRange({}); }}>Bỏ lọc</button>}
          {err && <span className="field-error" role="alert">{err}</span>}
        </form>} />
      {loading && !data ? <SkeletonStats /> : error ? <ErrorState error={error} onRetry={reload} /> : (
        <>
          <section className="stack" aria-labelledby="u">
            <h2 id="u">Tài khoản</h2>
            <div className="grid-4">
              <StatCard label="Tổng tài khoản" icon="users" iconTone="blue" value={formatInt(data.users.total)} />
              <StatCard label="Đang hoạt động" icon="userCheck" iconTone="green" value={formatInt(data.users.active)} />
              <StatCard label="Bị khóa" icon="lock" iconTone="red" value={formatInt(data.users.locked)} tone="red" />
              <StatCard label="Mới trong khoảng" icon="userPlus" iconTone="purple" value={formatInt(data.users.newInPeriod)} />
            </div>
          </section>
          <section className="stack" aria-labelledby="ai">
            <h2 id="ai">Sử dụng AI</h2>
            <div className="grid-3">
              {ORDER.map((key) => {
                const a = byFeature[key] || { total: 0, success: 0, failed: 0, successRate: null, avgDurationMs: null };
                const okPct = a.total ? (a.success / a.total) * 100 : 0;
                return (
                  <div key={key} className="card stack-sm">
                    <strong>{AI_FEATURE[key]}</strong>
                    <div className="row small muted">
                      <span>Tổng <b className="text-body">{formatInt(a.total)}</b></span>
                      <span>Thành công <b className="text-green">{formatInt(a.success)}</b></span>
                      <span>Lỗi <b className="text-red">{formatInt(a.failed)}</b></span>
                    </div>
                    <div className={`split-bar ${a.total ? '' : 'split-empty'}`} role="img" aria-label={`Thành công ${formatPercent(a.successRate)}`}>
                      {a.total > 0 && <div style={{ width: `${okPct}%` }} />}
                    </div>
                    <div className="row-between small">
                      <span>Tỷ lệ thành công <strong>{formatPercent(a.successRate)}</strong></span>
                      <span className="muted">{a.total ? `TB ${seconds(a.avgDurationMs)}` : 'Chưa có lượt gọi'}</span>
                    </div>
                  </div>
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
