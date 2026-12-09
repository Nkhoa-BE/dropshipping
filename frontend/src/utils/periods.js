// Tính toán khoảng ngày cho Trang chủ: kỳ liền trước, chia khoảng thành các điểm biểu đồ, % thay đổi.
// Mọi phép tính ngày theo UTC trên chuỗi yyyy-MM-dd để không lệch ngày do múi giờ.

import { formatDecimal, formatVnd } from './format.js';

const DAY = 86400000;
const toUtc = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const iso = (t) => new Date(t).toISOString().slice(0, 10);

/** Số ngày của khoảng, tính cả hai đầu. */
export function dayCount({ from, to }) {
  return Math.round((toUtc(to) - toUtc(from)) / DAY) + 1;
}

/** Kỳ liền trước cùng độ dài: [from − n, from − 1]. */
export function previousRange({ from, to }) {
  const days = dayCount({ from, to });
  const prevTo = toUtc(from) - DAY;
  return { from: iso(prevTo - (days - 1) * DAY), to: iso(prevTo) };
}

/**
 * Chia khoảng thành các nhóm ngày liên tiếp để vẽ biểu đồ (mỗi nhóm = 1 lần gọi #34).
 * - Dưới 14 ngày: theo ngày, tối đa 7 điểm (8–13 ngày thì mỗi điểm 2 ngày, vẫn phủ hết khoảng).
 * - Từ 14 ngày: theo tuần (7 ngày); khoảng tùy chọn dài hơn 91 ngày thì giãn mỗi điểm để tối đa 13 điểm.
 * Chia lùi từ `to` để điểm mới nhất luôn đủ ngày; nhóm thiếu ngày (nếu có) nằm ở đầu.
 */
export function splitRange(range) {
  const days = dayCount(range);
  const size = days < 14 ? Math.ceil(days / 7) : Math.max(7, Math.ceil(days / 13));
  const start = toUtc(range.from);
  const buckets = [];
  for (let end = toUtc(range.to); end >= start; end -= size * DAY) {
    const s = Math.max(start, end - (size - 1) * DAY);
    buckets.unshift({ from: iso(s), to: iso(end), days: Math.round((end - s) / DAY) + 1 });
  }
  return { size, buckets };
}

/** Chú thích đơn vị của trục thời gian theo cỡ nhóm. */
export function bucketLabel(size) {
  if (size === 1) return 'theo ngày';
  if (size === 7) return 'theo tuần';
  return `theo từng ${size} ngày`;
}

const pct1 = { format: (v) => formatDecimal(v, 1) };
const PCT_CAP = 999;

/**
 * % thay đổi so với kỳ trước.
 * - prev chưa tải được (null/undefined) → null: không hiện gì, tránh báo sai.
 * - prev = 0 → "Kỳ trước chưa có dữ liệu" (không chia cho 0).
 * - |%| > 999 → "> 999%" để không hiện số vô nghĩa kiểu 4800,0%.
 * - prev < 0 (vd kỳ trước lỗ) → % không có nghĩa: hiện chênh lệch tuyệt đối bằng ₫ ("+1.200.000 ₫"), money: true.
 * higherIsBetter=false cho Chi phí (tăng là xấu).
 */
export function changeOf(cur, prev, higherIsBetter = true) {
  if (prev === null || prev === undefined) return null;
  const c = Number(cur) || 0;
  const p = Number(prev) || 0;
  if (!p) return { dir: 0, tone: 'neutral', text: 'Kỳ trước chưa có dữ liệu', noBase: true };
  if (p < 0) {
    const d = c - p;
    if (Math.abs(d) < 0.5) return { dir: 0, tone: 'neutral', text: '0 ₫', sr: 'Không đổi', money: true };
    const up = d > 0;
    const text = `${up ? '+' : '−'}${formatVnd(Math.abs(d))}`;
    return { dir: up ? 1 : -1, tone: up === higherIsBetter ? 'good' : 'bad', text, sr: `${up ? 'Tăng' : 'Giảm'} ${formatVnd(Math.abs(d))}`, money: true };
  }
  const pct = ((c - p) / Math.abs(p)) * 100;
  if (Math.abs(pct) < 0.05) return { dir: 0, tone: 'neutral', text: '0,0%', sr: 'Không đổi' };
  const up = pct > 0;
  const text = Math.abs(pct) > PCT_CAP ? `> ${PCT_CAP}%` : `${pct1.format(Math.abs(pct))}%`;
  return { dir: up ? 1 : -1, tone: up === higherIsBetter ? 'good' : 'bad', text, sr: `${up ? 'Tăng' : 'Giảm'} ${text}` };
}

/** Chênh lệch biên lợi nhuận tính bằng điểm % (không chia), cùng quy tắc hiển thị với changeOf. */
export function marginChangeOf(cur, prev, prevLoaded) {
  if (!prevLoaded) return null;
  if (prev === null || prev === undefined) return { dir: 0, tone: 'neutral', text: 'Kỳ trước chưa có dữ liệu', noBase: true };
  const d = Number(cur) - Number(prev);
  if (Math.abs(d) < 0.05) return { dir: 0, tone: 'neutral', text: '0,0 điểm %', sr: 'Không đổi' };
  const up = d > 0;
  const text = Math.abs(d) > PCT_CAP ? `> ${PCT_CAP} điểm %` : `${pct1.format(Math.abs(d))} điểm %`;
  return { dir: up ? 1 : -1, tone: up ? 'good' : 'bad', text, sr: `${up ? 'Tăng' : 'Giảm'} ${text}` };
}

/** Rút gọn tiền cho nhãn trục: 1,2 tỷ · 3,5 tr · 500k. */
const short = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
export function shortVnd(v) {
  const a = Math.abs(v);
  if (a >= 1e9) return `${short.format(v / 1e9)} tỷ`;
  if (a >= 1e6) return `${short.format(v / 1e6)} tr`;
  if (a >= 1e3) return `${short.format(v / 1e3)}k`;
  return short.format(v);
}

/** dd/MM từ yyyy-MM-dd. */
export const dayMonth = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
