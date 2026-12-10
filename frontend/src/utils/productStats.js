// 4 thẻ chỉ số của trang "Sản phẩm của tôi" (hàm thuần, test bằng node --test).
// Đầu vào luôn là TOÀN BỘ sản phẩm của người bán (#4 đã tải sẵn), KHÔNG phải danh sách đang lọc:
// số liệu không đổi theo bộ lọc / tìm kiếm / trang đang xem. Không gọi thêm API.

const isNum = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));

/**
 * { total, noCost, ready, analyzed, avgScore, withCost, avgMargin }
 * - ready: số sản phẩm có readyContentId (giống bộ lọc ?filter=ready và menu tài khoản).
 * - avgScore: trung bình overallScore của sản phẩm đã phân tích; chưa có → null.
 * - avgMargin: trung bình cộng (không gia quyền) của (giá bán − giá vốn) / giá bán × 100, chỉ trên sản phẩm có giá vốn
 *   và giá bán > 0; chưa có → null. Đơn vị %, có thể âm.
 */
export function productStats(list) {
  const all = list || [];
  const scored = all.filter((p) => isNum(p.overallScore));
  const costed = all.filter((p) => isNum(p.cost) && Number(p.price) > 0);
  const mean = (xs) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : null);
  return {
    total: all.length,
    noCost: all.filter((p) => !isNum(p.cost)).length,
    ready: all.filter((p) => p.readyContentId != null).length,
    analyzed: scored.length,
    avgScore: mean(scored.map((p) => Number(p.overallScore))),
    withCost: costed.length,
    avgMargin: mean(costed.map((p) => ((Number(p.price) - Number(p.cost)) / Number(p.price)) * 100)),
  };
}
