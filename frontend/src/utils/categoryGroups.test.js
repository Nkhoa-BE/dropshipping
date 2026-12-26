import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG_CATEGORIES, JEWELRY, countByCategory, isIndustry } from '../api/categories.js';
import { CATEGORY_GROUPS, GROUP_KEYS, OTHER, categoriesIn, groupCounts, groupLabel, groupMeta, groupOf, topByGroup, visibleGroups } from './categoryGroups.js';

test('bảng nhóm: đủ 15 danh mục Contract, mỗi danh mục đúng 1 nhóm, không thừa tên', () => {
  const all = CATEGORY_GROUPS.flatMap((g) => g.items);
  assert.equal(all.length, 15);
  assert.equal(new Set(all).size, 15);
  assert.deepEqual([...all].sort(), [...CATALOG_CATEGORIES].sort());
  CATALOG_CATEGORIES.forEach((c) => assert.equal(CATEGORY_GROUPS.filter((g) => g.items.includes(c)).length, 1, c));
  assert.deepEqual(CATEGORY_GROUPS.map((g) => [g.key, g.label, g.items.length]), [
    ['jewelry', 'Trang sức', 5], ['fashion', 'Thời trang', 2], ['home', 'Nhà cửa & đời sống', 4],
    ['outdoor', 'Giải trí & ngoài trời', 2], ['electronics', 'Điện tử & văn phòng', 2],
  ]);
  assert.deepEqual(GROUP_KEYS, ['jewelry', 'fashion', 'home', 'outdoor', 'electronics', 'other']);
  assert.equal(groupMeta('jewelry').label, 'Trang sức');
  assert.equal(groupLabel('other'), 'Khác');
  assert.equal(groupMeta('industries'), null); // khóa cũ không còn
});

test('nhóm Trang sức trùng JEWELRY; "không thuộc Trang sức" trùng isIndustry (ghi chú trang chi tiết Kho)', () => {
  assert.deepEqual(CATEGORY_GROUPS[0].items, JEWELRY);
  CATALOG_CATEGORIES.forEach((c) => assert.equal(groupOf(c) !== 'jewelry', isIndustry(c), c));
});

test('danh mục ngoài bảng (vd mới từ CJ) → nhóm Khác, không mất sản phẩm', () => {
  assert.equal(groupOf('Phụ kiện ô tô'), OTHER.key);
  assert.equal(groupOf(''), OTHER.key);
  assert.deepEqual(categoriesIn('other', { 'Phụ kiện ô tô': 2, Nhẫn: 3, 'Ấm trà': 1 }), ['Ấm trà', 'Phụ kiện ô tô']);
  assert.deepEqual(categoriesIn('fashion', {}), ['Thời trang nam', 'Thời trang nữ']);
});

test('tổng số sản phẩm theo nhóm = tổng Kho (kể cả danh mục lạ)', () => {
  const items = [...Array(132)].map((_, i) => ({ category: CATALOG_CATEGORIES[i % 15] }));
  items.push({ category: 'Phụ kiện ô tô' }, { category: 'Phụ kiện ô tô' });
  const g = groupCounts(countByCategory(items));
  assert.equal(Object.values(g).reduce((s, v) => s + v, 0), items.length);
  assert.equal(g.other, 2);
  assert.equal(g.jewelry, items.filter((i) => JEWELRY.includes(i.category)).length);
});

test('visibleGroups: 5 nhóm luôn có, Khác chỉ khi > 0; hideEmpty ẩn nhóm 0 mục', () => {
  assert.deepEqual(visibleGroups({ Nhẫn: 2 }).map((g) => g.key), ['jewelry', 'fashion', 'home', 'outdoor', 'electronics']);
  assert.deepEqual(visibleGroups({ Nhẫn: 2, Lạ: 1 }).map((g) => [g.key, g.count]).slice(-1), [['other', 1]]);
  assert.deepEqual(visibleGroups({}, { hideEmpty: true, totals: { jewelry: 3, home: 1, other: 0 } }).map((g) => g.key), ['jewelry', 'home']);
});

test('topByGroup: 3 sản phẩm hạng cao nhất mỗi nhóm', () => {
  const items = [
    { id: 1, category: 'Nhẫn', catalogRank: 9 }, { id: 2, category: 'Bông tai', catalogRank: 2 }, { id: 3, category: 'Nhẫn', catalogRank: 5 },
    { id: 4, category: 'Vòng tay', catalogRank: 1 }, { id: 5, category: 'Nhẫn', catalogRank: 30 }, { id: 6, category: 'Thú cưng', catalogRank: 3 },
  ];
  const t = topByGroup(items);
  assert.deepEqual(t.jewelry.map((i) => i.id), [4, 2, 3]);
  assert.deepEqual(t.home.map((i) => i.id), [6]);
  assert.deepEqual(t.fashion, []);
});
