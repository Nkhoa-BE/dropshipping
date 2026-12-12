// Dữ liệu dùng chung của khu quản trị. Chỉ dùng #37 (người dùng), #40 (quy tắc), #43 (thống kê); không bịa số.
import { adminApi } from '../../api/admin';
import { useAsync } from '../../hooks/useAsync';
import { splitRange } from '../../utils/periods';
import { AI_FEATURE } from '../../utils/labels';

/**
 * Ngưỡng HIỂN THỊ của khối "Cần chú ý": chức năng AI có tỷ lệ thành công dưới mức này được liệt kê để quản trị viên xem lại.
 * Đây chỉ là mốc trình bày của giao diện, không phải quy định của Backend hay cam kết chất lượng (SLA).
 */
export const SUCCESS_RATE_DISPLAY_THRESHOLD = 80;

/** 4 chức năng AI theo đúng thứ tự cố định của #43 (V2.13 thêm COMPLIANCE_SUGGEST ở cuối). */
export const FEATURES = ['PRODUCT_RESEARCH', 'CONTENT_GENERATION', 'COMPLIANCE_CHECK', 'COMPLIANCE_SUGGEST'].map((key) => ({ key, label: AI_FEATURE[key] }));

/** 4 màu phân loại của 4 chức năng AI (biến --ai-* trong styles/admin.css, có giá trị cho sáng/tối); dùng chung Tổng quan và Thống kê AI. */
export const AI_COLOR = { PRODUCT_RESEARCH: 'var(--ai-research)', CONTENT_GENERATION: 'var(--ai-content)', COMPLIANCE_CHECK: 'var(--ai-check)', COMPLIANCE_SUGGEST: 'var(--ai-suggest)' };

/** Màu biểu đồ: xanh = thành công, đỏ = lỗi (không dùng cặp xanh lá/đỏ để người mù màu đỏ-lục vẫn phân biệt). */
export const CALL_SERIES = [
  { key: 'success', label: 'Thành công', color: 'var(--rev)' },
  { key: 'failed', label: 'Lỗi', color: 'var(--loss)' },
];

/** Cộng dồn aiUsage của #43: tổng lượt, thành công, lỗi và tỷ lệ chung (null khi chưa có lượt nào). */
export function sumUsage(aiUsage = []) {
  const total = aiUsage.reduce((s, a) => s + (Number(a.total) || 0), 0);
  const success = aiUsage.reduce((s, a) => s + (Number(a.success) || 0), 0);
  return { total, success, failed: total - success, rate: total ? (success * 100) / total : null };
}

/**
 * Chuỗi theo tuần (hoặc ngày khi khoảng < 14 ngày, tối đa 13 điểm): gọi #43 cho từng khoảng bằng Promise.all.
 * Mỗi điểm: { from, to, days, success, failed, total, <FEATURE>_success, <FEATURE>_failed }.
 */
export function useUsageSeries(range) {
  return useAsync(async () => {
    const { size, buckets } = splitRange(range);
    const res = await Promise.all(buckets.map((b) => adminApi.stats(b)));
    const points = buckets.map((b, i) => {
      const p = { ...b, ...sumUsage(res[i].aiUsage) };
      (res[i].aiUsage || []).forEach((a) => {
        p[`${a.feature}_success`] = Number(a.success) || 0;
        p[`${a.feature}_failed`] = Number(a.failed) || 0;
      });
      return p;
    });
    return { size, points };
  }, [range.from, range.to]);
}

/** Đếm người bán (role USER) mới theo từng khoảng của splitRange, từ createdAt của #37. */
export function sellerSignups(users, range) {
  const { size, buckets } = splitRange(range);
  const sellers = users.filter((u) => u.role !== 'ADMIN');
  const points = buckets.map((b) => ({
    ...b,
    sellers: sellers.filter((u) => { const d = String(u.createdAt).slice(0, 10); return d >= b.from && d <= b.to; }).length,
  }));
  return { size, points, total: points.reduce((s, p) => s + p.sellers, 0) };
}

/** "hôm nay", "hôm qua", "5 ngày trước" từ createdAt (so theo ngày lịch, giờ máy). */
export function daysAgo(createdAt) {
  if (!createdAt) return '';
  const [y, m, d] = String(createdAt).slice(0, 10).split('-').map(Number);
  const now = new Date();
  const diff = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(y, m - 1, d)) / 86400000);
  if (diff <= 0) return 'hôm nay';
  if (diff === 1) return 'hôm qua';
  return `${diff} ngày trước`;
}

/** Tài khoản tạo trong N ngày gần nhất (tính cả hôm nay), từ createdAt của #37. */
export function createdWithin(users, days) {
  const d = new Date();
  d.setDate(d.getDate() - (days - 1));
  const p = (n) => String(n).padStart(2, '0');
  const since = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  return users.filter((u) => String(u.createdAt).slice(0, 10) >= since).length;
}

/** Thời gian phản hồi trung bình: "0,4 giây" (null → "—"). */
export const seconds = (ms) => (ms == null ? '—' : `${(Number(ms) / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} giây`);
