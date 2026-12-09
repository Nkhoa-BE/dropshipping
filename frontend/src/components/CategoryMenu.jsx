import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Icon from './Icon';
import ProductVisual from './ProductVisual';
import { usePopover } from '../hooks/usePopover';
import { useAsync } from '../hooks/useAsync';
import { catalogApi, countByCategory } from '../api/catalog';
import { iconFor, visualOf } from '../utils/categoryArt';
import { CATEGORY_GROUPS, categoriesIn, groupOf, topByGroup, visibleGroups } from '../utils/categoryGroups';
import { displayName } from '../utils/displayText';
import { formatInt, formatScore } from '../utils/format';

const NARROW = '(max-width: 768px)';
const groupUrl = (key) => `/catalog?group=${key}`;
const catUrl = (c) => `/catalog?category=${encodeURIComponent(c)}`;

/**
 * Menu "Danh mục" 2 tầng: nhóm (utils/categoryGroups.js, 5 nhóm + Khác khi có) → danh mục của nhóm.
 * Số lượng đếm từ #49 (gọi khi mở menu, không viết cứng); ảnh: 3 sản phẩm hạng điểm AI cao nhất của nhóm.
 * Desktop: "Tất cả sản phẩm" trên cùng; cột trái 5 nhóm, rê chuột/focus/bấm nhóm → cột phải đổi theo; nhóm đầu (hoặc
 * nhóm của bộ lọc đang xem trên trang Kho) được chọn sẵn. Bấm tên nhóm → /catalog?group=<khóa>, bấm danh mục → ?category=.
 * Bàn phím: ↑/↓ (Home/End) trong một cột, → sang cột phải, ← về cột trái, Esc đóng và trả focus về nút, Tab đóng.
 * ≤ 768px: danh sách nhóm dạng accordion, chạm nhóm mở danh mục + ảnh bên dưới (↑/↓ đi qua mọi mục đang hiện).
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

function useNarrow() {
  const get = () => typeof window !== 'undefined' && !!window.matchMedia?.(NARROW).matches;
  const [narrow, setNarrow] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia?.(NARROW);
    if (!mq) return undefined;
    const on = () => setNarrow(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return narrow;
}

/** Tách component riêng để chỉ gọi #49 khi menu đã mở (mỗi lần mở gọi lại để số lượng luôn mới). */
function CategoryPanel({ focusFirst, onClose }) {
  const { data } = useAsync(() => catalogApi.list({}), []);
  const location = useLocation();
  const narrow = useNarrow();
  const panel = useRef(null);
  const onCatalog = location.pathname === '/catalog';
  const sp = new URLSearchParams(location.search);
  const curCat = onCatalog ? sp.get('category') || '' : null;
  const curGroup = onCatalog ? (curCat ? groupOf(curCat) : sp.get('group') || '') : '';

  const counts = useMemo(() => (data ? countByCategory(data.items) : {}), [data]);
  const groups = visibleGroups(counts);
  const tops = useMemo(() => topByGroup(data?.items || [], 3), [data]);
  const num = (v) => (data ? formatInt(v) : '');
  const initial = groups.some((g) => g.key === curGroup) ? curGroup : CATEGORY_GROUPS[0].key;
  const [active, setActive] = useState(initial);
  const [expanded, setExpanded] = useState(curGroup || null); // accordion (màn hẹp)

  const items = (scope) => [...(panel.current?.querySelectorAll(scope ? `[data-col="${scope}"]` : '[role="menuitem"]') || [])];
  useEffect(() => {
    if (focusFirst.current) { focusFirst.current = false; items(narrow ? null : 'left')[0]?.focus(); }
  }, [focusFirst, narrow]); // eslint-disable-line react-hooks/exhaustive-deps

  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); return; }
    if (e.key === 'Tab') { onClose(); return; }
    const el = document.activeElement;
    const col = narrow ? null : el?.dataset?.col || 'left';
    const list = items(col);
    const i = list.indexOf(el);
    let next = null;
    if (e.key === 'ArrowDown') next = list[(i + 1) % list.length];
    else if (e.key === 'ArrowUp') next = list[(i - 1 + list.length) % list.length];
    else if (e.key === 'Home') next = list[0];
    else if (e.key === 'End') next = list[list.length - 1];
    else if (!narrow && e.key === 'ArrowRight' && col === 'left') next = items('right')[0];
    else if (!narrow && e.key === 'ArrowLeft' && col === 'right') next = panel.current?.querySelector(`[data-group="${active}"]`);
    if (next) { e.preventDefault(); next.focus(); }
  };

  const allLink = (
    <Link role="menuitem" data-col="left" to="/catalog" className={`cat-item cat-item-all ${curCat === '' && !curGroup ? 'on' : ''}`}
      aria-current={onCatalog && !curCat && !curGroup ? 'page' : undefined}>
      <span className="cat-item-icon" aria-hidden="true"><Icon name="store" size={18} /></span>
      <span className="cat-item-name">Tất cả sản phẩm</span>
      <span className="cat-item-n">{num(data?.catalogSize ?? 0)}</span>
    </Link>
  );

  /** Danh mục + 3 ảnh của một nhóm (cột phải ở desktop, phần mở ra ở màn hẹp). */
  const groupBody = (g, col) => (
    <>
      <div className="cm-cats" role="group" aria-label={`Danh mục nhóm ${g.label}`}>
        {categoriesIn(g.key, counts).map((c) => {
          const on = curCat === c;
          return (
            <Link key={c} role="menuitem" data-col={col} to={catUrl(c)} className={`cat-item ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined}>
              <span className="cat-item-icon" style={{ '--h': visualOf(c).hue }} aria-hidden="true"><Icon name={iconFor(c)} size={18} /></span>
              <span className="cat-item-name">{c}</span>
              <span className="cat-item-n">{num(counts[c] || 0)}</span>
              {on && <span className="cat-item-check" aria-hidden="true"><Icon name="check" size={16} /></span>}
            </Link>
          );
        })}
      </div>
      {tops[g.key]?.length > 0 && (
        <div className="cm-top">
          <p className="cm-top-title">Điểm AI cao nhất trong nhóm</p>
          <div className="cm-top-row">
            {tops[g.key].map((it) => (
              <Link key={it.id} role="menuitem" data-col={col} to={`/catalog/${it.id}`} className="cm-top-card"
                aria-label={`${displayName(it)}, điểm AI ${formatScore(it.overallScore)}`}>
                <span className="cm-top-media"><ProductVisual imageUrl={it.imageUrl} category={it.category} name={displayName(it)} seed={it.id} label={false} /></span>
                <span className="cm-top-name clamp-2">{displayName(it)}</span>
                <span className="cm-top-score"><Icon name="sparkle" size={12} />{formatScore(it.overallScore)}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );

  const groupHead = (g) => (
    <>
      <span className="cm-g-icon" aria-hidden="true"><Icon name={g.icon} size={18} /></span>
      <span className="cm-g-name">{g.label}</span>
      <span className="cat-item-n">{num(g.count)}<span className="sr-only"> sản phẩm</span></span>
    </>
  );

  if (narrow) {
    return (
      <div className="pop cat-drop cm-narrow" id="cat-drop" role="menu" aria-label="Danh mục sản phẩm" ref={panel} onKeyDown={onKey}>
        {allLink}
        {groups.map((g) => {
          const isOpen = expanded === g.key;
          return (
            <div key={g.key} className={`cm-acc ${isOpen ? 'open' : ''}`}>
              <button type="button" role="menuitem" className={`cm-group ${curGroup === g.key ? 'cur' : ''}`} aria-expanded={isOpen}
                aria-controls={`cm-acc-${g.key}`} onClick={() => setExpanded(isOpen ? null : g.key)}>
                {groupHead(g)}<Icon name="chevronDown" size={16} />
              </button>
              {isOpen && (
                <div className="cm-acc-body" id={`cm-acc-${g.key}`}>
                  {groupBody(g, null)}
                  <Link role="menuitem" to={groupUrl(g.key)} className="cm-all-group">Xem cả nhóm {g.label}<Icon name="arrowRight" size={14} /></Link>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  const g = groups.find((x) => x.key === active) || groups[0];
  return (
    <div className="pop cat-drop cm-wide" id="cat-drop" role="menu" aria-label="Danh mục sản phẩm" ref={panel} onKeyDown={onKey}>
      {allLink}
      <div className="cm-cols">
        <div className="cm-groups" role="group" aria-label="Nhóm danh mục">
          {groups.map((x) => (
            <Link key={x.key} role="menuitem" data-col="left" data-group={x.key} to={groupUrl(x.key)}
              className={`cm-group ${active === x.key ? 'on' : ''} ${curGroup === x.key && !curCat ? 'cur' : ''}`}
              aria-haspopup="true" aria-expanded={active === x.key}
              onMouseEnter={() => setActive(x.key)} onFocus={() => setActive(x.key)}>
              {groupHead(x)}<Icon name="chevronRight" size={16} />
            </Link>
          ))}
        </div>
        <div className="cm-panel" aria-live="polite">
          <div className="cm-panel-head">
            <span className="cm-panel-title">{g.label}<span className="muted"> · {num(g.count)}</span></span>
            <Link role="menuitem" data-col="right" to={groupUrl(g.key)} className="cm-all-group">Xem cả nhóm<Icon name="arrowRight" size={14} /></Link>
          </div>
          {groupBody(g, 'right')}
        </div>
      </div>
    </div>
  );
}
