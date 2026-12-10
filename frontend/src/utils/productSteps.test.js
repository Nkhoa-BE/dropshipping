import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATUS_FILTERS, filterTest, nextAction, productSteps, stepProgress } from './productSteps.js';

// Sản phẩm theo #4: chỉ các trường dùng để xét bước
const base = { id: 7, sourceCount: 0, cost: null, overallScore: null, readyContentId: null, latestContentStatus: null };
const p1 = { ...base, sourceCount: 1, cost: 60000 }; // xong Bước 1
const p2 = { ...p1, overallScore: 57.41 }; // xong Bước 2
const p3 = { ...p2, latestContentStatus: 'DRAFT' }; // xong Bước 3
const p4 = { ...p3, readyContentId: 12 }; // xong cả 4

test('productSteps: 4 bước bắt buộc, số thứ tự như trang chi tiết, bỏ Tài chính', () => {
  assert.deepEqual(productSteps(base).map((s) => [s.no, s.key]), [[1, 'sources'], [2, 'research'], [3, 'content'], [4, 'compliance']]);
});

test('stepProgress: một mẫu số 4 cho số đếm và bước tiếp theo', () => {
  assert.deepEqual([stepProgress(base).done, stepProgress(base).total, stepProgress(base).next.no], [0, 4, 1]);
  assert.deepEqual([stepProgress(p2).done, stepProgress(p2).next.no, stepProgress(p2).next.label], [2, 3, 'Nội dung']);
  assert.deepEqual([stepProgress(p3).done, stepProgress(p3).next.no], [3, 4]); // trước đây ghi "Bước 4/5" dễ hiểu nhầm là xong 4
  assert.deepEqual([stepProgress(p4).done, stepProgress(p4).next], [4, null]);
});

test('stepProgress: đếm bước đã xong kể cả khi bước trước chưa xong; bước tiếp theo là bước chưa xong đầu tiên', () => {
  const odd = { ...base, overallScore: 60 }; // có điểm nhưng chưa có nguồn
  assert.equal(stepProgress(odd).done, 1);
  assert.equal(stepProgress(odd).next.key, 'sources');
});

test('nextAction: nút theo bước tiếp theo, bước 4 luôn là Kiểm tra tuân thủ, xong hết là Xem chi tiết', () => {
  assert.deepEqual(nextAction(base), { label: 'Chọn nguồn hàng', to: '/products/7/sources' });
  assert.deepEqual(nextAction(p1), { label: 'Phân tích', to: '/products/7/research' });
  assert.deepEqual(nextAction(p2), { label: 'Tạo nội dung', to: '/products/7/content' });
  assert.deepEqual(nextAction(p3), { label: 'Kiểm tra tuân thủ', to: '/products/7/compliance' });
  assert.deepEqual(nextAction(p4), { label: 'Xem chi tiết', to: '/products/7' });
});

test('?filter=nolink / nocost tách 2 điều kiện của bước Nguồn hàng; nosource = hợp của hai', () => {
  const list = [
    { id: 1, sourceCount: 0, cost: null },
    { id: 2, sourceCount: 0, cost: 50 }, // từng có giá vốn rồi bỏ nguồn
    { id: 3, sourceCount: 2, cost: null },
    { id: 4, sourceCount: 1, cost: 50 },
  ];
  const ids = (k) => list.filter(filterTest(k)).map((p) => p.id);
  assert.deepEqual(ids('nolink'), [1, 2]);
  assert.deepEqual(ids('nocost'), [3]);
  assert.deepEqual(ids('nosource'), [1, 2, 3]);
  assert.deepEqual(STATUS_FILTERS.map((f) => f.key).slice(0, 4), ['', 'nosource', 'nolink', 'nocost']);
});
