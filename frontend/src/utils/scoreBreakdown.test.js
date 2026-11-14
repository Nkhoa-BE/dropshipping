// Chạy: npm test  (node --test, không cần thư viện).
// Số liệu THẬT lấy ngày 14/11/2026 từ #5 và #18 của tài khoản test (Khoa@Test.com).
// expectD: tính ĐỘC LẬP từ bộ tham chiếu của AI Service — trung bình listedNum của 5 similarProducts mà #18 trả về,
// chuẩn hóa theo khoảng 0..15 của 99 sản phẩm (products_clean.json + products_synthetic.json) — để đối chiếu D suy ra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demandOf, profitOf, scoreBreakdown } from './scoreBreakdown.js';

const REAL = [
  { id: 34, name: 'Stainless Steel Gold-plated', price: 303000, cost: 24000, overall: 30.53, comp: 14.05, expectP: 0.9208, expectD: 0.3333,
    updatedAt: '2026-11-10T23:41:53.50154', analyzedAt: '2026-11-10T23:41:57.185982' },
  { id: 29, name: 'mô hình triệu vân', price: 2000000, cost: 1900000, overall: 53.59, comp: 61.97, expectP: 0.05, expectD: 0.56,
    updatedAt: '2026-11-09T00:32:04.469227', analyzedAt: '2026-11-09T01:44:15.629895' },
  { id: 5, name: 'Nhẫn test nguồn', price: 350000, cost: 160000, overall: 53.03, comp: 87.11, expectP: 0.5429, expectD: 0.1867,
    updatedAt: '2026-10-12T00:29:31.257617', analyzedAt: '2026-11-09T01:47:40.226093' },
  { id: 38, name: 'Skull Ring (chưa có giá vốn)', price: 100000, cost: null, overall: 26.1, comp: 34.01, expectP: 0, expectD: 0.24,
    updatedAt: '2026-11-11T15:33:47.885465', analyzedAt: '2026-11-11T15:33:53.987957' },
];
const asPair = (r) => [
  { price: r.price, cost: r.cost, updatedAt: r.updatedAt },
  { overallScore: r.overall, competitivenessScore: r.comp, analyzedAt: r.analyzedAt },
];

for (const r of REAL) {
  test(`#${r.id} ${r.name}: P, D khớp và tổng đóng góp ≈ Điểm tổng`, () => {
    const { P } = profitOf(r.price, r.cost);
    assert.ok(Math.abs(P - r.expectP) < 1e-4, `P=${P}`);
    const D = demandOf(r.overall, r.comp, P);
    assert.ok(Math.abs(D - r.expectD) < 1e-3, `D suy ra ${D} ≠ D từ bộ tham chiếu ${r.expectD}`);

    const b = scoreBreakdown(...asPair(r));
    assert.equal(b.ok, true);
    assert.ok(Math.abs(b.sum - r.overall) <= 0.1, `tổng ${b.sum} lệch Điểm tổng ${r.overall}`);
    const exact = b.parts.reduce((s, x) => s + x.weight * x.value * 100, 0);
    assert.ok(Math.abs(exact - r.overall) < 0.01, `tổng chưa làm tròn ${exact}`);
  });
}

test('#36: giá vốn được áp SAU lần phân tích (updatedAt > analyzedAt) → ẩn phần chia nhỏ', () => {
  const b = scoreBreakdown(
    { price: 500000, cost: 290000, updatedAt: '2026-11-11T14:08:18.512199' },
    { overallScore: 67.2, competitivenessScore: 100, analyzedAt: '2026-11-11T14:08:12.928492' },
  );
  assert.deepEqual([b.ok, b.reason], [false, 'changed']);
});

test('#17: D suy ra 1,28 nằm ngoài [−0,02; 1,02] → ẩn phần chia nhỏ', () => {
  // Điểm và giá là số thật của #17; updatedAt thật (03/11) sau analyzedAt nên ở đây đặt sớm hơn
  // để kiểm tra RIÊNG nhánh "D ngoài khoảng" (không bị nhánh "đã sửa sau phân tích" chặn trước).
  const b = scoreBreakdown(
    { price: 350000, cost: null, updatedAt: '2026-11-01T00:00:00' },
    { overallScore: 78.41, competitivenessScore: 46.2, analyzedAt: '2026-11-02T23:29:00.232332' },
  );
  assert.deepEqual([b.ok, b.reason], [false, 'mismatch']);
});

test('P: giá vốn > giá bán → biên âm, P cắt về 0; chưa có giá vốn → P = 0', () => {
  assert.equal(profitOf(100, 150).P, 0);
  assert.equal(profitOf(100, 150).margin, -0.5);
  assert.deepEqual(profitOf(100, null), { margin: null, P: 0 });
});
