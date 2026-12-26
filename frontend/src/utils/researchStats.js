// Số liệu của Công cụ AI → Phân tích sản phẩm (hàm thuần, test bằng node --test). Chỉ dùng #4 (đã tải sẵn);
// 3 thanh của Top 3 lấy từ #18 của Top 3 (đã gọi sẵn) qua explainScore — không gọi thêm API.
import { explainScore, fillLevel } from './scoreBreakdown.js';

const score = (p) => Number(p.overallScore);

/**
 * rows: [{ p, group: 'done' | 'pending' | 'blocked' }] → { analyzed, total, avg (null khi chưa có), best (row | null), pending }.
 * best: điểm cao nhất, bằng điểm thì hạng nhỏ hơn rồi id nhỏ hơn.
 */
export function researchStats(rows) {
  const all = rows || [];
  const done = all.filter((r) => r.group === 'done');
  const best = [...done].sort((a, b) => score(b.p) - score(a.p) || (a.p.rank ?? 1e9) - (b.p.rank ?? 1e9) || a.p.id - b.p.id)[0] || null;
  return {
    analyzed: done.length,
    total: all.length,
    avg: done.length ? done.reduce((s, r) => s + score(r.p), 0) / done.length : null,
    best,
    pending: all.filter((r) => r.group === 'pending').length,
  };
}

/** 5 khoảng 20 điểm: 0–<20 … 60–<80, 80–100 (100 vào khoảng cuối). Điểm ngoài 0–100 bị cắt về biên. */
export const SCORE_BINS = [[0, 20], [20, 40], [40, 60], [60, 80], [80, 100]];
export function scoreBins(scores) {
  const counts = SCORE_BINS.map(() => 0);
  (scores || []).forEach((v) => {
    if (v === null || v === undefined || v === '') return;
    const n = Number(v);
    if (!Number.isFinite(n)) return;
    counts[Math.min(4, Math.max(0, Math.floor(n / 20)))] += 1;
  });
  return SCORE_BINS.map(([lo, hi], i) => ({ key: String(lo), label: i === 4 ? `${lo}–${hi}` : `${lo}–<${hi}`, value: counts[i] }));
}

/** Thứ tự và nhãn 3 thanh của thẻ Top 3. */
export const TOP_PARTS = [
  { key: 'demand', label: 'Nhu cầu' },
  { key: 'profit', label: 'Lợi nhuận' },
  { key: 'competition', label: 'Ít cạnh tranh' },
];

/**
 * 3 thanh của một sản phẩm Top 3 từ #18: [{ key, label, score (0–100), level ('low'|'mid'|'high'|null) }] hoặc null khi
 * không tách được điểm. level như trang chi tiết: số API → fillLevel(points, maxPoints); suy ngược → null (một màu).
 */
export function topParts(product, analysis) {
  if (!product || !analysis) return null;
  const b = explainScore(product, analysis);
  if (!b.ok) return null;
  const api = b.source === 'api';
  return TOP_PARTS.map(({ key, label }) => {
    const x = b.parts.find((y) => y.key === key);
    return { key, label, score: x.score, level: api ? fillLevel(x.points, x.maxPoints) : null };
  });
}
