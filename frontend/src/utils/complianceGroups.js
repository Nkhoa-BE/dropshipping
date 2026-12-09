// Trang Kiểm tra tuân thủ: tình trạng kiểm tra, kết quả lần mới nhất và tab của từng bản nội dung đang xét.
// Một dòng (row) = { content: bản đang xét (#20), check: lần kiểm tra mới nhất (#26) hoặc null }.
import { COMPLIANCE_STATUS } from './labels.js';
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

/** Tab của dòng (loại trừ nhau): stale | unchecked | warn (ERROR, WARNING) | safe. */
export function tabOf(row) {
  const st = checkState(row);
  if (st === 'STALE') return 'stale';
  if (st === 'UNCHECKED') return 'unchecked';
  return row.check.status === 'SAFE' ? 'safe' : 'warn';
}

export const COMPLIANCE_TABS = [
  { key: 'stale', label: 'Cần kiểm tra lại' },
  { key: 'unchecked', label: 'Chưa kiểm tra' },
  { key: 'warn', label: 'Có cảnh báo' },
  { key: 'safe', label: 'Không phát hiện' },
];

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

/** Thứ tự trong tab: "Có cảnh báo" để mức cao trước rồi nhiều cảnh báo trước; tab khác giữ thứ tự sẵn có. */
export function riskOrder(row) {
  if (tabOf(row) !== 'warn') return 0;
  const { total, high } = warningCounts(row.check);
  return -(high * 1000 + total);
}
