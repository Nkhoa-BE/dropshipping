import { test } from 'node:test';
import assert from 'node:assert/strict';
import { researchStats, scoreBins, topParts } from './researchStats.js';

const row = (id, s, group = 'done', rank = null) => ({ p: { id, overallScore: s, rank }, group });

test('researchStats: đếm, trung bình, cao nhất (bằng điểm thì hạng nhỏ hơn), chờ phân tích', () => {
  const st = researchStats([row(1, 40, 'done', 3), row(2, 78.4, 'done', 2), row(3, 78.4, 'done', 1), row(4, null, 'pending'), row(5, null, 'blocked')]);
  assert.equal(st.analyzed, 3);
  assert.equal(st.total, 5);
  assert.ok(Math.abs(st.avg - (40 + 78.4 + 78.4) / 3) < 1e-9);
  assert.equal(st.best.p.id, 3);
  assert.equal(st.pending, 1);
  assert.deepEqual(researchStats([row(1, null, 'pending')]), { analyzed: 0, total: 1, avg: null, best: null, pending: 1 });
  assert.deepEqual(researchStats(null), { analyzed: 0, total: 0, avg: null, best: null, pending: 0 });
});

test('scoreBins: 5 khoảng 20 điểm, 100 vào khoảng cuối, biên dưới thuộc khoảng trên', () => {
  const b = scoreBins([0, 19.99, 20, 59.5, 60, 79.99, 80, 100, null, 'x']);
  assert.deepEqual(b.map((x) => x.value), [2, 1, 1, 2, 2]);
  assert.deepEqual(b.map((x) => x.label), ['0–<20', '20–<40', '40–<60', '60–<80', '80–100']);
  assert.deepEqual(scoreBins([]).map((x) => x.value), [0, 0, 0, 0, 0]);
});

test('topParts: số API theo thứ tự Nhu cầu, Lợi nhuận, Ít cạnh tranh kèm mức màu; không tách được → null', () => {
  const a = {
    overallScore: 34.65, competitivenessScore: 36.72, analyzedAt: '2026-12-02T21:30:00',
    scoreBreakdown: [
      { component: 'profit', score: 0.486, weight: 0.1, points: 4.86, maxPoints: 10 },
      { component: 'demand', score: 0.295, weight: 0.45, points: 13.27, maxPoints: 45 },
      { component: 'competition', score: 0.367, weight: 0.45, points: 16.52, maxPoints: 45 },
    ],
  };
  assert.deepEqual(topParts({ price: 350000, cost: 180000 }, a), [
    { key: 'demand', label: 'Nhu cầu', score: 29.5, level: 'low' },
    { key: 'profit', label: 'Lợi nhuận', score: 48.6, level: 'mid' },
    { key: 'competition', label: 'Ít cạnh tranh', score: 36.7, level: 'mid' },
  ]);
  // kết quả cũ, sản phẩm sửa sau lần phân tích → không tách được
  assert.equal(topParts({ price: 1, cost: 1, updatedAt: '2026-12-09' }, { overallScore: 50, competitivenessScore: 50, analyzedAt: '2026-12-01' }), null);
  assert.equal(topParts({ price: 1 }, null), null);
});
