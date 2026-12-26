// Chạy: npm test. Tên, mô tả hiển thị theo Contract V2.11 (nameVi/descriptionVi ưu tiên, không có thì bản gốc).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanText, displayDescription, displayName, hasVi } from './displayText.js';

const EN = 'Personalized Birthstone Ring';

test('displayName: có nameVi hợp lệ → nameVi (đã cắt khoảng trắng hai đầu)', () => {
  assert.equal(displayName({ name: EN, nameVi: 'Nhẫn đá sinh nhật cá nhân hóa' }), 'Nhẫn đá sinh nhật cá nhân hóa');
  assert.equal(displayName({ name: EN, nameVi: '  Nhẫn bạc \n' }), 'Nhẫn bạc');
  assert.equal(hasVi({ name: EN, nameVi: 'Nhẫn bạc' }), true);
});

test('displayName: nameVi rỗng, chỉ khoảng trắng, null, thiếu → name gốc', () => {
  for (const nameVi of ['', '   ', '\t\n', null, undefined]) {
    assert.equal(displayName({ name: EN, nameVi }), EN, JSON.stringify(nameVi));
    assert.equal(hasVi({ name: EN, nameVi }), false);
  }
  assert.equal(displayName({ name: EN }), EN);
});

test('displayName: nameVi sai kiểu (số, object, mảng, boolean) → name gốc, không lỗi', () => {
  for (const nameVi of [0, 123, { vi: 'Nhẫn' }, ['Nhẫn'], true]) {
    assert.equal(displayName({ name: EN, nameVi }), EN, JSON.stringify(nameVi));
    assert.equal(hasVi({ name: EN, nameVi }), false);
  }
});

test('displayName: item null/thiếu name → chuỗi rỗng, không lỗi', () => {
  assert.equal(displayName(null), '');
  assert.equal(displayName(undefined), '');
  assert.equal(displayName({}), '');
  assert.equal(hasVi(null), false);
});

test('displayDescription: descriptionVi ưu tiên; rỗng, khoảng trắng, sai kiểu, null → description gốc', () => {
  const d = 'Material: 925 silver';
  assert.equal(displayDescription({ description: d, descriptionVi: 'Chất liệu: bạc 925' }), 'Chất liệu: bạc 925');
  assert.equal(hasVi({ descriptionVi: 'Chất liệu: bạc 925' }, 'description'), true);
  for (const descriptionVi of ['', '  ', null, undefined, 42, { a: 1 }]) {
    assert.equal(displayDescription({ description: d, descriptionVi }), d, JSON.stringify(descriptionVi));
    assert.equal(hasVi({ descriptionVi }, 'description'), false);
  }
  // không có mô tả nào (hoặc description sai kiểu) → ''
  assert.equal(displayDescription({ description: null, descriptionVi: null }), '');
  assert.equal(displayDescription({ description: 7 }), '');
  assert.equal(displayDescription(null), '');
});

test('cleanText', () => {
  assert.equal(cleanText(' a '), 'a');
  assert.equal(cleanText(' '), null);
  assert.equal(cleanText(5), null);
});
