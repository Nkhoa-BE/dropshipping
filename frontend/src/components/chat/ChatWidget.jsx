import { useEffect, useId, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Icon from '../Icon';
import Button from '../Button';
import ConfirmDialog from '../ConfirmDialog';
import ErrorState from '../ErrorState';
import ChatAnswer from './ChatAnswer';
import { useChat } from './ChatProvider';
import { MAX_QUESTION, chatFabVisible, checkQuestion } from '../../utils/chat';
import { formatDateTime, formatInt, timeAgo } from '../../utils/format';

const NARROW = '(max-width: 760px)';
const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const SUGGESTIONS = ['Điểm AI được tính thế nào?', 'Sản phẩm nào trong Kho nên bán?', 'Shop tôi đang lời hay lỗ?'];
const PRODUCT_SUGGESTION = 'Sản phẩm này mỗi đơn lời bao nhiêu?';

function useNarrow() {
  const get = () => typeof window !== 'undefined' && !!window.matchMedia?.(NARROW).matches;
  const [narrow, setNarrow] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia?.(NARROW);
    if (!mq) return undefined;
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return narrow;
}

function MessageTime({ at }) {
  return <time className="chat-time" dateTime={at} title={formatDateTime(at)}>{timeAgo(at)}</time>;
}

/**
 * Nút nổi + khung trợ lý AI cho người bán (A.13 "Ghi chú Frontend").
 * - Desktop: khung nổi cạnh nút, không chặn trang (aria-modal=false). ≤760px: toàn màn hình (100dvh), giữ focus trong khung.
 * - Esc trong khung thì đóng và trả focus về nút nổi.
 * - Gửi #62 chờ > 60 giây: "Đang trả lời…", khóa ô nhập và nút gửi; lỗi thì giữ nguyên chữ trong ô nhập.
 */
export default function ChatWidget() {
  const chat = useChat();
  const { pathname } = useLocation();
  const narrow = useNarrow();
  const titleId = useId();
  const noteId = useId();
  const fabRef = useRef(null);
  const panelRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const [confirming, setConfirming] = useState(false);

  const { state, open, setOpen, product, send, clear, load } = chat || {};
  const visible = !!chat && chatFabVisible(pathname);
  const q = checkQuestion(state?.draft || '');
  const busy = !!state?.sending;

  const close = () => { setOpen(false); requestAnimationFrame(() => fabRef.current?.focus()); };

  // Mở khung: focus ô nhập. Màn hẹp: khóa cuộn trang nền, Tab xoay vòng trong khung.
  useEffect(() => {
    if (!open || !visible) return undefined;
    requestAnimationFrame(() => inputRef.current?.focus());
    if (!narrow) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key !== 'Tab' || !panelRef.current?.contains(document.activeElement)) return;
      const items = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', onKey); };
  }, [open, visible, narrow]);

  // Tự cuộn xuống tin mới nhất
  const count = state?.messages.length || 0;
  useEffect(() => {
    const el = listRef.current;
    if (open && el) el.scrollTop = el.scrollHeight;
  }, [open, count, state?.pending, state?.loaded]);

  // Ô nhập tự cao theo nội dung (tối đa khoảng 5 dòng, CSS max-height)
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [state?.draft, open]);

  // Rời trang người bán (vd Admin cùng tab) thì đóng
  useEffect(() => { if (!visible && open) setOpen(false); }, [visible, open, setOpen]);

  if (!visible) return null;

  const submit = () => { if (q.ok && !busy) send(state.draft); };
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
  };
  const onPanelKey = (e) => {
    if (e.key === 'Escape' && !confirming) { e.stopPropagation(); close(); }
  };
  const onNavigate = () => { if (narrow) setOpen(false); };
  const suggestions = product ? [PRODUCT_SUGGESTION, ...SUGGESTIONS] : SUGGESTIONS;

  let body;
  if (!state.loaded && (state.loading || !state.loadError)) {
    body = (
      <div className="chat-sk" aria-hidden="true">
        <span className="sk" style={{ width: '70%' }} /><span className="sk" style={{ width: '45%', alignSelf: 'flex-end' }} />
        <span className="sk" style={{ width: '80%', height: 56 }} /><span className="sk" style={{ width: '50%', alignSelf: 'flex-end' }} />
      </div>
    );
  } else if (state.loadError) {
    body = <ErrorState error={state.loadError} title="Không tải được lịch sử trò chuyện" onRetry={load} />;
  } else if (!state.messages.length && !busy) {
    body = (
      <div className="chat-hello">
        <span className="chat-hello-icon" aria-hidden="true"><Icon name="sparkle" size={20} /></span>
        <p className="strong">Xin chào! Tôi có thể giúp gì cho shop của bạn?</p>
        <p className="muted small">Hỏi về cách dùng ứng dụng, điểm AI, lãi lỗ, sản phẩm trong Kho hoặc hàng cấm.</p>
        <ul className="chat-suggest">
          {suggestions.map((s) => (
            <li key={s}><button type="button" className="chat-chip" onClick={() => send(s)} disabled={busy}>{s}</button></li>
          ))}
        </ul>
      </div>
    );
  } else {
    body = (
      <ol className="chat-list">
        {state.messages.map((m) => (
          <li key={m.id} className={`chat-msg ${m.role === 'USER' ? 'is-user' : 'is-bot'}`}>
            <span className="sr-only">{m.role === 'USER' ? 'Bạn hỏi:' : 'Trợ lý trả lời:'}</span>
            <div className="chat-bubble">
              {m.role === 'USER' ? <p className="chat-q">{m.content}</p> : <ChatAnswer message={m} onNavigate={onNavigate} />}
            </div>
            <MessageTime at={m.createdAt} />
          </li>
        ))}
        {state.pending && (
          <li key={state.pending.tempId} className="chat-msg is-user is-pending">
            <span className="sr-only">Bạn hỏi:</span>
            <div className="chat-bubble"><p className="chat-q">{state.pending.content}</p></div>
            <span className="chat-time">Đang gửi…</span>
          </li>
        )}
        {state.pending && (
          <li className="chat-msg is-bot">
            <div className="chat-bubble chat-typing">
              <span className="chat-dots" aria-hidden="true"><i /><i /><i /></span>
              <span className="sr-only">Trợ lý đang trả lời</span>
            </div>
          </li>
        )}
      </ol>
    );
  }

  return (
    <>
      <button type="button" ref={fabRef} className={`chat-fab ${open ? 'is-open' : ''}`} aria-expanded={open}
        aria-label={open ? 'Đóng trợ lý AI' : 'Mở trợ lý AI'} onClick={() => (open ? close() : setOpen(true))}>
        <Icon name={open ? 'close' : 'chat'} size={22} />
      </button>

      {open && (
        <section ref={panelRef} className="chat-panel" role="dialog" aria-modal={narrow ? 'true' : 'false'}
          aria-labelledby={titleId} aria-describedby={noteId} onKeyDown={onPanelKey}>
          <header className="chat-head">
            <span className="chat-head-icon" aria-hidden="true"><Icon name="sparkle" size={16} /></span>
            <h2 id={titleId}>Trợ lý AI</h2>
            <button type="button" className="chat-clear" onClick={() => setConfirming(true)}
              disabled={busy || !state.messages.length}>Xóa lịch sử</button>
            <button type="button" className="icon-btn" onClick={close} aria-label="Đóng trợ lý AI"><Icon name="close" size={18} /></button>
          </header>
          <p className="chat-note" id={noteId}>
            <Icon name="info" size={14} />
            <span>Câu hỏi được gửi tới dịch vụ AI bên ngoài. Không nhập thông tin cá nhân. Câu trả lời chỉ để tham khảo.</span>
          </p>

          <div className="chat-body" ref={listRef} aria-live="polite" aria-busy={state.loading}>{body}</div>

          <div className="chat-compose">
            {product && (
              <p className="chat-about">
                <Icon name="tag" size={14} />
                <span className="clamp-1">Đang hỏi về: <strong>{product.name || 'sản phẩm đang xem'}</strong></span>
                <button type="button" className="link-btn" onClick={chat.detach} disabled={busy}>Bỏ gắn</button>
              </p>
            )}
            {state.sendError && <p className="chat-error" role="alert">{state.sendError}</p>}
            <label className="sr-only" htmlFor={`${titleId}-q`}>Câu hỏi cho trợ lý AI</label>
            <textarea id={`${titleId}-q`} ref={inputRef} className="chat-input" rows={1} value={state.draft}
              placeholder="Nhập câu hỏi…" disabled={busy}
              onChange={(e) => chat.setDraft(e.target.value)} onKeyDown={onKeyDown}
              aria-describedby={`${titleId}-count`}
              aria-keyshortcuts="Enter" aria-invalid={q.tooLong || undefined} />
            <div className="chat-actions">
              <span id={`${titleId}-count`} className={`chat-count ${q.tooLong ? 'is-over' : ''}`}>
                {q.length > 0 && <>{formatInt(q.length)}/{formatInt(MAX_QUESTION)}{q.tooLong ? ' · quá giới hạn' : ''}</>}
              </span>
              <Button onClick={submit} disabled={!q.ok} loading={busy}>
                {!busy && <Icon name="send" size={16} />}Gửi
              </Button>
            </div>
          </div>
        </section>
      )}

      <ConfirmDialog open={confirming} title="Xóa lịch sử trò chuyện?"
        message="Toàn bộ câu hỏi và câu trả lời của bạn với trợ lý sẽ bị xóa và không khôi phục được."
        confirmLabel="Xóa lịch sử"
        onCancel={() => { setConfirming(false); requestAnimationFrame(() => inputRef.current?.focus()); }}
        onConfirm={async () => { await clear(); setConfirming(false); requestAnimationFrame(() => inputRef.current?.focus()); }} />
    </>
  );
}
