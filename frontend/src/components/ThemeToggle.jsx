import { useState } from 'react';
import Icon from './Icon';
import { applyTheme, currentTheme } from '../utils/theme';

/** Nút chuyển sáng/tối. Đổi data-theme trên <html>, toàn bộ màu lấy từ token nên đổi ngay không cần tải lại. */
export default function ThemeToggle({ className = '' }) {
  const [theme, setTheme] = useState(currentTheme);
  const next = theme === 'dark' ? 'light' : 'dark';
  const label = next === 'dark' ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng';
  return (
    <button type="button" className={`icon-btn theme-toggle ${className}`} aria-label={label} title={label}
      onClick={() => { applyTheme(next); setTheme(next); }}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
    </button>
  );
}
