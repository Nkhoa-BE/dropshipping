// Trang Kiểm tra tuân thủ: tình trạng kiểm tra, kết quả lần mới nhất và tab của từng bản nội dung đang xét.
// Một dòng (row) = { content: bản đang xét (#20), check: lần kiểm tra mới nhất (#26) hoặc null }.
import { COMPLIANCE_STATUS, FIELD_LABEL } from './labels.js';
import { formatDateTime, formatInt } from './format.js';

/** Bản nội dung đang xét của một sản phẩm: bản Sẵn sàng (readyContentId), chưa có thì bản mới nhất chưa lưu trữ. */
export function pickContent(p, contents) {
  return contents.find((c) => c.id === p.readyContentId)
    || [...contents].filter((c) => c.status !== 'ARCHIVED')
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || b.id - a.id)[0] || null;
}

/**
 * Tình trạng kiểm tra: UNCHECKED (chưa có lần nào) → STALE (bản có thay đổi sau lần kiểm tra) → CHECKED.
 * STALE so updatedAt của bản với checkedAt. Backend tự cập nhật updatedAt cả khi chỉ đổi trạng thái (đánh dấu Sẵn sàng,
 * lưu trữ, khôi phục), và #25/#26 không lưu nội dung lúc kiểm tra, nên Frontend không phân biệt được "sửa thật" với
 * "chỉ đánh dấu Sẵn sàng": vẫn coi là cần kiểm tra lại, nhưng ghi lý do đúng như vậy (reasonOf).
 */
export function checkState(row) {
  if (!row.check) return 'UNCHECKED';
  return String(row.content.updatedAt) > String(row.check.checkedAt) ? 'STALE' : 'CHECKED';
}

/**
 * Tab hàng đợi của dòng (loại trừ nhau, khớp 4 thẻ số liệu): high (ERROR) | review (WARNING) | pending (chưa kiểm tra
 * hoặc cần kiểm tra lại) | safe. Bản có thay đổi sau lần kiểm tra luôn ở pending, kể cả khi lần trước có cảnh báo.
 */
export function tabOf(row) {
  const st = checkState(row);
  if (st !== 'CHECKED') return 'pending';
  return row.check.status === 'ERROR' ? 'high' : row.check.status === 'WARNING' ? 'review' : 'safe';
}

export const COMPLIANCE_TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'high', label: 'Mức cao', tone: 'red' },
  { key: 'review', label: 'Cần xem lại', tone: 'amber' },
  { key: 'pending', label: 'Chờ kiểm tra', tone: 'purple' },
  { key: 'safe', label: 'Không phát hiện', tone: 'green' },
];

/**
 * 4 thẻ số liệu (cùng số với 4 tab): high + review + pending + safe = total.
 * pending = fresh (chưa kiểm tra) + changed (cần kiểm tra lại); checked = số bản đã kiểm tra (mẫu số của "Không phát hiện").
 */
export function queueStats(rows) {
  const s = { total: rows.length, high: 0, review: 0, pending: 0, safe: 0, fresh: 0, changed: 0, checked: 0 };
  rows.forEach((r) => {
    const st = checkState(r);
    s[tabOf(r)] += 1;
    if (st === 'UNCHECKED') s.fresh += 1;
    else if (st === 'STALE') s.changed += 1;
    else s.checked += 1;
  });
  return s;
}

/** Đếm cho khối tổng quan: tình trạng (3 nhóm, tổng = số bản đang xét) và kết quả lần mới nhất (chỉ bản CHECKED). */
export function summarize(rows) {
  const s = { total: rows.length, UNCHECKED: 0, STALE: 0, CHECKED: 0, ERROR: 0, WARNING: 0, SAFE: 0 };
  rows.forEach((r) => {
    const st = checkState(r);
    s[st] += 1;
    if (st === 'CHECKED') s[r.check.status] += 1;
  });
  return s;
}

/** Số cảnh báo và số cảnh báo mức cao của lần kiểm tra. */
export function warningCounts(check) {
  const w = check?.warningDetails || [];
  return { total: w.length, high: w.filter((x) => x.severity === 'ERROR').length };
}

/** "Bản Sẵn sàng #12" / "Bản Nháp #9". */
export const versionLabel = (content) => `${content.status === 'READY' ? 'Bản Sẵn sàng' : 'Bản Nháp'} #${content.id}`;

/** Câu "vì sao cần xử lý" của một dòng; lý do của STALE ghi trung thực theo trạng thái bản (READY/NHÁP). */
export function reasonOf(row) {
  const st = checkState(row);
  if (st === 'UNCHECKED') return 'Bản này chưa được kiểm tra.';
  const at = `kiểm tra lúc ${formatDateTime(row.check.checkedAt)}`;
  if (st === 'STALE') {
    const prev = COMPLIANCE_STATUS[row.check.status]?.label || row.check.status;
    return row.content.status === 'READY'
      ? `Có thay đổi sau lần kiểm tra (có thể chỉ là đánh dấu Sẵn sàng). Lần trước: ${prev}, ${at}.`
      : `Nội dung đã sửa sau lần kiểm tra. Lần trước: ${prev}, ${at}.`;
  }
  const { total, high } = warningCounts(row.check);
  if (!total) return `Không có cảnh báo, ${at}.`;
  return `${formatInt(total)} cảnh báo${high ? `, ${formatInt(high)} mức cao` : ''}, ${at}.`;
}

/**
 * Thứ tự theo mức rủi ro (nhỏ trước): Mức cao → Cần xem lại → Chờ kiểm tra (cần kiểm tra lại trước chưa kiểm tra) → Không phát hiện;
 * trong Mức cao / Cần xem lại: nhiều cảnh báo mức cao trước rồi nhiều cảnh báo trước.
 */
const RANK = { high: 0, review: 1, pending: 2, safe: 3 };
export function riskOrder(row) {
  const t = tabOf(row);
  const { total, high } = t === 'high' || t === 'review' ? warningCounts(row.check) : { total: 0, high: 0 };
  const sub = t === 'pending' ? (checkState(row) === 'STALE' ? 0 : 1) : -(high * 1000 + total);
  return RANK[t] * 1e6 + sub;
}

/** Dòng rủi ro nhất cho khung chi tiết: đứng đầu theo riskOrder trong các bản Mức cao / Cần xem lại; không có → null. */
export function topRisk(rows) {
  const list = rows.filter((r) => ['high', 'review'].includes(tabOf(r)));
  return list.reduce((best, r) => (!best || riskOrder(r) < riskOrder(best) ? r : best), null);
}

/** Cảnh báo của lần kiểm tra theo thứ tự hiển thị: mức cao trước, giữ thứ tự Backend trong cùng mức. */
export const sortedWarnings = (check) => [...(check?.warningDetails || [])]
  .sort((a, b) => (b.severity === 'ERROR') - (a.severity === 'ERROR'));

/** "Mô tả" / "Từ khóa #2" (itemIndex tính từ 0), như bảng cảnh báo ở Bước 4. */
export const fieldLabel = (w) => `${FIELD_LABEL[w.field] || w.field || 'Nội dung'}${w.itemIndex != null ? ` #${w.itemIndex + 1}` : ''}`;

/**
 * Quy tắc bị vi phạm nhiều nhất trong lần kiểm tra mới nhất của mỗi bản (checks: mảng lần kiểm tra, null bỏ qua).
 * Gộp theo tên hiển thị = message của quy tắc (hai mã quy tắc cùng message là một dòng; không hiển thị mã),
 * không có message thì theo ruleCode; cảnh báo do AI (source LLM) gộp thành "AI phát hiện".
 * Mỗi dòng { key, label, value, high }: high = có cảnh báo mức cao. Sắp nhiều trước, tối đa limit dòng.
 */
export function topRules(checks, limit = 5) {
  const map = {};
  checks.forEach((c) => (c?.warningDetails || []).forEach((w) => {
    const key = w.source === 'LLM' ? 'LLM' : w.message || w.ruleCode || 'KHAC';
    const e = map[key] || (map[key] = { key, value: 0, high: false, label: key === 'LLM' ? 'AI phát hiện' : w.message || 'Quy tắc khác' });
    e.value += 1;
    if (w.severity === 'ERROR') e.high = true;
  }));
  return Object.values(map).sort((a, b) => b.value - a.value).slice(0, limit);
}
