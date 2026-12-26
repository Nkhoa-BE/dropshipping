import { useId, useState } from 'react';
import { formatDecimal } from '../utils/format';

/**
 * Biểu đồ tròn rỗng tâm (SVG thuần); dùng lại được ở trang khác.
 * slices: [{ key, label, value, share (0–1), muted? }] – muted = phần xám ("Khác", "Chưa phân loại").
 * Màu: các phần thường dùng dải màu nhấn đậm → nhạt (color-mix với --donut-mix: nền thẻ ở chế độ sáng, màu chữ ở chế độ tối
 * để phần nhạt không chìm vào nền tối; không thêm mã màu); phần muted màu xám.
 * Tâm hiện tổng (centerLabel/centerValue) bằng <text> ngay trong SVG (co giãn theo vòng, không đè lên các cung khi khối hẹp);
 * rê chuột vào một phần → tâm hiện phần đó (tên dài được cắt bớt, tên đầy đủ ở chú giải). Chú giải bên dưới có % nên không
 * phụ thuộc màu. Trình đọc màn hình: aria-label + bảng số liệu ẩn (caption).
 */
const RAMP = [100, 74, 54, 38];
const GREYS = ['var(--cost-bar)', 'var(--text-3)'];
const R = 64;
const SW = 22;
const C = 2 * Math.PI * R;
const GAP = 2; // khe giữa các phần (px theo chu vi)
const cut = (t, n = 16) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

export const pctText = (share) => `${formatDecimal(share * 100, 1)}%`;

/** Màu từng phần theo thứ tự: phần thường lấy dải màu nhấn, phần muted lấy màu xám. */
export function sliceColors(slices) {
  let c = 0;
  let g = 0;
  return slices.map((s) => (s.muted
    ? GREYS[g++ % GREYS.length]
    : `color-mix(in srgb, var(--accent) ${RAMP[Math.min(c++, RAMP.length - 1)]}%, var(--donut-mix, var(--surface)))`));
}

export default function DonutChart({ slices, caption, centerLabel, centerValue, valueFormat = String, nameHeader = 'Phần' }) {
  const uid = useId();
  const [hover, setHover] = useState(null);
  const colors = sliceColors(slices);
  const single = slices.length === 1;
  let acc = 0;
  const arcs = slices.map((s, i) => {
    const len = Math.max(0, s.share * C - (single ? 0 : GAP));
    const arc = { ...s, color: colors[i], len, offset: -acc };
    acc += s.share * C;
    return arc;
  });
  const h = hover != null ? arcs[hover] : null;

  return (
    <div className="donut">
      <div className="donut-figure">
        <svg viewBox="0 0 180 180" className="donut-svg" role="img" aria-label={`${caption}: ${slices.map((s) => `${s.label} ${pctText(s.share)}`).join(', ')}`}
          onMouseLeave={() => setHover(null)}>
          <g transform="rotate(-90 90 90)">
            <circle cx="90" cy="90" r={R} fill="none" className="donut-track" strokeWidth={SW} />
            {arcs.map((a, i) => (
              <circle key={a.key} cx="90" cy="90" r={R} fill="none" stroke={a.color} strokeWidth={hover === i ? SW + 4 : SW}
                strokeDasharray={`${a.len.toFixed(2)} ${(C - a.len).toFixed(2)}`} strokeDashoffset={a.offset.toFixed(2)}
                className="donut-arc" onMouseEnter={() => setHover(i)} />
            ))}
          </g>
          <g className="donut-center" aria-hidden="true" textAnchor="middle">
            <text className="donut-center-label" x="90" y={h ? 74 : 82}>{cut(h ? h.label : centerLabel)}</text>
            <text className="donut-center-value" x="90" y={h ? 96 : 104}>{h ? cut(valueFormat(h.value), 14) : centerValue}</text>
            {h && <text className="donut-center-pct" x="90" y="114">{pctText(h.share)}</text>}
          </g>
        </svg>
      </div>
      <ul className="donut-legend" aria-hidden="true">
        {arcs.map((a, i) => (
          <li key={a.key} className={hover === i ? 'on' : ''} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <i style={{ background: a.color }} /><span className="donut-name clamp-1" title={a.label}>{a.label}</span>
            <span className="donut-pct">{pctText(a.share)}</span>
          </li>
        ))}
      </ul>
      <div className="sr-only">
        <table aria-labelledby={`${uid}-cap`}>
          <caption id={`${uid}-cap`}>{caption}</caption>
          <thead><tr><th scope="col">{nameHeader}</th><th scope="col">Giá trị</th><th scope="col">Tỷ lệ</th></tr></thead>
          <tbody>{slices.map((s) => <tr key={s.key}><th scope="row">{s.label}</th><td>{valueFormat(s.value)}</td><td>{pctText(s.share)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
