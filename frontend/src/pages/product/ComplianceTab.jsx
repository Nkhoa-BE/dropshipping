import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { contentApi } from '../../api/contents';
import { complianceApi } from '../../api/compliance';
import { errorMessage, isRetryable } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import AiNote from '../../components/AiNote';
import Icon from '../../components/Icon';
import Spinner from '../../components/Spinner';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import { DASH, formatDateTime } from '../../utils/format';
import { SkeletonList, SkeletonPanels } from '../../components/Skeleton';
import { COMPLIANCE_STATUS, CONTENT_STATUS, FIELD_LABEL, SEVERITY, SOURCE, labelOf } from '../../utils/labels';

/**
 * start/end của Backend tính theo code point (Java codePoint), không theo UTF-16 như String.slice của JS.
 * Array.from(chuỗi) tách theo code point nên emoji/ký tự ngoài BMP không làm lệch vị trí.
 * Chỉ tô khi đoạn cắt ra đúng bằng matched (nội dung đã sửa sau lần kiểm tra thì bỏ qua, không tô sai chỗ).
 */
export function validRange(text, w) {
  if (w.start == null || w.end == null || !w.matched || text == null) return null;
  const cps = Array.from(text);
  if (w.start < 0 || w.end > cps.length || w.start >= w.end) return null;
  return cps.slice(w.start, w.end).join('') === w.matched ? [w.start, w.end, w.severity] : null;
}

function Highlighted({ text, ranges }) {
  if (!text) return <span className="muted">{DASH}</span>;
  if (!ranges.length) return <>{text}</>;
  const cps = Array.from(text);
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const out = [];
  let pos = 0;
  sorted.forEach(([s, e, sev], i) => {
    if (s < pos) return; // chồng lấn: giữ đoạn đầu
    if (s > pos) out.push(cps.slice(pos, s).join(''));
    out.push(<mark key={i} className={`hl hl-${sev === 'ERROR' ? 'red' : 'amber'}`}>{cps.slice(s, e).join('')}</mark>);
    pos = e;
  });
  if (pos < cps.length) out.push(cps.slice(pos).join(''));
  return <>{out}</>;
}

function ContentPreview({ content, warnings }) {
  const rangesFor = (field, itemIndex, text) => warnings
    .filter((w) => w.field === field && (itemIndex == null || w.itemIndex === itemIndex))
    .map((w) => validRange(text, w)).filter(Boolean);
  const list = (field) => (content[field] || []).map((item, i) => (
    <span key={i} className="chip chip-static"><Highlighted text={item} ranges={rangesFor(field, i, item)} /></span>
  ));
  return (
    <div className="card stack preview">
      <div><p className="muted small">Tiêu đề</p><p className="listing-title"><Highlighted text={content.title} ranges={rangesFor('title', null, content.title)} /></p></div>
      <div><p className="muted small">Mô tả</p><p className="pre readable"><Highlighted text={content.description} ranges={rangesFor('description', null, content.description)} /></p></div>
      <div><p className="muted small">Từ khóa</p><div className="chips">{list('keywords')}</div></div>
      <div><p className="muted small">Hashtag</p><div className="chips">{list('hashtags')}</div></div>
    </div>
  );
}

export default function ComplianceTab({ product, productId }) {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const contents = useAsync(() => contentApi.list(productId), [productId]);
  const readyId = product?.readyContentId ?? null;
  const contentId = Number(params.get('content'))
    || (readyId && contents.data?.some((c) => c.id === readyId) ? readyId : null)
    || contents.data?.[0]?.id || null;
  const history = useAsync(() => (contentId ? complianceApi.history(contentId) : Promise.resolve([])), [contentId]);
  const [checkId, setCheckId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [runError, setRunError] = useState(null);

  const content = contents.data?.find((c) => c.id === contentId) || null;
  const check = useMemo(() => {
    const h = history.data || [];
    return h.find((c) => c.id === checkId) || h[0] || null;
  }, [history.data, checkId]);
  const warnings = check?.warningDetails || [];
  const counts = { ERROR: warnings.filter((w) => w.severity === 'ERROR').length, WARNING: warnings.filter((w) => w.severity !== 'ERROR').length };
  const editedAfter = content && check && String(content.updatedAt) > String(check.checkedAt);

  const run = async () => {
    setBusy(true);
    setRunError(null);
    try {
      const res = await complianceApi.check(contentId);
      history.setData((old) => [res, ...(old || [])]);
      setCheckId(res.id);
      toast('Đã kiểm tra xong', 'success');
    } catch (e) {
      setRunError(e);
    } finally {
      setBusy(false);
    }
  };

  if (contents.loading && !contents.data) return <SkeletonList rows={3} />;
  if (contents.error) return <ErrorState error={contents.error} onRetry={contents.reload} />;
  if (!contents.data.length) {
    return <EmptyState art="list" title="Chưa có nội dung để kiểm tra"
      text="Tạo nội dung ở tab Nội dung trước." action={<Link className="btn btn-primary" to={`/products/${productId}/content`}>Sang tab Nội dung</Link>} />;
  }

  const st = check ? labelOf(COMPLIANCE_STATUS, check.status) : null;
  return (
    <div className="stack">
      <div className="toolbar">
        <label className="inline-select">Nội dung
          <select value={contentId || ''} onChange={(e) => { setCheckId(null); setRunError(null); setParams({ content: e.target.value }, { replace: true }); }}>
            {contents.data.map((c) => <option key={c.id} value={c.id}>#{c.id} · {labelOf(CONTENT_STATUS, c.status).label} · {c.title.slice(0, 50)}</option>)}
          </select>
        </label>
        <Button onClick={run} loading={busy} disabled={!contentId}><Icon name="shield" size={16} />Kiểm tra tuân thủ</Button>
      </div>
      {busy && <div className="progress-note"><Spinner small />Đang rà soát nội dung theo các quy tắc đang bật…</div>}
      {runError && (
        <div className="alert alert-amber" role="alert">
          <span>{runError.status ? `(${runError.status}) ` : ''}{errorMessage(runError)}</span>
          {isRetryable(runError) && <Button variant="secondary" onClick={run}>Thử lại</Button>}
        </div>
      )}

      {history.loading && !history.data ? <SkeletonList rows={3} /> : history.error ? <ErrorState error={history.error} onRetry={history.reload} /> : (
        <div className="compliance-layout">
          <div className="stack grow">
            {!check ? (
              <EmptyState compact art="check" title="Nội dung này chưa được kiểm tra" text="Bấm “Kiểm tra tuân thủ” để rà soát theo các quy tắc đang bật." />
            ) : (
              <>
                <div className={`card verdict verdict-${st.tone}`}>
                  <Badge tone={st.tone}>{st.label}</Badge>
                  <span className="muted small">Kiểm tra lúc {formatDateTime(check.checkedAt)}</span>
                  <span className="row"><Badge tone="red">Mức cao: {counts.ERROR}</Badge><Badge tone="amber">Cần xem lại: {counts.WARNING}</Badge></span>
                </div>
                {editedAfter && <div className="alert alert-amber">Nội dung đã được sửa sau lần kiểm tra này; vị trí tô sáng có thể không còn đúng. Hãy kiểm tra lại.</div>}
                {content && <ContentPreview content={content} warnings={warnings} />}
                {warnings.length > 0 && (
                  <div className="card table-wrap">
                    <table className="table">
                      <thead><tr><th>Trường</th><th>Mức</th><th>Nguồn</th><th>Mã quy tắc</th><th>Đoạn khớp</th><th>Nhận xét</th></tr></thead>
                      <tbody>
                        {warnings.map((w, i) => {
                          const sev = labelOf(SEVERITY, w.severity);
                          const src = labelOf(SOURCE, w.source);
                          return (
                            <tr key={i}>
                              <td>{FIELD_LABEL[w.field] || w.field}{w.itemIndex != null ? ` #${w.itemIndex + 1}` : ''}</td>
                              <td><Badge tone={sev.tone}>{sev.label}</Badge></td>
                              <td><Badge tone={src.tone}>{src.label}</Badge></td>
                              <td className="mono small">{w.ruleCode || DASH}</td>
                              <td>{w.matched ? <mark className={`hl hl-${w.severity === 'ERROR' ? 'red' : 'amber'}`}>{w.matched}</mark> : DASH}</td>
                              <td>{w.message}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
          <aside className="card history" aria-label="Lịch sử kiểm tra">
            <h2 className="card-title">Lịch sử kiểm tra</h2>
            {!history.data.length ? <p className="muted small">Chưa có lần kiểm tra nào.</p> : (
              <ul>
                {history.data.map((h) => {
                  const s = labelOf(COMPLIANCE_STATUS, h.status);
                  return (
                    <li key={h.id}>
                      <button type="button" className={`version ${check?.id === h.id ? 'version-on' : ''}`} onClick={() => setCheckId(h.id)}>
                        <Badge tone={s.tone}>{s.label}</Badge>
                        <span className="muted small">{formatDateTime(h.checkedAt)} · {h.warningDetails?.length || 0} cảnh báo</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>
        </div>
      )}
      <AiNote>Kết quả kiểm tra chỉ mang tính hỗ trợ, không phải ý kiến pháp lý. “Chưa phát hiện dấu hiệu rủi ro” không có nghĩa là nội dung chắc chắn hợp lệ; bạn là người quyết định cuối cùng.</AiNote>
    </div>
  );
}
