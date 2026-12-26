import TrendChart from './TrendChart';
import { formatVnd } from '../utils/format';
import { shortVnd } from '../utils/periods';

/**
 * Biểu đồ Trang chủ người bán: VÙNG Doanh thu (màu nhấn) + ĐƯỜNG Lợi nhuận nét đứt (xanh lá --ok-bar) trên cùng trục ₫.
 * Lớp bọc mỏng của TrendChart (dùng chung với khu quản trị). Lợi nhuận âm thì trục Y kéo xuống dưới 0.
 * points: [{ from, to, days, revenue, cost, profit }] – mỗi điểm là 1 lần gọi #34.
 */
const SERIES = [
  { key: 'revenue', label: 'Doanh thu', color: 'var(--accent)' },
  { key: 'profit', label: 'Lợi nhuận', color: 'var(--ok-bar)', dash: true },
];

export default function RevenueChart({ points, caption, size }) {
  return (
    <TrendChart points={points} series={SERIES} kind="line" area caption={caption} size={size}
      axisFormat={shortVnd} valueFormat={formatVnd} emptyText="Chưa có doanh thu trong khoảng đã chọn"
      tipExtra={(p) => [['Chi phí', formatVnd(p.cost)]]} />
  );
}
