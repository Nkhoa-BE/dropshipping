import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { cleanDateText, isoToVnDate, vnDateToIso } from '../utils/dateInput';

/**
 * Ô ngày luôn hiển thị dd/mm/yyyy (ô date của trình duyệt hiện theo ngôn ngữ máy, Chrome tiếng Anh ra mm/dd/yyyy).
 * value/onChange dùng ISO yyyy-mm-dd như trước nên dữ liệu gửi API không đổi; gõ chưa đủ/sai ngày → onChange('').
 * Nút lịch mở bộ chọn ngày của trình duyệt (ô date ẩn, chỉ dùng để chọn, không dùng để hiển thị).
 */
export default function DateInput({ id, value, onChange, min, max, label = 'Chọn ngày trên lịch', ...rest }) {
  const [text, setText] = useState(() => isoToVnDate(value));
  const native = useRef(null);

  // Giá trị đổi từ ngoài (đặt lại form, chọn trên lịch) → hiện lại; đang gõ dở (chưa thành ngày) thì giữ chữ đang gõ
  useEffect(() => {
    if (vnDateToIso(text) !== (value || '')) setText(isoToVnDate(value));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  const type = (e) => {
    const t = cleanDateText(e.target.value);
    setText(t);
    onChange(vnDateToIso(t));
  };
  // Rời ô: chuẩn hóa "3/1/2026" → "03/01/2026"
  const blur = () => { const iso = vnDateToIso(text); if (iso) setText(isoToVnDate(iso)); };
  const openPicker = () => {
    const el = native.current;
    if (!el) return;
    try {
      if (typeof el.showPicker === 'function') el.showPicker();
      else { el.focus(); el.click(); }
    } catch { el.focus(); }
  };

  return (
    <div className="date-in">
      <input id={id} type="text" inputMode="numeric" autoComplete="off" placeholder="dd/mm/yyyy" maxLength={10}
        value={text} onChange={type} onBlur={blur} {...rest} />
      <button type="button" className="date-in-btn" aria-label={label} title={label} onClick={openPicker}>
        <Icon name="calendar" size={16} />
      </button>
      <input ref={native} className="date-in-native" type="date" tabIndex={-1} aria-hidden="true" min={min} max={max}
        value={value || ''} onChange={(e) => { setText(isoToVnDate(e.target.value)); onChange(e.target.value); }} />
    </div>
  );
}
