import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_QUESTION, addPending, rejectPending, resolvePending, chatErrorText, chatFabVisible, chatReducer, checkQuestion, initialChat, parseAnswer, parseInline, productIdFromPath,
} from './chat.js';

test('parseAnswer: dòng trống tách đoạn, xuống dòng đơn giữ trong cùng đoạn', () => {
  const b = parseAnswer('Dòng 1\nDòng 2\n\nĐoạn 2');
  assert.equal(b.length, 2);
  assert.deepEqual(b[0], { type: 'p', lines: [[{ text: 'Dòng 1' }], [{ text: 'Dòng 2' }]] });
  assert.deepEqual(b[1], { type: 'p', lines: [[{ text: 'Đoạn 2' }]] });
  assert.deepEqual(parseAnswer(''), []);
  assert.deepEqual(parseAnswer(null), []);
  assert.equal(parseAnswer('a\r\n\r\nb').length, 2);
});

test('parseAnswer: "- ", "• ", "* " liền nhau thành một danh sách; chữ sau danh sách là đoạn mới', () => {
  const b = parseAnswer('Các bước:\n- Một\n• Hai\n* Ba\nKết luận');
  assert.deepEqual(b.map((x) => x.type), ['p', 'ul', 'p']);
  assert.deepEqual(b[1].items, [[{ text: 'Một' }], [{ text: 'Hai' }], [{ text: 'Ba' }]]);
  // "-5%" hay "*ghi chú" không có khoảng trắng sau ký hiệu → không phải gạch đầu dòng
  assert.deepEqual(parseAnswer('-5% so với tháng trước').map((x) => x.type), ['p']);
});

test('parseInline: **đậm** thành phần bold, ** lẻ cặp giữ nguyên chữ', () => {
  assert.deepEqual(parseInline('Lãi **150.000 đ** mỗi đơn'), [{ text: 'Lãi ' }, { text: '150.000 đ', bold: true }, { text: ' mỗi đơn' }]);
  assert.deepEqual(parseInline('a ** b'), [{ text: 'a ** b' }]);
  const li = parseAnswer('- **Giá vốn**: 100.000 đ')[0].items[0];
  assert.deepEqual(li, [{ text: 'Giá vốn', bold: true }, { text: ': 100.000 đ' }]);
});

test('parseAnswer: thẻ HTML và ký tự lạ giữ dạng chữ (không có phần nào là HTML)', () => {
  const raw = '<script>alert(1)</script> & <b>đậm?</b> 😀 "x" \u0000';
  const b = parseAnswer(raw);
  assert.equal(b.length, 1);
  assert.deepEqual(b[0].lines[0], [{ text: raw.trim() }]);
  assert.ok(b.every((x) => x.type === 'p' || x.type === 'ul'));
});

test('chatFabVisible: chỉ ở trang người bán', () => {
  for (const p of ['/dashboard', '/catalog', '/catalog/12', '/products', '/products/15/finance', '/suppliers/3', '/tools/research', '/account', '/products?new=1']) {
    assert.equal(chatFabVisible(p), true, p);
  }
  for (const p of ['/', '/login', '/register', '/privacy', '/terms', '/forgot-password', '/reset-password', '/admin', '/admin/stats', '/admin/users', '/productsx', '']) {
    assert.equal(chatFabVisible(p), false, p);
  }
});

test('productIdFromPath: chỉ trang chi tiết sản phẩm của tôi', () => {
  assert.equal(productIdFromPath('/products/15'), 15);
  assert.equal(productIdFromPath('/products/15/finance'), 15);
  assert.equal(productIdFromPath('/products/15?x=1'), 15);
  for (const p of ['/products', '/products/abc', '/products/0', '/catalog/12', '/admin/products/3', '/']) assert.equal(productIdFromPath(p), null, p);
});

test('checkQuestion: bỏ khoảng trắng hai đầu, 1..1000 ký tự', () => {
  assert.deepEqual(checkQuestion('   '), { value: '', length: 0, empty: true, tooLong: false, ok: false });
  assert.equal(checkQuestion('').ok, false);
  assert.equal(checkQuestion('  hỏi  ').value, 'hỏi');
  assert.equal(checkQuestion('a'.repeat(MAX_QUESTION)).ok, true);
  assert.equal(checkQuestion(`  ${'a'.repeat(MAX_QUESTION)}  `).ok, true);
  const over = checkQuestion('a'.repeat(MAX_QUESTION + 1));
  assert.equal(over.ok, false);
  assert.equal(over.tooLong, true);
  assert.equal(MAX_QUESTION, 1000);
});

test('chatErrorText: ánh xạ theo mã HTTP', () => {
  assert.equal(chatErrorText({ status: 429, error: 'TOO_MANY_ATTEMPTS', message: 'Vui lòng chờ 37 giây' }).text, 'Vui lòng chờ 37 giây');
  assert.equal(chatErrorText({ status: 503, error: 'AI_SERVICE_UNAVAILABLE' }).text, 'Trợ lý đang bận, thử lại sau khoảng 1 phút.');
  assert.equal(chatErrorText({ status: 503, error: 'TIMEOUT' }).text, 'Trợ lý đang bận, thử lại sau khoảng 1 phút.');
  assert.equal(chatErrorText({ status: 502, error: 'AI_SERVICE_ERROR', message: 'chi tiết kỹ thuật' }).text, 'Trợ lý đang gặp sự cố, vui lòng thử lại.');
  const nf = chatErrorText({ status: 404, error: 'NOT_FOUND' });
  assert.equal(nf.dropProduct, true);
  assert.match(nf.text, /bỏ gắn/);
  assert.equal(chatErrorText({ status: 429 }).dropProduct, false);
  assert.equal(chatErrorText({ status: 400, error: 'VALIDATION_ERROR', message: 'Câu hỏi quá dài' }).text, 'Câu hỏi quá dài');
  assert.match(chatErrorText({ status: 0, error: 'NETWORK' }).text, /Không kết nối/);
});

test('chatReducer: gửi thành công thêm đúng 2 tin từ response; lỗi giữ chữ trong ô nhập', () => {
  let s = chatReducer(initialChat('7'), { type: 'loadOk', owner: '7', messages: [] });
  s = chatReducer(s, { type: 'draft', text: 'Lãi bao nhiêu?' });
  s = chatReducer(s, { type: 'sendStart', text: 'Lãi bao nhiêu?', tempId: 'tmp-1' });
  assert.equal(s.sending, true);
  const fail = chatReducer(s, { type: 'sendFail', owner: '7', text: 'Trợ lý đang bận' });
  assert.equal(fail.draft, 'Lãi bao nhiêu?');
  assert.equal(fail.messages.length, 0);
  assert.equal(fail.sending, false);
  const ok = chatReducer(s, { type: 'sendOk', owner: '7', userMessage: { id: 1, role: 'USER' }, assistantMessage: { id: 2, role: 'ASSISTANT' } });
  assert.deepEqual(ok.messages.map((m) => m.id), [1, 2]);
  assert.equal(ok.draft, '');
});

test('chatReducer: đổi tài khoản hoặc đăng xuất làm rỗng tin, chữ đang gõ, cờ đã tải, sản phẩm bỏ gắn', () => {
  let s = chatReducer(initialChat('7'), { type: 'loadOk', owner: '7', messages: [{ id: 1 }, { id: 2 }] });
  s = chatReducer(s, { type: 'draft', text: 'đang gõ dở' });
  s = chatReducer(s, { type: 'detach', productId: 15 });
  assert.equal(chatReducer(s, { type: 'owner', owner: '7' }), s, 'cùng tài khoản thì giữ nguyên');
  for (const next of ['8', null]) {
    const r = chatReducer(s, { type: 'owner', owner: next });
    assert.deepEqual(r, initialChat(next));
    assert.equal(r.loaded, false);
  }
  // Kết quả #62/#63 về muộn của tài khoản cũ không được ghi vào trạng thái tài khoản mới
  const other = chatReducer(s, { type: 'owner', owner: '8' });
  assert.equal(chatReducer(other, { type: 'loadOk', owner: '7', messages: [{ id: 1 }] }), other);
  assert.equal(chatReducer(other, { type: 'sendOk', owner: '7', userMessage: { id: 3 }, assistantMessage: { id: 4 } }), other);
});

test('chatReducer: bỏ gắn / gắn lại sản phẩm, xóa lịch sử', () => {
  let s = chatReducer(initialChat('7'), { type: 'detach', productId: 15 });
  assert.equal(s.detached, 15);
  s = chatReducer(s, { type: 'reattach' });
  assert.equal(s.detached, null);
  s = chatReducer(chatReducer(s, { type: 'loadOk', owner: '7', messages: [{ id: 1 }] }), { type: 'cleared', owner: '7' });
  assert.deepEqual(s.messages, []);
  assert.equal(s.loaded, true);
});

test('tin tạm: gửi thì xóa ô nhập và thêm 1 câu hỏi tạm (đã bỏ khoảng trắng), chưa có id thật', () => {
  const s0 = { ...initialChat('7'), loaded: true, messages: [{ id: 1, role: 'USER' }, { id: 2, role: 'ASSISTANT' }], draft: '  Lãi?  ' };
  const s1 = chatReducer(s0, { type: 'sendStart', text: s0.draft, tempId: 'tmp-1' });
  assert.equal(s1.draft, '');
  assert.equal(s1.sending, true);
  assert.deepEqual(s1.pending, { tempId: 'tmp-1', content: 'Lãi?', draft: '  Lãi?  ' });
  assert.equal(s1.messages.length, 2, 'bản tạm không nằm trong messages');
  // Đang chờ thì không nhận câu thứ hai
  assert.equal(chatReducer(s1, { type: 'sendStart', text: 'Câu 2', tempId: 'tmp-2' }), s1);
});

test('tin tạm: thành công thay đúng bằng userMessage + assistantMessage, không giữ bản tạm, không trùng id', () => {
  const s1 = addPending({ ...initialChat('7'), messages: [{ id: 1 }, { id: 2 }] }, 'Lãi?', 'tmp-1');
  const u = { id: 3, role: 'USER', content: 'Lãi?' };
  const a = { id: 4, role: 'ASSISTANT', content: 'Lãi 150.000 đ' };
  const ok = resolvePending(s1, u, a);
  assert.equal(ok.pending, null);
  assert.equal(ok.sending, false);
  assert.deepEqual(ok.messages.map((m) => m.id), [1, 2, 3, 4]);
  assert.ok(!ok.messages.some((m) => String(m.id).startsWith('tmp')));
  // #63 tải lại đã có id 3, 4 rồi mới nhận response #62: không thêm trùng
  const again = resolvePending({ ...s1, messages: [{ id: 1 }, { id: 2 }, u, a] }, u, a);
  assert.deepEqual(again.messages.map((m) => m.id), [1, 2, 3, 4]);
});

test('tin tạm: lỗi gỡ sạch bản tạm và 3 chấm, trả lại nguyên chữ vào ô nhập, giữ thông báo lỗi', () => {
  const s0 = { ...initialChat('7'), messages: [{ id: 1 }, { id: 2 }] };
  const s1 = chatReducer(s0, { type: 'sendStart', text: 'Câu hỏi\ncó xuống dòng ', tempId: 'tmp-1' });
  const bad = chatReducer(s1, { type: 'sendFail', owner: '7', text: 'Trợ lý đang bận, thử lại sau khoảng 1 phút.' });
  assert.equal(bad.pending, null);
  assert.equal(bad.sending, false);
  assert.equal(bad.draft, 'Câu hỏi\ncó xuống dòng ');
  assert.equal(bad.sendError, 'Trợ lý đang bận, thử lại sau khoảng 1 phút.');
  assert.deepEqual(bad.messages, s0.messages);
  assert.equal(rejectPending(s0, 'x').draft, s0.draft, 'không có bản tạm thì giữ ô nhập như cũ');
});
