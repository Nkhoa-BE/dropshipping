import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG_CATEGORIES } from '../api/categories.js';
import { CATEGORY_REQUIRED, OTHER, categoryError, categoryValue, toCategoryChoice } from './productCategory.js';

test('mở form: danh mục có sẵn chọn đúng, tên ngoài danh sách vào "Khác" nguyên văn, trống thì chưa chọn', () => {
  CATALOG_CATEGORIES.forEach((c) => assert.deepEqual(toCategoryChoice(c), { pick: c, custom: '' }));
  assert.deepEqual(toCategoryChoice('Phụ kiện ô tô'), { pick: OTHER, custom: 'Phụ kiện ô tô' });
  assert.deepEqual(toCategoryChoice('thú cưng'), { pick: OTHER, custom: 'thú cưng' }); // khác chữ hoa: không tự đổi
  [null, undefined, '', '  '].forEach((c) => assert.deepEqual(toCategoryChoice(c), { pick: '', custom: '' }));
});

test('mở form rồi lưu không đổi: giá trị gửi đi giữ nguyên, không báo lỗi', () => {
  [...CATALOG_CATEGORIES, 'Phụ kiện ô tô', 'thú cưng', 'Khác', 'điện thoại', null].forEach((c) => {
    const choice = toCategoryChoice(c);
    assert.equal(categoryValue(choice), c);
    assert.equal(categoryError(choice, c), '');
  });
});

test('chọn "Khác": bắt buộc nhập tên thật, bỏ khoảng trắng hai đầu, giữ dấu, không gửi chữ "Khác" hay mã nội bộ', () => {
  ['', '   ', 'Khác', ' KHÁC ', 'khac', OTHER].forEach((custom) => assert.equal(categoryError({ pick: OTHER, custom }), CATEGORY_REQUIRED, custom));
  const ok = { pick: OTHER, custom: '  Đồ thờ cúng ' };
  assert.equal(categoryError(ok), '');
  assert.equal(categoryValue(ok), 'Đồ thờ cúng');
});

test('chuyển từ "Khác" sang danh mục có sẵn hoặc để trống: tên tự nhập cũ không được gửi', () => {
  assert.equal(categoryValue({ pick: 'Thú cưng', custom: 'Đồ thờ cúng' }), 'Thú cưng');
  assert.equal(categoryValue({ pick: '', custom: 'Đồ thờ cúng' }), null);
  assert.equal(categoryError({ pick: 'Thú cưng', custom: '' }), '');
});
