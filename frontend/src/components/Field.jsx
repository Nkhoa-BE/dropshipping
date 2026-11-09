/** Ô nhập có <label>, đếm ký tự và lỗi dưới ô (fieldErrors của 400). */
export default function Field({ id, label, error, hint, counter, required, children }) {
  return (
    <div className={`field ${error ? 'field-invalid' : ''}`}>
      <div className="field-label-row">
        <label htmlFor={id}>{label}{required && <span className="req" aria-hidden="true"> *</span>}</label>
        {counter && <span className="muted small">{counter}</span>}
      </div>
      {children}
      {hint && !error && <span className="muted small">{hint}</span>}
      {error && <span className="field-error" role="alert">{error}</span>}
    </div>
  );
}
