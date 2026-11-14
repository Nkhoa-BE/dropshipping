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
