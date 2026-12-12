import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeSellers, featurePoints, greetingOf, latestSellers, todayLabel } from './adminOverview.js';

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
