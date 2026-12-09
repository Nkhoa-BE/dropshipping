import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT_TABS, contentAction, contentRows, contentStage, tabRows } from './contentGroups.js';

const ok = { sourceCount: 1, cost: 1, overallScore: 50 }; // đủ điều kiện tạo nội dung
const P = [
  { id: 1, ...ok, readyContentId: 9, latestContentStatus: 'DRAFT' }, // ready
  { id: 2, ...ok, latestContentStatus: 'DRAFT' }, // draft
  { id: 3, ...ok, latestContentStatus: null }, // none, làm được
  { id: 4, sourceCount: 0, cost: null, overallScore: null }, // none, khóa (chưa xong Bước 1)
  { id: 5, ...ok, latestContentStatus: 'ARCHIVED' }, // bản mới nhất đã lưu trữ → none
];

test('tên tab thống nhất "Sẵn sàng đăng", không còn "Đã sẵn sàng"', () => {
  assert.deepEqual(CONTENT_TABS.map((t) => t.label), ['Tất cả', 'Chưa có nội dung', 'Bản nháp', 'Sẵn sàng đăng']);
});

test('contentStage và nút theo giai đoạn', () => {
  assert.deepEqual(P.map(contentStage), ['ready', 'draft', 'none', 'none', 'none']);
  assert.deepEqual(contentAction(P[0]), { label: 'Xem bản sẵn sàng', to: '/products/1/content?content=9' });
  assert.deepEqual(contentAction(P[1]), { label: 'Hoàn thiện', to: '/products/2/content' });
  assert.deepEqual(contentAction(P[2]), { label: 'Tạo nội dung', to: '/products/3/content' });
});

test('contentRows: đếm theo tab gồm cả sản phẩm bị khóa; khóa chỉ khi bước Nội dung chưa mở', () => {
  const { rows, counts } = contentRows(P);
  assert.deepEqual(counts, { all: 5, none: 3, draft: 1, ready: 1 });
  assert.deepEqual(rows.filter((r) => r.locked).map((r) => r.p.id), [4]);
  assert.equal(rows[3].step.blockedBy.key, 'sources'); // NeedStep → "Mở Bước 1"
});

test('tabRows: tách nhóm Chưa đủ điều kiện, Tất cả theo thứ tự quy trình, lọc theo tên', () => {
  const { rows } = contentRows(P);
  const all = tabRows(rows, 'all');
  assert.deepEqual(all.active.map((r) => r.p.id), [3, 5, 2, 1]);
  assert.deepEqual(all.blocked.map((r) => r.p.id), [4]);
  assert.deepEqual(tabRows(rows, 'ready').blocked, []);
  assert.deepEqual(tabRows(rows, 'none', (p) => p.id !== 3).active.map((r) => r.p.id), [5]);
});
