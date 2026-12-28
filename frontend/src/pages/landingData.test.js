import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  ADVICE, ASSISTANT_TOPICS, BENEFITS, CATALOG_SIZE, CATEGORY_COUNTS, CHALLENGES, FEATURED, FOOTER_FEATURES, FOOTER_SUPPORT,
  HERO_FACTS, LANDING_CATEGORIES, NAV, PROCESS, SAMPLE_CHAT, SAMPLE_PARTS, SAMPLE_PRODUCTS, SAMPLE_TOTAL, SITE_CONTACT,
  catalogCostVnd, contactItems, contributionOf, round2,
} from './landingData.js';
import { GROUP_ORDER } from '../utils/advisor.js';
import { FLOW } from '../utils/productSteps.js';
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

test('liên kết trong trang: chân trang, thanh trên, mục Khó khăn đều neo tới phần có thật', () => {
  const page = readFileSync(new URL('./LandingPage.jsx', import.meta.url), 'utf8');
  const anchors = new Set(BENEFITS.map((b) => b.anchor));
  const exists = (id) => anchors.has(id) || page.includes(`id="${id}"`);
  [...FOOTER_FEATURES, ...FOOTER_SUPPORT].filter((f) => f.href).forEach((f) => assert.ok(exists(f.href.slice(1)), f.href));
  NAV.forEach((n) => assert.ok(exists(n.id), n.id));
  [...page.matchAll(/href="#([\w-]+)"/g)].forEach(([, id]) => assert.ok(exists(id), id));
  CHALLENGES.forEach((c) => assert.ok(BENEFITS.some((b) => b.key === c.feature), c.feature));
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

test('Kho: 15 danh mục, số lượng từng danh mục cộng đúng 132 và khớp file seed của Backend', () => {
  assert.equal(LANDING_CATEGORIES.length, 15);
  assert.deepEqual(Object.keys(CATEGORY_COUNTS).sort(), [...LANDING_CATEGORIES].sort());
  assert.equal(Object.values(CATEGORY_COUNTS).reduce((a, b) => a + b, 0), CATALOG_SIZE);
  assert.ok(SAMPLE_PRODUCTS.every((p) => LANDING_CATEGORIES.includes(p.category)));

  const seed = new URL('../../../backend/src/main/resources/seed/catalog_products.json', import.meta.url);
  if (!existsSync(seed)) return; // chỉ có thư mục frontend
  const items = JSON.parse(readFileSync(seed, 'utf8'));
  assert.equal(items.length, CATALOG_SIZE);
  const counts = {};
  items.forEach((p) => { counts[p.category] = (counts[p.category] || 0) + 1; });
  assert.deepEqual(CATEGORY_COUNTS, counts);
});

test('tính năng khớp hệ thống: 5 bước như trang sản phẩm, 4 nhóm đề xuất như Cố vấn tài chính', () => {
  assert.equal(PROCESS.length, FLOW.length);
  assert.equal(ADVICE.length, GROUP_ORDER.length);
  assert.equal(BENEFITS.length, 6);
  BENEFITS.forEach((b) => assert.ok(b.text && b.how, b.key)); // mỗi thẻ nói rõ phần AI và phần quy tắc
  assert.equal(ASSISTANT_TOPICS.length, 4);
});

test('hội thoại ví dụ của Trợ lý AI: lãi mỗi đơn và lợi nhuận 30 ngày ra số tròn, đúng phép tính', () => {
  const c = SAMPLE_CHAT;
  assert.equal(c.price - c.cost, 120000);
  assert.equal(round2(((c.price - c.cost) / c.price) * 100), 40);
  assert.equal(c.revenue - c.expense, 1440000);
  assert.equal(round2(((c.revenue - c.expense) / c.revenue) * 100), 32);
});

test('nội dung không cam kết quá khả năng và không nêu nguồn dữ liệu ở phần mở đầu', () => {
  const page = readFileSync(new URL('./LandingPage.jsx', import.meta.url), 'utf8');
  const all = `${page}${JSON.stringify([HERO_FACTS, BENEFITS, PROCESS, CHALLENGES, ADVICE])}`.toLowerCase();
  ['đoán mò', 'việc tay', 'đáng bán', 'chọn bán ngay', 'đảm bảo tuân thủ', 'chắc chắn bán chạy', 'tối đa hóa', 'dự đoán chính xác']
    .forEach((s) => assert.ok(!all.includes(s), s));
  assert.ok(HERO_FACTS.every((f) => !/CJ/.test(f)));
});
