import { useEffect } from 'react';

/**
 * Ô nhập có <label>, đếm ký tự và lỗi dưới ô (fieldErrors của 400).
 * Nối lỗi/gợi ý với ô nhập bằng aria-describedby, aria-invalid, aria-required để trình đọc màn hình đọc được.
 * Ô nhập thường nằm trong component bọc (MoneyInput, PasswordInput, ChipInput…), nên gắn thuộc tính
 * trực tiếp lên phần tử có id thay vì truyền qua props.
 */
export default function Field({ id, label, error, hint, counter, required, children }) {
  const errId = `${id}-err`;
  const hintId = `${id}-hint`;
  const describedBy = [error && errId, hint && !error && hintId].filter(Boolean).join(' ');

  useEffect(() => {
    const el = document.getElementById(id);
    if (!el) return;
    const set = (name, value) => { if (value) el.setAttribute(name, value); else el.removeAttribute(name); };
    set('aria-invalid', error ? 'true' : '');
    set('aria-describedby', describedBy);
    set('aria-required', required ? 'true' : '');
  }, [id, error, describedBy, required]);

  return (
    <div className={`field ${error ? 'field-invalid' : ''}`}>
      <div className="field-label-row">
        <label htmlFor={id}>{label}{required && <span className="req" aria-hidden="true"> *</span>}</label>
        {counter && <span className="muted small">{counter}</span>}
      </div>
      {children}
      {hint && !error && <span id={hintId} className="muted small">{hint}</span>}
      {error && <span id={errId} className="field-error" role="alert">{error}</span>}
    </div>
  );
}
