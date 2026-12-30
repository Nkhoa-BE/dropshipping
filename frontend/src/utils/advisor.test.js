// Chạy: npm test  (node --test, không cần thư viện). Quy tắc xếp nhóm của "Cố vấn tài chính".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LOW_MARGIN_THRESHOLD, actionFor, advise, breakEvenUnits, cheapestSource, classify, contentState, medianScore, planActions, profitShare,
  scoreLevel, targetCost,
} from './advisor.js';

// Dòng #35 (tiền, %) + điểm #4. Trung vị dùng trong các ca: 50
const row = (revenue, cost, score, margin) => {
  const profit = revenue - cost;
  return { totalRevenue: revenue, totalCost: cost, profit, profitMargin: margin ?? (revenue > 0 ? (profit / revenue) * 100 : null), overallScore: score };
};
const M = 50;
const g = (r, median = M) => classify(r, median).group;

test('trung vị: lẻ lấy giữa, chẵn lấy trung bình 2 số giữa; bỏ sản phẩm chưa phân tích; dưới 2 sản phẩm → null', () => {
  assert.equal(medianScore([{ overallScore: 30 }, { overallScore: 90 }, { overallScore: 50 }]), 50);
  assert.equal(medianScore([{ overallScore: 30 }, { overallScore: 70 }, { overallScore: null }, {}]), 50);
  assert.equal(medianScore([{ overallScore: '40.5' }, { overallScore: '60.5' }]), 50.5);
  assert.equal(medianScore([{ overallScore: 80 }, { overallScore: null }]), null);
  assert.equal(medianScore([]), null);
});

test('mức điểm: bằng trung vị là cao, dưới là thấp; chưa phân tích / chưa đủ sản phẩm', () => {
  assert.equal(scoreLevel(50, 50), 'high');
  assert.equal(scoreLevel(49.99, 50), 'low');
  assert.equal(scoreLevel(null, 50), 'none');
  assert.equal(scoreLevel(70, null), 'unknown');
});

test('1. Cắt lỗ sớm: có doanh thu và đang lỗ; hoặc có chi phí, chưa có doanh thu, điểm thấp', () => {
  assert.equal(g(row(300000, 500000, 30)), 'cut');
  assert.equal(g(row(0, 200000, 30)), 'cut');
  assert.match(classify(row(300000, 500000, 30), M).reason, /^Đang lỗ 200\.000/);
});

test('2. Đàm phán lại nguồn hàng: có doanh thu, biên từ 0 đến dưới 20%, không cần điểm', () => {
  assert.equal(g(row(1000000, 880000, 80)), 'negotiate'); // biên 12%
  assert.equal(g(row(1000000, 1000000, 30)), 'negotiate'); // biên 0%
  assert.equal(g(row(1000000, 900000, null)), 'negotiate'); // chưa phân tích vẫn xếp được
  assert.equal(classify(row(1000000, 880000, 80), M).reason, `Biên lợi nhuận 12%, dưới ${LOW_MARGIN_THRESHOLD}%`);
});

test('3. Tối ưu nội dung: điểm cao, chưa có doanh thu (có hay chưa có chi phí)', () => {
  assert.equal(g(row(0, 0, 70)), 'content');
  assert.equal(g(row(0, 150000, 50)), 'content'); // điểm đúng trung vị tính là cao
});

test('câu diễn giải ghi đúng biên sát ngưỡng: 19,99% không thành 20%; bỏ số 0 thừa', () => {
  const r = classify({ totalRevenue: 1000000, totalCost: 800100, profit: 199900, profitMargin: 19.99, overallScore: 80 }, M);
  assert.equal(r.group, 'negotiate');
  assert.equal(r.reason, `Biên lợi nhuận 19,99%, dưới ${LOW_MARGIN_THRESHOLD}%`);
  const push = classify({ totalRevenue: 1000000, totalCost: 800000, profit: 200000, profitMargin: 20, overallScore: 80 }, M);
  assert.equal(push.group, 'push');
  assert.match(push.reason, /^Biên lợi nhuận 20%, /);
});

test('4. Đẩy mạnh: điểm cao, có doanh thu, biên ≥ 20%', () => {
  assert.equal(g(row(1000000, 400000, 80)), 'push');
});

test('thứ tự ưu tiên: đang lỗ dù điểm cao vẫn là Cắt lỗ; biên thấp dù điểm cao vẫn là Đàm phán', () => {
  assert.equal(g(row(300000, 500000, 95)), 'cut');
  assert.equal(g(row(1000000, 950000, 95)), 'negotiate');
});

test('biên đúng 20% thuộc Đẩy mạnh, không thuộc Đàm phán; 19,99% vẫn là Đàm phán', () => {
  assert.equal(g(row(1000000, 800000, 80, 20)), 'push');
  assert.equal(g(row(1000000, 800100, 80, 19.99)), 'negotiate');
  assert.equal(g(row(1000000, 800000, 30, 20)), 'none'); // điểm thấp nhưng lãi tốt
});

test('dưới 2 sản phẩm đã phân tích: nhóm cần điểm thành Chưa đủ cơ sở; nhóm không cần điểm vẫn xếp', () => {
  assert.equal(g(row(0, 0, 90), null), 'none');
  assert.equal(g(row(0, 200000, 10), null), 'none');
  assert.equal(g(row(1000000, 400000, 90), null), 'none');
  assert.match(classify(row(0, 0, 90), null).reason, /Cần ít nhất 2 sản phẩm đã phân tích AI/);
  assert.equal(g(row(300000, 500000, 90), null), 'cut');
  assert.equal(g(row(1000000, 900000, 90), null), 'negotiate');
});

test('sản phẩm chưa phân tích: chỉ vào được Cắt lỗ (đang lỗ) hoặc Đàm phán, còn lại Chưa đủ cơ sở kèm lý do', () => {
  assert.equal(g(row(300000, 500000, null)), 'cut');
  assert.equal(g(row(0, 200000, null)), 'none');
  assert.equal(g(row(1000000, 400000, null)), 'none');
  assert.equal(classify(row(0, 0, null), M).reason, 'Chưa phân tích AI; chưa có phát sinh trong kỳ');
});

test('doanh thu = 0: không bao giờ vào Đàm phán hay Đẩy mạnh; không chi phí và điểm thấp → Chưa đủ cơ sở', () => {
  for (const score of [null, 10, 50, 90]) {
    for (const cost of [0, 100000]) {
      const grp = g(row(0, cost, score));
      assert.ok(!['negotiate', 'push'].includes(grp), `${score}/${cost} → ${grp}`);
    }
  }
  assert.equal(g(row(0, 0, 30)), 'none');
});

test('advise: ghép #35 với #4 theo productId, thiếu ở #35 tính như chưa phát sinh, xếp đúng nhóm', () => {
  const products = [
    { id: 1, name: 'A', overallScore: 80 }, { id: 2, name: 'B', overallScore: 20 },
    { id: 3, name: 'C', overallScore: 60 }, { id: 4, name: 'D', overallScore: null }, { id: 5, name: 'E', overallScore: 90 },
  ];
  const perf = [
    { productId: 1, name: 'A', totalRevenue: 1000000, totalCost: 300000, profit: 700000, profitMargin: 70 },
    { productId: 2, name: 'B', totalRevenue: 100000, totalCost: 400000, profit: -300000, profitMargin: -300 },
    { productId: 3, name: 'C', totalRevenue: 500000, totalCost: 450000, profit: 50000, profitMargin: 10 },
    { productId: 4, name: 'D', totalRevenue: 0, totalCost: 0, profit: 0, profitMargin: null },
  ];
  const r = advise(perf, products);
  assert.equal(r.median, 70); // 20, 60, 80, 90
  assert.equal(r.analyzedCount, 4);
  assert.deepEqual(Object.fromEntries(Object.entries(r.groups).map(([k, v]) => [k, v.map((x) => x.name)])),
    { cut: ['B'], negotiate: ['C'], content: ['E'], push: ['A'], none: ['D'] });
});

// ---------- Hành động cụ thể (K8 nâng cấp) ----------
const NB = ' '; // formatVnd dùng khoảng trắng không ngắt trước ₫
const vnd = (n) => `${new Intl.NumberFormat('vi-VN').format(n)}${NB}₫`;

test('giá vốn mục tiêu đúng 20%: giá bán × 0,8, làm tròn xuống đồng; thiếu giá → null', () => {
  assert.equal(targetCost(350000), 280000);
  assert.equal(targetCost(333333), 266666); // 266.666,4 → 266.666 (≤ để chắc đạt 20%)
  assert.equal(targetCost('100000.00'), 80000);
  assert.equal(targetCost(null), null);
  assert.equal(targetCost(0), null);
  // giá vốn đúng mục tiêu thì biên đúng 20%
  assert.equal(((350000 - targetCost(350000)) / 350000) * 100, 20);
});

test('số đơn hòa vốn làm tròn lên, chia hết thì giữ nguyên; giá bán ≤ giá vốn, không lỗ hoặc thiếu dữ liệu → null', () => {
  assert.equal(breakEvenUnits(250000, 150000, 100000), 5);
  assert.equal(breakEvenUnits(250001, 150000, 100000), 6);
  assert.equal(breakEvenUnits(10000, 150000, 100000), 1);
  assert.equal(breakEvenUnits(0.3 * 3, 0.6, 0.3), 3); // sai số số thực không làm thành 4
  assert.equal(breakEvenUnits(250000, 100000, 100000), null);
  assert.equal(breakEvenUnits(250000, 90000, 100000), null);
  assert.equal(breakEvenUnits(0, 150000, 100000), null);
  assert.equal(breakEvenUnits(250000, 150000, null), null);
});

test('% đóng góp: lợi nhuận kỳ ≤ 0 hoặc thiếu → null; > 100% khi sản phẩm khác lỗ', () => {
  assert.equal(profitShare(300000, 1200000), 25);
  assert.equal(profitShare(300000, 0), null);
  assert.equal(profitShare(300000, -50000), null);
  assert.equal(profitShare(null, 100000), null);
  assert.equal(profitShare(600000, 400000), 150);
});

test('nguồn rẻ nhất và trạng thái nội dung', () => {
  const src = [
    { sourcePrice: '160000.00', supplier: { name: 'A', active: true } },
    { sourcePrice: 120000, supplier: { name: 'B', active: false } },
    { sourcePrice: null, supplier: { name: 'C' } },
  ];
  assert.deepEqual(cheapestSource(src), { price: 120000, name: 'B', inactive: true });
  assert.equal(cheapestSource([]), null);
  assert.equal(cheapestSource(undefined), null);
  assert.equal(contentState({ readyContentId: 5, latestContentStatus: 'DRAFT' }), 'ready');
  assert.equal(contentState({ readyContentId: null, latestContentStatus: 'DRAFT' }), 'draft');
  assert.equal(contentState({ readyContentId: null, latestContentStatus: 'ARCHIVED' }), 'none');
  assert.equal(contentState({ readyContentId: null, latestContentStatus: null }), 'none');
});

test('Cắt lỗ: giá bán ≤ giá vốn → Sửa giá (mở ngăn kéo sửa); giá bán > giá vốn → số đơn hòa vốn; chưa có giá vốn → Nguồn hàng', () => {
  const cut = { group: 'cut', profit: -250000 };
  const a = actionFor(cut, { price: 90000, cost: 100000 });
  assert.equal(a.lines[0], `Mỗi đơn bán ra lỗ thêm ${vnd(10000)} — sửa giá bán trước`);
  assert.deepEqual(a.button, { label: 'Sửa giá', tab: 'finance', edit: true });
  assert.match(actionFor(cut, { price: 100000, cost: 100000 }).lines[0], /^Giá bán bằng giá vốn/);
  const b = actionFor(cut, { price: 150000, cost: 100000 });
  assert.equal(b.lines[0], `Cần bán thêm 5 đơn để hòa vốn (lãi ${vnd(50000)}/đơn)`);
  assert.equal(b.button.tab, 'finance');
  assert.equal(b.urgency, 250000);
  const c = actionFor(cut, { price: 150000, cost: null });
  assert.equal(c.button.tab, 'sources');
  assert.ok(c.lines.every((l) => !/NaN|null|undefined/.test(l)));
});

test('Đàm phán: giá vốn cần giảm Z; nguồn rẻ hơn thì thêm dòng lãi thêm; đã đạt mục tiêu → Xem tài chính; thiếu giá vốn không hiện số', () => {
  const neg = { group: 'negotiate' };
  const a = actionFor(neg, { price: 350000, cost: 300000 }, { sources: [{ sourcePrice: 260000, supplier: { name: 'Xưởng B', active: true } }] });
  assert.equal(a.lines[0], `Giá vốn cần giảm từ ${vnd(300000)} xuống ≤ ${vnd(280000)} (−${vnd(20000)}/đơn)`);
  assert.equal(a.lines[1], `Nguồn rẻ nhất bạn đã thêm: ${vnd(260000)} (Xưởng B), áp dụng sẽ lãi thêm ${vnd(40000)}/đơn`);
  assert.equal(a.button.tab, 'sources');
  assert.equal(a.urgency, 20000);
  // nguồn rẻ nhất không rẻ hơn giá vốn hiện tại → không có dòng thứ 2
  assert.equal(actionFor(neg, { price: 350000, cost: 300000 }, { sources: [{ sourcePrice: 300000 }] }).lines.length, 1);
  const done = actionFor(neg, { price: 350000, cost: 250000 });
  assert.match(done.lines[0], /đã đạt mục tiêu/);
  assert.equal(done.button.tab, 'finance');
  assert.equal(done.urgency, -Infinity);
  const none = actionFor(neg, { price: 350000, cost: null });
  assert.equal(none.lines[0], 'Chưa có giá vốn để tính giá vốn mục tiêu');
});

test('Tối ưu nội dung theo trạng thái nội dung thật', () => {
  const it = { group: 'content', score: 80 };
  assert.deepEqual(actionFor(it, { readyContentId: null, latestContentStatus: null }).button, { label: 'Tạo nội dung bằng AI', tab: 'content' });
  assert.deepEqual(actionFor(it, { readyContentId: null, latestContentStatus: 'DRAFT' }).button, { label: 'Kiểm tra tuân thủ', tab: 'compliance' });
  const ready = actionFor(it, { readyContentId: 9, latestContentStatus: 'READY' });
  assert.match(ready.lines[0], /thử viết lại nội dung/);
  assert.equal(ready.button.tab, 'content');
});

test('Đẩy mạnh: lãi mỗi đơn và % đóng góp; lợi nhuận kỳ ≤ 0 thì ẩn %; thiếu giá vốn thì ẩn lãi mỗi đơn', () => {
  const it = { group: 'push', profit: 300000 };
  assert.equal(actionFor(it, { price: 350000, cost: 150000 }, { totalProfit: 1200000 }).lines[0],
    `Lãi ${vnd(200000)}/đơn, đóng góp 25% lợi nhuận của bạn trong kỳ`);
  assert.equal(actionFor(it, { price: 350000, cost: 150000 }, { totalProfit: 0 }).lines[0], `Lãi ${vnd(200000)}/đơn`);
  assert.equal(actionFor(it, { price: 350000, cost: null }, { totalProfit: 1200000 }).lines[0], 'Đóng góp 25% lợi nhuận của bạn trong kỳ');
  assert.deepEqual(actionFor(it, { price: 350000, cost: null }, { totalProfit: -5 }).lines, []);
  assert.match(actionFor(it, { price: 350000, cost: 150000 }, { totalProfit: 200000 }).lines[0], /150% .*các sản phẩm khác đang lỗ/);
});

test('planActions: sắp xếp theo mức cấp bách trong từng nhóm', () => {
  const products = [
    { id: 1, price: 100000, cost: 90000 }, { id: 2, price: 200000, cost: 190000 }, // Đàm phán: Z = 10.000 và 30.000
    { id: 3, price: 100000, cost: 50000 }, { id: 4, price: 100000, cost: 50000 }, // Đẩy mạnh
  ];
  const result = {
    totalProfit: 1000000,
    groups: {
      cut: [], content: [], none: [],
      negotiate: [{ productId: 1, group: 'negotiate' }, { productId: 2, group: 'negotiate' }],
      push: [{ productId: 3, group: 'push', profit: 100000 }, { productId: 4, group: 'push', profit: 600000 }],
    },
  };
  const r = planActions(result, products);
  assert.deepEqual(r.groups.negotiate.map((x) => x.productId), [2, 1]);
  assert.deepEqual(r.groups.push.map((x) => x.productId), [4, 3]);
});

test('advise trả tổng lợi nhuận kỳ (cộng mọi dòng #35)', () => {
  const r = advise([{ productId: 1, profit: 500000 }, { productId: 2, profit: -200000 }], [{ id: 1, name: 'A' }, { id: 2, name: 'B' }]);
  assert.equal(r.totalProfit, 300000);
});
