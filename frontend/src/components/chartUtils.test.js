// Chạy: npm test  (node --test, không cần thư viện). Hàm hình học của RadarChart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { radarAngle, radarPath, radarPoint, truncateText } from './chartUtils.js';

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} ≠ ${b}`);

test('trục 0 ở hướng 12 giờ, 3 trục cách đều 120° theo chiều kim đồng hồ', () => {
  near(radarAngle(0, 3), -Math.PI / 2, 'trục 0');
  near(radarAngle(1, 3) - radarAngle(0, 3), (2 * Math.PI) / 3, 'trục 1');
  near(radarAngle(2, 3) - radarAngle(1, 3), (2 * Math.PI) / 3, 'trục 2');
});

test('giá trị 0 nằm ở tâm, giá trị max nằm ở đỉnh ngoài cùng', () => {
  const c = radarPoint(1, 3, 0, 100, 150, 120, 100);
  near(c.x, 150, 'x tâm'); near(c.y, 120, 'y tâm');
  const top = radarPoint(0, 3, 100, 100, 150, 120, 100);
  near(top.x, 150, 'x đỉnh trên'); near(top.y, 20, 'y đỉnh trên');
});

test('3 trục: đỉnh phải-dưới và trái-dưới đối xứng qua trục đứng', () => {
  const r = 100;
  const right = radarPoint(1, 3, 100, 100, 0, 0, r);
  const left = radarPoint(2, 3, 100, 100, 0, 0, r);
  near(right.x, r * Math.sqrt(3) / 2, 'x phải'); near(right.y, r / 2, 'y phải');
  near(left.x, -r * Math.sqrt(3) / 2, 'x trái'); near(left.y, r / 2, 'y trái');
});

test('tỉ lệ tuyến tính theo giá trị: 50/100 nằm giữa tâm và đỉnh', () => {
  const half = radarPoint(0, 3, 50, 100, 0, 0, 80);
  near(half.x, 0, 'x'); near(half.y, -40, 'y');
});

test('giá trị ngoài 0..max bị cắt; không phải số thì về tâm', () => {
  assert.deepEqual(radarPoint(0, 3, 150, 100, 0, 0, 10), radarPoint(0, 3, 100, 100, 0, 0, 10));
  assert.deepEqual(radarPoint(0, 3, -20, 100, 0, 0, 10), radarPoint(0, 3, 0, 100, 0, 0, 10));
  const nan = radarPoint(2, 3, undefined, 100, 5, 7, 10);
  near(nan.x, 5, 'x'); near(nan.y, 7, 'y');
});

test('radarPath đi qua đủ các đỉnh theo thứ tự trục và khép kín', () => {
  assert.equal(radarPath([100, 0, 0], 100, 100, 100, 50), 'M100.0,50.0 L100.0,100.0 L100.0,100.0 Z');
  const d = radarPath([100, 100, 100], 100, 0, 0, 100);
  assert.equal(d, 'M0.0,-100.0 L86.6,50.0 L-86.6,50.0 Z');
});

test('truncateText: vừa thì giữ, dài thì cắt và thêm "…"', () => {
  assert.equal(truncateText('Nhẫn bạc', 70, 7), 'Nhẫn bạc');
  assert.equal(truncateText('Bông tai ngọc trai cao cấp', 70, 7), 'Bông tai…');
  assert.equal(truncateText('', 70), '');
  assert.equal(truncateText('ABCDEF', 5, 7), 'A…');
});
