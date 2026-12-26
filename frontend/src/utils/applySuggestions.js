// Gợi ý sửa tuân thủ (#61, C.4, Contract V2.13) — hàm thuần, test bằng node --test.
// start/end của AI Service tính theo CODE POINT; chuỗi JS đếm theo UTF-16 nên luôn cắt bằng Array.from
// (emoji, chữ ngoài BMP không làm lệch vị trí).

export const FIELD_ORDER = ['title', 'description', 'keywords', 'hashtags'];
const LIST_FIELDS = ['keywords', 'hashtags'];

const keyOf = (field, itemIndex, s) => `${field}|${itemIndex ?? ''}|${s.start}|${s.end}`;

/**
 * Gộp cảnh báo theo (field, itemIndex, suggestion.start, suggestion.end): nhiều cảnh báo cùng một câu → một mục,
 * mỗi câu chỉ thay một lần. Cảnh báo suggestion = null đứng riêng (không có gì để áp).
 * Trả [{ key, field, itemIndex, suggestion, warnings }] theo thứ tự trường, phần tử, vị trí.
 */
export function groupSuggestions(warnings = []) {
  const map = new Map();
  warnings.forEach((w, i) => {
    const s = w.suggestion;
    const key = s ? keyOf(w.field, w.itemIndex, s) : `${w.field}|${w.itemIndex ?? ''}|null|${i}`;
    if (!map.has(key)) map.set(key, { key, field: w.field, itemIndex: w.itemIndex ?? null, suggestion: s || null, warnings: [] });
    map.get(key).warnings.push(w);
  });
  const pos = (g) => (g.suggestion ? g.suggestion.start : g.warnings[0].start ?? 0);
  return [...map.values()].sort((a, b) => (FIELD_ORDER.indexOf(a.field) - FIELD_ORDER.indexOf(b.field))
    || ((a.itemIndex ?? -1) - (b.itemIndex ?? -1)) || (pos(a) - pos(b)));
}

/** Văn bản gốc mà gợi ý trỏ tới: cả trường, hoặc phần tử itemIndex của keywords/hashtags. */
export function sourceText(content, field, itemIndex) {
  const v = content?.[field];
  if (LIST_FIELDS.includes(field)) return Array.isArray(v) ? v[itemIndex] ?? null : null;
  return typeof v === 'string' ? v : null;
}

/** Thay [start, end) (code point) bằng text. Vị trí sai (vượt độ dài, start > end) → null. */
export function replaceRange(str, start, end, text) {
  const cps = Array.from(str);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start > end || end > cps.length) return null;
  return cps.slice(0, start).join('') + text + cps.slice(end).join('');
}

/** Dọn khoảng trắng thừa sau khi xóa câu: nhiều dấu cách → một, bỏ dấu cách quanh xuống dòng và hai đầu. */
export function tidySpaces(str) {
  return str.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').trim();
}

/**
 * Áp các mục gợi ý lên nội dung ĐÃ LƯU (bản mà #61 đã kiểm tra), trả bản mới { title, description, keywords, hashtags }.
 * - Gộp trùng (field, itemIndex, start, end): mỗi câu chỉ thay một lần.
 * - Trong một trường (hoặc phần tử) thay từ vị trí lớn đến nhỏ để vị trí phía trước không lệch.
 * - keywords/hashtags: text "" thì xóa phần tử (không để chuỗi rỗng, #21 từ chối); xóa sau cùng, itemIndex giảm dần.
 * - Trường có câu bị xóa thì dọn khoảng trắng thừa (tidy = false để giữ nguyên từng ký tự như ví dụ C.4).
 * - suggestion null hoặc vị trí không hợp lệ: bỏ qua.
 */
export function applySuggestions(content, groupsOrWarnings = [], { tidy = true } = {}) {
  const items = [];
  const seen = new Set();
  groupsOrWarnings.forEach((g) => {
    const s = g.suggestion;
    if (!s || typeof s.text !== 'string') return;
    const field = g.field;
    const itemIndex = g.itemIndex ?? null;
    if (!FIELD_ORDER.includes(field)) return;
    const key = keyOf(field, itemIndex, s);
    if (seen.has(key)) return;
    seen.add(key);
    items.push({ field, itemIndex, start: s.start, end: s.end, text: s.text });
  });

  const out = {
    title: content?.title ?? '',
    description: content?.description ?? '',
    keywords: [...(content?.keywords || [])],
    hashtags: [...(content?.hashtags || [])],
  };
  const removed = { keywords: new Set(), hashtags: new Set() };
  const deletedIn = new Set();

  // Gom theo "đơn vị văn bản" (trường, phần tử) rồi thay từ vị trí lớn đến nhỏ
  const units = new Map();
  items.forEach((it) => {
    const u = `${it.field}|${it.itemIndex ?? ''}`;
    if (!units.has(u)) units.set(u, []);
    units.get(u).push(it);
  });
  units.forEach((list) => {
    const { field, itemIndex } = list[0];
    const isList = LIST_FIELDS.includes(field);
    if (isList && (!Number.isInteger(itemIndex) || itemIndex < 0 || itemIndex >= out[field].length)) return;
    let str = isList ? out[field][itemIndex] : out[field];
    list.sort((a, b) => b.start - a.start).forEach((it) => {
      const next = replaceRange(str, it.start, it.end, it.text);
      if (next == null) return;
      str = next;
      if (it.text === '') deletedIn.add(`${field}|${itemIndex ?? ''}`);
    });
    if (isList) {
      if (str.trim() === '') removed[field].add(itemIndex);
      else out[field][itemIndex] = tidy && deletedIn.has(`${field}|${itemIndex}`) ? tidySpaces(str) : str;
    } else {
      out[field] = tidy && deletedIn.has(`${field}|`) ? tidySpaces(str) : str;
    }
  });

  LIST_FIELDS.forEach((f) => {
    [...removed[f]].sort((a, b) => b - a).forEach((i) => out[f].splice(i, 1));
  });
  return out;
}

/**
 * Đoạn gốc của một mục để hiển thị, tách thành các phần { text, mark, severity } (mark = đoạn khớp `matched`).
 * Có suggestion: đoạn start..end của suggestion. Không có (null): chỉ đoạn khớp. Vị trí sai → null.
 */
export function originalParts(content, group) {
  const text = sourceText(content, group.field, group.itemIndex);
  if (text == null) return null;
  const cps = Array.from(text);
  const s = group.suggestion;
  const marks = group.warnings
    .filter((w) => Number.isInteger(w.start) && Number.isInteger(w.end) && w.start < w.end && w.end <= cps.length)
    .map((w) => [w.start, w.end, w.severity]);
  let from;
  let to;
  if (s) { from = s.start; to = s.end; } else if (marks.length) { from = Math.min(...marks.map((m) => m[0])); to = Math.max(...marks.map((m) => m[1])); } else return null;
  if (!(Number.isInteger(from) && Number.isInteger(to) && from >= 0 && from <= to && to <= cps.length)) return null;
  const parts = [];
  let pos = from;
  marks.filter((m) => m[0] >= from && m[1] <= to).sort((a, b) => a[0] - b[0]).forEach(([ms, me, sev]) => {
    if (ms < pos) return; // chồng lấn: giữ đoạn đầu
    if (ms > pos) parts.push({ text: cps.slice(pos, ms).join(''), mark: false });
    parts.push({ text: cps.slice(ms, me).join(''), mark: true, severity: sev });
    pos = me;
  });
  if (pos < to) parts.push({ text: cps.slice(pos, to).join(''), mark: false });
  return parts;
}

/** Mức cao nhất của một mục (ERROR trước WARNING). */
export const groupSeverity = (g) => (g.warnings.some((w) => w.severity === 'ERROR') ? 'ERROR' : 'WARNING');
