// NƠI DUY NHẤT định nghĩa các bước chuẩn bị sản phẩm và điều kiện "xong".
// Dùng chung cho: trang chi tiết (thanh bước, khóa bước), thẻ/ bảng danh sách, bộ lọc ?filter=, Trang chủ, trang Công cụ AI.
// Điều kiện chỉ dựa trên dữ liệu API thật: #4/#5 (sản phẩm) và #20 (danh sách nội dung, khi có).
// Khóa bước chỉ ở giao diện: Backend KHÔNG bắt buộc thứ tự (vd phân tích không cần giá vốn).

/**
 * V2.5 dòng 12: lần phân tích gần nhất bị chặn vì sản phẩm thuộc nhóm cấm (#17 trả 422 PRODUCT_PROHIBITED).
 * Backend đã xóa kết quả cũ (#18 trả 404) nên Frontend nhớ câu báo trong phiên (sessionStorage); phân tích thành công thì xóa.
 */
const blockKey = (id) => `da.researchBlocked.${id}`;
export const readBlocked = (id) => { try { return sessionStorage.getItem(blockKey(id)); } catch { return null; } };
export const writeBlocked = (id, msg) => {
  try { if (msg) sessionStorage.setItem(blockKey(id), msg); else sessionStorage.removeItem(blockKey(id)); } catch { /* bỏ qua */ }
};

export const PROHIBITED_TEXT = 'Sản phẩm thuộc nhóm cấm, không thể tiếp tục quy trình';

/**
 * Có nội dung chưa lưu trữ. Có #20 (trang chi tiết) thì xét đúng từng bản; chỉ có #4 thì suy từ
 * readyContentId (bản READY luôn chưa lưu trữ) và latestContentStatus của bản mới nhất.
 * Giới hạn đã biết: bản mới nhất bị lưu trữ nhưng còn bản nháp cũ hơn → #4 báo "chưa có", #20 báo "có".
 */
const hasActiveContent = (p, contents) => (contents
  ? contents.some((c) => c.status !== 'ARCHIVED')
  : p.readyContentId != null || (!!p.latestContentStatus && p.latestContentStatus !== 'ARCHIVED'));

/** Điều kiện "xong" của từng bước (ctx: { contents?: #20, blocked?: bool }). */
export const STEP_DONE = {
  sources: (p) => (p.sourceCount || 0) > 0 && p.cost != null,
  research: (p, ctx = {}) => p.overallScore != null && !isBlocked(p, ctx),
  content: (p, ctx = {}) => hasActiveContent(p, ctx.contents),
  compliance: (p) => p.readyContentId != null,
};
function isBlocked(p, ctx) { return ctx.blocked ?? !!readBlocked(p.id); }

/**
 * 5 bước theo thứ tự. key = đoạn cuối URL hiện có (/products/:id/<key>), giữ nguyên để không gãy liên kết.
 * checks: điều kiện hoàn thành hiển thị dạng ✓/○ ở trang chi tiết; bước xong khi mọi điều kiện đạt.
 * Bước Tài chính không có điều kiện và không bao giờ bị khóa.
 */
export const FLOW = [
  {
    key: 'sources', label: 'Nguồn hàng', title: 'Nguồn hàng & giá vốn',
    purpose: 'Gắn nhà cung cấp và chọn một giá nguồn làm giá vốn, để các bước sau tính được lợi nhuận.',
    checks: (p) => [
      { text: 'Có ít nhất 1 nguồn hàng', ok: (p.sourceCount || 0) > 0, miss: 'chưa gắn nguồn hàng' },
      { text: 'Đã chọn giá vốn', ok: p.cost != null, miss: 'chưa chọn giá vốn' },
    ],
  },
  {
    key: 'research', label: 'Phân tích AI', title: 'Phân tích AI',
    purpose: 'AI chấm điểm mức cạnh tranh và xếp hạng sản phẩm trong các sản phẩm của bạn.',
    checks: (p, ctx) => [
      isBlocked(p, ctx)
        ? { text: PROHIBITED_TEXT, ok: false, miss: 'sản phẩm thuộc nhóm cấm', danger: true }
        : { text: 'Có kết quả phân tích AI', ok: STEP_DONE.research(p, ctx), miss: 'chưa phân tích AI' },
    ],
  },
  {
    key: 'content', label: 'Nội dung', title: 'Nội dung đăng bán',
    purpose: 'Tạo tiêu đề, mô tả, từ khóa và hashtag bằng AI, rồi chỉnh sửa cho đúng ý bạn.',
    checks: (p, ctx) => [
      { text: 'Có ít nhất 1 nội dung chưa lưu trữ', ok: STEP_DONE.content(p, ctx), miss: 'chưa có nội dung (chưa lưu trữ)' },
    ],
  },
  {
    key: 'compliance', label: 'Tuân thủ & sẵn sàng', title: 'Tuân thủ & sẵn sàng',
    purpose: 'Chọn một nội dung, kiểm tra tuân thủ, xem cảnh báo rồi đánh dấu bản dùng để đăng.',
    checks: (p) => [
      { text: 'Có nội dung được đánh dấu sẵn sàng', ok: STEP_DONE.compliance(p), miss: 'chưa có nội dung được đánh dấu sẵn sàng' },
    ],
  },
  {
    key: 'finance', label: 'Tài chính', title: 'Tài chính', open: true,
    purpose: 'Ghi chi phí, doanh thu và theo dõi hiệu quả. Bước cuối, mở bất cứ lúc nào.',
    checks: () => [],
  },
];

/**
 * Trạng thái từng bước của sản phẩm p (ctx: { contents?: #20, blocked?: bool }).
 * - done: mọi điều kiện đạt (bước Tài chính không có "xong").
 * - unlocked: mọi bước trước đã xong (hoặc bước luôn mở); blockedBy: bước chưa xong đầu tiên phía trước.
 * - lockReason: câu nói thiếu gì.
 * firstOpen: bước đầu tiên chưa xong (nơi mở /products/:id hoặc nơi chuyển về khi vào bước bị khóa).
 */
export function flowState(p, ctx = {}) {
  const steps = FLOW.map((s, i) => {
    const checks = s.checks(p, ctx);
    return { ...s, no: i + 1, checks, done: !s.open && checks.every((c) => c.ok) };
  });
  let blocker = null;
  steps.forEach((s) => {
    s.unlocked = s.open || !blocker;
    if (!s.unlocked) {
      const miss = blocker.checks.find((c) => !c.ok);
      s.blockedBy = blocker;
      s.lockReason = blocker.checks.some((c) => c.danger)
        ? `${PROHIBITED_TEXT}.`
        : `Cần xong Bước ${blocker.no} – ${blocker.label} trước (${miss.miss}).`;
    }
    if (!s.open && !s.done && !blocker) blocker = s;
  });
  const firstOpen = steps.find((s) => !s.open && !s.done) || steps[steps.length - 1];
  return { steps, firstOpen };
}

/**
 * 4 bước bắt buộc cho thẻ sản phẩm (ProgressSteps compact), cùng điều kiện với trang chi tiết.
 * no: số thứ tự như thanh bước của trang chi tiết (Bước 1…4); tiến độ đếm trên 4 bước này (Tài chính luôn mở, không tính).
 */
export function productSteps(p) {
  return flowState(p).steps.filter((s) => !s.open).map((s) => ({ key: s.key, label: s.label, done: s.done, no: s.no }));
}

/**
 * Tiến độ chuẩn bị của thẻ: { done, total, next } — next là bước chưa xong đầu tiên (đúng bước trang chi tiết mở),
 * null khi đã xong cả 4 bước. Một mẫu số duy nhất (4) cho cả số đếm lẫn dòng "Tiếp: Bước n – …".
 */
export function stepProgress(p) {
  const steps = productSteps(p);
  return { done: steps.filter((s) => s.done).length, total: steps.length, next: steps.find((s) => !s.done) || null };
}

const NEXT_LABEL = { sources: 'Chọn nguồn hàng', research: 'Phân tích', content: 'Tạo nội dung', compliance: 'Kiểm tra tuân thủ' };

/**
 * Nút chính của thẻ sản phẩm theo bước tiếp theo: { label, to }.
 * Thuộc nhóm cấm → "Xem phân tích"; đã xong 4 bước → "Xem chi tiết" (trang chi tiết tự mở bước Tài chính).
 */
export function nextAction(p) {
  const base = `/products/${p.id}`;
  const { next } = stepProgress(p);
  if (!next) return { label: 'Xem chi tiết', to: base };
  if (next.key === 'research' && readBlocked(p.id)) return { label: 'Xem phân tích', to: `${base}/research` };
  return { label: NEXT_LABEL[next.key], to: `${base}/${next.key}` };
}

/**
 * Bộ lọc ?filter= của trang Sản phẩm (Trang chủ: "Xem tất cả" của Việc cần làm dùng ?filter=notready).
 * Mỗi bộ lọc xét riêng một điều kiện (không theo khóa bước), nên một sản phẩm có thể thuộc nhiều dòng.
 */
export const STATUS_FILTERS = [
  { key: '', label: 'Tất cả', test: () => true },
  { key: 'nosource', label: 'Chưa có nguồn hàng hoặc giá vốn', test: (p) => !STEP_DONE.sources(p) },
  // Tách 2 điều kiện của bước Nguồn hàng (FLOW[0].checks), dùng cho khung việc cần làm của Nội dung AI; nosource giữ cho liên kết cũ
  { key: 'nolink', label: 'Chưa gắn nguồn hàng', test: (p) => !((p.sourceCount || 0) > 0) },
  { key: 'nocost', label: 'Có nguồn, chưa chọn giá vốn', test: (p) => (p.sourceCount || 0) > 0 && p.cost == null },
  { key: 'unanalyzed', label: 'Chưa phân tích', test: (p) => !STEP_DONE.research(p) },
  { key: 'nocontent', label: 'Chưa có nội dung', test: (p) => !STEP_DONE.content(p) },
  { key: 'notready', label: 'Có nội dung, chưa sẵn sàng', test: (p) => STEP_DONE.content(p) && !STEP_DONE.compliance(p) },
  { key: 'ready', label: 'Có bản sẵn sàng', test: (p) => STEP_DONE.compliance(p) },
];
export const filterTest = (key) => (STATUS_FILTERS.find((f) => f.key === key) || STATUS_FILTERS[0]).test;
