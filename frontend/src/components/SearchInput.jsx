import Icon from './Icon';

/**
 * Ô tìm kiếm có icon kính lúp bên trái, dùng chung (trang Người dùng, Quy tắc tuân thủ…).
 * Icon chỉ trang trí (aria-hidden, pointer-events: none); tên ô cho trình đọc màn hình qua label ẩn.
 * Khoảng đệm trái của ô nhập đặt ở .input-icon trong components.css (một chỗ duy nhất).
 */
export default function SearchInput({ label, className = '', ...rest }) {
  return (
    <label className={`input-icon ${className}`}>
      <span className="sr-only">{label}</span>
      <Icon name="search" size={16} />
      <input type="search" {...rest} />
    </label>
  );
}
