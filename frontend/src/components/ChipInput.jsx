import { useState } from 'react';
import Icon from './Icon';

/**
 * Nhập danh sách dạng thẻ (từ khóa, hashtag, mẫu quy tắc). Enter để thêm, Backspace ở ô trống để xóa thẻ cuối.
 * Chặn ngay ở Frontend: rỗng, quá dài, quá số lượng, trùng, có dấu phẩy (khi forbidComma) — đúng quy tắc A.11 / A.3.
 */
export default function ChipInput({ id, value = [], onChange, maxItems = 30, maxLength = 100, forbidComma = false,
  mono = false, placeholder = 'Nhập rồi Enter', disabled = false }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  const add = () => {
    const item = text.trim();
    if (!item) { setError('Không được để trống'); return; }
    if (forbidComma && item.includes(',')) { setError('Không được chứa dấu phẩy'); return; }
    if (item.length > maxLength) { setError(`Mỗi mục tối đa ${maxLength} ký tự`); return; }
    if (value.length >= maxItems) { setError(`Tối đa ${maxItems} mục`); return; }
    if (value.includes(item)) { setError('Mục này đã có'); return; }
    onChange([...value, item]);
    setText('');
    setError('');
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); add(); }
    else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
  };

  return (
    <div>
      <div className={`chip-box ${error ? 'chip-box-invalid' : ''}`}>
        {value.map((item, i) => (
          <span key={`${item}-${i}`} className={`chip ${mono ? 'mono' : ''}`}>
            {item}
            {!disabled && (
              <button type="button" className="chip-x" aria-label={`Xóa ${item}`}
                onClick={() => onChange(value.filter((_, j) => j !== i))}><Icon name="close" size={12} /></button>
            )}
          </span>
        ))}
        {!disabled && (
          <input id={id} className={`chip-input ${mono ? 'mono' : ''}`} value={text} placeholder={placeholder}
            onChange={(e) => { setText(e.target.value); setError(''); }} onKeyDown={onKeyDown} onBlur={() => text.trim() && add()} />
        )}
      </div>
      <div className="field-label-row">
        {error ? <span className="field-error" role="alert">{error}</span> : <span />}
        <span className="muted small">{value.length}/{maxItems}</span>
      </div>
    </div>
  );
}
