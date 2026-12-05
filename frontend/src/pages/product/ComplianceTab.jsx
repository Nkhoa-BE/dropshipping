import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { contentApi } from '../../api/contents';
import { complianceApi } from '../../api/compliance';
import { errorMessage, isRetryable, runErrorText } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import AiNote from '../../components/AiNote';
import Icon from '../../components/Icon';
import Spinner from '../../components/Spinner';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import ContentEditor from '../../components/ContentEditor';
import SuggestFixes from '../../components/SuggestFixes';
import { applySuggestions } from '../../utils/applySuggestions';
import { contentOptionLabel, replaceContent } from '../../utils/contentSync';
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

/**
 * Bước 4 – Tuân thủ & sẵn sàng: ① chọn nội dung → ② kiểm tra tuân thủ (#25) → xem cảnh báo → ③ đánh dấu sẵn sàng (#22).
 * Không đặt thêm quy tắc "phải hết cảnh báo mới được sẵn sàng" (Backend không có); chỉ nhắc khi bản này chưa được kiểm tra.
 *
 * Gợi ý sửa (#61, V2.13): chỉ bật khi lần kiểm tra mới nhất có cảnh báo và form không còn thay đổi chưa lưu.
 * "Áp dụng" mở form nội dung (ContentEditor dùng chung với Bước 3) ngay tại đây và điền bản đã thay; KHÔNG tự lưu.
 * Bản điền luôn tính lại từ bản ĐÃ LƯU + các mục đã chọn (vị trí của #61 tính trên bản đã lưu), nên áp từng mục rồi
 * áp tiếp vẫn đúng; người dùng đã gõ tay thêm thì khóa Áp dụng (vị trí không còn khớp). Lưu (#21) → Kiểm tra lại (#25).
 */
export default function ComplianceTab({ product, productId, onChanged }) {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const contents = useAsync(() => contentApi.list(productId), [productId]);
  const readyId = product?.readyContentId ?? null;
  // Mặc định: bản trên URL → bản sẵn sàng đang dùng → bản chưa lưu trữ mới nhất → bản đầu tiên
  const contentId = Number(params.get('content'))
    || (readyId && contents.data?.some((c) => c.id === readyId) ? readyId : null)
    || contents.data?.find((c) => c.status !== 'ARCHIVED')?.id
    || contents.data?.[0]?.id || null;
  const [readyBusy, setReadyBusy] = useState(false);
  const [readyError, setReadyError] = useState('');
  const history = useAsync(() => (contentId ? complianceApi.history(contentId) : Promise.resolve([])), [contentId]);
  const [checkId, setCheckId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [runError, setRunError] = useState(null);
  // Gợi ý sửa: fix = { draft: { key, form }, applied: Set, lastDraft, saved } khi form đang mở; editor = trạng thái form
  const [fix, setFix] = useState(null);
  const [editor, setEditor] = useState({ form: null, dirty: false, saving: false });
  const editorActions = useRef(null);

  const content = contents.data?.find((c) => c.id === contentId) || null;
  const check = useMemo(() => {
    const h = history.data || [];
    return h.find((c) => c.id === checkId) || h[0] || null;
  }, [history.data, checkId]);
  const warnings = check?.warningDetails || [];
  const counts = { ERROR: warnings.filter((w) => w.severity === 'ERROR').length, WARNING: warnings.filter((w) => w.severity !== 'ERROR').length };
  const editedAfter = content && check && String(content.updatedAt) > String(check.checkedAt);

  /**
   * Sau Lưu (#21) / Kiểm tra lại (#25): ghim bản đang chọn lên URL (bản SẴN SÀNG sửa xong thành NHÁP, nếu chỉ
   * chọn theo mặc định "bản sẵn sàng" thì sẽ nhảy sang bản khác), tải lại #20 và sản phẩm (#5: đầu trang, thanh bước).
   */
  const resync = (id) => {
    if (id && String(params.get('content')) !== String(id)) setParams({ content: String(id) }, { replace: true });
    contents.reload();
    onChanged?.();
  };

  const run = async () => {
    setBusy(true);
    setRunError(null);
    try {
      const res = await complianceApi.check(contentId);
      history.setData((old) => [res, ...(old || [])]);
      setCheckId(res.id);
      setFix(null); // đã có kết quả chính thức mới: đóng form áp dụng gợi ý
      toast('Đã kiểm tra xong', 'success');
      resync(contentId);
    } catch (e) {
      setRunError(e);
    } finally {
      setBusy(false);
    }
  };

  /** #22: đánh dấu bản đang chọn là sẵn sàng, rồi tải lại để thanh bước cập nhật (readyContentId). */
  const markReady = async () => {
    setReadyBusy(true);
    setReadyError('');
    try {
      const saved = await contentApi.ready(contentId);
      contents.setData((old) => replaceContent(old, saved));
      toast('Đã đánh dấu sẵn sàng', 'success');
      resync(saved.id); // trạng thái các bản khác (nếu Backend đổi) và readyContentId cũng được cập nhật
    } catch (e) {
      setReadyError(errorMessage(e)); // 400 INVALID_STATE: hiện message Backend
    } finally {
      setReadyBusy(false);
    }
  };

  const latest = history.data?.[0] || null;
  const editorDirty = !!fix && editor.dirty;
  const suggestDisabled = editorDirty ? 'Lưu nội dung trước khi xin gợi ý.'
    : busy ? 'Đang kiểm tra tuân thủ…'
      : !latest ? 'Hãy Kiểm tra tuân thủ trước, gợi ý chỉ dành cho nội dung có cảnh báo.'
        : !latest.warningDetails?.length ? 'Lần kiểm tra gần nhất không có cảnh báo nào.' : '';
  const manualEdited = !!fix && editor.dirty && JSON.stringify(editor.form) !== JSON.stringify(fix.lastDraft);

  const applyGroups = (list, allGroups) => {
    if (!content) return;
    const applied = new Set([...(fix?.applied || []), ...list.map((g) => g.key)]);
    const form = applySuggestions(content, allGroups.filter((g) => applied.has(g.key)));
    setFix((old) => ({ draft: { key: (old?.draft.key || 0) + 1, form }, applied, lastDraft: form, saved: false }));
  };
  const onEditorSaved = (saved) => {
    contents.setData((old) => replaceContent(old, saved)); // ô chọn đổi ngay, không chờ tải lại
    setFix((old) => (old ? { ...old, applied: new Set(), saved: true } : old));
    resync(saved.id);
  };

  if (contents.loading && !contents.data) return <SkeletonList rows={3} />;
  if (contents.error) return <ErrorState error={contents.error} onRetry={contents.reload} />;
  if (!contents.data.length) {
    return <EmptyState art="list" title="Chưa có nội dung để kiểm tra"
      text="Tạo nội dung ở Bước 3 trước." action={<Link className="btn btn-primary" to={`/products/${productId}/content`}>Về Bước 3 – Nội dung</Link>} />;
  }

  const st = check ? labelOf(COMPLIANCE_STATUS, check.status) : null;
  const cst = content ? labelOf(CONTENT_STATUS, content.status) : null;
  return (
    <div className="stack">
      <ol className="card cc-steps">
        <li>
          <span className="cc-no" aria-hidden="true">1</span>
          <label className="cc-field">Chọn nội dung
            <select value={contentId || ''} onChange={(e) => { setCheckId(null); setRunError(null); setReadyError(''); setFix(null); setParams({ content: e.target.value }, { replace: true }); }}>
              {contents.data.map((c) => <option key={c.id} value={c.id}>{contentOptionLabel(c)}</option>)}
            </select>
          </label>
        </li>
        <li>
          <span className="cc-no" aria-hidden="true">2</span>
          <div className="cc-field"><span>Kiểm tra tuân thủ</span>
            <Button onClick={run} loading={busy} disabled={!contentId}><Icon name="shield" size={16} />Kiểm tra tuân thủ</Button></div>
        </li>
        <li>
          <span className="cc-no" aria-hidden="true">3</span>
          <div className="cc-field"><span>Xem cảnh báo, rồi đánh dấu sẵn sàng</span>
            <a className="btn btn-secondary" href="#cc-ready">Tới mục đánh dấu<Icon name="chevronDown" size={16} /></a></div>
        </li>
      </ol>
      {busy && <div className="progress-note"><Spinner small />Đang rà soát nội dung theo các quy tắc đang bật…</div>}
      {runError && (
        <div className="alert alert-amber" role="alert">
          <span>{runErrorText(runError, !!check)}</span>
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
                {content && (
                  <SuggestFixes contentId={content.id} base={content} disabledReason={suggestDisabled}
                    resetKey={`${content.id}|${content.updatedAt}`} appliedKeys={fix?.applied}
                    applyBlockedReason={manualEdited ? 'Bạn đã sửa tay trên form. Lưu nội dung rồi xin gợi ý lại để vị trí các câu sửa còn đúng.' : ''}
                    onApply={applyGroups}
                    notice={fix && (
                      <div className={`alert ${editor.dirty ? 'alert-amber' : 'alert-blue'} sg-notice`} role="status">
                        <span>{editor.dirty ? 'Đã áp dụng. Hãy Lưu nội dung rồi Kiểm tra lại.' : fix.saved ? 'Đã lưu. Bấm Kiểm tra lại để có kết quả kiểm tra chính thức.' : 'Form không còn thay đổi so với bản đã lưu.'}</span>
                        <span className="sg-notice-actions">
                          <Button onClick={() => editorActions.current?.save()} loading={editor.saving} disabled={!editor.dirty}>Lưu nội dung</Button>
                          <Button variant="secondary" onClick={run} loading={busy} disabled={editor.dirty || editor.saving}><Icon name="shield" size={16} />Kiểm tra lại</Button>
                          {!editor.dirty && <Button variant="ghost" onClick={() => setFix(null)}>Đóng form</Button>}
                        </span>
                      </div>
                    )} />
                )}
                {fix && content ? (
                  <section className="sg-form" aria-label="Form nội dung">
                    <h2 className="card-title">Form nội dung · bản #{content.id}</h2>
                    <ContentEditor variant="fix" content={content} draft={fix.draft} actionsRef={editorActions}
                      onFormChange={(form, dirty, saving) => setEditor({ form, dirty, saving })} onSaved={onEditorSaved} />
                  </section>
                ) : content && <ContentPreview content={content} warnings={warnings} />}
                {!fix && warnings.length > 0 && (
                  <div className="card table-wrap">
                    {/* Mã quy tắc là mã kỹ thuật cho quản trị viên nên không hiện với người bán; hai cảnh báo cùng nhận xét
                        được phân biệt bằng đoạn khớp. Điện thoại: mỗi dòng thành một thẻ, không cuộn ngang. */}
                    <table className="table cw-table">
                      <thead><tr><th>Trường</th><th>Mức</th><th>Nguồn</th><th>Đoạn khớp</th><th>Nhận xét</th></tr></thead>
                      <tbody>
                        {warnings.map((w, i) => {
                          const sev = labelOf(SEVERITY, w.severity);
                          const src = labelOf(SOURCE, w.source);
                          return (
                            <tr key={i}>
                              <td className="cw-field">{FIELD_LABEL[w.field] || w.field}{w.itemIndex != null ? ` #${w.itemIndex + 1}` : ''}</td>
                              <td className="cw-sev"><Badge tone={sev.tone}>{sev.label}</Badge></td>
                              <td className="cw-src"><Badge tone={src.tone}>{src.label}</Badge></td>
                              <td className="cw-match" data-label="Đoạn khớp">{w.matched ? <mark className={`hl hl-${w.severity === 'ERROR' ? 'red' : 'amber'}`}>{w.matched}</mark> : DASH}</td>
                              <td className="cw-msg">{w.message}</td>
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
      {content && (
        <section id="cc-ready" className={`card cc-ready ${content.id === readyId ? 'is-ready' : ''}`} aria-labelledby="cc-ready-title" tabIndex={-1}>
          <div className="cc-ready-text">
            <h2 id="cc-ready-title" className="card-title">Đánh dấu sẵn sàng · bản #{content.id} <Badge tone={cst.tone}>{cst.label}</Badge></h2>
            {content.id === readyId ? (
              <p className="text-green strong"><Icon name="check" size={16} /> Đây là bản dùng để đăng của sản phẩm.</p>
            ) : content.status === 'ARCHIVED' ? (
              <p className="muted">Bản này đã lưu trữ. <Link to={`/products/${productId}/content?content=${content.id}`}>Khôi phục ở Bước 3</Link> nếu muốn dùng lại.</p>
            ) : content.status === 'READY' ? (
              <p className="muted">Bản này đang ở trạng thái Sẵn sàng.</p>
            ) : !check ? (
              <p className="cc-hint"><Icon name="alert" size={16} />Bản này chưa được kiểm tra tuân thủ. Nên kiểm tra (mục 2) trước khi đánh dấu.</p>
            ) : (
              <p className="muted">Đã xem {warnings.length} cảnh báo của lần kiểm tra gần nhất. Bạn là người quyết định cuối cùng.</p>
            )}
            <p className="muted small">“Sẵn sàng” là xác nhận của người bán, không phải kết luận tuân thủ pháp luật.</p>
            {readyError && <div className="alert alert-red" role="alert">{readyError}</div>}
          </div>
          {content.status === 'DRAFT' && (
            <Button onClick={markReady} loading={readyBusy}><Icon name="check" size={16} />Đánh dấu sẵn sàng</Button>
          )}
        </section>
      )}
      <AiNote>Kết quả kiểm tra chỉ mang tính hỗ trợ, không phải ý kiến pháp lý. “Chưa phát hiện dấu hiệu rủi ro” không có nghĩa là nội dung chắc chắn hợp lệ; bạn là người quyết định cuối cùng.</AiNote>
    </div>
  );
}
