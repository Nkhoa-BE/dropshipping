import { test } from 'node:test';
import assert from 'node:assert/strict';
import { productStats } from './productStats.js';

test('0 sản phẩm: mọi số 0, trung bình null ("—")', () => {
  assert.deepEqual(productStats([]), { total: 0, noCost: 0, ready: 0, analyzed: 0, avgScore: null, withCost: 0, avgMargin: null });
  assert.equal(productStats(undefined).total, 0);
});

test('chưa giá vốn / chưa phân tích không làm lệch trung bình; biên tính trung bình cộng từng sản phẩm', () => {
  const s = productStats([
    { price: 200000, cost: 100000, overallScore: 60, readyContentId: 9 }, // biên 50%
    { price: 100000, cost: 120000, overallScore: 40 },                     // biên -20%
    { price: 150000, cost: null, overallScore: null },                     // chưa giá vốn, chưa phân tích
    { price: 0, cost: 10000 },                                             // giá bán 0: không tính biên
  ]);
  assert.equal(s.total, 4);
  assert.equal(s.noCost, 1);
  assert.equal(s.ready, 1);
  assert.equal(s.analyzed, 2);
  assert.equal(s.avgScore, 50);
  assert.equal(s.withCost, 2);
  assert.equal(s.avgMargin, 15);
});

test('biên trung bình âm khi bán dưới giá vốn; điểm và giá dạng chuỗi số vẫn tính', () => {
  const s = productStats([{ price: '50000', cost: '60000', overallScore: '37.5' }]);
  assert.equal(s.avgMargin, -20);
  assert.equal(s.avgScore, 37.5);
});
