import { useEffect, useId, useRef, useState } from 'react';
import { niceStep, useWidth } from './chartUtils';
import { formatDate, formatInt } from '../utils/format';
import { dayMonth, shortVnd } from '../utils/periods';

/**
 * Biểu đồ theo thời gian dùng chung (SVG thuần, không thư viện): Trang chủ người bán (doanh thu) và khu quản trị (lượt gọi AI, người bán mới).
 * points: [{ from, to, days, <giá trị theo key của series> }] – mỗi điểm là một khoảng ngày (utils/periods.splitRange).
 * series: [{ key, label, color, dash? }] – kind="line": mỗi series một đường (dash: nét đứt, chú giải cũng nét đứt);
 *   kind="bar": các series xếp chồng trong một cột.
 * Giá trị âm (kind="line", vd lợi nhuận lỗ): trục Y kéo xuống dưới 0, đường 0 đậm. Không có giá trị âm thì trục giữ từ 0 như cũ.
 * - Rê chuột: điểm gần nhất hiện tooltip + đường dóng.
 * - Bàn phím: 1 điểm dừng Tab (roving tabindex), ←/→/Home/End chuyển điểm, Esc ẩn tooltip.
 * - Trình đọc màn hình: mỗi điểm có aria-label đầy đủ + bảng dữ liệu ẩn (sr-only). Nhiều series có chú giải bằng chữ.
 * Prop tùy chọn cho trục X không phải thời gian (vd Công cụ AI → Phân tích sản phẩm), không truyền thì giữ hành vi theo ngày:
 * - labelOf(p): nhãn đầy đủ (tooltip, aria, bảng ẩn) thay rangeText; tickOf(p, slotPx): chữ trục X thay dayMonth, hiện ở mọi điểm.
 * - yMax: cố định đỉnh trục Y (vd 100 cho thang điểm); onSelect(p): bấm/Enter để mở; rowHeader: cột đầu bảng ẩn;
 *   initialFocus="first": Tab dừng ở điểm đầu (mặc định điểm cuối = mới nhất). Điểm không có from thì dùng id làm key.
 * - legendValue(s): số hiện sau tên ở chú giải (vd tổng của từng phần trong kỳ); không truyền thì chú giải chỉ có tên.
 */
const INSET = 14; // điểm đầu/cuối không dính mép

/** Ô màu của chú giải/tooltip: series nét đứt vẽ một đoạn nét đứt (không phân biệt chỉ bằng màu). */
function Swatch({ s }) {
  return s.dash ? <i className="tc-swatch-dash" style={{ borderColor: s.color }} /> : <i style={{ background: s.color }} />;
}

export const rangeText = (p) => (p.from === p.to ? formatDate(p.from) : `${dayMonth(p.from)} – ${formatDate(p.to)}`);

/** Chú thích nhóm đầu chưa đủ ngày, viết theo cách người bán đọc: "Tuần đầu chưa đủ 7 ngày nên …". */
function partialNote(size, kind) {
  const mark = kind === 'bar' ? 'cột nhạt' : 'điểm rỗng';
  return size === 7
    ? `Tuần đầu chưa đủ 7 ngày nên số liệu thường thấp hơn các tuần khác (${mark}).`
    : `Nhóm ${size} ngày đầu tiên chưa đủ ngày nên số liệu thường thấp hơn các nhóm khác (${mark}).`;
}

export default function TrendChart({
  points, series, kind = 'line', caption, size = 1, compact = false, integer = false, area = false, height: fixedHeight,
  axisFormat = shortVnd, valueFormat = formatInt, tipMain, tipExtra, emptyText = 'Chưa có dữ liệu trong khoảng đã chọn',
  labelOf = rangeText, tickOf, yMax: fixedYMax, onSelect, rowHeader = 'Khoảng ngày', initialFocus = 'last', legendValue,
}) {
  const wrapRef = useRef(null);
  const ptRefs = useRef([]);
  const width = useWidth(wrapRef);
  const gid = useId().replace(/:/g, '');
  const n = points.length;
  const keyOf = (p) => p.from ?? p.id;
  const startIdx = initialFocus === 'first' ? 0 : n - 1;
  const [active, setActive] = useState(null); // điểm đang hiện tooltip
  const [focusIdx, setFocusIdx] = useState(startIdx); // điểm nhận Tab (mặc định điểm mới nhất)
  const [kbd, setKbd] = useState(false); // đang focus bằng bàn phím → vẽ vòng focus

  useEffect(() => { setFocusIdx(startIdx); setActive(null); }, [n, points[0] && keyOf(points[0])]);

  const PAD = { top: compact ? 12 : 18, right: compact ? 8 : 16, bottom: compact ? 28 : 34, left: compact ? 40 : 56 };
  // height truyền vào thì dùng cố định (vd khối Thống kê AI cần ≥ 220px cả trên điện thoại)
  const height = fixedHeight || (compact ? 150 : width && width < 520 ? 200 : 240);
  const stackTotal = (p) => series.reduce((s, x) => s + (Number(p[x.key]) || 0), 0);
  const max = Math.max(0, ...points.map((p) => (kind === 'bar' ? stackTotal(p) : Math.max(...series.map((x) => Number(p[x.key]) || 0)))));
  const min = kind === 'line' && !fixedYMax ? Math.min(0, ...points.flatMap((p) => series.map((x) => Number(p[x.key]) || 0))) : 0;
  const span = (fixedYMax || max) - min;
  const step = span > 0 ? niceStep(span / (compact ? 3 : 4), integer) : 1;
  const yMax = fixedYMax || (max > 0 ? Math.ceil(max / step) * step : min < 0 ? 0 : 1);
  const yMin = min < 0 ? -Math.ceil(-min / step) * step : 0;
  const ticks = span > 0 ? Array.from({ length: Math.round((yMax - yMin) / step) + 1 }, (_, i) => yMin + i * step) : [0];

  const x0 = PAD.left + INSET;
  const x1 = Math.max(x0, width - PAD.right - INSET);
  const yTop = PAD.top;
  const yBot = height - PAD.bottom;
  const xAt = (i) => (n === 1 ? (x0 + x1) / 2 : x0 + (i * (x1 - x0)) / (n - 1));
  const yAt = (v) => yBot - ((v - yMin) / (yMax - yMin)) * (yBot - yTop);
  const yZero = yAt(0);
  const barW = Math.max(6, Math.min(compact ? 22 : 36, ((x1 - x0 + 2 * INSET) / Math.max(n, 1)) * 0.56));
  // Điểm neo của tooltip/vòng focus: đỉnh cột (bar) hoặc điểm của series đầu (line)
  const anchorY = (p) => yAt(kind === 'bar' ? stackTotal(p) : Number(p[series[0].key]) || 0);

  // Nhãn trục X: đủ chỗ thì hiện hết, chật thì cách quãng (luôn giữ điểm mới nhất)
  const maxLabels = Math.max(2, Math.floor((x1 - x0) / 52) + 1);
  const every = Math.ceil(n / maxLabels);
  const showLabel = (i) => !!tickOf || (n - 1 - i) % every === 0;
  const slot = n > 1 ? (x1 - x0) / (n - 1) : x1 - x0 + 2 * INSET; // khoảng ngang dành cho mỗi nhãn trục X
  const isPartial = (p) => size > 1 && p.days < size;
  const hasPartial = points.some(isPartial);

  const nearest = (clientX) => {
    const r = wrapRef.current.getBoundingClientRect();
    if (n === 1) return 0;
    return Math.min(n - 1, Math.max(0, Math.round(((clientX - r.left - x0) / (x1 - x0)) * (n - 1))));
  };
  const move = (i) => { setFocusIdx(i); setActive(i); ptRefs.current[i]?.focus(); };
  const onKey = (e, i) => {
    if (e.key === 'Escape') { setActive(null); return; }
    if (e.key === 'Enter' && onSelect) { e.preventDefault(); onSelect(points[i]); return; }
    const to = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    move(Math.min(n - 1, Math.max(0, to)));
  };

  const pointLabel = (p) => `${labelOf(p)}${isPartial(p) ? ` (${p.days} ngày)` : ''}: ${[
    ...series.map((x) => `${x.label} ${valueFormat(p[x.key])}`),
    ...(tipExtra ? tipExtra(p).map(([l, v]) => `${l} ${v}`) : []),
  ].join(', ')}`;
  // Một series: giá trị là số lớn của tooltip (không lặp lại thành một dòng)
  const single = series.length === 1;

  const a = active != null ? points[active] : null;
  const tipLeft = a ? Math.min(Math.max(xAt(active), 92), Math.max(92, width - 92)) : 0;
  const tipTop = a ? anchorY(a) : 0;
  const tipBelow = a && tipTop < 110;

  return (
    <div className="tc">
      {series.length > 1 && (
        <ul className="tc-legend" aria-hidden="true">
          {series.map((x) => <li key={x.key}><Swatch s={x} />{x.label}{legendValue && <>: <strong>{legendValue(x)}</strong></>}</li>)}
        </ul>
      )}
      <div className="tc-plot" ref={wrapRef}>
        {width > 0 && n > 0 && (
          <svg className="tc-svg" width={width} height={height} role="group"
            aria-label={`${caption}. Dùng phím mũi tên trái phải để xem từng điểm${onSelect ? ', Enter để mở' : ''}.`}
            onMouseMove={(e) => setActive(nearest(e.clientX))} onMouseLeave={() => { if (!kbd) setActive(null); }}>
            {area && kind === 'line' && (
              <defs>
                <linearGradient id={`tc-fill-${gid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={series[0].color} stopOpacity="0.22" />
                  <stop offset="100%" stopColor={series[0].color} stopOpacity="0" />
                </linearGradient>
              </defs>
            )}
            <g aria-hidden="true">
              {ticks.map((t) => (
                <g key={t}>
                  <line className={Math.abs(t) < 1e-9 ? 'tc-base' : 'tc-grid'} x1={PAD.left} x2={width - PAD.right} y1={yAt(t)} y2={yAt(t)} />
                  <text className="tc-ylabel" x={PAD.left - 8} y={yAt(t)} dy="0.32em" textAnchor="end">{axisFormat(t)}</text>
                </g>
              ))}
              {points.map((p, i) => showLabel(i) && (
                <text key={keyOf(p)} className="tc-xlabel" x={xAt(i)} y={yBot + 20}
                  textAnchor={kind === 'line' && n > 1 && i === 0 ? 'start' : kind === 'line' && n > 1 && i === n - 1 ? 'end' : 'middle'}
                  dx={kind === 'line' && n > 1 && i === 0 ? -INSET / 2 : kind === 'line' && n > 1 && i === n - 1 ? INSET / 2 : 0}>{tickOf ? tickOf(p, slot) : dayMonth(p.from)}</text>
              ))}
              {a && <line className="tc-guide" x1={xAt(active)} x2={xAt(active)} y1={yTop} y2={yBot} />}
              {kind === 'bar' && points.map((p, i) => {
                let acc = 0;
                return series.map((x) => {
                  const v = Number(p[x.key]) || 0;
                  const yA = yAt(acc + v);
                  const yB = yAt(acc);
                  acc += v;
                  return v > 0 && (
                    <rect key={`${keyOf(p)}-${x.key}`} className={`tc-bar ${isPartial(p) ? 'tc-bar-partial' : ''}`} x={xAt(i) - barW / 2} y={yA}
                      width={barW} height={Math.max(1, yB - yA)} fill={x.color} />
                  );
                });
              })}
              {kind === 'line' && series.map((x, si) => {
                const xy = points.map((p, i) => [xAt(i), yAt(Number(p[x.key]) || 0)]);
                const d = xy.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
                return (
                  <g key={x.key}>
                    {area && si === 0 && n > 0 && (
                      <path className="tc-area" fill={`url(#tc-fill-${gid})`}
                        d={`${d} L${xy[n - 1][0].toFixed(1)},${yZero.toFixed(1)} L${xy[0][0].toFixed(1)},${yZero.toFixed(1)} Z`} />
                    )}
                    <path className={`tc-line ${x.dash ? 'tc-line-dash' : ''}`} d={d} stroke={x.color} />
                    {points.map((p, i) => (
                      <circle key={keyOf(p)} className="tc-dot" cx={xy[i][0]} cy={xy[i][1]} r={active === i ? 6 : x.dash ? 3.5 : 4.5}
                        fill={isPartial(p) || x.dash ? 'var(--surface)' : x.color} stroke={isPartial(p) || x.dash ? x.color : 'var(--surface)'} />
                    ))}
                  </g>
                );
              })}
              {max === 0 && min === 0 && <text className="tc-empty" x={(x0 + x1) / 2} y={(yTop + yBot) / 2} textAnchor="middle">{emptyText}</text>}
            </g>
            {points.map((p, i) => (
              <g key={keyOf(p)} ref={(el) => { ptRefs.current[i] = el; }} className="tc-pt" tabIndex={i === focusIdx ? 0 : -1}
                role={onSelect ? 'link' : 'img'} aria-label={pointLabel(p)} onClick={onSelect ? () => onSelect(p) : undefined}
                onFocus={(e) => { setKbd(e.currentTarget.matches(':focus-visible')); setFocusIdx(i); setActive(i); }}
                onBlur={() => { setKbd(false); setActive(null); }} onKeyDown={(e) => onKey(e, i)}>
                {/* vùng trong suốt để focus/rê có kích thước; vòng focus vẽ riêng vì outline không bám hình SVG */}
                <rect x={xAt(i) - Math.max(barW, 16) / 2 - 4} y={yTop} width={Math.max(barW, 16) + 8} height={yBot - yTop} fill="transparent" />
                {kbd && i === focusIdx && (kind === 'bar'
                  ? <rect className="tc-ring" x={xAt(i) - barW / 2 - 4} y={Math.min(anchorY(p), yBot - 4) - 4} width={barW + 8} height={yBot - Math.min(anchorY(p), yBot - 4) + 8} rx="6" />
                  : <circle className="tc-ring" cx={xAt(i)} cy={anchorY(p)} r="10" />)}
              </g>
            ))}
          </svg>
        )}
        {a && (
          <div className={`tc-tip ${tipBelow ? 'below' : ''}`} style={{ left: tipLeft, top: tipTop }} aria-hidden="true">
            <span className={`tc-tip-date ${labelOf !== rangeText ? 'tc-tip-label' : ''}`}>{labelOf(a)}{isPartial(a) ? ` · ${a.days} ngày` : ''}</span>
            {(tipMain || single) && <span className="tc-tip-main">{tipMain ? tipMain(a) : valueFormat(a[series[0].key])}</span>}
            {!single && series.map((x) => (
              <span key={x.key} className="tc-tip-row"><span>{series.length > 1 && <Swatch s={x} />}{x.label}</span><span>{valueFormat(a[x.key])}</span></span>
            ))}
            {tipExtra && tipExtra(a).map(([l, v, cls]) => (
              <span key={l} className="tc-tip-row"><span>{l}</span><span className={cls || ''}>{v}</span></span>
            ))}
          </div>
        )}
      </div>
      {hasPartial && <p className="tc-note muted">{partialNote(size, kind)}</p>}
      {/* sr-only đặt ở div bọc: <table> bỏ qua width 1px nên tự nó vẫn đẩy rộng trang */}
      <div className="sr-only">
        <table>
          <caption>{caption}</caption>
          <thead><tr><th scope="col">{rowHeader}</th>{series.map((x) => <th key={x.key} scope="col">{x.label}</th>)}
            {tipExtra && n > 0 && tipExtra(points[0]).map(([l]) => <th key={l} scope="col">{l}</th>)}</tr></thead>
          <tbody>
            {points.map((p) => (
              <tr key={keyOf(p)}><th scope="row">{labelOf(p)}</th>{series.map((x) => <td key={x.key}>{valueFormat(p[x.key])}</td>)}
                {tipExtra && tipExtra(p).map(([l, v]) => <td key={l}>{v}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
