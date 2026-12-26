import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BENEFITS, CATALOG_SIZE, FEATURED, FEATURES, FOOTER_FEATURES, HERO_FACTS, LANDING_CATEGORIES, SAMPLE_PARTS,
  SAMPLE_PRODUCTS, SAMPLE_TOTAL, SITE_CONTACT, START_STEPS, catalogCostVnd, contactItems, contributionOf, round2,
} from './landingData.js';
import { JEWELRY } from '../api/categories.js';
import { formatDecimal, formatVnd } from '../utils/format.js';

test('cách chia điểm (ví dụ): trọng số 10/45/45, phần đóng góp làm tròn 2 chữ số cộng đúng điểm sản phẩm #1', () => {
  assert.equal(SAMPLE_TOTAL, FEATURED.score);
  assert.equal(FEATURED, SAMPLE_PRODUCTS[0]);
  assert.deepEqual(SAMPLE_PARTS.map((p) => p.weight), [0.10, 0.45, 0.45]);
  assert.deepEqual(SAMPLE_PARTS.map(contributionOf), [6.01, 13.3, 37.82]);
  assert.equal(round2(SAMPLE_PARTS.reduce((s, p) => s + contributionOf(p), 0)), SAMPLE_TOTAL);
  // Tính thẳng từ điểm thành phần (không làm tròn từng phần) cũng ra cùng điểm tổng
  assert.equal(round2(SAMPLE_PARTS.reduce((s, p) => s + p.score * p.weight, 0)), SAMPLE_TOTAL);
});

test('số mẫu hiển thị bằng dấu phẩy thập phân', () => {
  assert.equal(formatDecimal(SAMPLE_TOTAL), '57,13');
  assert.deepEqual(SAMPLE_PARTS.map((p) => formatDecimal(contributionOf(p))), ['6,01', '13,30', '37,82']);
  assert.deepEqual(SAMPLE_PRODUCTS.map((p) => formatVnd(p.cost)), ['215.000 ₫', '292.000 ₫', '78.000 ₫', '290.000 ₫']);
});

test('4 sản phẩm thật trong Kho: 4 danh mục khác nhau, có 1 trang sức, tên ≤ 40 ký tự, xếp theo hạng', () => {
  assert.equal(SAMPLE_PRODUCTS.length, 4);
  assert.equal(new Set(SAMPLE_PRODUCTS.map((p) => p.category)).size, 4);
  assert.equal(SAMPLE_PRODUCTS.filter((p) => JEWELRY.includes(p.category)).length, 1);
  SAMPLE_PRODUCTS.forEach((p) => {
    assert.ok(p.name.length <= 40, p.name);
    assert.match(p.imageUrl, /^https:\/\//);
    assert.match(p.referenceId, /^\d+$/);
    assert.ok(p.rank >= 1 && p.rank <= CATALOG_SIZE);
  });
  assert.deepEqual(SAMPLE_PRODUCTS.map((p) => p.rank), [2, 4, 12, 21]);
  for (let i = 1; i < SAMPLE_PRODUCTS.length; i++) assert.ok(SAMPLE_PRODUCTS[i - 1].score > SAMPLE_PRODUCTS[i].score);
});

test('giá nguồn quy đổi đúng như Kho (CatalogPricing: × 26.050, làm tròn HALF_UP đến 1.000 ₫)', () => {
  SAMPLE_PRODUCTS.forEach((p) => assert.equal(catalogCostVnd(p.sourceCostUsd), p.cost, p.name));
  assert.equal(catalogCostVnd(0.53), 14000); // 13.806,5 → 14.000
  assert.equal(catalogCostVnd(5.99), 156000); // 156.039,5 → 156.000
  assert.equal(catalogCostVnd(1.9), 49000); // 49.495 → 49.000
});

test('chân trang: cột Tính năng neo tới đúng thẻ có trong mục Lợi ích', () => {
  const anchors = new Set(BENEFITS.map((b) => `#${b.anchor}`));
  FOOTER_FEATURES.forEach((f) => assert.ok(anchors.has(f.href), f.href));
});

test('chân trang, cột Liên hệ: để trống thì ẩn; chỉ hiện trường có giá trị, email mailto:, hotline tel:', () => {
  assert.ok(Object.values(SITE_CONTACT).every((v) => v === '')); // không bịa thông tin
  assert.deepEqual(contactItems(), []);
  const items = contactItems({ email: ' hotro@vidu.vn ', hotline: '0901 234.567', hours: '' });
  assert.deepEqual(items.map((i) => i.key), ['email', 'hotline']);
  assert.equal(items[0].href, 'mailto:hotro@vidu.vn');
  assert.equal(items[1].href, 'tel:0901234567');
  assert.equal(contactItems({ hours: '8:00 – 17:00' })[0].href, undefined);
});

test('đủ 15 danh mục của Kho, thẻ Kho dùng hằng số duy nhất', () => {
  assert.equal(LANDING_CATEGORIES.length, 15);
  assert.equal(new Set(LANDING_CATEGORIES).size, 15);
  assert.equal(CATALOG_SIZE, 132);
  assert.ok(BENEFITS.find((b) => b.key === 'catalog').title.includes(String(CATALOG_SIZE)));
  assert.ok(SAMPLE_PRODUCTS.every((p) => LANDING_CATEGORIES.includes(p.category)));
});

test('nội dung bắt buộc: 3 bước bắt đầu, 5 bước có đầu vào/đầu ra, không nêu nguồn dữ liệu ở số liệu đầu trang', () => {
  assert.equal(START_STEPS.length, 3);
  assert.equal(FEATURES.length, 5);
  [...START_STEPS, ...FEATURES].forEach((s) => { assert.ok(s.input && s.output, s.title); });
  assert.ok(HERO_FACTS.every((f) => !/CJ/.test(f)));
  assert.equal(BENEFITS.length, 6);
});
