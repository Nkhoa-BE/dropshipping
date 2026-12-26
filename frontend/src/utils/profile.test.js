// Chạy: npm test  (node --test, không cần thư viện). Thông tin cá nhân (#59, #60, Contract V2.9 A.1.7).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NAME_MAX, displayName, initialOf, validateProfile } from './profile.js';

const ok = (form) => {
  const r = validateProfile(form);
  assert.deepEqual(r.errors, {}, JSON.stringify(form));
  return r.body;
};
const err = (form) => validateProfile(form).errors;

test('bỏ khoảng trắng hai đầu, rỗng hoặc chỉ khoảng trắng → null, luôn đủ 3 trường', () => {
  assert.deepEqual(ok({ fullName: '  Nguyễn Văn Khoa ', phone: ' 0912345678 ', shopName: '   ' }),
    { fullName: 'Nguyễn Văn Khoa', phone: '0912345678', shopName: null });
  assert.deepEqual(ok({}), { fullName: null, phone: null, shopName: null });
});

test('họ tên, tên cửa hàng: đúng 100 ký tự được, 101 ký tự báo lỗi đúng ô (tính sau khi bỏ khoảng trắng)', () => {
  const s100 = 'a'.repeat(NAME_MAX);
  ok({ fullName: s100, shopName: s100 });
  ok({ fullName: `  ${s100}  ` });
  const e = err({ fullName: `${s100}b`, shopName: `${s100}b` });
  assert.ok(e.fullName && e.shopName);
  assert.equal(e.phone, undefined);
});

test('số điện thoại hợp lệ theo ^\+?[0-9]{8,19}$', () => {
  for (const phone of ['0912345678', '+84912345678', '12345678', '1234567890123456789', '+1234567890123456789', '']) ok({ phone });
});

test('số điện thoại sai: dấu cách, chấm, gạch, ngoặc, chữ, + không ở đầu, 2 dấu +, 7 hoặc 20 chữ số', () => {
  for (const phone of ['0912 345 678', '0912.345.678', '0912-345-678', '(028)12345678', '09123abc78', '0912+345678', '++84912345678',
    '1234567', '12345678901234567890', '+']) {
    assert.ok(err({ phone }).phone, phone);
  }
});

test('tên hiện: có họ tên thì dùng họ tên, không thì email', () => {
  assert.equal(displayName({ email: 'khoa@example.com', fullName: 'Nguyễn Văn Khoa' }), 'Nguyễn Văn Khoa');
  assert.equal(displayName({ email: 'khoa@example.com', fullName: null }), 'khoa@example.com');
  assert.equal(displayName({ email: 'khoa@example.com', fullName: '  ' }), 'khoa@example.com');
});

test('chữ đại diện: chữ đầu của tên (từ cuối), không có họ tên thì chữ đầu email', () => {
  assert.equal(initialOf({ email: 'khoa@example.com', fullName: 'Nguyễn Văn Khoa' }), 'K');
  assert.equal(initialOf({ email: 'khoa@example.com', fullName: 'trần thị ánh' }), 'Á');
  assert.equal(initialOf({ email: 'duy@example.com' }), 'D');
  assert.equal(initialOf(null), '?');
});
