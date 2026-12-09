import { formatScore } from '../utils/format';

/**
 * "Điểm AI x/100" kèm hạng, dạng thanh, một màu trung tính. Không tô xanh/vàng theo ngưỡng cố định vì Contract
 * và báo cáo chưa định nghĩa ngưỡng "tốt/kém"; điểm chỉ dùng để so sánh các sản phẩm với nhau (kèm hạng).
 */
export default function ScoreBar({ p }) {
  if (p.overallScore == null) return <span className="scorebar-top"><span className="muted small">Điểm AI</span><span className="muted small">Chưa phân tích</span></span>;
  const v = Math.max(0, Math.min(100, Number(p.overallScore)));
  return (
    <span className="scorebar">
      <span className="scorebar-top">
        <span><span className="muted small">Điểm AI </span><strong>{formatScore(p.overallScore)}</strong><span className="muted small">/100</span></span>
        <span className="muted small">Hạng {p.rank}/{p.analyzedCount}</span>
      </span>
      <span className="meter" aria-hidden="true"><span style={{ width: `${v}%` }} /></span>
    </span>
  );
}
