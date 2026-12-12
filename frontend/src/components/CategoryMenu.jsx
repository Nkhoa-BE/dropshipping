import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Icon from './Icon';
import ProductVisual from './ProductVisual';
import { usePopover } from '../hooks/usePopover';
import { useAsync } from '../hooks/useAsync';
import { catalogApi, countByCategory } from '../api/catalog';
import { productApi } from '../api/products';
import { supplierApi } from '../api/suppliers';
import { iconFor, visualOf } from '../utils/categoryArt';
import { CATEGORY_GROUPS, categoriesIn, topByGroup, visibleGroups } from '../utils/categoryGroups';
import { countCategories, groupStatus, ownedGroups } from '../utils/productFilters';
import { menuSource } from '../utils/categoryMenuSource';
import { initialsOf } from '../utils/supplier';
import { countSupplierCategories, suppliersInGroup } from '../utils/supplierList';
import { displayName } from '../utils/displayText';
import { formatInt, formatScore } from '../utils/format';

const NARROW = '(max-width: 768px)';

/** Tải dữ liệu theo ngữ cảnh (gọi khi mở menu): Kho #49 hoặc sản phẩm của người bán #4 → { items, total, counts }. */
const LOAD = {
  catalog: () => catalogApi.list({}).then((d) => ({ items: d.items || [], total: d.catalogSize ?? (d.items || []).length, counts: countByCategory(d.items) })),
  products: () => productApi.list().then((l) => ({ items: l || [], total: (l || []).length, counts: countCategories(l) })),
  tools: () => LOAD.products(), // 3 trang Công cụ AI: cùng nguồn #4 với Sản phẩm của tôi
  suppliers: () => supplierApi.list().then((l) => ({ items: l || [], total: (l || []).length, counts: countSupplierCategories(l) })),
};
/** Đơn vị đếm theo ngữ cảnh (số ở menu, nhãn đọc màn hình). */
const UNIT = { catalog: 'sản phẩm', products: 'sản phẩm', suppliers: 'nhà cung cấp', tools: 'sản phẩm' };
const SUP_MAX = 4; // số nhà cung cấp hiện trong cột phải của một nhóm

/**
 * Menu "Danh mục" 2 tầng: nhóm (utils/categoryGroups.js, 5 nhóm + Khác khi có) → danh mục của nhóm.
 * Một component cho mọi trang; nguồn dữ liệu và đường dẫn đích theo ngữ cảnh (utils/categoryMenuSource.js):
 * - context 'catalog': đếm trên Kho (#49), đích /catalog, kèm 3 ảnh điểm AI cao nhất của nhóm.
 * - context 'products' (trang /products): đếm trên sản phẩm của người bán (#4), ở lại /products (giữ q/filter/sort),
 *   ẩn nhóm/danh mục 0 sản phẩm, không có khối ảnh.
 * - context 'suppliers' (trang /suppliers): đếm số nhà cung cấp (#9) theo danh mục hàng, ở lại /suppliers (?group=/?cat=,
 *   giữ q và sort), ẩn mục 0; cột phải có thẻ danh mục + tối đa 4 nhà cung cấp của nhóm (bấm → /suppliers/:id).
 * Số lượng luôn đếm từ dữ liệu khi mở menu, không viết cứng.
 * Desktop: "Tất cả sản phẩm" trên cùng; cột trái 5 nhóm, rê chuột/focus/bấm nhóm → cột phải đổi theo; nhóm đầu (hoặc
 * nhóm của bộ lọc đang xem trên trang Kho) được chọn sẵn. Bấm tên nhóm → /catalog?group=<khóa>, bấm danh mục → ?category=.
 * Bàn phím: ↑/↓ (Home/End) trong một cột, → sang cột phải, ← về cột trái, Esc đóng và trả focus về nút, Tab đóng.
 * ≤ 768px: danh sách nhóm dạng accordion, chạm nhóm mở danh mục + ảnh bên dưới (↑/↓ đi qua mọi mục đang hiện).
 */
export default function CategoryMenu({ context = 'catalog' }) {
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
      {open && <CategoryPanel context={context} focusFirst={focusFirst} onClose={close} />}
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

/** Tách component riêng để chỉ gọi API khi menu đã mở (mỗi lần mở gọi lại để số lượng luôn mới). */
function CategoryPanel({ context, focusFirst, onClose }) {
  const { data } = useAsync(() => LOAD[context](), [context]);
  const location = useLocation();
  const narrow = useNarrow();
  const panel = useRef(null);
  const src = menuSource(context, location.pathname, location.search);
  const cur = src.current; // null: không ở trang đích của menu → không đánh dấu mục nào
  const curCat = cur ? cur.category : null;
  const curGroup = cur?.group || '';
  const { groupUrl, catUrl } = src;

  const counts = useMemo(() => data?.counts || {}, [data]);
  // Mỗi nhóm kèm danh sách danh mục { name, label, count }: Kho hiện đủ 5 nhóm/15 danh mục, sản phẩm của tôi ẩn mục 0
  const sups = context === 'suppliers' ? data?.items || [] : null;
  // Nhà cung cấp: số của nhóm = số nhà cung cấp KHÁC NHAU trong nhóm (một nhà cung cấp bán nhiều danh mục chỉ tính 1 lần)
  const groups = src.hideEmpty ? ownedGroups(counts).map((g) => (sups ? { ...g, count: suppliersInGroup(sups, g.key).length } : g))
    : visibleGroups(counts).map((g) => ({ ...g, cats: categoriesIn(g.key, counts).map((c) => ({ name: c, label: c, count: counts[c] || 0 })) }));
  const tops = useMemo(() => (src.tops ? topByGroup(data?.items || [], 3) : {}), [data, src.tops]);
  const num = (v) => (data ? formatInt(v) : '');
  // Nhóm đang mở sẵn = nhóm của bộ lọc đang xem; chọn khi danh sách nhóm đã có (menu tải dữ liệu sau khi mở)
  const [picked, setPicked] = useState(null);
  const initial = groups.some((g) => g.key === curGroup) ? curGroup : groups[0]?.key || CATEGORY_GROUPS[0].key;
  const active = picked && groups.some((g) => g.key === picked) ? picked : initial;
  const setActive = setPicked;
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

  const allOn = curCat === '' && !curGroup;
  const allLink = (
    <Link role="menuitem" data-col="left" to={src.allUrl} className={`cat-item cat-item-all ${allOn ? 'on' : ''}`}
      aria-current={allOn ? 'page' : undefined}>
      <span className="cat-item-icon" aria-hidden="true"><Icon name={{ products: 'box', tools: 'box', suppliers: 'truck' }[context] || 'store'} size={18} /></span>
      <span className="cat-item-name">{src.allLabel}</span>
      <span className="cat-item-n">{num(data?.total ?? 0)}</span>
    </Link>
  );
  // Sản phẩm của tôi chưa có gì: chỉ còn dòng "Tất cả" + một câu ngắn
  const emptyNote = data && !groups.length && <p className="cm-empty muted small">
    {context === 'suppliers' ? 'Chưa có nhà cung cấp nào có danh mục hàng để lọc.' : 'Bạn chưa có sản phẩm nào để lọc theo danh mục.'}</p>;
  const unit = UNIT[context] || 'sản phẩm';

  /**
   * Ngữ cảnh /products: danh mục dạng thẻ kèm thanh tỉ lệ trong nhóm + khối "Tình trạng trong nhóm"
   * (Sẵn sàng bán / Chưa có giá vốn / Chưa phân tích; bấm → /products?group=…&filter=…). Thay cho khối ảnh của Kho.
   */
  const catCards = (g, col) => (
      <>
        <p className="cm-sec">Danh mục</p>
        <div className="cm-cats cm-own" role="group" aria-label={`Danh mục nhóm ${g.label}`}>
          {g.cats.map(({ name: c, label, count }) => {
            const on = curCat === c;
            const pct = g.count ? Math.round((count / g.count) * 100) : 0;
            return (
              <Link key={c} role="menuitem" data-col={col} to={catUrl(c)} className={`cat-item cm-own-item ${on ? 'on' : ''}`}
                aria-current={on ? 'page' : undefined} aria-label={`${label}: ${count} ${unit}, ${pct}% của nhóm`}>
                <span className="cm-own-icon" style={{ '--h': visualOf(c).hue }} aria-hidden="true"><Icon name={iconFor(c)} size={18} /></span>
                <span className="cm-own-text">
                  <span className="cm-own-name">{label}</span>
                  <span className="cm-share" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
                </span>
                <span className="cat-item-n" aria-hidden="true">{num(count)}</span>
              </Link>
            );
          })}
        </div>
      </>
  );
  const ownBody = (g, col) => {
    const status = groupStatus(data?.items, g.key);
    return (
      <>
        {catCards(g, col)}
        <div className="cm-status-wrap">
        <p className="cm-sec">Tình trạng trong nhóm</p>
        <div className="cm-status">
          {status.map((x) => (
            <Link key={x.filter} role="menuitem" data-col={col} to={src.statusUrl(g.key, x.filter)} className={`cm-stat tone-${x.tone}`}
              aria-label={`${x.label} trong nhóm ${g.label}: ${x.count} sản phẩm`}>
              <strong>{num(x.count)}</strong><span>{x.label}</span>
            </Link>
          ))}
        </div>
        </div>
      </>
    );
  };

  /** Ngữ cảnh /suppliers: thẻ danh mục (số nhà cung cấp) + các nhà cung cấp của nhóm, đang dùng nhiều nhất trước. */
  const supBody = (g, col) => {
    const list = suppliersInGroup(sups, g.key);
    return (
      <>
        {catCards(g, col)}
        <div className="cm-status-wrap">
          <p className="cm-sec">Nhà cung cấp trong nhóm{list.length > SUP_MAX ? ` (${num(SUP_MAX)}/${num(list.length)})` : ''}</p>
          <div className="cm-sups">
            {list.slice(0, SUP_MAX).map((s) => (
              <Link key={s.id} role="menuitem" data-col={col} to={`/suppliers/${s.id}`} className="cm-sup"
                aria-label={`${s.name}, ${s.productCount || 0} sản phẩm của bạn đang dùng nguồn này`}>
                <span className="sup-avatar cm-sup-av" aria-hidden="true">{initialsOf(s)}</span>
                <span className="cm-sup-name clamp-1">{s.name}</span>
                <span className="cm-sup-n" aria-hidden="true"><strong>{num(s.productCount || 0)}</strong> SP của bạn</span>
              </Link>
            ))}
          </div>
        </div>
      </>
    );
  };

  /** Danh mục + 3 ảnh của một nhóm (cột phải ở desktop, phần mở ra ở màn hẹp). */
  const groupBody = (g, col) => (context === 'products' ? ownBody(g, col) : context === 'suppliers' ? supBody(g, col)
    : context === 'tools' ? catCards(g, col) : (
    <>
      <div className="cm-cats" role="group" aria-label={`Danh mục nhóm ${g.label}`}>
        {g.cats.map(({ name: c, label, count }) => {
          const on = curCat === c;
          return (
            <Link key={c} role="menuitem" data-col={col} to={catUrl(c)} className={`cat-item ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined}>
              <span className="cat-item-icon" style={{ '--h': visualOf(c).hue }} aria-hidden="true"><Icon name={iconFor(c)} size={18} /></span>
              <span className="cat-item-name">{label}</span>
              <span className="cat-item-n">{num(count)}</span>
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
  ));

  const groupHead = (g) => (
    <>
      <span className="cm-g-icon" aria-hidden="true"><Icon name={g.icon} size={18} /></span>
      <span className="cm-g-name">{g.label}{curGroup === g.key && !curCat && <span className="sr-only"> (đang lọc)</span>}</span>
      <span className="cat-item-n">{num(g.count)}<span className="sr-only"> {unit}</span></span>
    </>
  );

  if (narrow) {
    return (
      <div className="pop cat-drop cm-narrow" id="cat-drop" role="menu" aria-label="Danh mục sản phẩm" ref={panel} onKeyDown={onKey}>
        {allLink}
        {emptyNote}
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
      {emptyNote}
      {g && <div className="cm-cols">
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
        <div className={`cm-panel ${context === 'catalog' ? '' : 'cm-panel-own'}`} aria-live="polite">
          <div className="cm-panel-head">
            <span className="cm-panel-title">{g.label}<span className="muted"> · {num(g.count)}{context === 'catalog' ? '' : ` ${unit}`}</span></span>
            <Link role="menuitem" data-col="right" to={groupUrl(g.key)} className="cm-all-group">Xem cả nhóm<Icon name="arrowRight" size={14} /></Link>
          </div>
          {groupBody(g, 'right')}
        </div>
      </div>}
    </div>
  );
}
