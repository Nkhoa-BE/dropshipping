import { useId } from 'react';

/**
 * Biểu đồ vùng nhỏ không trục (SVG thuần) cho thẻ chỉ số; dùng lại được ở trang khác.
 * values: mảng số, null = không có dữ liệu (đứt đoạn, không vẽ 0 giả). Dưới 2 giá trị thì không vẽ.
 * label: câu tóm tắt cho trình đọc màn hình (role="img"); bảng số đầy đủ nằm ở biểu đồ chính.
 * color: biến CSS (mặc định màu nhấn); vùng tô nhạt dần về đường 0 (hoặc đáy nếu toàn giá trị dương).
 */
const W = 120;
const H = 36;
const PAD = 3;

export default function Sparkline({ values, label, color = 'var(--accent)', className = '' }) {
  const gid = useId().replace(/:/g, '');
  const nums = (values || []).filter((v) => v !== null && v !== undefined && Number.isFinite(Number(v))).map(Number);
  if (nums.length < 2) return null;
  const n = values.length;
  const lo = Math.min(0, ...nums);
  const hi = Math.max(...nums);
  const span = hi - lo || 1;
  const x = (i) => (n === 1 ? W / 2 : (i * W) / (n - 1));
  const y = (v) => PAD + (1 - (v - lo) / span) * (H - 2 * PAD);
  const base = y(Math.max(lo, 0));

  // Các đoạn liền nhau giữa những điểm null
  const segs = [];
  let cur = [];
  values.forEach((v, i) => {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) { if (cur.length) segs.push(cur); cur = []; return; }
    cur.push([x(i), y(Number(v))]);
  });
  if (cur.length) segs.push(cur);
  const line = (s) => s.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');

  return (
    <svg className={`spark ${className}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
      <defs>
        <linearGradient id={`sp-${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {segs.map((s) => (
        <g key={s[0][0]}>
          {s.length > 1 && <path d={`${line(s)} L${s[s.length - 1][0].toFixed(1)},${base.toFixed(1)} L${s[0][0].toFixed(1)},${base.toFixed(1)} Z`} fill={`url(#sp-${gid})`} />}
          {s.length > 1
            ? <path d={line(s)} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
            : <circle cx={s[0][0]} cy={s[0][1]} r="1.6" fill={color} />}
        </g>
      ))}
    </svg>
  );
}
