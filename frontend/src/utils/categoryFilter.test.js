import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeGroup, applyPick, categoryNames, filterModel, groupOf, inGroup } from './categoryFilter.js';
import { INDUSTRIES, JEWELRY } from '../api/categories.js';

const counts = { 'Nhẫn': 7, 'Bông tai': 12, 'Vòng tay': 30, 'Thú cưng': 9, 'Điện tử nhỏ': 74 };

test('Gom nhóm: 5 trang sức, còn lại là Ngành hàng khác', () => {
  JEWELRY.forEach((c) => assert.equal(groupOf(c), 'jewelry'));
  INDUSTRIES.forEach((c) => assert.equal(groupOf(c), 'industries'));
  assert.equal(groupOf('Phụ kiện lạ'), 'industries');
});

test('Tất cả hiện đủ 15 danh mục, số đếm từ dữ liệu', () => {
  const m = filterModel({ counts, total: 132 });
  assert.equal(m.group, 'all');
  assert.equal(m.chips.length, 15);
  assert.deepEqual(m.chips[0], { name: 'Nhẫn', count: 7 });
  assert.equal(m.chips.find((c) => c.name === 'Đồ gia đình').count, 0);
  assert.deepEqual(m.groups.map((g) => [g.key, g.count]), [['all', 132], ['jewelry', 49], ['industries', 83]]);
  assert.equal(m.showNote, false);
});

test('Tổng "Tất cả" mặc định bằng tổng các danh mục', () => {
  assert.equal(filterModel({ counts }).groups[0].count, 132);
});

test('Chọn nhóm: chỉ chip của nhóm, ghi chú chỉ ở Ngành hàng khác', () => {
  const j = filterModel({ counts, group: 'jewelry' });
  assert.equal(j.chips.length, 5);
  assert.equal(j.showNote, false);
  const i = filterModel({ counts, group: 'industries' });
  assert.equal(i.chips.length, 10);
  assert.equal(i.showNote, true);
  assert.equal(filterModel({ counts, category: 'Thú cưng' }).showNote, true);
  assert.equal(filterModel({ counts, group: 'xyz' }).group, 'all');
});

test('Danh mục đang chọn quyết định nhóm, bỏ qua ?group sai', () => {
  assert.equal(activeGroup('Nhẫn', 'industries'), 'jewelry');
  assert.equal(activeGroup('', 'industries'), 'industries');
  assert.equal(activeGroup('', ''), 'all');
});

test('Tên danh mục lạ của nhà cung cấp xếp vào Ngành hàng khác', () => {
  const names = categoryNames({ 'Zeta': 1, 'Alpha': 2, 'Nhẫn': 1 });
  assert.equal(names.length, 17);
  assert.deepEqual(names.slice(15), ['Alpha', 'Zeta']);
  const m = filterModel({ counts: { Alpha: 2 }, total: 3, groupTotals: { jewelry: 0, industries: 3 }, group: 'industries' });
  assert.equal(m.chips.length, 11);
  assert.deepEqual(m.groups.map((g) => g.count), [3, 0, 3]);
});

test('Bấm chip → đúng URL (Kho dùng category, giữ q/sort, xóa page)', () => {
  const p = new URLSearchParams('q=bac&sort=price&page=3');
  const next = applyPick(p, { category: 'Nhẫn' });
  assert.equal(next.get('category'), 'Nhẫn');
  assert.equal(next.get('group'), 'jewelry');
  assert.equal(next.get('q'), 'bac');
  assert.equal(next.get('sort'), 'price');
  assert.equal(next.has('page'), false);
  // Bấm lại chip đang chọn: bỏ danh mục, vẫn ở nhóm
  const off = applyPick(next, { category: 'Nhẫn' });
  assert.equal(off.has('category'), false);
  assert.equal(off.get('group'), 'jewelry');
});

test('Bấm nhóm → bỏ danh mục; "Tất cả" xóa group', () => {
  const p = new URLSearchParams('category=Nh%E1%BA%ABn&group=jewelry');
  assert.equal(applyPick(p, { group: 'industries' }).toString(), 'group=industries');
  assert.equal(applyPick(p, { group: 'all' }).toString(), '');
});

test('Nhà cung cấp dùng tham số cat', () => {
  const next = applyPick(new URLSearchParams('q=CJ'), { category: 'Thú cưng' }, 'cat');
  assert.equal(next.get('cat'), 'Thú cưng');
  assert.equal(next.has('category'), false);
  assert.equal(next.get('q'), 'CJ');
});

test('Lọc theo nhóm phía Frontend', () => {
  assert.equal(inGroup('jewelry', ['Nhẫn']), true);
  assert.equal(inGroup('jewelry', ['Thú cưng']), false);
  assert.equal(inGroup('industries', ['Nhẫn', 'Thú cưng']), true);
  assert.equal(inGroup('all', []), true);
  assert.equal(inGroup('', ['Nhẫn']), true);
});
