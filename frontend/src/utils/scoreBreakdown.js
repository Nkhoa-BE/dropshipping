// Chia nhỏ Điểm tổng của bước Phân tích AI theo đúng công thức của AI Service
// (dropship-ai/ai-service/src/scoring.py, research_scorer.py):
//   Điểm tổng = (0,10·P + 0,45·D + 0,45·(1 − C)) × 100
//   P Lợi nhuận   = (giá bán − giá vốn) / giá bán, cắt 0–1; chưa có giá vốn (hoặc giá bán ≤ 0) → 0
//   D Nhu cầu     = trung bình d = log(1 + listedNum / số tháng tuổi) của 5 sản phẩm tham chiếu giống nhất
//                   (tuổi = fetchedAt − createrTime của sản phẩm tham chiếu, tối thiểu 1 tháng), chuẩn hóa min-max 0–1
//                   theo bộ tham chiếu (Contract V2.10 C.1; trước V2.10 là trung bình listedNum)
//   C Cạnh tranh  = độ giống trung bình với 5 sản phẩm đó, chuẩn hóa 0–1; competitivenessScore = (1 − C) × 100
// API #18 không trả P và D: P tính lại từ giá của sản phẩm, D suy ngược từ overallScore (chỉ đúng khi giá chưa đổi sau lần phân tích).
// Vì D suy ngược từ công thức tổng nên không phụ thuộc AI Service tính D thế nào; chỉ cần trọng số và cách tính P, C không đổi.

export const WEIGHTS = { profit: 0.10, demand: 0.45, competition: 0.45 };
const D_TOLERANCE = 0.02;   // D suy ra lệch khỏi [0; 1] quá mức này → dữ liệu không còn khớp lần phân tích
const SUM_TOLERANCE = 0.1;  // tổng 3 phần đóng góp (đã làm tròn) lệch Điểm tổng tối đa 0,1 điểm

const clip01 = (x) => Math.min(1, Math.max(0, x));
const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;

/** Biên lợi nhuận (0..1, chưa cắt) và P (đã cắt 0–1), giống scoring.margin + profit_score. */
export function profitOf(price, cost) {
  const pr = Number(price);
  if (cost === null || cost === undefined || !(pr > 0)) return { margin: null, P: 0 };
  const margin = (pr - Number(cost)) / pr;
  return { margin, P: clip01(margin) };
}

/** D suy ngược từ overallScore và competitivenessScore (thang 0–100), chưa cắt. */
export function demandOf(overallScore, competitivenessScore, P) {
  return (Number(overallScore) / 100 - WEIGHTS.profit * P - WEIGHTS.competition * (Number(competitivenessScore) / 100)) / WEIGHTS.demand;
}

/**
 * Kết quả chia nhỏ cho giao diện. ok=false (kèm reason) khi không được hiện phần chia nhỏ:
 * - 'changed': sản phẩm sửa sau lần phân tích (updatedAt > analyzedAt) → giá bán/giá vốn có thể đã khác
 * - 'mismatch': D suy ra ngoài [−0,02; 1,02] hoặc tổng đóng góp lệch Điểm tổng > 0,1
 */
export function scoreBreakdown(product, analysis) {
  if (product?.updatedAt && analysis?.analyzedAt && String(product.updatedAt) > String(analysis.analyzedAt)) {
    return { ok: false, reason: 'changed' };
  }
  const overall = Number(analysis.overallScore);
  const { margin, P } = profitOf(product.price, product.cost);
  const comp = clip01(Number(analysis.competitivenessScore) / 100);
  const rawD = demandOf(overall, analysis.competitivenessScore, P);
  if (!(rawD >= -D_TOLERANCE && rawD <= 1 + D_TOLERANCE)) return { ok: false, reason: 'mismatch', rawD };
  const D = clip01(round(rawD, 4));

  const parts = [
    { key: 'profit', weight: WEIGHTS.profit, value: P, margin },
    { key: 'demand', weight: WEIGHTS.demand, value: D, derived: true },
    { key: 'competition', weight: WEIGHTS.competition, value: comp },
  ].map((x) => ({ ...x, score: round(x.value * 100, 1), points: round(x.weight * x.value * 100, 1) }));
  // Lệch thật (trước làm tròn hiển thị) chỉ đến từ việc cắt D về 0–1 và làm tròn 2 chữ số của API
  const exactSum = parts.reduce((s, x) => s + x.weight * x.value * 100, 0);
  if (Math.abs(exactSum - overall) > SUM_TOLERANCE + 1e-9) return { ok: false, reason: 'mismatch', rawD };
  // Tổng các phần đã làm tròn 1 chữ số để hiện "a + b + c = / ≈ Điểm tổng"
  const sum = round(parts.reduce((s, x) => s + x.points, 0), 2);
  return { ok: true, parts, sum, overall, exact: Math.abs(sum - overall) < 0.005, rawD };
}
