// Chạy: npm test  (node --test, không cần thư viện).
// Số liệu THẬT lấy ngày 14/11/2026 từ #5 và #18 của tài khoản test (Khoa@Test.com), do AI Service TRƯỚC Contract V2.10 chấm.
// expectD: tính ĐỘC LẬP theo định nghĩa D cũ — trung bình listedNum của 5 similarProducts mà #18 trả về, chuẩn hóa theo
// khoảng 0..15 của bộ 99 sản phẩm cũ (products_clean.json + products_synthetic.json) — để đối chiếu D suy ra.
// Vẫn đúng sau V2.10: demandOf suy ngược D từ công thức tổng, không phụ thuộc AI Service tính D thế nào.
// Từ V2.10, D = trung bình log(1 + listedNum / số tháng tuổi) cần createrTime, fetchedAt của sản phẩm tham chiếu;
// #18 và #49/#50 không trả hai trường này nên Frontend không tính lại D độc lập được — xem các test khứ hồi bên dưới.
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

// ---------- Khứ hồi: không phụ thuộc định nghĩa D ----------
// Chọn trước P, D, C → dựng overallScore, competitivenessScore như AI Service (làm tròn 2 chữ số) → phải suy lại đúng D.
// Sai số tối đa do làm tròn: (0,005 + 0,45 × 0,005) / 100 / 0,45 ≈ 1,6e-4.
const round2 = (x) => Math.round(x * 100) / 100;
const scoreOf = (P, D, C) => ({
  overallScore: round2((0.10 * P + 0.45 * D + 0.45 * (1 - C)) * 100),
  competitivenessScore: round2((1 - C) * 100),
  analyzedAt: '2026-11-28T10:00:00',
});
const PRICES = [ // [giá bán, giá vốn, P]
  [100000, null, 0], [200000, 130000, 0.35], [100000, 0, 1], [100000, 150000, 0],
];
const DS = [0, 0.1234, 0.5, 0.9876, 1];
const CS = [0, 0.42, 1];

for (const [price, cost, P] of PRICES) {
  test(`khứ hồi: giá ${price}, giá vốn ${cost} (P = ${P}) — mọi D, C suy lại đúng`, () => {
    for (const D of DS) {
      for (const C of CS) {
        const a = scoreOf(P, D, C);
        assert.ok(Math.abs(profitOf(price, cost).P - P) < 1e-12);
        const rawD = demandOf(a.overallScore, a.competitivenessScore, P);
        assert.ok(Math.abs(rawD - D) < 2e-4, `D=${D}, C=${C}: suy ra ${rawD}`);

        const b = scoreBreakdown({ price, cost, updatedAt: '2026-11-28T09:00:00' }, a);
        assert.equal(b.ok, true, `D=${D}, C=${C}: ${b.reason}`);
        const part = Object.fromEntries(b.parts.map((x) => [x.key, x.value]));
        assert.ok(Math.abs(part.demand - D) < 2e-4, `D hiển thị ${part.demand}`);
        assert.ok(part.demand >= 0 && part.demand <= 1);
        assert.ok(Math.abs(part.competition - (1 - C)) < 1e-4);
        assert.ok(Math.abs(b.sum - a.overallScore) <= 0.1);
      }
    }
  });
}

test('khứ hồi: D = 0 và D = 1 làm tròn ra ngoài [0; 1] một chút vẫn cắt về đúng biên', () => {
  // P = 0, C = 1 → overall = 45·D; overall 0,01 lệch không đáng kể quanh D = 0
  const lo = scoreBreakdown({ price: 100000, cost: null }, { overallScore: 0, competitivenessScore: 0.01 });
  assert.equal(lo.ok, true);
  assert.ok(lo.rawD < 0);
  assert.equal(lo.parts.find((x) => x.key === 'demand').value, 0);
  const hi = scoreBreakdown({ price: 100000, cost: null }, { overallScore: 45.01, competitivenessScore: 0 });
  assert.equal(hi.ok, true);
  assert.ok(hi.rawD > 1);
  assert.equal(hi.parts.find((x) => x.key === 'demand').value, 1);
});

test('mép dung sai: D suy ra hơi vượt 1 hoặc hơi dưới 0 — tổng lệch ≤ 0,1 thì hiện, > 0,1 thì ẩn', () => {
  // P = 0, C = 0 (competitivenessScore 0): overall = 45·rawD. rawD 1,002 → cắt D = 1, tổng 45 lệch 0,09 → hiện
  const inHi = scoreBreakdown({ price: 100000, cost: null }, { overallScore: 45.09, competitivenessScore: 0 });
  assert.equal(inHi.ok, true);
  // rawD 1,003 → tổng 45 lệch 0,135 → ẩn (dù rawD vẫn trong [−0,02; 1,02])
  const outHi = scoreBreakdown({ price: 100000, cost: null }, { overallScore: 45.14, competitivenessScore: 0 });
  assert.deepEqual([outHi.ok, outHi.reason], [false, 'mismatch']);
  assert.ok(outHi.rawD < 1.02);
  // competitivenessScore 50 → phần C = 22,5. rawD −0,002 → cắt D = 0, tổng 22,5 lệch 0,09 → hiện
  const inLo = scoreBreakdown({ price: 100000, cost: null }, { overallScore: 22.41, competitivenessScore: 50 });
  assert.equal(inLo.ok, true);
  // rawD −0,003 → lệch 0,14 → ẩn
  const outLo = scoreBreakdown({ price: 100000, cost: null }, { overallScore: 22.36, competitivenessScore: 50 });
  assert.deepEqual([outLo.ok, outLo.reason], [false, 'mismatch']);
  assert.ok(outLo.rawD > -0.02);
});
