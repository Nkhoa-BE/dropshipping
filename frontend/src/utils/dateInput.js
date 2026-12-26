/**
 * Ô ngày hiển thị dd/mm/yyyy dù trình duyệt dùng ngôn ngữ nào; giá trị trao đổi với form/API vẫn là ISO yyyy-mm-dd.
 * Hàm thuần, không phụ thuộc múi giờ.
 */

/** "2026-12-03" → "03/12/2026"; giá trị không phải ISO → "". */
export function isoToVnDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').slice(0, 10));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

/**
 * Chữ người dùng gõ → ISO, hoặc "" nếu chưa đủ/không phải ngày có thật.
 * Nhận "3/12/2026", "03-12-2026", "03.12.2026" hoặc 8 chữ số "03122026".
 */
export function vnDateToIso(text) {
  const t = String(text || '').trim();
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t) || /^(\d{2})(\d{2})(\d{4})$/.exec(t);
  if (!m) return '';
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const y = Number(m[3]);
  if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1) return '';
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  if (d > days) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${y}-${p(mo)}-${p(d)}`;
}

/** Chỉ giữ chữ số và dấu phân cách khi gõ, tối đa 10 ký tự. */
export function cleanDateText(raw) {
  return String(raw || '').replace(/[^\d/.-]/g, '').slice(0, 10);
}
