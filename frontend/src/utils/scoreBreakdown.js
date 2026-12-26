// Chia nhỏ Điểm tổng của bước Phân tích AI (ResearchTab, Công cụ Phân tích). Công thức của AI Service (Contract C.1):
//   Điểm tổng = (0,10·P + 0,45·D + 0,45·(1 − C)) × 100
//   P Lợi nhuận   = (giá bán − giá vốn) / giá bán, cắt 0–1; chưa có giá vốn (hoặc giá bán ≤ 0) → 0
//   D Nhu cầu     = trung bình d = log(1 + listedNum / số tháng tuổi) của 5 sản phẩm tham chiếu giống nhất
//                   (tuổi = fetchedAt − createrTime của sản phẩm tham chiếu, tối thiểu 1 tháng), chuẩn hóa min-max 0–1
//                   theo bộ tham chiếu (Contract V2.10 C.1; trước V2.10 là trung bình listedNum)
//   C Cạnh tranh  = độ giống trung bình với 5 sản phẩm đó, chuẩn hóa 0–1; competitivenessScore = (1 − C) × 100
//
// Hai nguồn số liệu, chọn bằng explainScore():
// 1. (V2.11) #17, #18 trả scoreBreakdown của AI Service → breakdownFromApi: dùng nguyên score, points, weight, level của API,
//    ba points cộng bằng overallScore. Không còn suy ngược, không cần so giá với lần phân tích.
// 2. scoreBreakdown = null (kết quả chấm trước V2.11, hoặc AI Service tắt RESEARCH_INCLUDE_EXPLANATION) → scoreBreakdown():
//    P tính lại từ giá của sản phẩm, D suy ngược từ overallScore (chỉ đúng khi giá chưa đổi sau lần phân tích).
//    Vì D suy ngược từ công thức tổng nên không phụ thuộc AI Service tính D thế nào; chỉ cần trọng số và cách tính P, C không đổi.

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

// ---------- V2.11: phần chia nhỏ do AI Service trả (scoreBreakdown của #17, #18) ----------
const API_ORDER = ['profit', 'demand', 'competition'];
const API_SUM_TOLERANCE = 0.05; // cùng mức Backend kiểm (C.1): tổng 3 points lệch overallScore quá 0,05 là sai hợp đồng
const finite = (v) => (v === null || v === undefined || v === '' ? NaN : Number(v));

/**
 * Chuyển scoreBreakdown của API sang cùng dạng parts của scoreBreakdown(): { key, weight, value (0–1), score (0–100),
 * points, maxPoints, level }. score hiển thị = score × 100; points, weight lấy nguyên. Mảng không hợp lệ (không đủ 3 phần tử
 * theo thứ tự profit, demand, competition; số sai; points ngoài 0..maxPoints; tổng lệch overallScore > 0,05) hoặc null → null.
 */
export function breakdownFromApi(analysis) {
  const arr = analysis?.scoreBreakdown;
  const overall = finite(analysis?.overallScore);
  if (!Array.isArray(arr) || arr.length !== 3 || !Number.isFinite(overall)) return null;
  const parts = [];
  for (let i = 0; i < 3; i += 1) {
    const x = arr[i];
    if (!x || typeof x !== 'object' || x.component !== API_ORDER[i]) return null;
    const value = finite(x.score);
    const weight = finite(x.weight);
    const points = finite(x.points);
    const maxPoints = finite(x.maxPoints);
    if (![value, weight, points, maxPoints].every(Number.isFinite)) return null;
    if (value < 0 || value > 1 || !(weight > 0) || !(maxPoints > 0) || points < 0 || points > maxPoints + 1e-9) return null;
    parts.push({
      key: x.component, weight, value, score: round(value * 100, 1), points, maxPoints,
      level: typeof x.level === 'string' && x.level.trim() ? x.level.trim() : null,
    });
  }
  const sum = round(parts.reduce((s, x) => s + x.points, 0), 2);
  if (Math.abs(sum - overall) > API_SUM_TOLERANCE + 1e-9) return null;
  return { ok: true, source: 'api', parts, sum, overall, exact: true };
}

/** Chọn nguồn: scoreBreakdown của API hợp lệ thì dùng API, không thì suy ngược như trước V2.11 (giữ nguyên hành vi cũ). */
export function explainScore(product, analysis) {
  return breakdownFromApi(analysis) || { ...scoreBreakdown(product, analysis), source: 'derived' };
}

/** Lệch P (0–1) tối đa coi là "giá không đổi": score của API làm tròn 3 chữ số lẻ. */
const PRICE_TOLERANCE = 0.005;
export const STALE_TEXT = {
  price: 'Giá bán/giá vốn đã đổi sau lần phân tích',
  edited: 'Sản phẩm đã sửa sau lần phân tích (có thể đổi giá bán/giá vốn)',
};

/**
 * Kết quả phân tích (#17/#18) có còn khớp giá hiện tại của sản phẩm (#4/#5) không. Dùng chung cho Công cụ Phân tích (Top 3)
 * và trang chi tiết phân tích. Trả null khi không có dấu hiệu, hoặc { kind, text }:
 * - Có scoreBreakdown (V2.11): so P của phần profit (giá lúc phân tích) với profitOf(price, cost) hiện tại; lệch > 0,005
 *   → 'price'. Đổi tên/mô tả/danh mục không làm đổi P nên không cảnh báo.
 * - Kết quả cũ (không có scoreBreakdown): updatedAt của sản phẩm > analyzedAt → 'edited' (không biết sửa trường nào).
 */
export function priceChangedSince(product, analysis) {
  if (!product || !analysis) return null;
  const api = breakdownFromApi(analysis);
  if (api) {
    const then = api.parts.find((x) => x.key === 'profit').value;
    const { P } = profitOf(product.price, product.cost);
    return Math.abs(P - then) > PRICE_TOLERANCE ? { kind: 'price', text: STALE_TEXT.price } : null;
  }
  if (product.updatedAt && analysis.analyzedAt && String(product.updatedAt) > String(analysis.analyzedAt)) {
    return { kind: 'edited', text: STALE_TEXT.edited };
  }
  return null;
}

/** Câu giải thích (V2.11): mảng chuỗi khác rỗng của API; null, không phải mảng hoặc không còn câu nào → null (ẩn đoạn). */
export function explanationsOf(analysis) {
  const arr = analysis?.explanations;
  if (!Array.isArray(arr)) return null;
  const list = arr.filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim());
  return list.length ? list : null;
}

/** Câu gợi ý của API bắt đầu bằng "Gợi ý:". */
export const isTip = (text) => /^gợi ý\s*:/i.test(text);

/** Mức màu của thanh theo points / maxPoints, ngưỡng 0,33 và 0,66 như level của Contract: low | mid | high. */
export function fillLevel(points, maxPoints) {
  const raw = Number(points) / Number(maxPoints);
  if (!Number.isFinite(raw)) return 'mid';
  const r = round(raw, 3); // score của API có 3 chữ số lẻ; bỏ sai số số thực ngay ngưỡng (vd 0,32999…)
  return r < 0.33 ? 'low' : r < 0.66 ? 'mid' : 'high';
}
