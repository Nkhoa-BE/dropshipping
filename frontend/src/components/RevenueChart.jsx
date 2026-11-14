import TrendChart from './TrendChart';
import { formatVnd } from '../utils/format';
import { shortVnd } from '../utils/periods';

/**
 * Biểu đồ đường doanh thu của Trang chủ người bán: lớp bọc mỏng của TrendChart (dùng chung với khu quản trị).
 * points: [{ from, to, days, revenue, cost, profit }] – mỗi điểm là 1 lần gọi #34.
 */
const SERIES = [{ key: 'revenue', label: 'Doanh thu', color: 'var(--rev)' }];

export default function RevenueChart({ points, caption, size }) {
  return (
    <TrendChart points={points} series={SERIES} kind="line" area caption={caption} size={size}
      axisFormat={shortVnd} valueFormat={formatVnd} emptyText="Chưa có doanh thu trong khoảng đã chọn"
      tipExtra={(p) => [['Chi phí', formatVnd(p.cost)], ['Lợi nhuận', formatVnd(p.profit), p.profit < 0 ? 'text-red' : '']]} />
  );
}
