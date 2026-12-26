// Chế độ sáng/tối. Lưu lựa chọn trong localStorage (bọc try/catch); chưa chọn thì theo hệ điều hành.
const KEY = 'da.theme';

export function storedTheme() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export function systemTheme() {
  try { return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch { return 'light'; }
}

export function currentTheme() {
  return document.documentElement.dataset.theme || storedTheme() || systemTheme();
}

export function applyTheme(theme, persist = true) {
  document.documentElement.dataset.theme = theme;
  if (persist) {
    try { localStorage.setItem(KEY, theme); } catch { /* bỏ qua */ }
  }
}
