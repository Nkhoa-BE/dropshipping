import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COMPLIANCE_TABS, checkState, pickContent, reasonOf, riskOrder, summarize, tabOf, versionLabel } from './complianceGroups.js';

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
  assert.deepEqual(ROWS.map(tabOf), ['unchecked', 'stale', 'stale', 'warn', 'warn', 'safe']);
  assert.deepEqual(COMPLIANCE_TABS.map((t) => t.label), ['Cần kiểm tra lại', 'Chưa kiểm tra', 'Có cảnh báo', 'Không phát hiện']);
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

test('versionLabel và thứ tự rủi ro trong tab Có cảnh báo', () => {
  assert.equal(versionLabel(staleReady.content), 'Bản Sẵn sàng #2');
  assert.equal(versionLabel(unchecked.content), 'Bản Nháp #1');
  assert.ok(riskOrder(error) < riskOrder(warning)); // mức cao trước dù ít cảnh báo hơn
  assert.equal(riskOrder(safe), 0);
});
