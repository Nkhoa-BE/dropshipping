// Chạy: npm test. Danh mục Kho theo Contract V2.12 (F.8) và hình minh họa theo danh mục.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG_CATEGORIES, CATEGORY_GROUPS, INDUSTRIES, JEWELRY, countByCategory, isIndustry } from '../api/categories.js';
import { DEFAULT_ART, INDUSTRY_ART, iconFor, industriesWithoutArt, jewelryKind, visualOf } from './categoryArt.js';

const F8 = [
  'Nhẫn', 'Bông tai', 'Dây chuyền & mặt dây', 'Vòng tay', 'Bộ trang sức',
  'Đồ gia dụng nhà bếp', 'Đồ gia đình', 'Mỹ phẩm và chăm sóc da', 'Thời trang nam', 'Thời trang nữ',
  'Đồ chơi trẻ em', 'Thể thao và dã ngoại', 'Điện tử nhỏ', 'Văn phòng phẩm', 'Thú cưng',
];

test('15 danh mục đúng tên và thứ tự Contract F.8; 5 trang sức + 10 ngành, không trùng', () => {
  assert.deepEqual(CATALOG_CATEGORIES, F8);
  assert.equal(JEWELRY.length, 5);
  assert.equal(INDUSTRIES.length, 10);
  assert.equal(JEWELRY.filter((c) => INDUSTRIES.includes(c)).length, 0);
  assert.equal(new Set(CATALOG_CATEGORIES).size, 15);
  assert.deepEqual(CATEGORY_GROUPS.map((g) => [g.label, g.items]), [['Trang sức', JEWELRY], ['Ngành hàng khác', INDUSTRIES]]);
  assert.equal(isIndustry('Thú cưng'), true);
  assert.equal(isIndustry('Nhẫn'), false);
  assert.equal(isIndustry(null), false);
});

test('countByCategory đếm từ dữ liệu #49, không giới hạn kích thước kho', () => {
  const items = [...Array(132)].map((_, i) => ({ category: CATALOG_CATEGORIES[i % 15] }));
  const m = countByCategory(items);
  assert.equal(Object.values(m).reduce((s, n) => s + n, 0), 132);
  assert.equal(m['Nhẫn'], 9); // 132 = 15 × 8 + 12 → 12 danh mục đầu có 9
  assert.equal(m['Thú cưng'], 8);
  assert.deepEqual(countByCategory(null), {});
});

test('mọi ngành có icon riêng, không trùng nhau, sắc độ là số', () => {
  assert.deepEqual(industriesWithoutArt(), []);
  const icons = INDUSTRIES.map((c) => INDUSTRY_ART[c].icon);
  assert.equal(new Set(icons).size, 10);
  INDUSTRIES.forEach((c) => {
    const v = visualOf(c, c);
    assert.equal(v.type, 'icon', c);
    assert.equal(v.icon, INDUSTRY_ART[c].icon);
    assert.ok(Number.isFinite(v.hue));
    assert.equal(iconFor(c), INDUSTRY_ART[c].icon);
  });
});

test('ngành không xét tên sản phẩm: "Key ring holder" thuộc Đồ gia đình không bị vẽ thành nhẫn', () => {
  assert.deepEqual(visualOf('Đồ gia đình', 'Key ring holder'), { type: 'icon', icon: 'sofa', hue: INDUSTRY_ART['Đồ gia đình'].hue });
  assert.equal(visualOf('Thời trang nữ', 'Pearl necklace set').icon, 'bag');
});

test('5 danh mục trang sức vẽ đúng kiểu hình', () => {
  assert.deepEqual(JEWELRY.map((c) => visualOf(c, c).kind), ['ring', 'earring', 'necklace', 'bracelet', 'set']);
  JEWELRY.forEach((c) => assert.equal(visualOf(c, c).type, 'jewelry'));
  assert.equal(jewelryKind(null, 'Silver Bangle'), 'bracelet');
});

test('danh mục lạ, null, rỗng, sai kiểu → hình mặc định, không lỗi', () => {
  assert.deepEqual(visualOf('Khác', 'Sản phẩm xyz'), DEFAULT_ART);
  assert.equal(visualOf('Ô tô xe máy').icon, 'tag');
  assert.equal(visualOf('Túi xách').icon, 'bag'); // danh mục tự nhập vẫn đoán theo từ khóa như trước
  assert.deepEqual(visualOf(null, null), { type: 'jewelry', kind: 'gem', hue: 220 });
  assert.deepEqual(visualOf('', '   '), { type: 'jewelry', kind: 'gem', hue: 220 });
  assert.doesNotThrow(() => visualOf(123, { a: 1 }));
  assert.equal(iconFor(undefined, undefined), 'tag');
});
