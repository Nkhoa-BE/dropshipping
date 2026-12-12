import { test } from 'node:test';
import assert from 'node:assert/strict';
import { menuContext, menuSource } from './categoryMenuSource.js';

test('ngữ cảnh: chỉ /products là sản phẩm của tôi; /products/:id và trang khác là Kho', () => {
  assert.equal(menuContext('/products'), 'products');
  assert.equal(menuContext('/products/7'), 'catalog');
  assert.equal(menuContext('/dashboard'), 'catalog');
  assert.equal(menuContext('/catalog'), 'catalog');
  assert.equal(menuContext('/suppliers'), 'suppliers');
  assert.equal(menuContext('/suppliers/7'), 'catalog');
});

test('nguồn Kho: đích /catalog, có ảnh, không ẩn nhóm rỗng; đánh dấu chỉ khi đang ở /catalog', () => {
  const s = menuSource('catalog', '/dashboard', '');
  assert.equal(s.groupUrl('home'), '/catalog?group=home');
  assert.equal(s.catUrl('Thú cưng'), `/catalog?category=${encodeURIComponent('Thú cưng')}`);
  assert.equal(s.tops, true);
  assert.equal(s.hideEmpty, false);
  assert.equal(s.current, null);
  assert.deepEqual(menuSource('catalog', '/catalog', '?category=Th%C3%BA%20c%C6%B0ng').current, { group: 'home', category: 'Thú cưng' });
});

test('nguồn Sản phẩm của tôi: ở lại /products, giữ q/filter/sort, bỏ page; nhóm của __none là Khác', () => {
  const s = menuSource('products', '/products', '?q=a&filter=ready&page=2&group=jewelry');
  assert.equal(s.allUrl, '/products?q=a&filter=ready');
  assert.equal(s.groupUrl('home'), '/products?q=a&filter=ready&group=home');
  assert.equal(s.catUrl('Nhẫn'), `/products?q=a&filter=ready&category=${encodeURIComponent('Nhẫn')}`);
  assert.equal(s.statusUrl('home', 'ready'), '/products?q=a&filter=ready&group=home');
  assert.equal(menuSource('products', '/products', '?filter=nocontent&sort=name').statusUrl('jewelry', 'unanalyzed'), '/products?filter=unanalyzed&sort=name&group=jewelry');
  assert.equal(s.tops, false);
  assert.equal(s.hideEmpty, true);
  assert.equal(s.allLabel, 'Tất cả sản phẩm của bạn');
  assert.deepEqual(s.current, { group: 'jewelry', category: '' });
  assert.deepEqual(menuSource('products', '/products', '?category=__none').current, { group: 'other', category: '__none' });
  assert.equal(menuSource('products', '/products', '').allUrl, '/products');
});

test('nguồn Nhà cung cấp: ở lại /suppliers, giữ q/sort; nhóm bỏ cat, danh mục bỏ group', () => {
  const s = menuSource('suppliers', '/suppliers', '?q=cj&sort=name&cat=Nh%E1%BA%ABn&group=home');
  assert.equal(s.allUrl, '/suppliers?q=cj&sort=name');
  assert.equal(s.groupUrl('jewelry'), '/suppliers?q=cj&sort=name&group=jewelry');
  assert.equal(s.catUrl('Vòng tay'), '/suppliers?q=cj&sort=name&cat=V%C3%B2ng+tay');
  assert.deepEqual(s.current, { group: 'jewelry', category: 'Nhẫn' });
  assert.deepEqual(menuSource('suppliers', '/suppliers', '?group=home').current, { group: 'home', category: '' });
  assert.equal(menuSource('suppliers', '/suppliers', '').allUrl, '/suppliers');
  assert.equal(s.tops, false);
  assert.equal(s.hideEmpty, true);
});

test('nguồn Công cụ AI: ở lại đúng trang công cụ (không sang Kho), giữ q/tab, bỏ page; đếm như Sản phẩm của tôi', () => {
  for (const t of ['research', 'content', 'compliance']) {
    const path = `/tools/${t}`;
    assert.equal(menuContext(path), 'tools');
    const s = menuSource('tools', path, '?tab=pending&q=a&page=3&category=Nh%E1%BA%ABn');
    assert.equal(s.allUrl, `${path}?tab=pending&q=a`);
    assert.equal(s.groupUrl('home'), `${path}?tab=pending&q=a&group=home`);
    assert.equal(s.catUrl('Thú cưng'), `${path}?tab=pending&q=a&category=${encodeURIComponent('Thú cưng').replace(/%20/g, '+')}`);
    assert.deepEqual(s.current, { group: 'jewelry', category: 'Nhẫn' });
    assert.equal(s.hideEmpty, true);
    assert.equal(s.tops, false);
  }
  assert.equal(menuContext('/tools'), 'catalog');
  assert.deepEqual(menuSource('tools', '/tools/content', '?group=home').current, { group: 'home', category: '' });
});
