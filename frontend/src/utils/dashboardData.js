// Dữ liệu dẫn xuất cho Trang chủ người bán, chỉ từ dữ liệu đã tải (#34 theo nhóm ngày, #35, #4): không gọi API.
import { readBlocked, stepProgress } from './productSteps.js';

export const UNCATEGORIZED = 'Chưa phân loại';
export const OTHER = 'Khác';

/**
 * Chuỗi giá trị cho sparkline của 4 thẻ từ chính mảng điểm biểu đồ doanh thu (#34 theo tuần/ngày).
 * margin: lợi nhuận / doanh thu (%) từng điểm; điểm không có doanh thu → null (khoảng trống, không vẽ 0 giả).
 */
export function sparkSeries(points) {
  const list = points || [];
  return {
    revenue: list.map((p) => Number(p.revenue) || 0),
    cost: list.map((p) => Number(p.cost) || 0),
    profit: list.map((p) => Number(p.profit) || 0),
    margin: list.map((p) => (Number(p.revenue) > 0 ? (Number(p.profit) / Number(p.revenue)) * 100 : null)),
  };
}

/**
 * Doanh thu theo danh mục: cộng totalRevenue (#35) theo category của sản phẩm (#4).
 * Không có danh mục → "Chưa phân loại". Tối đa `limit` phần lớn nhất, còn lại gộp "Khác".
 * Trả { total, slices: [{ key, label, value, share (0–1), muted }] }; muted = phần xám (Khác, Chưa phân loại).
 */
export function revenueByCategory(perfItems, products, limit = 4) {
  const catOf = Object.fromEntries((products || []).map((p) => [p.id, (p.category || '').trim() || UNCATEGORIZED]));
  const sums = new Map();
  (perfItems || []).forEach((r) => {
    const v = Number(r.totalRevenue) || 0;
    if (v <= 0) return;
    const c = catOf[r.productId] || UNCATEGORIZED;
    sums.set(c, (sums.get(c) || 0) + v);
  });
  const total = [...sums.values()].reduce((s, v) => s + v, 0);
  if (!total) return { total: 0, slices: [] };
  const sorted = [...sums.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'vi'));
  const head = sorted.slice(0, limit);
  const rest = sorted.slice(head.length).reduce((s, [, v]) => s + v, 0);
  const slices = head.map(([label, value]) => ({ key: label, label, value, share: value / total, muted: label === UNCATEGORIZED }));
  if (rest > 0) slices.push({ key: OTHER, label: OTHER, value: rest, share: rest / total, muted: true });
  return { total, slices };
}

/** Top sản phẩm theo lợi nhuận trong kỳ (#35): chỉ lợi nhuận > 0; ratio = so với sản phẩm đứng đầu (0–1). */
export function topProfit(perfItems, n = 5) {
  const list = (perfItems || []).filter((r) => Number(r.profit) > 0)
    .sort((a, b) => Number(b.profit) - Number(a.profit)).slice(0, n);
  const top = list.length ? Number(list[0].profit) : 1;
  return list.map((r) => ({ ...r, ratio: Number(r.profit) / top }));
}

/**
 * Việc cần làm: sản phẩm chưa xong 4 bước (#4), gần xong nhất trước, bằng nhau thì cập nhật gần nhất trước.
 * Bỏ sản phẩm thuộc nhóm cấm (không thể đi tiếp). Trả { items: [{ p, progress }], total }.
 */
export function todoList(products, n = 5, blocked = readBlocked) {
  const all = (products || []).filter((p) => !blocked(p.id))
    .map((p) => ({ p, progress: stepProgress(p) }))
    .filter((x) => x.progress.next)
    .sort((a, b) => b.progress.done - a.progress.done || String(b.p.updatedAt || '').localeCompare(String(a.p.updatedAt || '')) || b.p.id - a.p.id);
  return { items: all.slice(0, n), total: all.length };
}

/** Kỳ không có phát sinh: không doanh thu và không chi phí (#34) → thay hàng thẻ + biểu đồ bằng khối hướng dẫn. */
export const isQuietPeriod = (o) => !!o && !Number(o.totalRevenue) && !Number(o.totalCost);
