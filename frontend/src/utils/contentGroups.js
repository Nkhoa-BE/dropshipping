// Trang Nội dung AI: chia sản phẩm theo giai đoạn nội dung và tab, chỉ dùng #4 + điều kiện bước dùng chung (productSteps.js).
import { STEP_DONE, flowState, readBlocked } from './productSteps.js';

/**
 * Tab của trang; "Sẵn sàng đăng" là tên duy nhất cho sản phẩm có bản dùng để đăng.
 * 4 tab sau "Tất cả" là 4 phần KHÔNG GIAO NHAU của thanh tiến độ: số trên tab = số trên thanh, cộng lại = tổng sản phẩm.
 */
export const CONTENT_TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'none', label: 'Chưa có nội dung', tone: 'gray' },
  { key: 'draft', label: 'Bản nháp', tone: 'amber' },
  { key: 'ready', label: 'Sẵn sàng đăng', tone: 'green' },
  { key: 'locked', label: 'Chưa đủ điều kiện', tone: 'locked' },
];
export const STAGE = Object.fromEntries(CONTENT_TABS.filter((t) => t.key !== 'all').map((t) => [t.key, t]));

/** Giai đoạn nội dung: ready (có readyContentId) → draft (có bản chưa lưu trữ) → none. */
export function contentStage(p) {
  return STEP_DONE.compliance(p) ? 'ready' : STEP_DONE.content(p) ? 'draft' : 'none';
}

/** Nút của một dòng theo giai đoạn: { label, to } — luôn mở Bước 3 (Nội dung) của sản phẩm. */
export function contentAction(p, stage = contentStage(p)) {
  const base = `/products/${p.id}/content`;
  if (stage === 'ready') return { label: 'Xem bản sẵn sàng', to: `${base}?content=${p.readyContentId}` };
  if (stage === 'draft') return { label: 'Tiếp tục chỉnh sửa', to: base };
  return { label: 'Tạo nội dung', to: base };
}

/**
 * Vì sao bước Nội dung còn khóa (bước chưa xong đầu tiên phía trước, theo FLOW): đủ 4 trường hợp, không giao nhau.
 * nolink: chưa gắn nguồn · nocost: có nguồn, chưa chọn giá vốn · banned: thuộc nhóm cấm · unanalyzed: chưa phân tích.
 */
export function lockKind(p, banned) {
  if (!((p.sourceCount || 0) > 0)) return 'nolink';
  if (p.cost == null) return 'nocost';
  return banned ? 'banned' : 'unanalyzed';
}

/**
 * Mỗi sản phẩm → { p, stage, tab, step, locked, lock }: locked = chưa có nội dung và bước Nội dung còn khóa;
 * tab = phần của thanh tiến độ (none | draft | ready | locked). isBanned(p): nhóm cấm (mặc định đọc sessionStorage như flowState).
 * Sản phẩm đã có nội dung (nháp/sẵn sàng) luôn tính theo nội dung, kể cả khi sau đó bỏ nguồn.
 */
export function contentRows(products = [], isBanned = (p) => !!readBlocked(p.id)) {
  const rows = products.map((p) => {
    const stage = contentStage(p);
    const banned = isBanned(p);
    const step = flowState(p, { blocked: banned }).steps.find((s) => s.key === 'content');
    const locked = stage === 'none' && !step.unlocked;
    return { p, stage, step, locked, tab: locked ? 'locked' : stage, lock: locked ? lockKind(p, banned) : null };
  });
  const counts = { all: rows.length, none: 0, draft: 0, ready: 0, locked: 0 };
  rows.forEach((r) => { counts[r.tab] += 1; });
  return { rows, counts };
}

/** 4 phần của thanh tiến độ theo thứ tự hiển thị: [{ key, label, tone, value }], tổng value = counts.all. */
export const progressParts = (counts) => CONTENT_TABS.filter((t) => t.key !== 'all').map((t) => ({ ...t, value: counts[t.key] || 0 }));

/**
 * Khung "việc cần làm" từ các hàng bị khóa (chỉ khung có n > 0) + số sản phẩm thuộc nhóm cấm (một dòng phụ, không làm khung).
 * nolink + nocost + unanalyzed + banned = counts.locked.
 */
export function todoBoxes(rows = []) {
  const n = { nolink: 0, nocost: 0, unanalyzed: 0, banned: 0 };
  rows.forEach((r) => { if (r.lock) n[r.lock] += 1; });
  const boxes = [
    { key: 'nolink', tone: 'red', n: n.nolink, title: 'chưa gắn nguồn hàng', text: 'Gắn nhà cung cấp ở Bước 1 trước khi tạo nội dung.', to: '/products?filter=nolink' },
    { key: 'nocost', tone: 'amber', n: n.nocost, title: 'chưa chọn giá vốn', text: 'Đã có nguồn, cần chọn một giá nguồn làm giá vốn.', to: '/products?filter=nocost' },
    { key: 'unanalyzed', tone: 'neutral', n: n.unanalyzed, title: 'chưa phân tích', text: 'Đã có nguồn và giá vốn, cần chạy Phân tích AI.', to: '/tools/research?tab=pending' },
  ].filter((b) => b.n > 0);
  return { boxes, banned: n.banned };
}

/**
 * Danh sách của một tab, đã lọc theo test (vd tìm theo tên): { active, blocked }.
 * Tất cả: active theo thứ tự quy trình (Chưa có nội dung → Bản nháp → Sẵn sàng đăng, trong nhóm giữ thứ tự #4) + blocked ở cuối.
 * Tab Chưa đủ điều kiện: chỉ blocked; các tab khác: chỉ active.
 */
export function tabRows(rows, tab, test = () => true) {
  const order = { none: 0, draft: 1, ready: 2 };
  const list = rows.filter((r) => (tab === 'all' || r.tab === tab) && test(r.p));
  const active = list.filter((r) => !r.locked).sort((a, b) => order[a.stage] - order[b.stage]);
  return { active, blocked: list.filter((r) => r.locked) };
}
