import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NONE, catKey, countCategories, filterProducts, groupStatus, matchQuery, ownedGroups, pickParams } from './productFilters.js';

const list = [
  { id: 1, name: 'Nhẫn bạc', category: 'Nhẫn', cost: 1, sourceCount: 1, readyContentId: 5, overallScore: 50 },
  { id: 2, name: 'Bông tai', category: 'Bông tai' },
  { id: 3, name: 'Áo thun', category: 'Thời trang nam' },
  { id: 4, name: 'Móc khóa', category: null },
  { id: 5, name: 'Phụ tùng', category: 'Phụ kiện ô tô' },
];

test('catKey: không danh mục → __none', () => {
  assert.equal(catKey({ category: '' }), NONE);
  assert.equal(catKey({ category: '  ' }), NONE);
  assert.equal(catKey({ category: 'Nhẫn' }), 'Nhẫn');
});

test('lọc theo nhóm, danh mục, __none, trạng thái và q', () => {
  const ids = (o) => filterProducts(list, o).map((p) => p.id);
  assert.deepEqual(ids({ group: 'jewelry' }), [1, 2]);
  assert.deepEqual(ids({ category: 'Bông tai', group: 'fashion' }), [2]); // danh mục thắng nhóm
  assert.deepEqual(ids({ category: NONE }), [4]);
  assert.deepEqual(ids({ group: 'other' }), [4, 5]);
  assert.deepEqual(ids({ group: 'industries' }), [1, 2, 3, 4, 5]); // khóa cũ: bỏ qua
  assert.deepEqual(ids({ filter: 'ready' }), [1]);
  assert.deepEqual(ids({ q: 'NHẪN' }), [1]);
  assert.equal(matchQuery({ name: 'x', description: 'quà tặng' }, 'quà'), true);
});

test('tìm không dấu, có dấu, chữ hoa, khoảng trắng hai đầu đều ra; đ/Đ như d; từ khóa trống thì không lọc', () => {
  const items = ['Bình giữ nhiệt', 'Máy rang hạt dẻ', 'Hộp cơm inox', 'Điện thoại', 'Ốp lưng'].map((name, id) => ({ id, name }));
  const ids = (q) => filterProducts(items, { q }).map((p) => p.id);
  ['binh giu nhiet', 'Bình giữ nhiệt', 'BINH GIU NHIET', '  bình giữ nhiệt '].forEach((q) => assert.deepEqual(ids(q), [0], q));
  assert.deepEqual(ids('may rang'), [1]);
  assert.deepEqual(ids('hop com'), [2]);
  ['dien thoai', 'ĐIỆN THOẠI', 'Dien'].forEach((q) => assert.deepEqual(ids(q), [3], q));
  assert.deepEqual(ids('không có'), []);
  assert.equal(ids('').length, 5);
  assert.equal(ids('   ').length, 5);
  assert.equal(items[0].name, 'Bình giữ nhiệt'); // không đổi dữ liệu gốc
});

test('ownedGroups: chỉ nhóm/danh mục có sản phẩm, Khác gồm tên lạ rồi Chưa phân loại', () => {
  const g = ownedGroups(countCategories(list));
  assert.deepEqual(g.map((x) => [x.key, x.count]), [['jewelry', 2], ['fashion', 1], ['other', 2]]);
  assert.deepEqual(g[0].cats.map((c) => c.name), ['Nhẫn', 'Bông tai']);
  assert.deepEqual(g[2].cats.map((c) => c.label), ['Phụ kiện ô tô', 'Chưa phân loại']);
  assert.equal(g.reduce((s, x) => s + x.count, 0), list.length);
  assert.deepEqual(ownedGroups({}), []);
});

test('groupStatus: đếm Sẵn sàng / Chưa giá vốn / Chưa phân tích trong một nhóm', () => {
  assert.deepEqual(groupStatus(list, 'jewelry').map((s) => [s.filter, s.count]), [['ready', 1], ['nosource', 1], ['unanalyzed', 1]]);
  assert.deepEqual(groupStatus(list, 'fashion').map((s) => s.count), [0, 1, 1]);
});

test('pickParams giữ q/filter/sort, xóa page, nhóm và danh mục loại trừ nhau', () => {
  const p = new URLSearchParams('q=a&filter=ready&sort=name&page=3&category=Nh%E1%BA%ABn');
  assert.equal(pickParams(p, { group: 'home' }).toString(), 'q=a&filter=ready&sort=name&group=home');
  assert.equal(pickParams(p, { category: NONE }).toString(), 'q=a&filter=ready&sort=name&category=__none');
  assert.equal(pickParams(p, {}).toString(), 'q=a&filter=ready&sort=name');
  assert.equal(pickParams(p, { group: 'industries' }).toString(), 'q=a&filter=ready&sort=name');
});
