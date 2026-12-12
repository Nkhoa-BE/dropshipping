import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COMPLIANCE_TABS, checkState, fieldLabel, pickContent, queueStats, reasonOf, riskOrder, sortedWarnings, summarize, tabOf, topRisk, topRules, versionLabel } from './complianceGroups.js';

const T0 = '2026-12-09T08:00:00';
const T1 = '2026-12-09T09:00:00';
const content = (o) => ({ id: 1, status: 'DRAFT', createdAt: T0, updatedAt: T0, ...o });
const check = (status, warnings = [], checkedAt = T0) => ({ status, checkedAt, warningDetails: warnings });
const W = (severity) => ({ severity });

const unchecked = { content: content({ id: 1 }), check: null };
const staleReady = { content: content({ id: 2, status: 'READY', updatedAt: T1 }), check: check('SAFE') };
const staleDraft = { content: content({ id: 3, updatedAt: T1 }), check: check('ERROR', [W('ERROR')]) };
const error = { content: content({ id: 4 }), check: check('ERROR', [W('ERROR'), W('WARNING')], T1) };
const warning = { content: content({ id: 5 }), check: check('WARNING', [W('WARNING'), W('WARNING'), W('WARNING')], T1) };
const safe = { content: content({ id: 6 }), check: check('SAFE', [], T1) };
const ROWS = [unchecked, staleReady, staleDraft, error, warning, safe];

test('pickContent: bản Sẵn sàng trước, không có thì bản mới nhất chưa lưu trữ', () => {
  const list = [content({ id: 1, createdAt: T0 }), content({ id: 2, createdAt: T1, status: 'ARCHIVED' }), content({ id: 3, createdAt: T0 })];
  assert.equal(pickContent({ readyContentId: 1 }, list).id, 1);
  assert.equal(pickContent({ readyContentId: null }, list).id, 3); // cùng createdAt → id lớn hơn; bỏ bản lưu trữ
  assert.equal(pickContent({}, [content({ status: 'ARCHIVED' })]), null);
});

test('tình trạng và tab loại trừ nhau', () => {
  assert.deepEqual(ROWS.map(checkState), ['UNCHECKED', 'STALE', 'STALE', 'CHECKED', 'CHECKED', 'CHECKED']);
  assert.deepEqual(ROWS.map(tabOf), ['pending', 'pending', 'pending', 'high', 'review', 'safe']); // bản ERROR đã đổi → chờ kiểm tra
  assert.deepEqual(COMPLIANCE_TABS.map((t) => t.label), ['Tất cả', 'Mức cao', 'Cần xem lại', 'Chờ kiểm tra', 'Không phát hiện']);
});

test('summarize: tình trạng cộng đủ số bản đang xét; kết quả chỉ tính bản đã kiểm tra (không gồm cần kiểm tra lại)', () => {
  const s = summarize(ROWS);
  assert.equal(s.UNCHECKED + s.STALE + s.CHECKED, s.total);
  assert.deepEqual([s.total, s.UNCHECKED, s.STALE, s.CHECKED], [6, 1, 2, 3]);
  assert.deepEqual([s.ERROR, s.WARNING, s.SAFE], [1, 1, 1]);
});

test('reasonOf: lý do trung thực theo READY/NHÁP cho bản cần kiểm tra lại', () => {
  assert.equal(reasonOf(unchecked), 'Bản này chưa được kiểm tra.');
  assert.match(reasonOf(staleReady), /^Có thay đổi sau lần kiểm tra \(có thể chỉ là đánh dấu Sẵn sàng\)\. Lần trước: Chưa phát hiện dấu hiệu rủi ro/);
  assert.match(reasonOf(staleDraft), /^Nội dung đã sửa sau lần kiểm tra\. Lần trước: Cảnh báo mức cao/);
  assert.match(reasonOf(error), /^2 cảnh báo, 1 mức cao, kiểm tra lúc /);
  assert.match(reasonOf(warning), /^3 cảnh báo, kiểm tra lúc /);
  assert.match(reasonOf(safe), /^Không có cảnh báo, kiểm tra lúc /);
});

test('versionLabel và thứ tự rủi ro: Mức cao → Cần xem lại → Chờ kiểm tra (cần kiểm tra lại trước) → Không phát hiện', () => {
  assert.equal(versionLabel(staleReady.content), 'Bản Sẵn sàng #2');
  assert.equal(versionLabel(unchecked.content), 'Bản Nháp #1');
  const ids = [...ROWS].reverse().sort((a, b) => riskOrder(a) - riskOrder(b)).map((r) => r.content.id);
  assert.deepEqual(ids, [4, 5, 3, 2, 1, 6]);
  const moreHigh = { content: content({ id: 7 }), check: check('ERROR', [W('ERROR'), W('ERROR')], T1) };
  const manyLow = { content: content({ id: 8 }), check: check('ERROR', [W('ERROR'), W('WARNING'), W('WARNING'), W('WARNING')], T1) };
  assert.ok(riskOrder(moreHigh) < riskOrder(manyLow)); // nhiều cảnh báo mức cao trước, dù tổng ít hơn
});

test('queueStats: 4 thẻ cộng đủ số bản, khớp tab; Chờ kiểm tra = mới + thay đổi; mẫu số Không phát hiện = số bản đã kiểm tra', () => {
  const s = queueStats(ROWS);
  assert.deepEqual(s, { total: 6, high: 1, review: 1, pending: 3, safe: 1, fresh: 1, changed: 2, checked: 3 });
  assert.equal(s.high + s.review + s.pending + s.safe, s.total);
  for (const k of ['high', 'review', 'pending', 'safe']) assert.equal(ROWS.filter((r) => tabOf(r) === k).length, s[k]);
  assert.deepEqual(queueStats([unchecked]), { total: 1, high: 0, review: 0, pending: 1, safe: 0, fresh: 1, changed: 0, checked: 0 });
});

test('topRisk: bản rủi ro nhất trong Mức cao / Cần xem lại; không có → null (bỏ qua bản cũ đã thay đổi)', () => {
  assert.equal(topRisk(ROWS), error);
  assert.equal(topRisk([warning, safe]), warning);
  assert.equal(topRisk([unchecked, staleDraft, safe]), null);
  assert.equal(topRisk([]), null);
});

test('sortedWarnings và fieldLabel', () => {
  const c = check('ERROR', [{ severity: 'WARNING', field: 'title' }, { severity: 'ERROR', field: 'keywords', itemIndex: 1 }]);
  assert.deepEqual(sortedWarnings(c).map((w) => w.severity), ['ERROR', 'WARNING']);
  assert.equal(fieldLabel(sortedWarnings(c)[0]), 'Từ khóa #2');
  assert.equal(fieldLabel({ field: 'description', itemIndex: null }), 'Mô tả');
  assert.deepEqual(sortedWarnings(null), []);
});

test('topRules: gộp theo message (hai mã cùng message là một dòng), AI gộp một dòng, chấm đỏ khi có mức cao', () => {
  const w = (ruleCode, severity, message, source = 'RULE') => ({ ruleCode, severity, message, source });
  const checks = [
    check('ERROR', [w('PHONE', 'ERROR', 'Không ghi số điện thoại'), w('PHONE', 'ERROR', 'Không ghi số điện thoại'), w(null, 'WARNING', 'Câu cường điệu', 'LLM')]),
    check('WARNING', [w('PHONE-REGEX', 'WARNING', 'Không ghi số điện thoại'), w('BEST', 'WARNING', 'Từ ngữ tuyệt đối'), w(null, 'WARNING', 'Khác', 'LLM')]),
    null,
  ];
  assert.deepEqual(topRules(checks), [
    { key: 'Không ghi số điện thoại', value: 3, high: true, label: 'Không ghi số điện thoại' },
    { key: 'LLM', value: 2, high: false, label: 'AI phát hiện' },
    { key: 'Từ ngữ tuyệt đối', value: 1, high: false, label: 'Từ ngữ tuyệt đối' },
  ]);
  assert.equal(topRules(checks, 1).length, 1);
  assert.deepEqual(topRules([]), []);
});
