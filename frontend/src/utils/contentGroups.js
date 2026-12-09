// Trang Nội dung AI: chia sản phẩm theo giai đoạn nội dung và tab, chỉ dùng #4 + điều kiện bước dùng chung (productSteps.js).
import { STEP_DONE, flowState } from './productSteps.js';

/** Tab của trang; "Sẵn sàng đăng" là tên duy nhất cho sản phẩm có bản dùng để đăng. */
export const CONTENT_TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'none', label: 'Chưa có nội dung', tone: 'gray' },
  { key: 'draft', label: 'Bản nháp', tone: 'amber' },
  { key: 'ready', label: 'Sẵn sàng đăng', tone: 'green' },
];
export const STAGE = Object.fromEntries(CONTENT_TABS.filter((t) => t.key !== 'all').map((t) => [t.key, t]));

/** Giai đoạn nội dung: ready (có readyContentId) → draft (có bản chưa lưu trữ) → none. */
export function contentStage(p) {
  return STEP_DONE.compliance(p) ? 'ready' : STEP_DONE.content(p) ? 'draft' : 'none';
}

/** Nút của một dòng theo giai đoạn: { label, to }. */
export function contentAction(p, stage = contentStage(p)) {
  const base = `/products/${p.id}/content`;
  if (stage === 'ready') return { label: 'Xem bản sẵn sàng', to: `${base}?content=${p.readyContentId}` };
  if (stage === 'draft') return { label: 'Hoàn thiện', to: base };
  return { label: 'Tạo nội dung', to: base };
}

/**
 * Mỗi sản phẩm → { p, stage, step, locked }: locked = bước Nội dung còn khóa (chưa xong bước trước),
 * step là bước Nội dung của flowState để NeedStep chỉ ra bước còn thiếu. counts đếm theo tab (kể cả sản phẩm bị khóa).
 */
export function contentRows(products = []) {
  const rows = products.map((p) => {
    const stage = contentStage(p);
    const step = flowState(p).steps.find((s) => s.key === 'content');
    return { p, stage, step, locked: stage === 'none' && !step.unlocked };
  });
  const counts = { all: rows.length, none: 0, draft: 0, ready: 0 };
  rows.forEach((r) => { counts[r.stage] += 1; });
  return { rows, counts };
}

/**
 * Danh sách của một tab, đã lọc theo test (vd tìm theo tên): { active, blocked }.
 * Sản phẩm chưa đủ điều kiện tách riêng (nhóm "Chưa đủ điều kiện" ở cuối tab), không trộn với sản phẩm tạo được nội dung.
 * Thứ tự trong "Tất cả": Chưa có nội dung → Bản nháp → Sẵn sàng đăng (đúng quy trình); trong nhóm giữ thứ tự #4.
 */
export function tabRows(rows, tab, test = () => true) {
  const order = { none: 0, draft: 1, ready: 2 };
  const list = rows.filter((r) => (tab === 'all' || r.stage === tab) && test(r.p));
  const active = list.filter((r) => !r.locked).sort((a, b) => order[a.stage] - order[b.stage]);
  return { active, blocked: list.filter((r) => r.locked) };
}
