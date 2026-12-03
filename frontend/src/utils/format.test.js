// Chạy: npm test. Số lẻ không phải tiền theo kiểu Việt Nam (U38): dấu phẩy thập phân, tiền giữ nguyên.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DASH, formatDecimal, formatPercent, formatScore, formatVnd } from './format.js';

test('formatDecimal dùng dấu phẩy thập phân và đủ số chữ số lẻ', () => {
  assert.equal(formatDecimal(33.04), '33,04');
  assert.equal(formatDecimal('45.67'), '45,67');
  assert.equal(formatDecimal(52.9, 1), '52,9');
  assert.equal(formatDecimal(5, 2), '5,00');
  assert.equal(formatDecimal(0.05, 2), '0,05');
  assert.equal(formatDecimal(1234.5, 2), '1.234,50');
  assert.equal(formatDecimal(-3.25, 1), '-3,3');
});

test('formatDecimal: rỗng hoặc không phải số → gạch ngang', () => {
  [null, undefined, '', 'abc', NaN, Infinity].forEach((v) => assert.equal(formatDecimal(v), DASH));
});

test('formatScore là 2 chữ số lẻ có dấu phẩy', () => {
  assert.equal(formatScore(33.04), '33,04');
  assert.equal(formatScore('78.4'), '78,40');
  assert.equal(formatScore(100), '100,00');
  assert.equal(formatScore(null), DASH);
});

test('tiền và phần trăm giữ cách hiển thị cũ', () => {
  assert.equal(formatVnd(1250000), '1.250.000 ₫');
  assert.equal(formatPercent(54.81), '54,81%');
});
