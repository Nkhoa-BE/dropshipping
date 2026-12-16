// Trợ lý AI cho người bán (Contract V2.15, A.13 #62–#64): hàm thuần, test bằng node --test.

export const MAX_QUESTION = 1000;

/** Trang người bán có nút trợ lý (A.13 "Ghi chú Frontend"): không có ở Admin, đăng nhập/đăng ký, trang giới thiệu, pháp lý. */
const SELLER_PREFIXES = ['/catalog', '/dashboard', '/products', '/suppliers', '/tools', '/account'];
export function chatFabVisible(pathname = '') {
  const p = String(pathname).split(/[?#]/)[0];
  return SELLER_PREFIXES.some((x) => p === x || p.startsWith(`${x}/`));
}

/** id sản phẩm khi đang ở trang chi tiết /products/:id(/bước); trang khác → null. */
export function productIdFromPath(pathname = '') {
  const m = /^\/products\/(\d+)(?:\/|$)/.exec(String(pathname).split(/[?#]/)[0]);
  if (!m) return null;
  const id = Number(m[1]);
  return id > 0 ? id : null;
}

/** Kiểm câu hỏi như #62: bỏ khoảng trắng hai đầu rồi đếm 1..1000 ký tự. */
export function checkQuestion(text = '') {
  const value = String(text).trim();
  const length = [...value].length;
  return { value, length, empty: length === 0, tooLong: length > MAX_QUESTION, ok: length > 0 && length <= MAX_QUESTION };
}

/**
 * Lỗi #62 → câu hiện trong khung chat (câu hỏi không được lưu nên ô nhập giữ nguyên chữ).
 * dropProduct = true khi 404: sản phẩm đang gắn không còn → bỏ gắn.
 */
export function chatErrorText(err) {
  if (!err) return { text: '', dropProduct: false };
  if (err.status === 0) return { text: 'Không kết nối được máy chủ. Hãy kiểm tra kết nối rồi gửi lại.', dropProduct: false };
  if (err.status === 429) return { text: err.message || 'Bạn hỏi quá nhanh, vui lòng chờ một chút rồi gửi lại.', dropProduct: false };
  if (err.status === 503 || err.error === 'TIMEOUT') return { text: 'Trợ lý đang bận, thử lại sau khoảng 1 phút.', dropProduct: false };
  if (err.status === 502) return { text: 'Trợ lý đang gặp sự cố, vui lòng thử lại.', dropProduct: false };
  if (err.status === 404) return { text: 'Không tìm thấy sản phẩm đang gắn, đã bỏ gắn. Hãy gửi lại câu hỏi.', dropProduct: true };
  return { text: err.message || 'Đã có lỗi xảy ra, vui lòng thử lại.', dropProduct: false };
}

/** "a **b** c" → [{text:'a '}, {text:'b', bold:true}, {text:' c'}]; dấu ** thiếu cặp giữ nguyên là chữ. */
export function parseInline(line = '') {
  const parts = [];
  const re = /\*\*(.+?)\*\*/g;
  let last = 0;
  let m;
  while ((m = re.exec(line))) {
    if (m.index > last) parts.push({ text: line.slice(last, m.index) });
    parts.push({ text: m[1], bold: true });
    last = m.index + m[0].length;
  }
  if (last < line.length) parts.push({ text: line.slice(last) });
  return parts;
}

const BULLET = /^\s*(?:[-•*])\s+(.*)$/;

/**
 * Tách câu trả lời thành khối để hiển thị mà không dùng HTML:
 * - Dòng trống tách đoạn: { type: 'p', lines: [parts…] } (xuống dòng đơn trong đoạn giữ nguyên).
 * - Các dòng liền nhau bắt đầu bằng "- ", "• ", "* " gom thành { type: 'ul', items: [parts…] }.
 * - **đậm** → phần có bold; mọi thứ khác (kể cả thẻ HTML) là chữ thường.
 */
export function parseAnswer(text = '') {
  const blocks = [];
  let cur = null;
  const flush = () => { if (cur) blocks.push(cur); cur = null; };
  for (const raw of String(text ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    if (!raw.trim()) { flush(); continue; }
    const b = BULLET.exec(raw);
    if (b) {
      if (cur?.type !== 'ul') { flush(); cur = { type: 'ul', items: [] }; }
      cur.items.push(parseInline(b[1].trim()));
    } else {
      if (cur?.type !== 'p') { flush(); cur = { type: 'p', lines: [] }; }
      cur.lines.push(parseInline(raw.trim()));
    }
  }
  flush();
  return blocks;
}

/**
 * Tin tạm khi gửi (optimistic): hiện câu hỏi ngay, chưa có id thật hay thời gian.
 * - addPending: xóa ô nhập, giữ nguyên chữ gốc trong pending.draft để trả lại khi lỗi.
 * - resolvePending: thay bản tạm bằng đúng userMessage + assistantMessage của #62; bỏ tin trùng id nếu đã có.
 * - rejectPending: gỡ bản tạm, trả lại nguyên chữ vào ô nhập, ghi thông báo lỗi.
 */
export function addPending(state, draft, tempId) {
  return { ...state, sending: true, sendError: null, draft: '', pending: { tempId, content: String(draft).trim(), draft } };
}

export function resolvePending(state, userMessage, assistantMessage) {
  const added = [userMessage, assistantMessage].filter(Boolean);
  const ids = new Set(added.map((m) => m.id));
  return { ...state, sending: false, pending: null, draft: '', messages: [...state.messages.filter((m) => !ids.has(m.id)), ...added] };
}

export function rejectPending(state, errorText) {
  return { ...state, sending: false, pending: null, draft: state.pending ? state.pending.draft : state.draft, sendError: errorText };
}

/**
 * Trạng thái khung chat (useReducer trong ChatProvider). owner = tài khoản đang đăng nhập:
 * đổi tài khoản hoặc đăng xuất (owner null) thì làm rỗng tin, chữ đang gõ, cờ đã tải và sản phẩm bỏ gắn.
 */
export const initialChat = (owner = null) => ({
  owner, loaded: false, loading: false, loadError: null, messages: [], draft: '', sending: false, sendError: null, detached: null, pending: null,
});

export function chatReducer(state, a) {
  switch (a.type) {
    case 'owner': return a.owner === state.owner ? state : initialChat(a.owner);
    case 'loadStart': return { ...state, loading: true, loadError: null };
    case 'loadOk': return a.owner !== state.owner ? state : { ...state, loading: false, loaded: true, messages: a.messages || [] };
    case 'loadFail': return a.owner !== state.owner ? state : { ...state, loading: false, loadError: a.error };
    case 'draft': return { ...state, draft: a.text, sendError: null };
    case 'sendStart': return state.sending ? state : addPending(state, a.text, a.tempId);
    case 'sendOk': return a.owner !== state.owner ? state : resolvePending(state, a.userMessage, a.assistantMessage);
    case 'sendFail': return a.owner !== state.owner ? state : rejectPending(state, a.text);
    case 'cleared': return a.owner !== state.owner ? state : { ...state, messages: [], loaded: true };
    case 'detach': return { ...state, detached: a.productId };
    case 'reattach': return state.detached == null ? state : { ...state, detached: null };
    default: return state;
  }
}
