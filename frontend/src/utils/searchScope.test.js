import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scopeOf, searchScope } from './searchScope.js';

test('Kho: /catalog và /catalog/:id tìm trong Kho', () => {
  for (const p of ['/catalog', '/catalog/42']) {
    const s = searchScope(p);
    assert.equal(s.scope, 'catalog');
    assert.equal(s.placeholder, 'Tìm trong Kho sản phẩm… ( / )');
    assert.equal(s.buildUrl('nhẫn'), `/catalog?q=${encodeURIComponent('nhẫn')}`);
  }
});

test('Kho: giữ danh mục đang lọc và điền sẵn q', () => {
  const s = searchScope('/catalog', '?category=Nh%E1%BA%ABn&q=b%E1%BA%A1c');
  assert.equal(s.initialQuery, 'bạc');
  assert.equal(s.buildUrl(' vàng '), `/catalog?category=${encodeURIComponent('Nhẫn')}&q=v%C3%A0ng`);
  assert.equal(s.buildUrl(''), `/catalog?category=${encodeURIComponent('Nhẫn')}`);
  // Đang xem cả nhóm (không chọn danh mục): tìm vẫn giữ nhóm
  assert.equal(searchScope('/catalog', '?group=fashion').buildUrl('áo'), `/catalog?group=fashion&q=${encodeURIComponent('áo')}`);
  assert.equal(searchScope('/catalog', '?group=jewelry&category=Nh%E1%BA%ABn').buildUrl(''), `/catalog?group=jewelry&category=${encodeURIComponent('Nhẫn')}`);
});

test('Nhà cung cấp: /suppliers* tìm nhà cung cấp', () => {
  for (const p of ['/suppliers', '/suppliers/7']) {
    const s = searchScope(p, '?q=CJ');
    assert.equal(s.scope, 'suppliers');
    assert.equal(s.placeholder, 'Tìm nhà cung cấp… ( / )');
    assert.equal(s.buildUrl('CJ'), '/suppliers?q=CJ');
  }
  assert.equal(searchScope('/suppliers', '?q=CJ').initialQuery, 'CJ');
  assert.equal(searchScope('/suppliers/7', '?q=CJ').initialQuery, '');
});

test('Sản phẩm và các trang người bán khác tìm sản phẩm của bạn', () => {
  for (const p of ['/products', '/products/3', '/dashboard', '/account', '/', '/research', '/tools', '/tools/abc']) {
    const s = searchScope(p);
    assert.equal(s.scope, 'products');
    assert.equal(s.placeholder, 'Tìm sản phẩm của bạn… ( / )');
    assert.equal(s.buildUrl('áo'), '/products?q=%C3%A1o');
    assert.equal(s.buildUrl('  '), '/products');
  }
  assert.equal(searchScope('/products', '?q=t%C3%BAi&filter=ready').initialQuery, 'túi');
  assert.equal(searchScope('/dashboard', '?q=x').initialQuery, '');
});

test('Không nhầm đường dẫn có tiền tố giống', () => {
  assert.equal(scopeOf('/catalogue'), 'products');
  assert.equal(scopeOf('/suppliersx'), 'products');
});

test('Nhà cung cấp: tìm giữ nhóm đang chọn', () => {
  assert.equal(searchScope('/suppliers', '?group=jewelry&q=a').buildUrl('CJ'), '/suppliers?group=jewelry&q=CJ');
  assert.equal(searchScope('/suppliers/7', '?group=jewelry').buildUrl('CJ'), '/suppliers?q=CJ');
  assert.equal(searchScope('/suppliers', '?cat=Nh%E1%BA%ABn&sort=name&q=a').buildUrl('CJ'), '/suppliers?cat=Nh%E1%BA%ABn&sort=name&q=CJ');
});

test('Công cụ AI: tìm ngay trên trang, giữ tab và nhóm/danh mục, điền sẵn q', () => {
  for (const t of ['research', 'content', 'compliance']) {
    const s = searchScope(`/tools/${t}`, '?tab=draft&q=b%C3%B3ng&page=3');
    assert.equal(s.scope, t);
    assert.equal(s.initialQuery, 'bóng');
    assert.equal(s.buildUrl('nhẫn'), `/tools/${t}?tab=draft&q=${encodeURIComponent('nhẫn')}`); // bỏ page: về trang 1
    assert.equal(searchScope(`/tools/${t}`).buildUrl(''), `/tools/${t}`);
    // giữ nhóm/danh mục chọn ở menu Danh mục khi tìm
    assert.equal(searchScope(`/tools/${t}`, '?tab=draft&group=home&page=2').buildUrl('a'), `/tools/${t}?tab=draft&group=home&q=a`);
  }
  assert.match(searchScope('/tools/content').placeholder, /Nội dung AI/);
});
