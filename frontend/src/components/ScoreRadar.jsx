import RadarChart from './RadarChart';
import { WEIGHTS } from '../utils/scoreBreakdown';
import { formatDecimal } from '../utils/format';

/**
 * Radar 3 thành phần của Điểm tổng (bước Phân tích AI, Công cụ AI → Phân tích sản phẩm).
 * Giá trị lấy từ parts[].score của utils/scoreBreakdown (cùng số với các thanh chia nhỏ điểm); không tính lại công thức.
 * items: [{ key, label, color, parts }] – parts là b.parts của một kết quả explainScore có ok = true
 * (số của AI Service ở V2.11, hoặc suy ngược khi API chưa có scoreBreakdown; cùng dạng parts).
 */
export const SCORE_AXES = [
  { key: 'profit', label: 'Lợi nhuận' },
  { key: 'demand', label: 'Nhu cầu' },
  { key: 'competition', label: 'Ít cạnh tranh' },
];
const pct = (w) => `${Math.round(w * 100)}%`;
// Trọng số lấy từ WEIGHTS nên dòng ghi chú luôn khớp công thức đang dùng
export const SCORE_RADAR_NOTE = `Điểm từng thành phần trên thang 0–100. Điểm tổng tính theo trọng số: lợi nhuận ${pct(WEIGHTS.profit)}, nhu cầu ${pct(WEIGHTS.demand)}, ít cạnh tranh ${pct(WEIGHTS.competition)}.`;

export default function ScoreRadar({ items, caption }) {
  const series = items.map((it) => ({
    key: it.key, label: it.label, color: it.color,
    values: Object.fromEntries(it.parts.map((x) => [x.key, x.score])),
  }));
  return (
    <figure className="score-radar">
      <RadarChart axes={SCORE_AXES} series={series} caption={caption} max={100}
        valueFormat={(v) => `${formatDecimal(v, 1)}/100`} />
      <figcaption className="muted small">{SCORE_RADAR_NOTE}</figcaption>
    </figure>
  );
}
