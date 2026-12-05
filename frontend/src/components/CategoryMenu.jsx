import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Icon from './Icon';
import { usePopover } from '../hooks/usePopover';
import { useAsync } from '../hooks/useAsync';
import { catalogApi, CATEGORY_GROUPS, countByCategory } from '../api/catalog';
import { iconFor, visualOf } from '../utils/categoryArt';
import { formatInt } from '../utils/format';

const GROUP_ICON = { jewelry: 'gem', industries: 'grid' };
const GROUP_NOTE = { industries: 'Điểm AI chỉ mang tính minh họa' };

/**
 * Menu "Danh mục": 15 danh mục của kho (F.8, V2.12) chia 2 nhóm, mỗi mục dẫn tới /catalog?category=…
 * kèm số lượng đếm từ #49 (chỉ gọi khi mở menu, không viết cứng).
 * Desktop (≥ 900px): rộng ~640px, 2 cột ngăn bằng đường kẻ dọc — "Trang sức" (5) | "Ngành hàng khác" (10, 2 cột con 5 + 5).
 * < 900px: một cột, hai nhóm xếp dọc, cuộn trong khung khi cao quá màn hình.
 * Mỗi nhóm có dải tiêu đề nền riêng (Trang sức cam nhạt, Ngành hàng khác xanh xám nhạt) để dễ phân biệt.
 * Bàn phím: nút mở bằng Enter/Space/↓; trong menu ↑/↓ (Home/End) đi qua các mục, Esc đóng và trả focus về nút.
 * Bấm ra ngoài hoặc chuyển trang thì đóng (usePopover). Thêm ngành mới vào api/categories.js là xuất hiện ở đây.
 */
export default function CategoryMenu() {
  const { open, setOpen, toggle, ref } = usePopover();
  const btnRef = useRef(null);
  const focusFirst = useRef(false);

  const onBtnKey = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      focusFirst.current = true;
      setOpen(true);
    }
  };
  const close = () => { setOpen(false); btnRef.current?.focus(); };

  return (
    <div className="pop-wrap" ref={ref}>
      <button type="button" ref={btnRef} className="cat-menu-btn" aria-label="Danh mục" title="Danh mục" aria-haspopup="menu"
        aria-expanded={open} aria-controls="cat-drop" onClick={toggle} onKeyDown={onBtnKey}>
        <Icon name="menu" size={18} /><span className="top-label">Danh mục</span><Icon name="chevronDown" size={14} />
      </button>
      {open && <CategoryPanel focusFirst={focusFirst} onClose={close} />}
    </div>
  );
}

/** Tách component riêng để chỉ gọi #49 khi menu đã mở (mỗi lần mở gọi lại để số lượng luôn mới). */
function CategoryPanel({ focusFirst, onClose }) {
  const { data } = useAsync(() => catalogApi.list({}), []);
  const location = useLocation();
  const panel = useRef(null);
  const current = location.pathname === '/catalog' ? new URLSearchParams(location.search).get('category') || '' : null;
  const counts = data ? countByCategory(data.items) : null;
  const num = (v) => (counts ? formatInt(v) : '');
  const count = (c) => (counts ? counts[c] || 0 : 0);

  const items = () => [...(panel.current?.querySelectorAll('[role="menuitem"]') || [])];
  // Mở bằng phím mũi tên: đưa focus vào mục đầu tiên
  useEffect(() => {
    if (focusFirst.current) { focusFirst.current = false; items()[0]?.focus(); }
  }, [focusFirst]);

  const onKey = (e) => {
    const list = items();
    const i = list.indexOf(document.activeElement);
    let next = null;
    if (e.key === 'ArrowDown') next = list[(i + 1) % list.length];
    else if (e.key === 'ArrowUp') next = list[(i - 1 + list.length) % list.length];
    else if (e.key === 'Home') next = list[0];
    else if (e.key === 'End') next = list[list.length - 1];
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); return; }
    else if (e.key === 'Tab') { onClose(); return; }
    if (next) { e.preventDefault(); next.focus(); }
  };

  const item = (c, all = false) => {
    const on = all ? current === '' : current === c;
    return (
      <Link key={c || 'all'} role="menuitem" to={all ? '/catalog' : `/catalog?category=${encodeURIComponent(c)}`}
        className={`cat-item ${all ? 'cat-item-all' : ''} ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined}>
        <span className="cat-item-icon" style={all ? undefined : { '--h': visualOf(c).hue }} aria-hidden="true">
          <Icon name={all ? 'store' : iconFor(c)} size={18} />
        </span>
        <span className="cat-item-name">{all ? 'Tất cả sản phẩm' : c}</span>
        <span className="cat-item-n">{all ? num(data?.catalogSize ?? 0) : num(count(c))}</span>
        {on && <span className="cat-item-check" aria-hidden="true"><Icon name="check" size={16} /></span>}
      </Link>
    );
  };

  return (
    <div className="pop cat-drop" id="cat-drop" role="menu" aria-label="Danh mục sản phẩm" ref={panel} onKeyDown={onKey}>
      {item('', true)}
      <div className="cat-drop-cols">
        {CATEGORY_GROUPS.map((g) => {
          const total = g.items.reduce((s, c) => s + count(c), 0);
          return (
            <div key={g.key} className={`cat-drop-group is-${g.key}`} role="group" aria-labelledby={`cat-drop-${g.key}`}>
              <div className="cat-drop-head" role="presentation">
                <span className="cat-drop-title" id={`cat-drop-${g.key}`}>
                  <Icon name={GROUP_ICON[g.key]} size={16} />
                  <span>{g.label}</span>
                  {counts && <span className="cat-drop-total">· {formatInt(total)}<span className="sr-only"> sản phẩm</span></span>}
                </span>
                {GROUP_NOTE[g.key] && <span className="cat-drop-note">{GROUP_NOTE[g.key]}</span>}
              </div>
              <div className="cat-drop-items">{g.items.map((c) => item(c))}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
