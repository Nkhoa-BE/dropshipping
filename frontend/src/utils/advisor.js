// "Cố vấn tài chính" ở Trang chủ: xếp mỗi sản phẩm vào một nhóm khuyến nghị bằng điểm AI (#4 overallScore)
// và số liệu tài chính theo khoảng ngày đang chọn (#35). Hàm thuần, có test ở advisor.test.js.
// Xét theo thứ tự, trúng nhóm nào trước thì dừng:
//   1. cut       Cắt lỗ sớm: (có doanh thu và lợi nhuận < 0) HOẶC (có chi phí, doanh thu = 0, điểm thấp)
//   2. negotiate Đàm phán lại nguồn hàng: có doanh thu, 0% ≤ biên lợi nhuận < ngưỡng
//   3. content   Tối ưu nội dung: điểm cao, doanh thu = 0
//   4. push      Đẩy mạnh: điểm cao, có doanh thu, biên lợi nhuận ≥ ngưỡng
//   không trúng  none: chưa đủ cơ sở, kèm lý do
// "Đang lỗ" hiểu như cảnh báo LOSS của #36 (có doanh thu và lợi nhuận < 0): sản phẩm chỉ có chi phí luôn có lợi nhuận âm,
// nếu tính là lỗ thì vế "chưa có doanh thu và điểm thấp" của nhóm 1 và cả nhóm 3 không bao giờ xảy ra.
import { formatScore, formatVnd } from './format.js';

/** Ngưỡng biên lợi nhuận thấp (%), trùng app.dashboard.low-margin-threshold của Backend (cảnh báo LOW_MARGIN của #36). */
export const LOW_MARGIN_THRESHOLD = 20;
/** Cần ít nhất chừng này sản phẩm đã phân tích mới chia điểm cao/thấp theo trung vị. */
export const MIN_ANALYZED = 2;
export const GROUP_ORDER = ['cut', 'negotiate', 'content', 'push'];

// 2 chữ số lẻ như Backend: biên 19,99% không bị viết thành "20%, dưới 20%"
const pct2 = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const pctText = (v) => `${v < 0 ? '−' : ''}${pct2.format(Math.abs(v))}%`;
const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Trung vị overallScore của các sản phẩm đã phân tích; dưới MIN_ANALYZED sản phẩm → null (không chia cao/thấp). */
export function medianScore(products) {
  const s = (products || []).map((p) => num(p.overallScore)).filter((v) => v !== null && Number.isFinite(v)).sort((a, b) => a - b);
  if (s.length < MIN_ANALYZED) return null;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Mức điểm so với trung vị: none (chưa phân tích) | unknown (chưa đủ sản phẩm để so) | high (≥ trung vị) | low. */
export function scoreLevel(score, median) {
  if (score === null) return 'none';
  if (median === null) return 'unknown';
  return score >= median ? 'high' : 'low';
}

/**
 * Xếp một sản phẩm. row: { totalRevenue, totalCost, profit, profitMargin (%; null khi chưa có doanh thu), overallScore }.
 * Trả { group, reason } — group thuộc GROUP_ORDER hoặc 'none'.
 */
export function classify(row, median) {
  const rev = num(row.totalRevenue) || 0;
  const cost = num(row.totalCost) || 0;
  const profit = num(row.profit) ?? rev - cost;
  const margin = rev > 0 ? (num(row.profitMargin) ?? (profit / rev) * 100) : null;
  const score = num(row.overallScore);
  const level = scoreLevel(score, median);
  const T = LOW_MARGIN_THRESHOLD;
  const vsMedian = () => (level === 'high'
    ? `điểm AI ${formatScore(score)}, từ trung vị ${formatScore(median)} trở lên`
    : `điểm AI ${formatScore(score)}, dưới trung vị ${formatScore(median)}`);

  if (rev > 0 && profit < 0) {
    return { group: 'cut', reason: `Đang lỗ ${formatVnd(Math.abs(profit))}, biên lợi nhuận ${pctText(margin)}` };
  }
  if (rev === 0 && cost > 0 && level === 'low') {
    return { group: 'cut', reason: `Đã chi ${formatVnd(cost)} nhưng chưa có doanh thu; ${vsMedian()}` };
  }
  if (rev > 0 && margin >= 0 && margin < T) {
    return { group: 'negotiate', reason: `Biên lợi nhuận ${pctText(margin)}, dưới ${T}%` };
  }
  if (level === 'high' && rev === 0) {
    return { group: 'content', reason: `Chưa có doanh thu trong kỳ${cost > 0 ? ` (đã chi ${formatVnd(cost)})` : ''}; ${vsMedian()}` };
  }
  if (level === 'high' && rev > 0 && margin >= T) {
    return { group: 'push', reason: `Biên lợi nhuận ${pctText(margin)}, lãi ${formatVnd(profit)}; ${vsMedian()}` };
  }

  // Chưa đủ cơ sở: nói rõ thiếu gì
  const money = rev > 0 ? `biên lợi nhuận ${pctText(margin)}` : cost > 0 ? `đã chi ${formatVnd(cost)}, chưa có doanh thu` : 'chưa có phát sinh trong kỳ';
  if (level === 'none') return { group: 'none', reason: `Chưa phân tích AI; ${money}` };
  if (level === 'unknown') return { group: 'none', reason: `Cần ít nhất ${MIN_ANALYZED} sản phẩm đã phân tích AI để so điểm cao/thấp; ${money}` };
  if (rev > 0) return { group: 'none', reason: `Vẫn lãi tốt (${money}) nhưng ${vsMedian()}` };
  return { group: 'none', reason: `${capital(money)}; ${vsMedian()}` };
}

const SORTS = {
  cut: (a, b) => a.profit - b.profit, // lỗ nhiều nhất trước
  negotiate: (a, b) => a.margin - b.margin, // biên thấp nhất trước
  content: (a, b) => b.score - a.score, // điểm cao nhất trước
  push: (a, b) => b.profit - a.profit, // lãi nhiều nhất trước
  none: (a, b) => a.name.localeCompare(b.name, 'vi'),
};

/**
 * Ghép #35 (perfItems, theo khoảng ngày) với #4 (products, có overallScore) theo productId rồi xếp nhóm.
 * Sản phẩm có trong #4 mà thiếu ở #35 tính như chưa có phát sinh.
 * Trả { median, analyzedCount, totalProfit, groups: { cut, negotiate, content, push, none } } — mỗi phần tử { productId, name, group, reason, … }.
 * totalProfit = tổng lợi nhuận kỳ của mọi sản phẩm trong #35 (bằng số "Lợi nhuận" của khối Doanh thu).
 */
export function advise(perfItems, products) {
  const median = medianScore(products);
  const analyzedCount = (products || []).filter((p) => num(p.overallScore) !== null).length;
  const perfById = Object.fromEntries((perfItems || []).map((r) => [r.productId, r]));
  const groups = { cut: [], negotiate: [], content: [], push: [], none: [] };
  for (const p of products || []) {
    const f = perfById[p.id] || {};
    const { group, reason } = classify({ ...f, overallScore: p.overallScore }, median);
    const rev = num(f.totalRevenue) || 0;
    const profit = num(f.profit) ?? rev - (num(f.totalCost) || 0);
    groups[group].push({
      productId: p.id, name: p.name ?? f.name ?? '', group, reason,
      profit, margin: rev > 0 ? (num(f.profitMargin) ?? (profit / rev) * 100) : null, score: num(p.overallScore),
    });
  }
  Object.keys(groups).forEach((k) => groups[k].sort(SORTS[k]));
  const totalProfit = (perfItems || []).reduce((sum, r) => sum + (num(r.profit) ?? (num(r.totalRevenue) || 0) - (num(r.totalCost) || 0)), 0);
  return { median, analyzedCount, totalProfit, groups };
}

// ---------- Hành động cụ thể cho từng sản phẩm (giá, giá vốn từ #4; nguồn hàng từ #13 chỉ cho nhóm Đàm phán) ----------

/** Giá vốn mục tiêu để biên đạt ngưỡng: giá bán × (1 − 20%), làm tròn xuống đồng (≤ để chắc chắn đạt). Thiếu giá → null. */
export function targetCost(price, threshold = LOW_MARGIN_THRESHOLD) {
  const p = num(price);
  return p > 0 ? Math.floor((p * (100 - threshold)) / 100) : null;
}

/** Lãi mỗi đơn = giá bán − giá vốn; thiếu một trong hai → null. */
export function unitProfit(price, cost) {
  const p = num(price);
  const c = num(cost);
  return p === null || c === null ? null : p - c;
}

/** Số đơn cần bán thêm để bù khoản lỗ, làm tròn lên. Giá bán ≤ giá vốn, thiếu dữ liệu hoặc không lỗ → null. */
export function breakEvenUnits(loss, price, cost) {
  const l = num(loss);
  const u = unitProfit(price, cost);
  if (!(l > 0) || !(u > 0)) return null;
  return Math.ceil(l / u - 1e-9); // bỏ sai số số thực khi chia hết
}

/** % đóng góp vào lợi nhuận kỳ; tổng lợi nhuận ≤ 0 hoặc thiếu dữ liệu → null. Có thể > 100% khi sản phẩm khác đang lỗ. */
export function profitShare(profit, totalProfit) {
  const p = num(profit);
  const t = num(totalProfit);
  return p === null || t === null || !(t > 0) ? null : (p / t) * 100;
}

/** Nguồn giá thấp nhất trong #13 ([{ sourcePrice, supplier: { name, active } }]); không có giá hợp lệ → null. */
export function cheapestSource(sources) {
  const list = (sources || []).filter((s) => num(s.sourcePrice) > 0);
  if (!list.length) return null;
  const best = list.reduce((a, b) => (num(b.sourcePrice) < num(a.sourcePrice) ? b : a));
  return { price: num(best.sourcePrice), name: best.supplier?.name || '', inactive: best.supplier?.active === false };
}

/** Trạng thái nội dung từ #4: ready (có bản sẵn sàng) | draft (bản mới nhất là nháp) | none (chưa có hoặc chỉ còn bản lưu trữ). */
export function contentState(product) {
  if (product?.readyContentId != null) return 'ready';
  return product?.latestContentStatus === 'DRAFT' ? 'draft' : 'none';
}

const pctShare = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

/**
 * Hành động cho một sản phẩm đã xếp nhóm (phần tử của advise().groups).
 * product: dòng #4 (price, cost, readyContentId, latestContentStatus); ctx: { totalProfit, sources (#13 của sản phẩm này, nếu đã tải) }.
 * Trả { lines: string[], button: { label, tab, edit }, urgency } — con số nào thiếu dữ liệu thì không có dòng đó;
 * urgency để sắp xếp trong nhóm (lớn trước).
 */
export function actionFor(item, product, ctx = {}) {
  const price = num(product?.price);
  const cost = num(product?.cost);
  const lines = [];
  const finance = { label: 'Xem tài chính', tab: 'finance' };
  const sourcesBtn = { label: 'Mở bước Nguồn hàng', tab: 'sources' };

  if (item.group === 'cut') {
    const loss = Math.max(0, -(num(item.profit) || 0));
    if (cost === null || price === null) {
      lines.push('Chưa có giá vốn để tính số đơn hòa vốn');
      return { lines, button: sourcesBtn, urgency: loss };
    }
    if (price <= cost) {
      lines.push(price < cost ? `Mỗi đơn bán ra lỗ thêm ${formatVnd(cost - price)} — sửa giá bán trước`
        : 'Giá bán bằng giá vốn, bán thêm không bù được khoản lỗ — sửa giá bán trước');
      return { lines, button: { label: 'Sửa giá', tab: 'finance', edit: true }, urgency: loss };
    }
    const n = breakEvenUnits(loss, price, cost);
    if (n !== null) lines.push(`Cần bán thêm ${n} đơn để hòa vốn (lãi ${formatVnd(price - cost)}/đơn)`);
    return { lines, button: finance, urgency: loss };
  }

  if (item.group === 'negotiate') {
    const target = targetCost(price);
    let button = sourcesBtn;
    let urgency = -Infinity;
    if (cost === null || target === null) {
      lines.push('Chưa có giá vốn để tính giá vốn mục tiêu');
    } else if (cost > target) {
      urgency = cost - target;
      lines.push(`Giá vốn cần giảm từ ${formatVnd(cost)} xuống ≤ ${formatVnd(target)} (−${formatVnd(cost - target)}/đơn)`);
    } else {
      lines.push(`Giá vốn ${formatVnd(cost)} đã đạt mục tiêu ≤ ${formatVnd(target)}; biên thấp do các khoản chi phí khác trong kỳ`);
      button = finance;
    }
    const best = cheapestSource(ctx.sources);
    if (best && cost !== null && best.price < cost) {
      const who = best.name ? ` (${best.name}${best.inactive ? ', đã ngừng hợp tác' : ''})` : '';
      lines.push(`Nguồn rẻ nhất bạn đã thêm: ${formatVnd(best.price)}${who}, áp dụng sẽ lãi thêm ${formatVnd(cost - best.price)}/đơn`);
      button = sourcesBtn;
    }
    return { lines, button, urgency };
  }

  if (item.group === 'content') {
    const state = contentState(product);
    const urgency = num(item.score) ?? -Infinity;
    if (state === 'none') return { lines: ['Chưa có nội dung đăng bán'], button: { label: 'Tạo nội dung bằng AI', tab: 'content' }, urgency };
    if (state === 'draft') return { lines: ['Có bản nháp chưa sẵn sàng đăng bán'], button: { label: 'Kiểm tra tuân thủ', tab: 'compliance' }, urgency };
    return { lines: ['Nội dung đã sẵn sàng mà chưa có doanh thu: thử viết lại nội dung'], button: { label: 'Mở bước Nội dung', tab: 'content' }, urgency };
  }

  if (item.group === 'push') {
    const unit = unitProfit(price, cost);
    const share = profitShare(item.profit, ctx.totalProfit);
    const parts = [];
    if (unit !== null && unit > 0) parts.push(`Lãi ${formatVnd(unit)}/đơn`);
    if (share !== null) parts.push(`đóng góp ${pctShare.format(share)}% lợi nhuận của bạn trong kỳ${share > 100 ? ' (các sản phẩm khác đang lỗ)' : ''}`);
    if (parts.length) lines.push(capital(parts.join(', ')));
    return { lines, button: finance, urgency: share ?? -Infinity };
  }

  return { lines, button: { label: 'Mở sản phẩm', tab: null }, urgency: 0 };
}

/**
 * Gắn hành động cho mọi sản phẩm và sắp xếp lại theo mức cấp bách: Cắt lỗ theo số tiền lỗ, Đàm phán theo số tiền giá vốn
 * cần giảm, Tối ưu nội dung theo điểm AI, Đẩy mạnh theo % đóng góp (bằng nhau thì giữ thứ tự cũ của advise).
 * sourcesById: { productId: #13 } chỉ có cho sản phẩm nhóm Đàm phán đã tải.
 */
export function planActions(result, products, sourcesById = {}) {
  const byId = Object.fromEntries((products || []).map((p) => [p.id, p]));
  const groups = {};
  for (const [k, items] of Object.entries(result.groups)) {
    const withAction = items.map((it, i) => ({
      ...it, order: i, action: actionFor(it, byId[it.productId], { totalProfit: result.totalProfit, sources: sourcesById[it.productId] }),
    }));
    if (k !== 'none') withAction.sort((a, b) => (b.action.urgency - a.action.urgency) || (a.order - b.order));
    groups[k] = withAction;
  }
  return { ...result, groups };
}
