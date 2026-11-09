import { useState } from 'react';
import { researchApi } from '../../api/research';
import { errorMessage, isRetryable } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import Button from '../../components/Button';
import Spinner from '../../components/Spinner';
import AiNote from '../../components/AiNote';
import Icon from '../../components/Icon';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import { formatDateTime, formatPercent, formatScore } from '../../utils/format';

/** Vòng điểm 0–100 bằng conic-gradient (không cần thư viện biểu đồ). */
function ScoreRing({ value, label, hint }) {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="card ring-card">
      <div className="ring" style={{ '--p': v }} role="img" aria-label={`${label}: ${formatScore(value)} trên 100`}>
        <span>{formatScore(value)}</span>
      </div>
      <div>
        <strong>{label}</strong>
        {hint && <p className="muted small">{hint}</p>}
      </div>
    </div>
  );
}

export default function ResearchTab({ productId, onChanged }) {
  const toast = useToast();
  const { data, loading, error, reload, setData } = useAsync(() => researchApi.get(productId), [productId]);
  const [busy, setBusy] = useState(false);
  const [runError, setRunError] = useState(null);

  const analyze = async () => {
    setBusy(true);
    setRunError(null);
    try {
      const res = await researchApi.analyze(productId);
      setData(res);
      toast('Đã phân tích xong', 'success');
      onChanged?.();
    } catch (e) {
      setRunError(e);
    } finally {
      setBusy(false);
    }
  };

  const notAnalyzed = error?.status === 404;
  if (loading && !data) return <LoadingState />;
  if (error && !notAnalyzed && !data) return <ErrorState error={error} onRetry={reload} />;

  const runBox = (
    <>
      {busy && <div className="progress-note"><Spinner small />Đang phân tích bằng AI, thường dưới 15 giây…</div>}
      {runError && (
        <div className="alert alert-amber" role="alert">
          <span>{runError.status ? `(${runError.status}) ` : ''}{errorMessage(runError)}</span>
          {isRetryable(runError) && <Button variant="secondary" onClick={analyze}>Thử lại</Button>}
        </div>
      )}
    </>
  );

  if (notAnalyzed && !data) {
    return (
      <div className="stack">
        <EmptyState icon="sparkle" title="Sản phẩm chưa được phân tích"
          text="AI so sánh sản phẩm với bộ dữ liệu tham chiếu để ước lượng mức cạnh tranh và xếp hạng trong các sản phẩm của bạn."
          action={<Button onClick={analyze} loading={busy}><Icon name="sparkle" size={16} />Phân tích bằng AI</Button>} />
        {runBox}
      </div>
    );
  }

  const similar = (data.similarProducts || []).slice(0, 3);
  const avgSim = similar.length ? similar.reduce((s, x) => s + Number(x.similarityScore), 0) / similar.length : null;

  return (
    <div className="stack">
      <div className="row-between">
        <span className="muted small">Phân tích lúc {formatDateTime(data.analyzedAt)} · mỗi sản phẩm chỉ giữ kết quả mới nhất</span>
        <Button onClick={analyze} loading={busy}><Icon name="sparkle" size={16} />Phân tích lại</Button>
      </div>
      {runBox}
      <div className="grid-3">
        <ScoreRing value={data.overallScore} label="Điểm tổng" hint="Dùng để xếp hạng các sản phẩm của bạn" />
        <ScoreRing value={data.competitivenessScore} label="Điểm cạnh tranh" hint="Càng cao càng ít sản phẩm tương tự trong bộ tham chiếu" />
        <div className="card ring-card">
          <div className="rank-big">{data.rank ?? '—'}</div>
          <div><strong>Thứ hạng</strong><p className="muted small">Trong các sản phẩm đã phân tích của bạn; bằng điểm thì cùng hạng</p></div>
        </div>
      </div>
      <section className="card">
        <div className="card-head">
          <h2>Sản phẩm tương tự trong bộ tham chiếu</h2>
          {avgSim != null && <span className="muted small">Độ tương đồng trung bình {formatPercent(avgSim * 100)}</span>}
        </div>
        {!similar.length ? <p className="muted">Không tìm thấy sản phẩm tương tự.</p> : (
          <ul className="sim-list">
            {similar.map((s) => (
              <li key={s.referenceId}>
                <span className="sim-name" title={s.name}>{s.name}</span>
                <div className="meter"><div style={{ width: `${Number(s.similarityScore) * 100}%` }} /></div>
                <strong className="num">{formatPercent(Number(s.similarityScore) * 100)}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
      <AiNote />
    </div>
  );
}
