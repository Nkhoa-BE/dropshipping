// Chạy: npm test  (node --test, không cần thư viện).
// Số liệu THẬT lấy ngày 14/11/2026 từ #5 và #18 của tài khoản test (Khoa@Test.com), do AI Service TRƯỚC Contract V2.10 chấm.
// expectD: tính ĐỘC LẬP theo định nghĩa D cũ — trung bình listedNum của 5 similarProducts mà #18 trả về, chuẩn hóa theo
// khoảng 0..15 của bộ 99 sản phẩm cũ (products_clean.json + products_synthetic.json) — để đối chiếu D suy ra.
// Vẫn đúng sau V2.10: demandOf suy ngược D từ công thức tổng, không phụ thuộc AI Service tính D thế nào.
// Từ V2.10, D = trung bình log(1 + listedNum / số tháng tuổi) cần createrTime, fetchedAt của sản phẩm tham chiếu;
// #18 và #49/#50 không trả hai trường này nên Frontend không tính lại D độc lập được — xem các test khứ hồi bên dưới.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { breakdownFromApi, demandOf, explainScore, explanationsOf, fillLevel, isTip, priceChangedSince, profitOf, scoreBreakdown } from './scoreBreakdown.js';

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

// ---------- V2.11: scoreBreakdown do AI Service trả (#17, #18) ----------
// Ví dụ trong Contract V2.11 C.1 (overallScore 34,65)
const API_EXAMPLE = () => ({
  overallScore: 34.65,
  competitivenessScore: 36.72,
  analyzedAt: '2026-12-02T21:30:00',
  scoreBreakdown: [
    { component: 'profit', label: 'lợi nhuận', score: 0.486, weight: 0.1, points: 4.86, maxPoints: 10.0, level: 'Trung bình' },
    { component: 'demand', label: 'độ phổ biến', score: 0.295, weight: 0.45, points: 13.27, maxPoints: 45.0, level: 'Thấp' },
    { component: 'competition', label: 'mức cạnh tranh', score: 0.367, weight: 0.45, points: 16.52, maxPoints: 45.0, level: 'Trung bình' },
  ],
  explanations: [
    'Điểm 34,65/100. Phần kéo điểm xuống nhiều nhất là độ phổ biến (được 13,27/45 điểm).',
    'Biên lợi nhuận ở mức trung bình: lãi 48,6% trên giá bán.',
    'Các sản phẩm tương tự trên CJ được người bán đưa lên cửa hàng chậm: trung vị khoảng 2,7 lượt mỗi tháng.',
    'Có một số sản phẩm khá giống trong bộ tham chiếu CJ (độ giống trung bình 0,66 trên thang 0 đến 1).',
    'Gợi ý: có thể kiểm tra thêm nhu cầu thực tế trên các sàn trước khi nhập hàng, hoặc cân nhắc nhóm hàng được quan tâm nhiều hơn.',
  ],
});

test('breakdownFromApi: score × 100, points và weight giữ nguyên, ba points cộng bằng overallScore', () => {
  const b = breakdownFromApi(API_EXAMPLE());
  assert.equal(b.ok, true);
  assert.equal(b.source, 'api');
  assert.deepEqual(b.parts.map((x) => x.key), ['profit', 'demand', 'competition']);
  assert.deepEqual(b.parts.map((x) => x.score), [48.6, 29.5, 36.7]);
  assert.deepEqual(b.parts.map((x) => x.points), [4.86, 13.27, 16.52]);
  assert.deepEqual(b.parts.map((x) => x.weight), [0.1, 0.45, 0.45]);
  assert.deepEqual(b.parts.map((x) => x.maxPoints), [10, 45, 45]);
  assert.deepEqual(b.parts.map((x) => x.level), ['Trung bình', 'Thấp', 'Trung bình']);
  assert.equal(b.sum, 34.65);
  assert.equal(b.overall, 34.65);
  assert.equal(b.exact, true);
  assert.ok(b.parts.every((x) => !x.derived)); // không còn nhãn "suy ra từ công thức"
  // competition.score khớp competitivenessScore / 100
  assert.ok(Math.abs(b.parts[2].score - 36.72) < 0.05);
});

test('explainScore: có scoreBreakdown → dùng API kể cả khi giá đã đổi sau lần phân tích (không còn trạng thái "changed")', () => {
  const a = API_EXAMPLE();
  const b = explainScore({ price: 999999, cost: 1, updatedAt: '2026-12-03T00:00:00' }, a);
  assert.equal(b.ok, true);
  assert.equal(b.source, 'api');
  assert.equal(b.parts[0].points, 4.86); // không tính lại P từ giá hiện tại
});

test('breakdownFromApi: null, sai cấu trúc hoặc số sai → null; explainScore lùi về cách suy ngược cũ', () => {
  const bad = [
    null,
    undefined,
    'abc',
    {},
    [],
    API_EXAMPLE().scoreBreakdown.slice(0, 2), // thiếu phần tử
    [...API_EXAMPLE().scoreBreakdown].reverse(), // sai thứ tự
    API_EXAMPLE().scoreBreakdown.map((x, i) => (i === 1 ? { ...x, component: 'popularity' } : x)), // sai component
    API_EXAMPLE().scoreBreakdown.map((x, i) => (i === 0 ? { ...x, points: 10.5 } : x)), // points > maxPoints
    API_EXAMPLE().scoreBreakdown.map((x, i) => (i === 0 ? { ...x, points: -1 } : x)), // points < 0
    API_EXAMPLE().scoreBreakdown.map((x, i) => (i === 2 ? { ...x, points: 16.62 } : x)), // tổng lệch 0,1 > 0,05
    API_EXAMPLE().scoreBreakdown.map((x, i) => (i === 1 ? { ...x, score: null } : x)), // thiếu score
    API_EXAMPLE().scoreBreakdown.map((x, i) => (i === 1 ? { ...x, score: 1.2 } : x)), // score ngoài 0..1
    API_EXAMPLE().scoreBreakdown.map((x, i) => (i === 1 ? { ...x, maxPoints: 0 } : x)),
    API_EXAMPLE().scoreBreakdown.map((x, i) => (i === 1 ? null : x)),
  ];
  // Cặp sản phẩm/kết quả cũ thật (#5) → cách cũ cho D = 0,1867
  const product = { price: 350000, cost: 160000, updatedAt: '2026-10-12T00:29:31.257617' };
  const old = { overallScore: 53.03, competitivenessScore: 87.11, analyzedAt: '2026-11-09T01:47:40.226093' };
  for (const sb of bad) {
    assert.equal(breakdownFromApi({ ...old, scoreBreakdown: sb }), null, JSON.stringify(sb)?.slice(0, 80));
    const b = explainScore(product, { ...old, scoreBreakdown: sb });
    assert.equal(b.source, 'derived');
    assert.equal(b.ok, true);
    assert.ok(Math.abs(b.parts[1].value - 0.1867) < 1e-3);
    assert.equal(b.parts[1].derived, true);
  }
  // overallScore hỏng thì cũng không dùng số API
  assert.equal(breakdownFromApi({ ...API_EXAMPLE(), overallScore: null }), null);
});

test('explainScore không có số API: giữ nguyên hành vi cũ, kể cả trạng thái "giá đã đổi"', () => {
  const b = explainScore(
    { price: 500000, cost: 290000, updatedAt: '2026-11-11T14:08:18.512199' },
    { overallScore: 67.2, competitivenessScore: 100, analyzedAt: '2026-11-11T14:08:12.928492', scoreBreakdown: null, explanations: null },
  );
  assert.deepEqual([b.ok, b.reason, b.source], [false, 'changed', 'derived']);
});

test('explanationsOf: mảng chuỗi → giữ câu khác rỗng; null, không phải mảng, rỗng → null', () => {
  assert.equal(explanationsOf(API_EXAMPLE()).length, 5);
  assert.deepEqual(explanationsOf({ explanations: [' Câu một. ', '', 3, null, 'Gợi ý: thử lại.'] }), ['Câu một.', 'Gợi ý: thử lại.']);
  for (const explanations of [null, undefined, 'abc', {}, [], ['  ', 5]]) {
    assert.equal(explanationsOf({ explanations }), null, JSON.stringify(explanations));
  }
  assert.equal(explanationsOf(null), null);
});

test('isTip: câu bắt đầu bằng "Gợi ý:"', () => {
  assert.equal(isTip(API_EXAMPLE().explanations[4]), true);
  assert.equal(isTip('Gợi ý : nên kiểm tra thêm.'), true);
  assert.equal(isTip(API_EXAMPLE().explanations[0]), false);
  assert.equal(isTip('Không có gợi ý: gì.'), false);
});

test('fillLevel theo points / maxPoints, ngưỡng 0,33 và 0,66', () => {
  assert.equal(fillLevel(13.27, 45), 'low'); // 0,295
  assert.equal(fillLevel(4.86, 10), 'mid'); // 0,486
  assert.equal(fillLevel(16.52, 45), 'mid'); // 0,367
  assert.equal(fillLevel(14.85, 45), 'mid'); // 0,33 đúng ngưỡng → trung bình
  assert.equal(fillLevel(29.7, 45), 'high'); // 0,66 đúng ngưỡng → cao
  assert.equal(fillLevel(0, 10), 'low');
  assert.equal(fillLevel(10, 10), 'high');
  assert.equal(fillLevel(1, 0), 'mid'); // không chia được → không tô màu cảnh báo
});

// ---------- Giá đã đổi sau lần phân tích (dùng chung Top 3 và trang chi tiết) ----------
test('priceChangedSince V2.11: so P của API với giá hiện tại; đổi giá → cảnh báo, đổi tên → không', () => {
  const a = API_EXAMPLE(); // P lúc phân tích 0,486 ≈ (350000 − 180000) / 350000
  const same = { name: 'A', price: 350000, cost: 180000, updatedAt: '2026-12-01T00:00:00' };
  assert.equal(priceChangedSince(same, a), null);
  // đổi tên sau lần phân tích (updatedAt mới hơn) nhưng giá giữ nguyên → không cảnh báo
  assert.equal(priceChangedSince({ ...same, name: 'B', updatedAt: '2026-12-05T00:00:00' }, a), null);
  // đổi giá vốn → P = 0,4 → lệch 0,086
  assert.deepEqual(priceChangedSince({ ...same, cost: 210000 }, a), { kind: 'price', text: 'Giá bán/giá vốn đã đổi sau lần phân tích' });
  // đổi giá bán
  assert.equal(priceChangedSince({ ...same, price: 400000 }, a).kind, 'price');
  // bỏ giá vốn → P = 0
  assert.equal(priceChangedSince({ ...same, cost: null }, a).kind, 'price');
  // lệch trong dung sai làm tròn (P 0,4857 so với 0,486)
  assert.equal(priceChangedSince({ ...same, cost: 180100 }, a), null);
});

test('priceChangedSince kết quả cũ (không có scoreBreakdown): theo updatedAt > analyzedAt', () => {
  const old = { overallScore: 53.03, competitivenessScore: 87.11, analyzedAt: '2026-11-09T01:47:40' };
  assert.equal(priceChangedSince({ price: 1, cost: 1, updatedAt: '2026-10-12T00:29:31' }, old), null);
  assert.deepEqual(priceChangedSince({ price: 1, cost: 1, updatedAt: '2026-11-10T00:00:00' }, old),
    { kind: 'edited', text: 'Sản phẩm đã sửa sau lần phân tích (có thể đổi giá bán/giá vốn)' });
  assert.equal(priceChangedSince({ price: 1 }, old), null);
  assert.equal(priceChangedSince(null, old), null);
  assert.equal(priceChangedSince({ price: 1 }, null), null);
});
