import { useLayoutEffect, useRef } from 'react';

const fmt = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });

/**
 * Ô nhập tiền VND có dấu chấm phân cách hàng nghìn khi gõ ("2.000.000").
 * value/onChange dùng chuỗi chữ số thuần ("2000000") để gửi API; nhận được cả giá trị
 * Backend trả dạng "289000.00". Giữ vị trí con trỏ theo số chữ số đứng trước nó để không nhảy về cuối.
 */
export default function MoneyInput({ id, value, onChange, ...rest }) {
  const ref = useRef(null);
  const caretDigits = useRef(null);
  const display = value === '' || value == null || Number.isNaN(Number(value)) ? '' : fmt.format(Math.round(Number(value)));

  useLayoutEffect(() => {
    const el = ref.current;
    if (caretDigits.current == null || !el || document.activeElement !== el) return;
    let pos = 0;
    let seen = 0;
    while (pos < display.length && seen < caretDigits.current) {
      if (/\d/.test(display[pos])) seen += 1;
      pos += 1;
    }
    el.setSelectionRange(pos, pos);
    caretDigits.current = null;
  }, [display]);

  const handle = (e) => {
    const raw = e.target.value;
    caretDigits.current = raw.slice(0, e.target.selectionStart ?? raw.length).replace(/\D/g, '').length;
    onChange(raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 13));
  };

  return (
    <div className="money">
      <input ref={ref} id={id} type="text" inputMode="numeric" autoComplete="off" value={display} onChange={handle} {...rest} />
      <span className="money-unit" aria-hidden="true">₫</span>
    </div>
  );
}
