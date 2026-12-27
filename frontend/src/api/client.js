// Lớp gọi API dùng chung cho mọi màn hình (Contract A.2).
// Một chỗ duy nhất lo: gắn JWT, nhận token gia hạn (X-New-Token), timeout, chuẩn hóa lỗi,
// và xử lý chung 401 / 403 ACCOUNT_LOCKED / 403 FORBIDDEN.

export const BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');
const TOKEN_KEY = 'da.token';
const USER_KEY = 'da.user';
export const DEFAULT_TIMEOUT_MS = 20000;

// localStorage có thể ném lỗi (chế độ riêng tư, bị chặn): bọc try/catch, hỏng thì chạy tiếp
export const storage = {
  getToken() {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  },
  setToken(token) {
    try { localStorage.setItem(TOKEN_KEY, token); } catch { /* bỏ qua */ }
  },
  getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },
  setUser(user) {
    try { localStorage.setItem(USER_KEY, JSON.stringify(user)); } catch { /* bỏ qua */ }
  },
  clear() {
    try { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); } catch { /* bỏ qua */ }
  },
};

// AuthProvider đăng ký các hàm này để lớp API không phụ thuộc React Router
const handlers = { onUnauthorized: null, onLocked: null, onForbidden: null };
export function setAuthHandlers(next) {
  Object.assign(handlers, next);
}

export class ApiError extends Error {
  constructor({ status, error, message, fieldErrors, path }) {
    super(message || 'Đã có lỗi xảy ra');
    this.status = status;
    this.error = error;
    this.fieldErrors = fieldErrors || [];
    this.path = path;
  }

  /** fieldErrors của 400 VALIDATION_ERROR thành object { tênTrường: thông báo } để hiện dưới ô nhập. */
  fieldMap() {
    const map = {};
    for (const fe of this.fieldErrors) {
      if (!map[fe.field]) map[fe.field] = fe.message;
    }
    return map;
  }
}

function buildUrl(path, query) {
  const url = new URL(BASE_URL + path);
  if (query) {
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    });
  }
  return url.toString();
}

/**
 * request(method, path, { body, query, timeoutMs, skipAuthHandling })
 * skipAuthHandling: dùng cho đăng nhập/đăng ký, nơi 401/403 là kết quả bình thường cần hiện tại chỗ.
 */
export async function request(method, path, options = {}) {
  const { body, query, timeoutMs = DEFAULT_TIMEOUT_MS, skipAuthHandling = false } = options;
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = storage.getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (e) {
    clearTimeout(timer);
    if (e.name === 'AbortError') {
      // Hết thời gian chờ phía trình duyệt: xử lý như 503 (Contract A.2)
      throw new ApiError({ status: 503, error: 'TIMEOUT', message: 'Hết thời gian chờ phản hồi', path });
    }
    throw new ApiError({ status: 0, error: 'NETWORK', message: 'Không kết nối được máy chủ', path });
  }
  clearTimeout(timer);

  // Backend gia hạn token qua header X-New-Token (đã expose qua CORS): thay token đang lưu
  const newToken = res.headers.get('X-New-Token');
  if (newToken) storage.setToken(newToken);

  if (res.status === 204) return null;
  const text = await res.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = null; }
  }

  if (!res.ok) {
    const err = new ApiError({
      status: res.status,
      error: data?.error,
      message: data?.message,
      fieldErrors: data?.fieldErrors,
      path,
    });
    if (!skipAuthHandling) {
      if (res.status === 401) handlers.onUnauthorized?.(err);
      else if (res.status === 403 && err.error === 'ACCOUNT_LOCKED') handlers.onLocked?.(err);
      else if (res.status === 403) handlers.onForbidden?.(err);
    }
    throw err;
  }
  return data;
}

export const api = {
  get: (path, opts) => request('GET', path, opts),
  post: (path, body, opts) => request('POST', path, { ...opts, body }),
  put: (path, body, opts) => request('PUT', path, { ...opts, body }),
  patch: (path, body, opts) => request('PATCH', path, { ...opts, body }),
  del: (path, opts) => request('DELETE', path, opts),
};

// Chỉ các API gọi AI Service (#17 phân tích, #19 tạo nội dung, #25 kiểm tra tuân thủ, #61 gợi ý sửa, #62 trợ lý) mới được báo lỗi "Dịch vụ AI".
const AI_PATH = /\/products\/\d+\/(analyze|contents)$|\/contents\/\d+\/compliance-(check|suggestions)$|\/chat\/messages$/;

/**
 * Thông báo cho người dùng theo bảng mã lỗi A.2.
 * Hết thời gian chờ ở trình duyệt (TIMEOUT) chỉ là "Dịch vụ AI không phản hồi" khi gọi API AI;
 * API khác (vd quên mật khẩu đang chờ máy chủ mail) báo máy chủ phản hồi chậm.
 */
export function errorMessage(err) {
  if (!err) return '';
  if (err.status === 0) return 'Không kết nối được máy chủ. Hãy kiểm tra Backend đang chạy.';
  const isAi = err.error === 'AI_SERVICE_ERROR' || err.error === 'AI_SERVICE_UNAVAILABLE'
    || (err.error === 'TIMEOUT' && AI_PATH.test(err.path || ''));
  if (isAi && err.status === 502) return 'Dịch vụ AI đang gặp sự cố, vui lòng thử lại.';
  if (isAi && err.status === 503) return 'Dịch vụ AI không phản hồi, vui lòng thử lại sau.';
  if (err.error === 'TIMEOUT') return 'Máy chủ phản hồi quá lâu, vui lòng thử lại sau.';
  return err.message || 'Đã có lỗi xảy ra, vui lòng thử lại.';
}

/**
 * Lỗi khi chạy lại tác vụ (AI phân tích, tạo nội dung, kiểm tra tuân thủ): chỉ câu tiếng Việt, không kèm mã HTTP.
 * keptPrevious: đang có kết quả cũ trên màn hình → nói rõ kết quả đó vẫn được giữ.
 */
export function runErrorText(err, keptPrevious = false) {
  const msg = errorMessage(err);
  if (!keptPrevious) return msg;
  return `${/[.!?…]$/.test(msg) ? msg : `${msg}.`} Kết quả trước đó vẫn được giữ.`;
}

/** Lỗi tạm thời, đáng có nút "Thử lại". */
export function isRetryable(err) {
  return err && [0, 502, 503].includes(err.status);
}
