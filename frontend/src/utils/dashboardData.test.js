import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OTHER, UNCATEGORIZED, isQuietPeriod, revenueByCategory, sparkSeries, todoList, topProfit } from './dashboardData.js';

test('sparkSeries: lấy từ điểm biểu đồ; biên = lợi nhuận/doanh thu, không doanh thu → null', () => {
  const s = sparkSeries([{ revenue: 100, cost: 60, profit: 40 }, { revenue: 0, cost: 10, profit: -10 }]);
  assert.deepEqual(s.revenue, [100, 0]);
  assert.deepEqual(s.profit, [40, -10]);
  assert.deepEqual(s.margin, [40, null]);
  assert.deepEqual(sparkSeries(null).revenue, []);
});

test('revenueByCategory: cộng theo danh mục, tối đa 4 phần + Khác, không danh mục → Chưa phân loại', () => {
  const products = [
    { id: 1, category: 'Nhẫn' }, { id: 2, category: 'Nhẫn' }, { id: 3, category: 'Bông tai' }, { id: 4, category: '' },
    { id: 5, category: 'Thú cưng' }, { id: 6, category: 'Đồ gia đình' }, { id: 7, category: 'Văn phòng phẩm' },
  ];
  const perf = [
    { productId: 1, totalRevenue: 500 }, { productId: 2, totalRevenue: 300 }, { productId: 3, totalRevenue: 400 },
    { productId: 4, totalRevenue: 200 }, { productId: 5, totalRevenue: 100 }, { productId: 6, totalRevenue: 50 },
    { productId: 7, totalRevenue: 0 }, { productId: 99, totalRevenue: 20 },
  ];
  const r = revenueByCategory(perf, products);
  assert.equal(r.total, 1570);
  assert.deepEqual(r.slices.map((x) => [x.label, x.value]), [['Nhẫn', 800], ['Bông tai', 400], [UNCATEGORIZED, 220], ['Thú cưng', 100], [OTHER, 50]]);
  assert.ok(Math.abs(r.slices.reduce((s, x) => s + x.share, 0) - 1) < 1e-9);
  assert.deepEqual(r.slices.filter((x) => x.muted).map((x) => x.label), [UNCATEGORIZED, OTHER]);
  // Phần thứ 5 trở đi luôn gộp "Khác"; ≤ 4 danh mục thì không có "Khác"
  assert.equal(revenueByCategory(perf.slice(0, 6), products.slice(0, 6)).slices.length, 5);
  assert.equal(revenueByCategory(perf.slice(0, 3), products).slices.some((x) => x.label === OTHER), false);
  assert.deepEqual(revenueByCategory([{ productId: 1, totalRevenue: 0 }], products), { total: 0, slices: [] });
});

test('topProfit: chỉ lợi nhuận > 0, tối đa 5, tỷ lệ so với sản phẩm đầu', () => {
  const items = [{ productId: 1, profit: -5 }, { productId: 2, profit: 50 }, { productId: 3, profit: 200 }, { productId: 4, profit: 0 }];
  assert.deepEqual(topProfit(items).map((x) => [x.productId, x.ratio]), [[3, 1], [2, 0.25]]);
  assert.deepEqual(topProfit([{ productId: 1, profit: -1 }]), []);
});

test('todoList: chưa xong 4 bước, gần xong trước, rồi cập nhật gần nhất; bỏ nhóm cấm', () => {
  const P = (id, o) => ({ id, sourceCount: 1, cost: 10, overallScore: 70, readyContentId: null, latestContentStatus: null, updatedAt: '2026-12-01', ...o });
  const products = [
    P(1, { sourceCount: 0, cost: null }), // 0/4
    P(2, { latestContentStatus: 'DRAFT' }), // 3/4
    P(3, { latestContentStatus: 'DRAFT', updatedAt: '2026-12-05' }), // 3/4, mới hơn
    P(4, { readyContentId: 9, latestContentStatus: 'READY' }), // xong
    P(5, {}), // 2/4
    P(6, { overallScore: null }), // nhóm cấm
  ];
  const r = todoList(products, 5, (id) => (id === 6 ? 'cấm' : null));
  assert.deepEqual(r.items.map((x) => x.p.id), [3, 2, 5, 1]);
  assert.equal(r.total, 4);
  assert.equal(r.items[0].progress.next.key, 'compliance');
  assert.equal(todoList(products, 2, () => null).items.length, 2);
});

test('isQuietPeriod: không doanh thu và không chi phí', () => {
  assert.equal(isQuietPeriod({ totalRevenue: 0, totalCost: 0 }), true);
  assert.equal(isQuietPeriod({ totalRevenue: 0, totalCost: 5 }), false);
  assert.equal(isQuietPeriod(null), false);
});
