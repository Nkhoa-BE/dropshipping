import test from 'node:test';
import assert from 'node:assert/strict';
import { countCaretTokens, formatMoneyDisplay, isNegativeMoney, parseMoneyInput } from './moneyInputUtils.js';

test('BUG-01: giữ dấu âm khi nhập hoặc dán -100, không chuyển thành 100', () => {
  assert.equal(parseMoneyInput('-100'), '-100');
  assert.equal(formatMoneyDisplay('-100'), '-100');
  assert.equal(isNegativeMoney('-100'), true);
});

test('BUG-01: giữ dấu âm với số có dấu phân cách, khoảng trắng hoặc dấu trừ Unicode', () => {
  assert.equal(parseMoneyInput('-100.000'), '-100000');
  assert.equal(formatMoneyDisplay('-100000'), '-100.000');
  assert.equal(parseMoneyInput('−250000'), '-250000');
  assert.equal(parseMoneyInput('–50.000'), '-50000');
  assert.equal(parseMoneyInput('  - 100'), '-100');
  assert.equal(parseMoneyInput('-'), '-');
  assert.equal(formatMoneyDisplay('-'), '-');
  assert.equal(isNegativeMoney('-'), true);
});

test('BUG-01: giữ dấu âm cho -0 và số âm có số 0 đứng đầu', () => {
  assert.equal(parseMoneyInput('-0'), '-0');
  assert.equal(formatMoneyDisplay('-0'), '-0');
  assert.equal(isNegativeMoney('-0'), true);
  assert.equal(parseMoneyInput('-000100'), '-100');
});

test('giá trị số âm luôn không đạt điều kiện lưu (> 0) của các form dùng MoneyInput', () => {
  for (const raw of ['-100', '-100.000', '-', '-0', '−50']) {
    const parsed = parseMoneyInput(raw);
    assert.equal(Number(parsed) > 0, false, `expected ${raw} -> ${parsed} to fail > 0 check`);
  }
});

test('giữ nguyên hành vi cho số dương, số 0, giá trị rỗng và định dạng từ Backend', () => {
  assert.equal(parseMoneyInput(''), '');
  assert.equal(parseMoneyInput('0'), '0');
  assert.equal(parseMoneyInput('000'), '0');
  assert.equal(parseMoneyInput('00120000'), '120000');
  assert.equal(parseMoneyInput('2.000.000'), '2000000');
  assert.equal(parseMoneyInput('123456789012345'), '1234567890123');
  assert.equal(formatMoneyDisplay(''), '');
  assert.equal(formatMoneyDisplay(null), '');
  assert.equal(formatMoneyDisplay('0'), '0');
  assert.equal(formatMoneyDisplay('2000000'), '2.000.000');
  assert.equal(formatMoneyDisplay('289000.00'), '289.000');
  assert.equal(isNegativeMoney(''), false);
  assert.equal(isNegativeMoney('0'), false);
  assert.equal(isNegativeMoney('100'), false);
});

test('countCaretTokens đếm cả dấu âm ở đầu để giữ vị trí con trỏ đúng', () => {
  assert.equal(countCaretTokens('-1.000', 0), 0);
  assert.equal(countCaretTokens('-1.000', 1), 1);
  assert.equal(countCaretTokens('-1.000', 2), 2);
  assert.equal(countCaretTokens('-1.000', 4), 3);
  assert.equal(countCaretTokens('1.000', 2), 1);
});
