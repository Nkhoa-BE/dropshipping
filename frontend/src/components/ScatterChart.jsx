import { useRef, useState } from 'react';
import { niceStep, useWidth } from './chartUtils';

/**
 * Biểu đồ phân tán SVG thuần. points: [{ id, x, y, label }].
 * - Đường chia góc phần tư tại splitX/splitY (truyền vào, vd trung vị) + nhãn nhẹ ở 4 góc (quadrants: [trên-trái, trên-phải, dưới-trái, dưới-phải]).
 * - Rê chuột/focus một chấm: tooltip. Bàn phím: 1 điểm dừng Tab, ←/→ chuyển chấm (theo x tăng dần), Enter = onSelect, Esc ẩn tooltip.
 * - Trình đọc màn hình: mỗi chấm có aria-label + bảng dữ liệu ẩn.
 */
const PAD = { top: 16, right: 18, bottom: 44, left: 52 };

export default function ScatterChart({
  points, caption, xLabel, yLabel, xFormat = String, yFormat = String, xDomain, yDomain = [0, 100],
  splitX, splitY, quadrants, onSelect, height = 300,
}) {
  const wrapRef = useRef(null);
  const dotRefs = useRef([]);
  const width = useWidth(wrapRef);
  const [active, setActive] = useState(null);
  const [focusIdx, setFocusIdx] = useState(0);
  const [kbd, setKbd] = useState(false);
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const n = sorted.length;

  const [xMin, xMax] = xDomain;
  const [yMin, yMax] = yDomain;
  const x0 = PAD.left;
  const x1 = Math.max(x0 + 1, width - PAD.right);
  const yTop = PAD.top;
  const yBot = height - PAD.bottom;
  const xAt = (v) => x0 + ((v - xMin) / (xMax - xMin || 1)) * (x1 - x0);
  const yAt = (v) => yBot - ((v - yMin) / (yMax - yMin || 1)) * (yBot - yTop);
  const ticks = (lo, hi, count) => { const s = niceStep((hi - lo) / count); const out = []; for (let v = Math.ceil(lo / s) * s; v <= hi + 1e-9; v += s) out.push(Math.round(v * 1000) / 1000); return out; };
  const xTicks = ticks(xMin, xMax, width < 480 ? 4 : 6);
  const yTicks = ticks(yMin, yMax, 4);

  const describe = (p) => `${p.label}: ${xLabel} ${xFormat(p.x)}, ${yLabel} ${yFormat(p.y)}`;
  const move = (i) => { setFocusIdx(i); setActive(i); dotRefs.current[i]?.focus(); };
  const onKey = (e, i) => {
    if (e.key === 'Escape') { setActive(null); return; }
    if (e.key === 'Enter' && onSelect) { onSelect(sorted[i]); return; }
    const to = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    move(Math.min(n - 1, Math.max(0, to)));
  };
  const a = active != null ? sorted[active] : null;
  const tipLeft = a ? Math.min(Math.max(xAt(a.x), 100), Math.max(100, width - 100)) : 0;
  const tipBelow = a && yAt(a.y) < 90;
  const qx = splitX != null ? xAt(splitX) : null;
  const qy = splitY != null ? yAt(splitY) : null;

  return (
    <div className="sc">
      <div className="sc-plot" ref={wrapRef}>
        {width > 0 && (
          <svg className="sc-svg" width={width} height={height} role="group" aria-label={`${caption}. Dùng phím mũi tên để xem từng sản phẩm${onSelect ? ', Enter để mở' : ''}.`}>
            <g aria-hidden="true">
              {yTicks.map((t) => (
                <g key={`y${t}`}>
                  <line className="tc-grid" x1={x0} x2={x1} y1={yAt(t)} y2={yAt(t)} />
                  <text className="tc-ylabel" x={x0 - 8} y={yAt(t)} dy="0.32em" textAnchor="end">{yFormat(t)}</text>
                </g>
              ))}
              {xTicks.map((t) => (
                <text key={`x${t}`} className="tc-xlabel" x={xAt(t)} y={yBot + 18} textAnchor="middle">{xFormat(t)}</text>
              ))}
              <line className="tc-base" x1={x0} x2={x1} y1={yBot} y2={yBot} />
              <text className="sc-axis" x={(x0 + x1) / 2} y={height - 6} textAnchor="middle">{xLabel}</text>
              <text className="sc-axis" transform={`translate(12 ${(yTop + yBot) / 2}) rotate(-90)`} textAnchor="middle">{yLabel}</text>
              {qx != null && <line className="sc-split" x1={qx} x2={qx} y1={yTop} y2={yBot} />}
              {qy != null && <line className="sc-split" x1={x0} x2={x1} y1={qy} y2={qy} />}
              {quadrants && width >= 360 && (
                <>
                  <text className="sc-quad" x={x0 + 8} y={yTop + 14}>{quadrants[0]}</text>
                  <text className="sc-quad" x={x1 - 8} y={yTop + 14} textAnchor="end">{quadrants[1]}</text>
                  <text className="sc-quad" x={x0 + 8} y={yBot - 8}>{quadrants[2]}</text>
                  <text className="sc-quad" x={x1 - 8} y={yBot - 8} textAnchor="end">{quadrants[3]}</text>
                </>
              )}
            </g>
            {sorted.map((p, i) => (
              <g key={p.id} ref={(el) => { dotRefs.current[i] = el; }} className="sc-pt" tabIndex={i === focusIdx ? 0 : -1} role={onSelect ? 'link' : 'img'}
                aria-label={describe(p)}
                onFocus={(e) => { setKbd(e.currentTarget.matches(':focus-visible')); setFocusIdx(i); setActive(i); }}
                onBlur={() => { setKbd(false); setActive(null); }} onKeyDown={(e) => onKey(e, i)}
                onMouseEnter={() => setActive(i)} onMouseLeave={() => { if (!kbd) setActive(null); }}
                onClick={() => onSelect && onSelect(p)}>
                <circle cx={xAt(p.x)} cy={yAt(p.y)} r="14" fill="transparent" />
                {kbd && i === focusIdx && <circle className="tc-ring" cx={xAt(p.x)} cy={yAt(p.y)} r="11" />}
                <circle className={`sc-dot ${active === i ? 'on' : ''}`} cx={xAt(p.x)} cy={yAt(p.y)} r={active === i ? 7 : 5.5} />
              </g>
            ))}
          </svg>
        )}
        {a && (
          <div className={`tc-tip ${tipBelow ? 'below' : ''}`} style={{ left: tipLeft, top: yAt(a.y) }} aria-hidden="true">
            <span className="tc-tip-main sc-tip-name">{a.label}</span>
            <span className="tc-tip-row"><span>{yLabel}</span><span>{yFormat(a.y)}</span></span>
            <span className="tc-tip-row"><span>{xLabel}</span><span>{xFormat(a.x)}</span></span>
          </div>
        )}
      </div>
      <div className="sr-only">
        <table>
          <caption>{caption}</caption>
          <thead><tr><th scope="col">Sản phẩm</th><th scope="col">{yLabel}</th><th scope="col">{xLabel}</th></tr></thead>
          <tbody>{sorted.map((p) => <tr key={p.id}><th scope="row">{p.label}</th><td>{yFormat(p.y)}</td><td>{xFormat(p.x)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
