import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeSellers, featurePoints, greetingOf, latestSellers, todayLabel, weightedAvgMs, secondsText, durationChange, failRate, featureStatus } from './adminOverview.js';

test('greetingOf: sáng < 11 giờ, chiều < 18 giờ, tối từ 18 giờ', () => {
  const at = (h, m = 0) => new Date(2026, 11, 13, h, m);
  assert.equal(greetingOf(at(0)), 'Chào buổi sáng');
  assert.equal(greetingOf(at(10, 59)), 'Chào buổi sáng');
  assert.equal(greetingOf(at(11)), 'Chào buổi chiều');
  assert.equal(greetingOf(at(17, 59)), 'Chào buổi chiều');
  assert.equal(greetingOf(at(18)), 'Chào buổi tối');
  assert.equal(greetingOf(at(23, 59)), 'Chào buổi tối');
});

test('todayLabel: thứ + dd/MM/yyyy', () => {
  assert.equal(todayLabel(new Date(2026, 11, 13)), 'Chủ nhật, 13/12/2026');
  assert.equal(todayLabel(new Date(2026, 0, 5)), 'Thứ hai, 05/01/2026');
});

const U = [
  { id: 1, role: 'ADMIN', status: 'ACTIVE', createdAt: '2026-12-12T10:00:00' },
  { id: 2, role: 'USER', status: 'ACTIVE', createdAt: '2026-12-01T08:00:00' },
  { id: 3, role: 'USER', status: 'LOCKED', createdAt: '2026-12-11T08:00:00' },
  { id: 4, role: 'USER', status: 'ACTIVE', createdAt: '2026-12-11T08:00:00' },
  { id: 5, role: 'USER', status: 'ACTIVE', createdAt: '2026-11-20T08:00:00' },
];

test('activeSellers: bỏ Admin và tài khoản bị khóa', () => {
  assert.equal(activeSellers(U), 3);
  assert.equal(activeSellers([]), 0);
});

test('latestSellers: mới nhất trước, trùng thời điểm thì id lớn trước, bỏ Admin, tối đa n', () => {
  assert.deepEqual(latestSellers(U).map((u) => u.id), [4, 3, 2, 5]);
  assert.deepEqual(latestSellers(U, 2).map((u) => u.id), [4, 3]);
});

test('featurePoints: mỗi chức năng = thành công + lỗi; tổng 4 phần = total của điểm; thiếu chức năng → 0', () => {
  const pts = featurePoints([
    { from: '2026-12-01', total: 10, PRODUCT_RESEARCH_success: 3, PRODUCT_RESEARCH_failed: 1, CONTENT_GENERATION_success: 4, COMPLIANCE_CHECK_success: 1, COMPLIANCE_CHECK_failed: 0, COMPLIANCE_SUGGEST_success: 0, COMPLIANCE_SUGGEST_failed: 1 },
    { from: '2026-12-08', total: 0 },
  ]);
  assert.deepEqual(['PRODUCT_RESEARCH', 'CONTENT_GENERATION', 'COMPLIANCE_CHECK', 'COMPLIANCE_SUGGEST'].map((k) => pts[0][k]), [4, 4, 1, 1]);
  for (const p of pts) assert.equal(p.PRODUCT_RESEARCH + p.CONTENT_GENERATION + p.COMPLIANCE_CHECK + p.COMPLIANCE_SUGGEST, p.total);
});

test('weightedAvgMs: trung bình có trọng số theo total, bỏ chức năng 0 lượt / thời gian null', () => {
  const u = [
    { feature: 'A', total: 30, avgDurationMs: 1000 },
    { feature: 'B', total: 10, avgDurationMs: 5000 },
    { feature: 'C', total: 0, avgDurationMs: null },
    { feature: 'D', total: 5, avgDurationMs: null },
  ];
  assert.equal(weightedAvgMs(u), 2000);
  assert.equal(weightedAvgMs([{ total: 0, avgDurationMs: null }]), null);
  assert.equal(weightedAvgMs([]), null);
});

test('secondsText: 1 số lẻ, dưới 0,1 giây, null', () => {
  assert.equal(secondsText(3940), '3,9 giây');
  assert.equal(secondsText(2000), '2,0 giây');
  assert.equal(secondsText(60), '< 0,1 giây');
  assert.equal(secondsText(null), '—');
});

test('durationChange: nhanh hơn là tốt, chậm hơn là xấu, kỳ trước trống', () => {
  assert.deepEqual(
    [durationChange(3600, 3900).text, durationChange(3600, 3900).tone, durationChange(3600, 3900).dir],
    ['nhanh hơn 0,3 giây', 'good', -1]);
  assert.equal(durationChange(4200, 3900).tone, 'bad');
  assert.equal(durationChange(4200, 3900).text, 'chậm hơn 0,3 giây');
  assert.equal(durationChange(3920, 3900).text, 'không đổi');
  assert.equal(durationChange(3900, null).noBase, true);
  assert.equal(durationChange(null, 3900), null);
  assert.equal(durationChange(3900, 3900, false), null);
});

test('failRate và featureStatus: 0 lượt → null; ngưỡng tính "lớn hơn hoặc bằng" là ổn định', () => {
  assert.equal(failRate({ total: 40, failed: 2 }), 5);
  assert.equal(failRate({ total: 0, failed: 0 }), null);
  assert.equal(featureStatus({ total: 10, successRate: 80 }, 80), 'ok');
  assert.equal(featureStatus({ total: 10, successRate: 79.99 }, 80), 'low');
  assert.equal(featureStatus({ total: 0, successRate: null }, 80), null);
});

test('V2.15: #43 có 5 chức năng theo thứ tự cố định, CHATBOT ở cuối, mỗi chức năng có nhãn', async () => {
  const { FEATURE_KEYS } = await import('./adminOverview.js');
  const { AI_FEATURE } = await import('./labels.js');
  assert.deepEqual(FEATURE_KEYS, ['PRODUCT_RESEARCH', 'CONTENT_GENERATION', 'COMPLIANCE_CHECK', 'COMPLIANCE_SUGGEST', 'CHATBOT']);
  assert.equal(AI_FEATURE.CHATBOT, 'Chatbot');
  FEATURE_KEYS.forEach((k) => assert.ok(AI_FEATURE[k], k));
});

test('featurePoints: đủ 5 phần, tổng 5 phần bằng total của điểm', () => {
  const [p] = featurePoints([{ total: 12, PRODUCT_RESEARCH_success: 2, CONTENT_GENERATION_success: 3, COMPLIANCE_CHECK_failed: 1,
    COMPLIANCE_SUGGEST_success: 1, CHATBOT_success: 4, CHATBOT_failed: 1 }]);
  assert.equal(p.CHATBOT, 5);
  assert.equal(['PRODUCT_RESEARCH', 'CONTENT_GENERATION', 'COMPLIANCE_CHECK', 'COMPLIANCE_SUGGEST', 'CHATBOT'].reduce((s, k) => s + p[k], 0), 12);
});
