import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changeOf, marginChangeOf } from './periods.js';

const NBSP = '\u00A0';

test('changeOf: % so với kỳ trước, chi phí tăng là xấu', () => {
  assert.equal(changeOf(110, null), null);
  assert.equal(changeOf(110, 0).noBase, true);
  assert.deepEqual([changeOf(110, 100).text, changeOf(110, 100).tone], ['10,0%', 'good']);
  assert.equal(changeOf(110, 100, false).tone, 'bad');
  assert.equal(changeOf(100000, 10).text, '> 999%');
});

test('changeOf: kỳ trước âm → chênh lệch tuyệt đối bằng ₫, không hiện %', () => {
  const up = changeOf(200000, -1000000);
  assert.equal(up.money, true);
  assert.equal(up.dir, 1);
  assert.equal(up.tone, 'good');
  assert.equal(up.text, `+1.200.000${NBSP}₫`);
  assert.doesNotMatch(up.text, /%/);
  const down = changeOf(-1500000, -1000000);
  assert.deepEqual([down.dir, down.tone, down.text], [-1, 'bad', `−500.000${NBSP}₫`]);
  assert.equal(changeOf(-1000000, -1000000).sr, 'Không đổi');
});

test('marginChangeOf: điểm %, không chia', () => {
  assert.equal(marginChangeOf(30, 20, false), null);
  assert.equal(marginChangeOf(30, null, true).noBase, true);
  assert.equal(marginChangeOf(30, 20, true).text, '10,0 điểm %');
});
