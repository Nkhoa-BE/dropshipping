import test from 'node:test';
import assert from 'node:assert/strict';
import { fileError, fitSize, MAX_FILE_BYTES, productImageUrl } from './productImage.js';

test('fileError: chỉ nhận JPG, PNG, WebP dưới 15 MB', () => {
  assert.equal(fileError({ type: 'image/png', size: 10 }), '');
  assert.match(fileError({ type: 'image/svg+xml', size: 10 }), /JPG/);
  assert.match(fileError({ type: 'image/jpeg', size: MAX_FILE_BYTES + 1 }), /15 MB/);
});

test('fitSize: thu cạnh dài về 800, giữ tỷ lệ, không phóng to', () => {
  assert.deepEqual(fitSize(4000, 3000), { width: 800, height: 600 });
  assert.deepEqual(fitSize(300, 200), { width: 300, height: 200 });
  assert.deepEqual(fitSize(1, 5000), { width: 1, height: 800 });
});

test('productImageUrl: ảnh tự thêm trước, rồi ảnh CJ, không có thì null', () => {
  const cj = { r1: 'https://cj.test/a.jpg' };
  assert.equal(productImageUrl({ imageUrl: '/api/product-images/x', referenceId: 'r1' }, cj, 'http://api'), 'http://api/api/product-images/x');
  assert.equal(productImageUrl({ imageUrl: null, referenceId: 'r1' }, cj, 'http://api'), 'https://cj.test/a.jpg');
  assert.equal(productImageUrl({ referenceId: null }, cj, 'http://api'), null);
  assert.equal(productImageUrl(undefined, undefined, 'http://api'), null);
});
