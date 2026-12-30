import test from 'node:test';
import assert from 'node:assert/strict';
import { contactItems, countSupplierCategories, filterSuppliers, suppliersInGroup, sortKey, sortSuppliers, sourceStats, supplierStats } from './supplierList.js';
import { initialsOf, supplierOptionLabel } from './supplier.js';

const S = [
  { id: 1, name: 'Xưởng Bạc Hà Nội', productCategories: ['Nhẫn', 'Vòng tay'], productCount: 1, leadTimeDays: 2, moq: 20 },
  { id: 2, name: 'CJ Dropshipping', productCategories: ['Đồ gia dụng nhà bếp', 'Nhẫn'], productCount: 5, leadTimeDays: 7 },
  { id: 3, name: 'an phát', productCategories: ['Đồ chơi trẻ em'], productCount: 1 },
  { id: 4, name: 'Bình Minh', productCategories: [], productCount: 0 },
];

test('initialsOf: 2 chữ đầu của 2 từ đầu, tên 1 từ → 1 chữ', () => {
  assert.equal(initialsOf({ name: 'CJ Dropshipping' }), 'CD');
  assert.equal(initialsOf({ name: 'xưởng bạc Nghĩa Ô' }), 'XB');
  assert.equal(initialsOf({ name: '  Đức   ánh ' }), 'ĐÁ');
  assert.equal(initialsOf({ name: 'Shopee' }), 'S');
  assert.equal(initialsOf({ name: '(Hà) Nội' }), 'HN');
  assert.equal(initialsOf({ name: '' }), '?');
  assert.equal(initialsOf(null), '?');
});

test('filterSuppliers: q không dấu, nhóm, danh mục (cat thắng group)', () => {
  const ids = (o) => filterSuppliers(S, o).map((s) => s.id);
  assert.deepEqual(ids({}), [1, 2, 3, 4]);
  assert.deepEqual(ids({ q: 'xuong bac' }), [1]);
  assert.deepEqual(ids({ group: 'jewelry' }), [1, 2]);
  assert.deepEqual(ids({ group: 'all' }), [1, 2, 3, 4]);
  assert.deepEqual(ids({ cat: 'Vòng tay', group: 'home' }), [1]);
  assert.deepEqual(ids({ q: 'cj', cat: 'Vòng tay' }), []);
  assert.deepEqual(filterSuppliers(null, {}), []);
});

test('sortSuppliers: mặc định productCount giảm dần rồi tên; name: A–Z; không đổi mảng gốc', () => {
  assert.deepEqual(sortSuppliers(S).map((s) => s.id), [2, 3, 1, 4]);
  assert.deepEqual(sortSuppliers(S, 'name').map((s) => s.id), [3, 4, 2, 1]);
  assert.deepEqual(S.map((s) => s.id), [1, 2, 3, 4]);
  assert.equal(sortKey('name'), 'name');
  assert.equal(sortKey('rating'), '');
});

test('supplierStats + sourceStats', () => {
  assert.deepEqual(supplierStats(S), { total: 4, leadN: 2, leadAvg: 4.5 });
  assert.deepEqual(supplierStats([{ leadTimeDays: null }, {}]), { total: 2, leadN: 0, leadAvg: null });
  assert.deepEqual(supplierStats(undefined), { total: 0, leadN: 0, leadAvg: null });
  assert.deepEqual(sourceStats([{ sourceCount: 2 }, { sourceCount: 0 }, {}]), { withSource: 1, total: 3 });
  assert.deepEqual(sourceStats(null), { withSource: 0, total: 0 });
});

test('contactItems: chỉ trường có dữ liệu, đúng thứ tự và liên kết', () => {
  const full = contactItems({ phone: '0912 345 678', email: 'a@b.vn', link: 'https://b.vn/', address: 'Kho 2', leadTimeDays: 3, moq: 1000 });
  assert.deepEqual(full.map((x) => x.key), ['phone', 'email', 'link', 'address', 'lead', 'moq']);
  assert.equal(full[0].href, 'tel:0912345678');
  assert.equal(full[1].href, 'mailto:a@b.vn');
  assert.equal(full[2].text, 'b.vn');
  assert.equal(full[2].external, true);
  assert.equal(full[3].href, undefined);
  assert.equal(full[4].text, 'Giao 3 ngày');
  assert.equal(full[5].text, 'Tối thiểu 1.000');
  assert.deepEqual(contactItems({ name: 'X', phone: ' ', email: '', link: null }), []);
  assert.deepEqual(contactItems({ leadTimeDays: 0 }).map((x) => x.text), ['Giao 0 ngày']);
});

test('menu Danh mục ở /suppliers: đếm nhà cung cấp theo danh mục, nhà cung cấp của nhóm', () => {
  assert.deepEqual(countSupplierCategories([...S, { id: 9, productCategories: ['Nhẫn', 'Nhẫn'] }]),
    { 'Nhẫn': 3, 'Vòng tay': 1, 'Đồ gia dụng nhà bếp': 1, 'Đồ chơi trẻ em': 1 });
  assert.deepEqual(suppliersInGroup(S, 'jewelry').map((s) => s.id), [2, 1]);
  assert.deepEqual(countSupplierCategories(null), {});
});

test('supplierOptionLabel: chỉ hiện tên; chỉ những tên trùng mới thêm mã', () => {
  const list = [
    { id: 1, name: 'Gia dụng Minh Phát', leadTimeDays: 5, moq: 10 }, { id: 2, name: 'CJ Dropshipping' },
    { id: 3, name: 'Xưởng A' }, { id: 4, name: 'xuong a' },
  ];
  assert.deepEqual(list.map((s) => supplierOptionLabel(s, list)), ['Gia dụng Minh Phát', 'CJ Dropshipping', 'Xưởng A (#3)', 'xuong a (#4)']);
});
