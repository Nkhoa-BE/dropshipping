import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applySuggestions, groupSuggestions, originalParts, replaceRange, tidySpaces } from './applySuggestions.js';

// Ví dụ 1 của C.4 (Contract V2.13)
const content = {
  title: 'Nhẫn bạc giảm giá',
  description: 'Nhẫn bạc 925 sáng bóng. Gọi hotline 0912 345 678 để đặt hàng! Xem thêm tại https://shop.vn/nhan ngay.\nHàng có sẵn.',
  keywords: ['nhẫn bạc', 'hàng fake'],
  hashtags: ['#nhanbac'],
};
const SHARED = { text: 'Nhắn tin qua Shopee Chat để được hỗ trợ đặt hàng!', start: 24, end: 61 };
const warnings = [
  { field: 'title', itemIndex: null, ruleCode: 'TITLE-PROMO', matched: 'giảm giá', start: 9, end: 17, severity: 'ERROR', suggestion: { text: 'Nhẫn bạc thời trang', start: 0, end: 17 } },
  { field: 'description', itemIndex: null, ruleCode: 'CONTACT-INFO-KEYWORD', matched: 'hotline', start: 28, end: 35, severity: 'ERROR', suggestion: { ...SHARED } },
  { field: 'description', itemIndex: null, ruleCode: 'CONTACT-INFO-REGEX', matched: '0912 345 678', start: 36, end: 48, severity: 'ERROR', suggestion: { ...SHARED } },
  { field: 'description', itemIndex: null, ruleCode: 'CONTACT-INFO-REGEX', matched: 'https://', start: 75, end: 83, severity: 'ERROR', suggestion: { text: '', start: 62, end: 101 } },
  { field: 'keywords', itemIndex: 1, ruleCode: 'COUNTERFEIT', matched: 'fake', start: 5, end: 9, severity: 'ERROR', suggestion: { text: 'nhẫn', start: 0, end: 9 } },
];

test('C.4: áp cả 4 câu sửa ra đúng chuỗi của đặc tả (không dọn khoảng trắng)', () => {
  const out = applySuggestions(content, warnings, { tidy: false });
  assert.equal(out.title, 'Nhẫn bạc thời trang');
  assert.equal(out.description, 'Nhẫn bạc 925 sáng bóng. Nhắn tin qua Shopee Chat để được hỗ trợ đặt hàng! \nHàng có sẵn.');
  assert.deepEqual(out.keywords, ['nhẫn bạc', 'nhẫn']);
  assert.deepEqual(out.hashtags, ['#nhanbac']);
});

test('C.4: mặc định dọn khoảng trắng thừa sau khi xóa câu', () => {
  const out = applySuggestions(content, groupSuggestions(warnings));
  assert.equal(out.description, 'Nhẫn bạc 925 sáng bóng. Nhắn tin qua Shopee Chat để được hỗ trợ đặt hàng!\nHàng có sẵn.');
  // Không đụng vào bản gốc
  assert.equal(content.keywords[1], 'hàng fake');
});

test('Gộp cảnh báo cùng câu thành một mục, thứ tự theo trường', () => {
  const groups = groupSuggestions(warnings);
  assert.equal(groups.length, 4);
  assert.deepEqual(groups.map((g) => g.field), ['title', 'description', 'description', 'keywords']);
  assert.equal(groups[1].warnings.length, 2);
  assert.deepEqual(groups[1].warnings.map((w) => w.matched), ['hotline', '0912 345 678']);
});

test('Câu trùng không thay hai lần (kể cả khi truyền cảnh báo lặp)', () => {
  const twice = [...warnings, ...warnings];
  assert.deepEqual(applySuggestions(content, twice), applySuggestions(content, warnings));
});

test('Chuỗi có emoji: vị trí theo code point', () => {
  const c = { title: 'Nhẫn 💍 giảm giá', description: 'Đẹp 😍😍. Gọi 0912345678 ngay! Hàng tốt.', keywords: [], hashtags: [] };
  // "Đẹp 😍😍. " = 8 code point (UTF-16 là 10); câu "Gọi 0912345678 ngay!" ở 8..28
  const ws = [
    { field: 'title', itemIndex: null, matched: 'giảm giá', start: 7, end: 15, severity: 'ERROR', suggestion: { text: 'Nhẫn 💍 bạc', start: 0, end: 15 } },
    { field: 'description', itemIndex: null, matched: '0912345678', start: 12, end: 22, severity: 'ERROR', suggestion: { text: 'Nhắn tin qua Shopee Chat!', start: 8, end: 28 } },
  ];
  const out = applySuggestions(c, ws);
  assert.equal(out.title, 'Nhẫn 💍 bạc');
  assert.equal(out.description, 'Đẹp 😍😍. Nhắn tin qua Shopee Chat! Hàng tốt.');
  const parts = originalParts(c, groupSuggestions(ws)[1]);
  assert.deepEqual(parts.map((p) => p.text), ['Gọi ', '0912345678', ' ngay!']);
});

test('Xóa phần tử từ khóa/hashtag (text ""), xóa theo itemIndex giảm dần', () => {
  const c = { title: 'A', description: 'B', keywords: ['a', 'fake 1', 'b', 'fake 2', 'c'], hashtags: ['#x', '#hangfake'] };
  const ws = [
    { field: 'keywords', itemIndex: 1, matched: 'fake', start: 0, end: 4, severity: 'ERROR', suggestion: { text: '', start: 0, end: 6 } },
    { field: 'keywords', itemIndex: 3, matched: 'fake', start: 0, end: 4, severity: 'ERROR', suggestion: { text: '', start: 0, end: 6 } },
    { field: 'keywords', itemIndex: 2, matched: 'b', start: 0, end: 1, severity: 'WARNING', suggestion: { text: 'bạc', start: 0, end: 1 } },
    { field: 'hashtags', itemIndex: 1, matched: 'fake', start: 5, end: 9, severity: 'ERROR', suggestion: { text: '', start: 0, end: 9 } },
  ];
  const out = applySuggestions(c, ws);
  assert.deepEqual(out.keywords, ['a', 'bạc', 'c']);
  assert.deepEqual(out.hashtags, ['#x']);
});

test('suggestion null bỏ qua; vị trí vượt độ dài bỏ qua', () => {
  const ws = [
    { field: 'description', itemIndex: null, matched: 'chữa khỏi', start: 0, end: 9, severity: 'ERROR', suggestion: null },
    { field: 'title', itemIndex: null, matched: 'x', start: 0, end: 1, severity: 'ERROR', suggestion: { text: 'Y', start: 0, end: 999 } },
  ];
  const c = { title: 'Nhẫn', description: 'chữa khỏi mất ngủ.', keywords: [], hashtags: [] };
  assert.deepEqual(applySuggestions(c, ws), c);
  const g = groupSuggestions(ws);
  assert.equal(g.find((x) => x.field === 'description').suggestion, null);
  assert.deepEqual(originalParts(c, g.find((x) => x.field === 'description')), [{ text: 'chữa khỏi', mark: true, severity: 'ERROR' }]);
});

test('Hai cảnh báo null cùng trường vẫn là hai mục riêng', () => {
  const ws = [
    { field: 'description', itemIndex: null, matched: 'a', start: 0, end: 1, severity: 'ERROR', suggestion: null },
    { field: 'description', itemIndex: null, matched: 'b', start: 2, end: 3, severity: 'WARNING', suggestion: null },
  ];
  assert.equal(groupSuggestions(ws).length, 2);
});

test('replaceRange và tidySpaces', () => {
  assert.equal(replaceRange('a😀b', 1, 2, 'X'), 'aXb');
  assert.equal(replaceRange('abc', 2, 1, 'X'), null);
  assert.equal(tidySpaces('  Câu 1.   Câu 3. \nDòng 2  '), 'Câu 1. Câu 3.\nDòng 2');
});

test('Đoạn gốc tô đúng đoạn khớp trong câu được thay', () => {
  const g = groupSuggestions(warnings)[1];
  const parts = originalParts(content, g);
  assert.equal(parts.map((p) => p.text).join(''), 'Gọi hotline 0912 345 678 để đặt hàng!');
  assert.deepEqual(parts.filter((p) => p.mark).map((p) => p.text), ['hotline', '0912 345 678']);
});
