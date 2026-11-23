import { useRef, useState } from 'react';
import { radarAngle, radarPath, radarPoint, useWidth } from './chartUtils';

/**
 * Biểu đồ radar SVG thuần (không thư viện), cùng phong cách TrendChart/ScatterChart: lưới, chữ trục, tooltip .tc-tip, vòng .tc-ring.
 * axes: [{ key, label }] – theo thứ tự trục, trục đầu ở hướng 12 giờ, đi theo chiều kim đồng hồ.
 * series: [{ key, label, color, values: { [axis.key]: số } }] – mỗi series một đa giác chồng lên nhau; từ 2 series có chú giải bằng chữ
 *   và mỗi series một kiểu viền (liền/gạch/chấm) để không chỉ phân biệt bằng màu.
 * - Rê chuột: trục gần con trỏ nhất hiện tooltip (giá trị của mọi series trên trục đó).
 * - Bàn phím: 1 điểm dừng Tab (roving tabindex), ←/→/↑/↓ chuyển giữa các đỉnh, Home/End, Esc ẩn tooltip.
 * - Trình đọc màn hình: mỗi đỉnh có aria-label đầy đủ + bảng dữ liệu ẩn (sr-only).
 */
const DASH = ['', '7 5', '2 5'];
const LABEL_GAP = 12; // khoảng cách chữ trục tới đỉnh ngoài cùng
const LABEL_W = 48;   // nửa bề rộng dành cho chữ trục nằm ngang (≈ "Ít cạnh tranh" cỡ 12px)
const LINE_H = 16;

export default function RadarChart({ axes, series, caption, max = 100, levels = [25, 50, 75, 100], maxRadius = 120,
  valueFormat = (v) => String(v), rowHeader = 'Thành phần' }) {
  const wrapRef = useRef(null);
  const vRefs = useRef([]);
  const width = useWidth(wrapRef);
  const n = axes.length;
  const single = series.length === 1;
  const [active, setActive] = useState(null); // trục đang hiện tooltip
  const [focusIdx, setFocusIdx] = useState(0);
  const [kbd, setKbd] = useState(false);

  // Kích thước: bán kính vừa chiều ngang (chữ trục bên trái/phải) và không quá maxRadius; chiều cao theo phần trên/dưới tâm thật
  const cos = axes.map((_, i) => Math.cos(radarAngle(i, n)));
  const sin = axes.map((_, i) => Math.sin(radarAngle(i, n)));
  const side = (i) => Math.abs(sin[i]) <= 0.3; // trục nằm ngang: chữ đặt bên cạnh, còn lại đặt trên/dưới đỉnh
  const labelLines = single ? 2 : 1;
  const halfW = Math.max(...cos.map(Math.abs)); // phần bề ngang lớn nhất của lưới so với bán kính
  const room = width / 2 - (axes.some((_, i) => side(i)) ? LABEL_W * 2 : LABEL_W) - 4;
  const r = Math.max(48, Math.min(maxRadius, room / Math.max(halfW, 0.5)));
  const up = Math.max(0, ...sin.map((s) => -s));
  const down = Math.max(0, ...sin);
  const labelH = labelLines * LINE_H + LABEL_GAP;
  const cx = width / 2;
  const cy = labelH + r * up + 4;
  const height = Math.ceil(cy + r * down + labelH + 6);

  const valueOf = (s, a) => Number(s.values[a.key]) || 0;
  const vertex = (i, v) => radarPoint(i, n, v, max, cx, cy, r);
  const outer = (i) => vertex(i, max);

  const move = (i) => { setFocusIdx(i); setActive(i); vRefs.current[i]?.focus(); };
  const onKey = (e, i) => {
    if (e.key === 'Escape') { setActive(null); return; }
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    move((to + n) % n); // vòng tròn: từ đỉnh cuối sang đỉnh đầu
  };
  // Rê chuột: chọn trục có góc gần hướng con trỏ nhất (trong phạm vi lưới + một chút)
  const onMouse = (e) => {
    const box = wrapRef.current.getBoundingClientRect();
    const dx = e.clientX - box.left - cx;
    const dy = e.clientY - box.top - cy;
    if (Math.hypot(dx, dy) > r * 1.25) { if (!kbd) setActive(null); return; }
    const ang = Math.atan2(dy, dx);
    let best = 0;
    let bestD = Infinity;
    axes.forEach((_, i) => {
      const d = Math.abs(Math.atan2(Math.sin(ang - radarAngle(i, n)), Math.cos(ang - radarAngle(i, n))));
      if (d < bestD) { bestD = d; best = i; }
    });
    setActive(best);
  };

  const axisLabel = (a) => `${a.label}: ${series.map((s) => `${single ? '' : `${s.label} `}${valueFormat(valueOf(s, a))}`).join(', ')}`;

  // Tooltip neo ở đỉnh cao nhất trên trục đang chọn
  const act = active != null ? axes[active] : null;
  const anchor = act ? vertex(active, Math.max(...series.map((s) => valueOf(s, act)))) : null;
  const tipLeft = anchor ? Math.min(Math.max(anchor.x, 92), Math.max(92, width - 92)) : 0;
  const tipBelow = anchor && anchor.y < 110;

  return (
    <div className="tc rc">
      {!single && (
        <ul className="tc-legend rc-legend" aria-hidden="true">
          {series.map((s, si) => (
            <li key={s.key}>
              <svg width="22" height="10" className="rc-key"><line x1="1" y1="5" x2="21" y2="5" stroke={s.color} strokeDasharray={DASH[si % DASH.length]} /></svg>
              <span className="rc-legend-text" title={s.label}>{s.label}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="tc-plot" ref={wrapRef}>
        {width > 0 && n > 2 && (
          <svg className="tc-svg rc-svg" width={width} height={height} role="group"
            aria-label={`${caption}. Dùng phím mũi tên để chuyển giữa các thành phần.`}
            onMouseMove={onMouse} onMouseLeave={() => { if (!kbd) setActive(null); }}>
            <g aria-hidden="true">
              {levels.map((lv) => (
                <path key={lv} className={lv === max ? 'tc-base rc-web' : 'tc-grid rc-web'} d={radarPath(axes.map(() => lv), max, cx, cy, r)} />
              ))}
              {axes.map((a, i) => {
                const o = outer(i);
                return <line key={a.key} className={active === i ? 'tc-guide' : 'tc-grid'} x1={cx} y1={cy} x2={o.x} y2={o.y} />;
              })}
              {/* số mốc thang điểm dọc trục đầu tiên (mốc ngoài cùng bỏ, chỗ đó là chữ trục) */}
              {levels.filter((lv) => lv < max).map((lv) => {
                const p = vertex(0, lv);
                return <text key={lv} className="tc-ylabel rc-level" x={p.x + 6} y={p.y} dy="0.32em">{lv}</text>;
              })}
              {series.map((s, si) => (
                <path key={s.key} className="rc-area" d={radarPath(axes.map((a) => valueOf(s, a)), max, cx, cy, r)}
                  fill={s.color} stroke={s.color} strokeDasharray={DASH[si % DASH.length]} fillOpacity={single ? 0.2 : 0.1} />
              ))}
              {series.map((s) => axes.map((a, i) => {
                const p = vertex(i, valueOf(s, a));
                return <circle key={`${s.key}-${a.key}`} className="tc-dot" cx={p.x} cy={p.y} r={active === i ? 5.5 : 4} fill={s.color} stroke="var(--surface)" />;
              }))}
              {axes.map((a, i) => {
                const o = outer(i);
                const anchorX = side(i) ? (cos[i] > 0 ? 'start' : 'end') : 'middle';
                const x = o.x + (side(i) ? Math.sign(cos[i]) * LABEL_GAP : 0);
                // Trên đỉnh: dòng cuối sát đỉnh; dưới đỉnh: dòng đầu sát đỉnh
                const yTop = side(i) ? o.y - ((labelLines - 1) * LINE_H) / 2
                  : sin[i] < 0 ? o.y - LABEL_GAP - (labelLines - 1) * LINE_H : o.y + LABEL_GAP + LINE_H * 0.75;
                return (
                  <text key={a.key} className={`rc-label ${active === i ? 'on' : ''}`} x={x} y={yTop} textAnchor={anchorX}
                    dy={side(i) || sin[i] < 0 ? '0.32em' : 0}>
                    <tspan x={x}>{a.label}</tspan>
                    {single && <tspan x={x} dy={LINE_H} className="rc-label-val">{valueFormat(valueOf(series[0], a))}</tspan>}
                  </text>
                );
              })}
            </g>
            {axes.map((a, i) => {
              const o = outer(i);
              const top = anchor && active === i ? anchor : vertex(i, Math.max(...series.map((s) => valueOf(s, a))));
              return (
                <g key={a.key} ref={(el) => { vRefs.current[i] = el; }} className="tc-pt rc-pt" tabIndex={i === focusIdx ? 0 : -1}
                  role="img" aria-label={axisLabel(a)}
                  onFocus={(e) => { setKbd(e.currentTarget.matches(':focus-visible')); setFocusIdx(i); setActive(i); }}
                  onBlur={() => { setKbd(false); setActive(null); }} onKeyDown={(e) => onKey(e, i)}>
                  {/* vùng trong suốt dọc trục để rê/focus có kích thước; vòng focus vẽ riêng vì outline không bám hình SVG */}
                  <line x1={cx} y1={cy} x2={o.x} y2={o.y} stroke="transparent" strokeWidth="24" strokeLinecap="round" />
                  {kbd && i === focusIdx && <circle className="tc-ring" cx={top.x} cy={top.y} r="10" />}
                </g>
              );
            })}
          </svg>
        )}
        {act && (
          <div className={`tc-tip ${tipBelow ? 'below' : ''}`} style={{ left: tipLeft, top: anchor.y }} aria-hidden="true">
            <span className="tc-tip-date">{act.label}</span>
            {single ? <span className="tc-tip-main">{valueFormat(valueOf(series[0], act))}</span> : series.map((s) => (
              <span key={s.key} className="tc-tip-row"><span><i style={{ background: s.color }} /><span className="rc-tip-name">{s.label}</span></span><span>{valueFormat(valueOf(s, act))}</span></span>
            ))}
          </div>
        )}
      </div>
      {/* sr-only đặt ở div bọc: <table> bỏ qua width 1px nên tự nó vẫn đẩy rộng trang */}
      <div className="sr-only">
        <table>
          <caption>{caption}</caption>
          <thead><tr><th scope="col">{rowHeader}</th>{series.map((s) => <th key={s.key} scope="col">{s.label}</th>)}</tr></thead>
          <tbody>
            {axes.map((a) => (
              <tr key={a.key}><th scope="row">{a.label}</th>{series.map((s) => <td key={s.key}>{valueFormat(valueOf(s, a))}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
