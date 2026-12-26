import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contentKey, contentOptionLabel, ownContents, ownProduct, replaceContent } from './contentSync.js';

const ready = { id: 73, productId: 9, status: 'READY', title: 'Bóng mát-xa silicon gai nhỏ', updatedAt: '2026-12-05T08:00:00' };
const other = { id: 70, productId: 9, status: 'ARCHIVED', title: 'Bản cũ', updatedAt: '2026-12-01T08:00:00' };

test('lưu #21: bản READY thành NHÁP với tiêu đề mới, ô chọn đổi nhãn theo', () => {
  const saved = { ...ready, status: 'DRAFT', title: 'Bóng mát-xa silicon, hỗ trợ thư giãn', updatedAt: '2026-12-05T08:05:00' };
  const list = replaceContent([ready, other], saved);
  assert.deepEqual(list.map((c) => c.id), [73, 70]); // giữ thứ tự
  assert.equal(list[0], saved);
  assert.equal(list[1], other);
  assert.equal(contentOptionLabel(ready), '#73 · SẴN SÀNG · Bóng mát-xa silicon gai nhỏ');
  assert.equal(contentOptionLabel(list[0]), '#73 · NHÁP · Bóng mát-xa silicon, hỗ trợ thư giãn');
});

test('replaceContent: id dạng chuỗi vẫn khớp; không có trong danh sách hoặc thiếu dữ liệu thì giữ nguyên', () => {
  assert.equal(replaceContent([ready], { ...ready, id: '73', title: 'X' })[0].title, 'X');
  const list = [ready];
  assert.deepEqual(replaceContent(list, { id: 99 }), [ready]);
  assert.equal(replaceContent(null, ready), null);
  assert.equal(replaceContent(list, null), list);
});

test('contentOptionLabel cắt tiêu đề 50 ký tự, thiếu tiêu đề không lỗi', () => {
  assert.equal(contentOptionLabel({ id: 1, status: 'DRAFT', title: 'a'.repeat(80) }), `#1 · NHÁP · ${'a'.repeat(50)}`);
  assert.equal(contentOptionLabel({ id: 2, status: 'DRAFT' }), '#2 · NHÁP · ');
});

test('contentKey chỉ đổi khi bản đã lưu đổi (tải lại cùng dữ liệu không nạp lại form)', () => {
  assert.equal(contentKey(ready), contentKey({ ...ready }));
  assert.notEqual(contentKey(ready), contentKey({ ...ready, updatedAt: '2026-12-05T08:05:00' }));
  assert.notEqual(contentKey(ready), contentKey({ ...ready, status: 'DRAFT' }));
  assert.equal(contentKey(null), '');
});

test('ownProduct: dữ liệu của sản phẩm trước (đang tải sản phẩm mới) bị bỏ, không hiện tên sai ở đầu trang', () => {
  const prev = { id: 5, name: 'Nhẫn bạc' };
  assert.equal(ownProduct(prev, '9'), null);
  assert.equal(ownProduct(prev, '5'), prev);
  assert.equal(ownProduct(null, '5'), null);
});

test('ownContents: danh sách của sản phẩm khác bị bỏ; danh sách rỗng hợp lệ', () => {
  assert.equal(ownContents([ready, other], '9').length, 2);
  assert.equal(ownContents([{ ...ready, productId: 5 }], '9'), null);
  assert.deepEqual(ownContents([], '9'), []);
  assert.equal(ownContents(null, '9'), null);
});
