import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanDateText, isoToVnDate, vnDateToIso } from './dateInput.js';

test('isoToVnDate đổi ISO sang dd/mm/yyyy', () => {
  assert.equal(isoToVnDate('2026-12-03'), '03/12/2026');
  assert.equal(isoToVnDate('2026-01-09T10:00:00'), '09/01/2026');
  assert.equal(isoToVnDate(''), '');
  assert.equal(isoToVnDate(null), '');
  assert.equal(isoToVnDate('03/12/2026'), '');
});

test('vnDateToIso nhận nhiều cách gõ và trả ISO', () => {
  assert.equal(vnDateToIso('03/12/2026'), '2026-12-03');
  assert.equal(vnDateToIso('3/1/2026'), '2026-01-03');
  assert.equal(vnDateToIso(' 03-12-2026 '), '2026-12-03');
  assert.equal(vnDateToIso('03.12.2026'), '2026-12-03');
  assert.equal(vnDateToIso('03122026'), '2026-12-03');
});

test('vnDateToIso trả rỗng khi chưa đủ hoặc ngày không có thật', () => {
  assert.equal(vnDateToIso(''), '');
  assert.equal(vnDateToIso('03/12'), '');
  assert.equal(vnDateToIso('03/12/26'), '');
  assert.equal(vnDateToIso('31/04/2026'), '');
  assert.equal(vnDateToIso('29/02/2026'), '');
  assert.equal(vnDateToIso('29/02/2028'), '2028-02-29');
  assert.equal(vnDateToIso('00/12/2026'), '');
  assert.equal(vnDateToIso('12/13/2026'), '');
});

test('khứ hồi ISO → dd/mm/yyyy → ISO giữ nguyên giá trị', () => {
  ['2026-01-01', '2026-12-31', '2028-02-29'].forEach((iso) => assert.equal(vnDateToIso(isoToVnDate(iso)), iso));
});

test('cleanDateText bỏ ký tự lạ và giới hạn độ dài', () => {
  assert.equal(cleanDateText('03/12/2026abc'), '03/12/2026');
  assert.equal(cleanDateText('0312202612345'), '0312202612');
});
