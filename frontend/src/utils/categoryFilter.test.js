import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeGroup, applyPick, categoryNames, cleanGroupParam, filterModel, groupOf, inGroup } from './categoryFilter.js';

const counts = { Nhẫn: 12, 'Bông tai': 9, 'Thời trang nam': 4, 'Thời trang nữ': 6, 'Thú cưng': 3, 'Điện tử nhỏ': 5 };

test('categoryNames: 15 tên cố định rồi tên lạ (A–Z)', () => {
  const names = categoryNames({ ...counts, 'Zebra lạ': 1, 'Ấm lạ': 1 });
  assert.equal(names.length, 17);
  assert.deepEqual(names.slice(-2), ['Ấm lạ', 'Zebra lạ']);
});

test('filterModel: Tất cả + 5 nhóm; tab Tất cả không có chip; nhóm đang chọn chỉ hiện chip của nhóm', () => {
  const m = filterModel({ counts, total: 39 });
  assert.deepEqual(m.groups.map((g) => [g.key, g.count]), [['all', 39], ['jewelry', 21], ['fashion', 10], ['home', 3], ['outdoor', 0], ['electronics', 5]]);
  assert.deepEqual(m.chips, []);
  const f = filterModel({ counts, group: 'fashion' });
  assert.deepEqual(f.chips, [{ name: 'Thời trang nam', count: 4 }, { name: 'Thời trang nữ', count: 6 }]);
  assert.equal(filterModel({ counts, category: 'Thú cưng' }).group, 'home');
  assert.equal(filterModel({ counts, category: 'Thú cưng' }).chips.length, 4);
});

test('filterModel: Khác chỉ khi có; hideEmpty + groupTotals cho Nhà cung cấp', () => {
  assert.equal(filterModel({ counts: { ...counts, Lạ: 2 } }).groups.at(-1).key, 'other');
  const s = filterModel({ total: 3, groupTotals: { jewelry: 2, fashion: 0, home: 1, outdoor: 0, electronics: 0, other: 0 }, hideEmpty: true });
  assert.deepEqual(s.groups.map((g) => g.key), ['all', 'jewelry', 'home']);
});

test('activeGroup và liên kết cũ ?group=industries → Tất cả, URL tự bỏ group', () => {
  assert.equal(activeGroup('Nhẫn', 'fashion'), 'jewelry');
  assert.equal(activeGroup('', 'fashion'), 'fashion');
  assert.equal(activeGroup('', 'industries'), 'all');
  assert.equal(activeGroup('', 'jewelry'), 'jewelry'); // khóa cũ vẫn dùng được
  assert.equal(cleanGroupParam(new URLSearchParams('group=industries&q=a')).toString(), 'q=a');
  assert.equal(cleanGroupParam(new URLSearchParams('group=jewelry')), null);
  assert.equal(cleanGroupParam(new URLSearchParams('q=a')), null);
});

test('applyPick: chọn chip ghi danh mục + nhóm; bấm lại bỏ chọn nhưng giữ nhóm; chọn nhóm xóa danh mục', () => {
  const p = new URLSearchParams('page=3&q=x');
  const next = applyPick(p, { category: 'Thú cưng' });
  assert.equal(next.get('category'), 'Thú cưng');
  assert.equal(next.get('group'), 'home');
  assert.equal(next.get('page'), null);
  const off = applyPick(next, { category: 'Thú cưng' });
  assert.equal(off.get('category'), null);
  assert.equal(off.get('group'), 'home');
  assert.equal(applyPick(new URLSearchParams('category=Nh%E1%BA%ABn&group=jewelry'), { group: 'fashion' }).toString(), 'group=fashion');
  assert.equal(applyPick(new URLSearchParams('group=fashion'), { group: 'all' }).toString(), '');
  assert.equal(applyPick(new URLSearchParams(''), { category: 'Nhẫn' }, 'cat').get('cat'), 'Nhẫn');
});

test('inGroup và groupOf', () => {
  assert.equal(groupOf('Văn phòng phẩm'), 'electronics');
  assert.equal(inGroup('jewelry', ['Nhẫn']), true);
  assert.equal(inGroup('jewelry', ['Thú cưng']), false);
  assert.equal(inGroup('home', ['Nhẫn', 'Thú cưng']), true);
  assert.equal(inGroup('other', ['Phụ kiện lạ']), true);
  assert.equal(inGroup('all', []), true);
});
