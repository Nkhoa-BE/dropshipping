import Spinner from './Spinner';

/** variant: primary | secondary | danger | danger-outline | ghost. loading: khóa nút và hiện spinner (chặn bấm 2 lần). */
export default function Button({ variant = 'primary', loading = false, disabled, children, className = '', type = 'button', ...rest }) {
  return (
    <button type={type} className={`btn btn-${variant} ${className}`} disabled={disabled || loading} {...rest}>
      {loading && <Spinner small />}
      {children}
    </button>
  );
}
