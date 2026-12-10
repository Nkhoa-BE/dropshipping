import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT_TABS, contentAction, contentRows, contentStage, lockKind, progressParts, tabRows, todoBoxes } from './contentGroups.js';

const ok = { sourceCount: 1, cost: 1, overallScore: 50 }; // đủ điều kiện tạo nội dung
const P = [
  { id: 1, ...ok, readyContentId: 9, latestContentStatus: 'DRAFT' }, // ready
  { id: 2, ...ok, latestContentStatus: 'DRAFT' }, // draft
  { id: 3, ...ok, latestContentStatus: null }, // none, làm được
  { id: 4, sourceCount: 0, cost: null, overallScore: null }, // khóa: chưa gắn nguồn
  { id: 5, ...ok, latestContentStatus: 'ARCHIVED' }, // bản mới nhất đã lưu trữ → none
  { id: 6, sourceCount: 2, cost: null, overallScore: null }, // khóa: có nguồn, chưa giá vốn
  { id: 7, sourceCount: 1, cost: 10, overallScore: null }, // khóa: chưa phân tích
  { id: 8, sourceCount: 1, cost: 10, overallScore: null }, // khóa: nhóm cấm
  { id: 9, sourceCount: 0, cost: 10, overallScore: null }, // khóa: bỏ nguồn sau khi có giá vốn → chưa gắn nguồn
  { id: 10, sourceCount: 0, cost: null, overallScore: null, latestContentStatus: 'DRAFT' }, // đã có nội dung rồi bỏ nguồn → Bản nháp
];
const banned = (p) => p.id === 8;

test('tab: Tất cả + 4 phần của thanh tiến độ', () => {
  assert.deepEqual(CONTENT_TABS.map((t) => t.label), ['Tất cả', 'Chưa có nội dung', 'Bản nháp', 'Sẵn sàng đăng', 'Chưa đủ điều kiện']);
});

test('contentStage và nút theo giai đoạn', () => {
  assert.deepEqual(P.slice(0, 5).map(contentStage), ['ready', 'draft', 'none', 'none', 'none']);
  assert.deepEqual(contentAction(P[0]), { label: 'Xem bản sẵn sàng', to: '/products/1/content?content=9' });
  assert.deepEqual(contentAction(P[1]), { label: 'Tiếp tục chỉnh sửa', to: '/products/2/content' });
  assert.deepEqual(contentAction(P[2]), { label: 'Tạo nội dung', to: '/products/3/content' });
});

test('4 phần không giao nhau, tổng = số sản phẩm; số tab = số trên thanh', () => {
  const { rows, counts } = contentRows(P, banned);
  assert.deepEqual(counts, { all: 10, none: 2, draft: 2, ready: 1, locked: 5 });
  const parts = progressParts(counts);
  assert.deepEqual(parts.map((x) => x.key), ['none', 'draft', 'ready', 'locked']);
  assert.equal(parts.reduce((s, x) => s + x.value, 0), P.length);
  assert.deepEqual(rows.filter((r) => r.locked).map((r) => r.p.id), [4, 6, 7, 8, 9]);
  assert.equal(rows[3].step.blockedBy.key, 'sources'); // NeedStep → "Mở Bước 1"
  assert.equal(rows[6].step.blockedBy.key, 'research'); // chưa phân tích → "Mở Bước 2"
  // tổng của mọi bộ dữ liệu nhỏ cũng khớp
  for (let i = 0; i <= P.length; i += 1) {
    const c = contentRows(P.slice(0, i), banned).counts;
    assert.equal(c.none + c.draft + c.ready + c.locked, i);
  }
  assert.deepEqual(contentRows([]).counts, { all: 0, none: 0, draft: 0, ready: 0, locked: 0 });
});

test('Chưa đủ điều kiện = chưa gắn nguồn + chưa giá vốn + chưa phân tích + nhóm cấm (đủ mọi trường hợp khóa)', () => {
  const { rows, counts } = contentRows(P, banned);
  assert.deepEqual(rows.filter((r) => r.locked).map((r) => r.lock), ['nolink', 'nocost', 'unanalyzed', 'banned', 'nolink']);
  const { boxes, banned: nBanned } = todoBoxes(rows);
  assert.deepEqual(boxes.map((b) => [b.key, b.n, b.to]), [
    ['nolink', 2, '/products?filter=nolink'], ['nocost', 1, '/products?filter=nocost'], ['unanalyzed', 1, '/tools/research?tab=pending'],
  ]);
  assert.equal(boxes.reduce((s, b) => s + b.n, 0) + nBanned, counts.locked);
  // mọi tổ hợp nguồn / giá vốn / điểm / nhóm cấm của sản phẩm chưa có nội dung: khóa ⇔ có lock, và lock đúng 1 trong 4 loại
  for (const sourceCount of [0, 1]) for (const cost of [null, 5]) for (const overallScore of [null, 40]) for (const b of [false, true]) {
    const [r] = contentRows([{ id: 1, sourceCount, cost, overallScore }], () => b).rows;
    const unlocked = sourceCount > 0 && cost != null && overallScore != null && !b;
    assert.equal(r.locked, !unlocked, JSON.stringify({ sourceCount, cost, overallScore, b }));
    if (r.locked) assert.ok(['nolink', 'nocost', 'unanalyzed', 'banned'].includes(r.lock));
  }
  assert.equal(lockKind({ sourceCount: 1, cost: 1 }, true), 'banned');
});

test('không có sản phẩm bị khóa → không có khung nào', () => {
  const { rows } = contentRows(P.slice(0, 3), () => false);
  assert.deepEqual(todoBoxes(rows), { boxes: [], banned: 0 });
});

test('tabRows: Tất cả theo quy trình + nhóm khóa ở cuối; tab Chưa có nội dung chỉ sản phẩm đã mở khóa', () => {
  const { rows } = contentRows(P, banned);
  const all = tabRows(rows, 'all');
  assert.deepEqual(all.active.map((r) => r.p.id), [3, 5, 2, 10, 1]);
  assert.deepEqual(all.blocked.map((r) => r.p.id), [4, 6, 7, 8, 9]);
  assert.deepEqual(tabRows(rows, 'none').blocked, []);
  assert.deepEqual(tabRows(rows, 'none').active.map((r) => r.p.id), [3, 5]);
  assert.deepEqual(tabRows(rows, 'locked').active, []);
  assert.deepEqual(tabRows(rows, 'locked', (p) => p.id !== 4).blocked.map((r) => r.p.id), [6, 7, 8, 9]);
});
