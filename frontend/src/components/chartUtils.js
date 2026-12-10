// Phần dùng chung của các biểu đồ SVG (TrendChart, ScatterChart): đo chiều rộng khung, chia trục tròn.
import { useEffect, useState } from 'react';

/** Bước chia trục tròn: 1 / 2 / 2,5 / 5 × 10^n; integer=true thì không có bước lẻ (đếm lượt, đếm tài khoản). */
export function niceStep(raw, integer) {
  const mag = 10 ** Math.floor(Math.log10(raw));
  const f = raw / mag;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
  return integer ? Math.max(1, Math.ceil(step)) : step;
}

/** Chiều rộng thật của phần tử (ResizeObserver), để vẽ SVG đúng pixel thay vì co giãn chữ. */
export function useWidth(ref) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setW(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

/**
 * Cắt chữ cho vừa maxPx (ước lượng charPx mỗi ký tự, SVG không tự cắt "…"): vừa thì giữ nguyên, không thì cắt + "…".
 * Dùng cho nhãn tên sản phẩm của HBarChart (tên đầy đủ nằm ở <title> và tooltip).
 */
export function truncateText(text, maxPx, charPx = 7) {
  const t = String(text ?? '');
  const n = Math.max(1, Math.floor(maxPx / charPx));
  return t.length <= n ? t : `${t.slice(0, Math.max(1, n - 1)).trimEnd()}…`;
}

// ---------- Radar (RadarChart): hàm thuần, có test ở chartUtils.test.js ----------

/** Góc (radian) của trục i trong n trục: trục 0 ở hướng 12 giờ, các trục sau đi theo chiều kim đồng hồ. */
export const radarAngle = (i, n) => -Math.PI / 2 + (i * 2 * Math.PI) / n;

/** Tọa độ đỉnh của giá trị value (cắt về 0..max) trên trục i; tâm (cx, cy), bán kính ứng với max là r. */
export function radarPoint(i, n, value, max, cx, cy, r) {
  const v = Number(value);
  const t = max > 0 && Number.isFinite(v) ? Math.min(1, Math.max(0, v / max)) : 0;
  const a = radarAngle(i, n);
  return { x: cx + r * t * Math.cos(a), y: cy + r * t * Math.sin(a) };
}

/** Đường khép kín qua các đỉnh (values theo thứ tự trục), làm tròn 1 chữ số thập phân cho thuộc tính d của <path>. */
export function radarPath(values, max, cx, cy, r) {
  const n = values.length;
  return `${values.map((v, i) => {
    const { x, y } = radarPoint(i, n, v, max, cx, cy, r);
    return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ')} Z`;
}
