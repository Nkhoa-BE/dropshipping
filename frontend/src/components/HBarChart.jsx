import { useRef, useState } from 'react';
import { truncateText, useWidth } from './chartUtils';
import { formatInt } from '../utils/format';

/**
 * Biểu đồ cột NGANG dùng chung (SVG thuần, không thư viện), vd Công cụ AI → Phân tích sản phẩm (Điểm AI theo sản phẩm).
 * items: [{ id, label, value, tip?: [[nhãn, giá trị, lớp CSS?]] }] theo thứ tự vẽ từ trên xuống.
 * - Tên bên trái (cắt "…" theo bề rộng, tên đầy đủ ở <title> và tooltip), cột một màu phẳng (color), nhãn số nguyên ở cuối cột,
 *   trục 0–max ở chân. Không có chú giải (một chuỗi số liệu).
 * - Rê chuột/focus: tooltip (valueFormat + tip). Bấm/Enter/Space: onSelect(item).
 * - Bàn phím: 1 điểm dừng Tab (roving tabindex), ↑/↓/Home/End chuyển cột, Esc ẩn tooltip.
 * - Trình đọc màn hình: mỗi cột có aria-label đầy đủ + bảng số liệu ẩn (sr-only).
 * Dùng lại các lớp .tc-* (lưới, nhãn trục, tooltip, vòng focus) của TrendChart để cùng giao diện.
 */
const ROW = 32;   // chiều cao một hàng
const BAR = 18;   // độ dày cột
const AXIS = 26;  // chân biểu đồ cho nhãn trục
const VAL_W = 34; // chỗ cho nhãn số cuối cột
const GAP = 10;   // khoảng giữa tên và cột

export default function HBarChart({
  items, max = 100, ticks = [0, 20, 40, 60, 80, 100], caption, rowHeader = 'Mục', valueHeader = 'Giá trị',
  valueFormat = formatInt, color = 'var(--accent)', onSelect,
}) {
  const wrapRef = useRef(null);
  const rowRefs = useRef([]);
  const width = useWidth(wrapRef);
  const n = items.length;
  const [active, setActive] = useState(null);
  const [focusIdx, setFocusIdx] = useState(0);
  const [kbd, setKbd] = useState(false);

  const labelW = width < 480 ? Math.min(112, Math.round(width * 0.34)) : 176;
  const x0 = labelW + GAP;
  const x1 = Math.max(x0 + 40, width - VAL_W);
  const xAt = (v) => x0 + (Math.min(max, Math.max(0, Number(v) || 0)) / max) * (x1 - x0);
  const yAt = (i) => i * ROW + ROW / 2;
  const height = n * ROW + AXIS;
  const tipRows = (it) => it.tip || [];
  const itemLabel = (it) => `${it.label}: ${valueFormat(it.value)}${tipRows(it).map(([l, v]) => `, ${l} ${v}`).join('')}`;

  const move = (i) => { setFocusIdx(i); rowRefs.current[i]?.focus(); };
  const onKey = (e, i) => {
    if (e.key === 'Escape') { setActive(null); return; }
    if ((e.key === 'Enter' || e.key === ' ') && onSelect) { e.preventDefault(); onSelect(items[i]); return; }
    const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    move(Math.min(n - 1, Math.max(0, to)));
  };

  const a = active != null ? items[active] : null;
  const tipLeft = a ? Math.min(Math.max(xAt(a.value), x0 + 96), Math.max(x0 + 96, width - 96)) : 0;
  const tipTop = a ? yAt(active) - BAR / 2 : 0;
  const tipBelow = a && tipTop < 110;

  return (
    <div className="tc hbc">
      <div className="tc-plot" ref={wrapRef}>
        {width > 0 && n > 0 && (
          <svg className="tc-svg" width={width} height={height} role="group"
            aria-label={`${caption}. Dùng phím mũi tên lên xuống để xem từng mục${onSelect ? ', Enter để mở' : ''}.`}
            onMouseLeave={() => { if (!kbd) setActive(null); }}>
            <g aria-hidden="true">
              {ticks.map((t) => (
                <g key={t}>
                  <line className={t === 0 ? 'tc-base' : 'tc-grid'} x1={xAt(t)} x2={xAt(t)} y1={0} y2={n * ROW} />
                  <text className="tc-xlabel" x={xAt(t)} y={n * ROW + 18} textAnchor="middle">{formatInt(t)}</text>
                </g>
              ))}
              {items.map((it, i) => (
                <g key={it.id}>
                  <text className="hbc-name" x={labelW} y={yAt(i)} dy="0.32em" textAnchor="end">
                    <title>{it.label}</title>{truncateText(it.label, labelW, width < 480 ? 6.6 : 7)}
                  </text>
                  <rect className={`hbc-bar ${active === i ? 'on' : ''}`} x={x0} y={yAt(i) - BAR / 2} rx="4"
                    width={Math.max(2, xAt(it.value) - x0)} height={BAR} fill={color} />
                  <text className="hbc-val" x={xAt(it.value) + 6} y={yAt(i)} dy="0.32em">{formatInt(Math.round(Number(it.value) || 0))}</text>
                </g>
              ))}
            </g>
            {items.map((it, i) => (
              <g key={it.id} ref={(el) => { rowRefs.current[i] = el; }} className="tc-pt" tabIndex={i === focusIdx ? 0 : -1}
                role={onSelect ? 'link' : 'img'} aria-label={itemLabel(it)} onClick={onSelect ? () => onSelect(it) : undefined}
                onMouseEnter={() => setActive(i)}
                onFocus={(e) => { setKbd(e.currentTarget.matches(':focus-visible')); setFocusIdx(i); setActive(i); }}
                onBlur={() => { setKbd(false); setActive(null); }} onKeyDown={(e) => onKey(e, i)}>
                {/* vùng trong suốt cả hàng (gồm tên) để rê/bấm dễ; vòng focus vẽ riêng vì outline không bám hình SVG */}
                <rect x={0} y={i * ROW} width={width} height={ROW} fill="transparent" />
                {kbd && i === focusIdx && <rect className="tc-ring" x={2} y={i * ROW + 2} width={width - 4} height={ROW - 4} rx="6" />}
              </g>
            ))}
          </svg>
        )}
        {a && (
          <div className={`tc-tip ${tipBelow ? 'below' : ''}`} style={{ left: tipLeft, top: tipBelow ? tipTop + BAR : tipTop }} aria-hidden="true">
            <span className="tc-tip-date tc-tip-label">{a.label}</span>
            <span className="tc-tip-main">{valueFormat(a.value)}</span>
            {tipRows(a).map(([l, v, cls]) => (
              <span key={l} className="tc-tip-row"><span>{l}</span><span className={cls || ''}>{v}</span></span>
            ))}
          </div>
        )}
      </div>
      <div className="sr-only">
        <table>
          <caption>{caption}</caption>
          <thead><tr><th scope="col">{rowHeader}</th><th scope="col">{valueHeader}</th>
            {n > 0 && tipRows(items[0]).map(([l]) => <th key={l} scope="col">{l}</th>)}</tr></thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id}><th scope="row">{it.label}</th><td>{valueFormat(it.value)}</td>{tipRows(it).map(([l, v]) => <td key={l}>{v}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
