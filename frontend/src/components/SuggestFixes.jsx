import { useEffect, useMemo, useState } from 'react';
import { complianceApi } from '../api/compliance';
import { errorMessage } from '../api/client';
import Badge from './Badge';
import Button from './Button';
import CopyButton from './CopyButton';
import Icon from './Icon';
import { DASH } from '../utils/format';
import { FIELD_LABEL, SEVERITY, labelOf } from '../utils/labels';
import { groupSeverity, groupSuggestions, originalParts } from '../utils/applySuggestions';

/** Lỗi riêng của #61 (Contract V2.13): 503 / hết giờ chờ → bận; 502 → AI trả sai. Khác thì theo bảng chung A.2. */
export function suggestErrorText(err) {
  if (!err) return '';
  if (err.status === 503 || err.error === 'TIMEOUT') return 'Dịch vụ AI đang bận. Thử lại sau khoảng 1 phút.';
  if (err.status === 502) return 'AI trả kết quả không hợp lệ, hãy thử lại.';
  return errorMessage(err);
}

/** Đang chờ #61: AI Service không báo tiến độ nên chỉ có thanh chạy liên tục + số giây đã chờ. */
function Waiting() {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const t = setInterval(() => setSec(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="progress-box" role="status" aria-live="polite">
      <div className="row-between small">
        <span>AI đang viết lại các đoạn vi phạm, có thể mất tới 1 phút</span>
        <span aria-label={`Đã chờ ${sec} giây`}>{sec}s</span>
      </div>
      <div className="indeterminate" aria-hidden="true"><div /></div>
    </div>
  );
}

function Original({ parts }) {
  if (!parts) return <span className="muted">{DASH}</span>;
  return parts.map((p, i) => (p.mark
    ? <mark key={i} className={`hl hl-${p.severity === 'ERROR' ? 'red' : 'amber'}`}>{p.text}</mark>
    : <span key={i}>{p.text}</span>));
}

/**
 * Gợi ý sửa bằng AI (#61) cho một nội dung ĐÃ LƯU. Danh sách lấy đúng theo response #61 (bộ luật lúc gọi),
 * không ghép với lần kiểm tra đã lưu (#26). Cảnh báo cùng câu gộp thành một mục (utils/applySuggestions.js).
 * "Áp dụng" chỉ báo lên trang cha (onApply) để sửa ô trên form; không tự lưu.
 *
 * Props: contentId; base = nội dung đã lưu (để hiện đoạn gốc); disabledReason (chuỗi → khóa nút và ghi lý do);
 * resetKey đổi (lưu bản mới, đổi nội dung) → bỏ kết quả cũ vì vị trí không còn đúng;
 * appliedKeys = Set khóa mục đã áp dụng; applyBlockedReason (đã sửa tay trên form) → khóa nút Áp dụng;
 * notice = phần tử hiện sau khi áp dụng (thông báo + Lưu + Kiểm tra lại).
 */
export default function SuggestFixes({ contentId, base, disabledReason, resetKey, appliedKeys, applyBlockedReason, onApply, notice }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null); // { data, base }

  useEffect(() => { setResult(null); setError(null); }, [resetKey]);

  const groups = useMemo(() => groupSuggestions(result?.data?.warningDetails || []), [result]);
  const applicable = groups.filter((g) => g.suggestion);
  const pending = applicable.filter((g) => !appliedKeys?.has(g.key));

  const request = async () => {
    setBusy(true);
    setError(null);
    const snapshot = base;
    try {
      const data = await complianceApi.suggestFixes(contentId);
      setResult({ data, base: snapshot });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const apply = (list) => onApply(list, groups);
  const nullCount = groups.length - applicable.length;

  return (
    <section className="card stack sg" aria-labelledby="sg-title">
      <div className="sg-head">
        <div className="sg-head-text">
          <h2 id="sg-title" className="card-title"><Icon name="sparkle" size={18} />Gợi ý sửa bằng AI</h2>
          <p className="muted small">AI viết lại các câu bị cảnh báo trên bản đã lưu. Bạn chọn áp dụng vào form, rồi tự Lưu và Kiểm tra lại.</p>
        </div>
        <div className="sg-cta">
          <Button onClick={request} loading={busy} disabled={!!disabledReason || !contentId}
            aria-describedby={disabledReason ? 'sg-why' : undefined}>
            <Icon name="sparkle" size={16} />{result ? 'Gợi ý lại' : 'Gợi ý sửa bằng AI'}
          </Button>
          {disabledReason && !busy && <span id="sg-why" className="muted small sg-why">{disabledReason}</span>}
        </div>
      </div>

      {busy && <Waiting />}
      {error && !busy && (
        <div className="alert alert-amber" role="alert">
          <span>{suggestErrorText(error)} Kết quả kiểm tra hiện tại vẫn được giữ.</span>
          {!disabledReason && <Button variant="secondary" onClick={request}>Thử lại</Button>}
        </div>
      )}
      {notice}

      {result && !busy && (groups.length === 0 ? (
        <p className="sg-empty"><Icon name="check" size={16} />Theo bộ quy tắc hiện tại, nội dung đã lưu không còn cảnh báo nào. Hãy Kiểm tra lại để có kết quả chính thức.</p>
      ) : (
        <>
          <div className="sg-bar">
            <span className="muted small">
              {groups.length} mục cần sửa · {applicable.length} có gợi ý{nullCount ? ` · ${nullCount} chưa có gợi ý` : ''}
              {appliedKeys?.size ? ` · đã áp dụng ${appliedKeys.size}` : ''}
            </span>
            <Button variant="secondary" onClick={() => apply(pending)} disabled={!pending.length || !!applyBlockedReason}>
              <Icon name="check" size={16} />Áp dụng tất cả{pending.length ? ` (${pending.length})` : ''}
            </Button>
          </div>
          {applyBlockedReason && <p className="sg-blocked small" role="note"><Icon name="info" size={16} />{applyBlockedReason}</p>}
          <ol className="sg-list">
            {groups.map((g) => {
              const sev = labelOf(SEVERITY, groupSeverity(g));
              const s = g.suggestion;
              const applied = appliedKeys?.has(g.key);
              const messages = [...new Set(g.warnings.map((w) => w.message).filter(Boolean))];
              const where = `${FIELD_LABEL[g.field] || g.field}${g.itemIndex != null ? ` #${g.itemIndex + 1}` : ''}`;
              return (
                <li key={g.key} className={`sg-item ${applied ? 'is-applied' : ''}`}>
                  <div className="sg-item-head">
                    <Badge tone={sev.tone}>{sev.label}</Badge>
                    <strong className="sg-field">{where}</strong>
                    <span className="sg-tags">
                      {g.warnings.map((w, i) => (w.matched
                        ? <span key={i} className="chip chip-static sg-tag" title={w.message}>{w.matched}</span> : null))}
                    </span>
                  </div>
                  <ul className="sg-msgs">{messages.map((m) => <li key={m} className="muted small">{m}</li>)}</ul>
                  <div className="sg-cmp">
                    <div className="sg-col">
                      <span className="sg-label">Đoạn gốc</span>
                      <p className="sg-text"><Original parts={originalParts(result.base, g)} /></p>
                    </div>
                    <div className={`sg-col ${!s ? 'sg-col-none' : s.text === '' ? 'sg-col-del' : 'sg-col-new'}`}>
                      <span className="sg-label">Gợi ý thay</span>
                      {!s ? <p className="sg-text muted">Chưa có gợi ý</p>
                        : s.text === '' ? <p className="sg-text sg-del"><Icon name="trash" size={14} />Gợi ý: xóa đoạn này</p>
                          : <p className="sg-text sg-new">{s.text}</p>}
                    </div>
                  </div>
                  {s && (
                    <div className="sg-actions">
                      {applied ? (
                        <span className="sg-done"><Icon name="check" size={16} />Đã áp dụng vào form</span>
                      ) : (
                        <Button variant="secondary" onClick={() => apply([g])} disabled={!!applyBlockedReason}
                          aria-label={`Áp dụng gợi ý cho ${where}`}>Áp dụng</Button>
                      )}
                      {s.text !== '' && <CopyButton text={s.text} what="câu gợi ý" />}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      ))}
      <p className="muted small sg-note"><Icon name="info" size={14} />Đây là gợi ý của AI, hãy đọc lại trước khi đăng.</p>
    </section>
  );
}
