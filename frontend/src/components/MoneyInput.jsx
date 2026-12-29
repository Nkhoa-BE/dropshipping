import { useLayoutEffect, useRef } from 'react';
import { countCaretTokens, formatMoneyDisplay, isNegativeMoney, parseMoneyInput } from './moneyInputUtils';

/**
 * Ô nhập tiền VND có dấu chấm phân cách hàng nghìn khi gõ ("2.000.000").
 * value/onChange dùng chuỗi chữ số thuần ("2000000") để gửi API; nhận được cả giá trị
 * Backend trả dạng "289000.00". Giữ dấu âm khi nhập/dán để báo lỗi thay vì tự chuyển thành số dương (BUG-01).
 */
export default function MoneyInput({ id, value, onChange, ...rest }) {
  const ref = useRef(null);
  const caretTokens = useRef(null);
  const display = formatMoneyDisplay(value);
  const negative = isNegativeMoney(value);

  useLayoutEffect(() => {
    const el = ref.current;
    if (caretTokens.current == null || !el || document.activeElement !== el) return;
    let pos = 0;
    let seen = 0;
    while (pos < display.length && seen < caretTokens.current) {
      if (pos === 0 && display[pos] === '-') seen += 1;
      else if (/\d/.test(display[pos])) seen += 1;
      pos += 1;
    }
    el.setSelectionRange(pos, pos);
    caretTokens.current = null;
  }, [display]);

  const handle = (e) => {
    const raw = e.target.value;
    caretTokens.current = countCaretTokens(raw, e.target.selectionStart);
    onChange(parseMoneyInput(raw));
  };

  return (
    <>
      <div className="money">
        <input
          ref={ref}
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={display}
          onChange={handle}
          {...rest}
          aria-invalid={rest['aria-invalid'] || negative || undefined}
        />
        <span className="money-unit" aria-hidden="true">₫</span>
      </div>
      {negative && (
        <span className="field-error" role="alert">Không được nhập số âm</span>
      )}
    </>
  );
}
