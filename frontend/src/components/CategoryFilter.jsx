import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { iconFor, visualOf } from '../utils/categoryArt';
import { filterModel } from '../utils/categoryFilter';
import { formatInt } from '../utils/format';

const NARROW = '(max-width: 768px)';

/**
 * Bộ lọc danh mục gọn, dùng chung cho Kho sản phẩm và Nhà cung cấp (utils/categoryFilter.js lo gom nhóm, đếm, URL).
 * Hàng 1: tiêu đề nhỏ + nút nhóm (Tất cả · 5 nhóm của utils/categoryGroups.js, + Khác khi có) kèm số đếm từ dữ liệu.
 * Hàng 2: chip danh mục CỦA NHÓM ĐANG XEM (biểu tượng 18px + tên + số); tab "Tất cả" không có hàng chip.
 * hideEmpty: ẩn nhóm 0 mục (Nhà cung cấp).
 * Desktop: chip xuống tối đa 2 hàng, phần còn lại gói sau nút "+n danh mục".
 * ≤768px: một hàng cuộn ngang (scroll-snap, mờ dần ở mép phải), trang không tràn ngang.
 * Trang gọi truyền onPick({ group }) / onPick({ category }) và tự ghi URL bằng applyPick().
 * chips={false} (Nhà cung cấp): chỉ còn hàng nút nhóm, không có hàng chip danh mục.
 */
export default function CategoryFilter({ counts, total, groupTotals, loaded = true, category = '', group = '', onPick,
  unit = 'sản phẩm', label = 'Danh mục', chips = true, hideEmpty = false }) {
  const model = filterModel({ counts, total, groupTotals, category, group, hideEmpty });
  const rowRef = useRef(null);
  const segRef = useRef(null);
  const [clipFrom, setClipFrom] = useState(-1); // chỉ số chip đầu tiên bị gói (-1: không gói)
  const [expanded, setExpanded] = useState(false);
  const chipKey = model.chips.map((c) => c.name).join('|');
  const num = (v) => (loaded ? formatInt(v) : '—');

  useEffect(() => { setExpanded(false); }, [model.group]);

  // Đo xem chip nào nằm từ hàng thứ 3 trở đi (khung đang thu gọn chỉ cao 2 hàng, mọi chip vẫn được dàn trang)
  useLayoutEffect(() => {
    const el = rowRef.current;
    if (!el) return undefined;
    const measure = () => {
      const chips = [...el.children];
      if (!chips.length || window.matchMedia?.(NARROW).matches) { setClipFrom(-1); return; }
      const rows = [...new Set(chips.map((c) => c.offsetTop))].sort((a, b) => a - b);
      setClipFrom(rows.length > 2 ? chips.findIndex((c) => c.offsetTop >= rows[2]) : -1);
    };
    measure();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener('resize', measure);
    return () => { ro?.disconnect(); window.removeEventListener('resize', measure); };
  }, [chipKey, loaded]);

  const selectedIndex = model.chips.findIndex((c) => c.name === category);
  // Chip đang chọn nằm trong phần bị gói thì mở rộng sẵn để nhìn thấy
  useEffect(() => { if (clipFrom >= 0 && selectedIndex >= clipFrom) setExpanded(true); }, [clipFrom, selectedIndex]);
  // Màn hẹp: cuộn ngang tới chip đang chọn (chỉ cuộn hàng chip, không kéo trang)
  useEffect(() => {
    const row = rowRef.current;
    const chip = selectedIndex >= 0 ? row?.children[selectedIndex] : null;
    if (chip && row.scrollWidth > row.clientWidth) row.scrollLeft = chip.offsetLeft - row.offsetLeft - 8;
  }, [selectedIndex, chipKey]);

  // Màn hẹp: hàng nút nhóm cuộn ngang tới nhóm đang xem (6 nhóm không vừa 390px)
  useEffect(() => {
    const seg = segRef.current;
    const btn = seg?.querySelector('[aria-pressed="true"]');
    if (!btn || seg.scrollWidth <= seg.clientWidth) return;
    const left = btn.offsetLeft - seg.offsetLeft;
    if (left < seg.scrollLeft || left + btn.offsetWidth > seg.scrollLeft + seg.clientWidth) seg.scrollLeft = left - 24;
  }, [model.group, loaded]);

  const hiddenCount = clipFrom >= 0 ? model.chips.length - clipFrom : 0;
  const collapsed = hiddenCount > 0 && !expanded;

  return (
    <section className="cf" aria-label={`Lọc theo ${label.toLowerCase()}`}>
      <div className="cf-head">
        <h2 className="cf-title">{label}</h2>
        <div className="cf-seg" ref={segRef} role="group" aria-label="Nhóm danh mục">
          {model.groups.map((g) => (
            <button key={g.key} type="button" className={model.group === g.key && !category ? 'on' : model.group === g.key ? 'in' : ''}
              aria-pressed={model.group === g.key} onClick={() => onPick({ group: g.key })}>
              {g.label}<span className="cf-seg-n" aria-hidden="true"> · {num(g.count)}</span>
              <span className="sr-only">, {num(g.count)} {unit}</span>
            </button>
          ))}
        </div>
        {chips && hiddenCount > 0 && (
          <button type="button" className="cf-more" aria-expanded={expanded} aria-controls="cf-chips" onClick={() => setExpanded((v) => !v)}>
            {expanded ? 'Thu gọn' : `+${hiddenCount} danh mục`}
            <Icon name="chevronDown" size={14} />
          </button>
        )}
      </div>
      {chips && model.chips.length > 0 && <div className={`cf-chips ${collapsed ? 'is-collapsed' : ''}`} id="cf-chips" ref={rowRef} role="group" aria-label="Danh mục">
        {model.chips.map((c, i) => {
          const clipped = collapsed && i >= clipFrom;
          const on = category === c.name;
          return (
            <button key={c.name} type="button" className={`cf-chip ${on ? 'on' : ''} ${loaded && !c.count ? 'is-empty' : ''}`}
              style={{ '--h': visualOf(c.name).hue }} aria-pressed={on} tabIndex={clipped ? -1 : undefined} aria-hidden={clipped || undefined}
              onClick={() => onPick({ category: c.name })}>
              <span className="cf-chip-icon"><Icon name={iconFor(c.name)} size={18} /></span>
              <span className="cf-chip-name">{c.name}</span>
              <span className="cf-chip-n">{num(c.count)}<span className="sr-only"> {unit}</span></span>
            </button>
          );
        })}
      </div>}
    </section>
  );
}
