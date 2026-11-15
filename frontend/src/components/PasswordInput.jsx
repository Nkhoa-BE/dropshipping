import { useState } from 'react';
import Icon from './Icon';

/**
 * Ô mật khẩu có nút con mắt để xem lại chữ đã gõ, giúp không nhập sai rồi bị chặn 15 phút (429).
 * Nút là <button type="button"> nên không gửi form; aria-pressed + aria-label cho trình đọc màn hình.
 * Chuyển sang type="text" chỉ khi người dùng bấm; gửi form xong không tự hiện lại.
 * icon: tên icon hiện bên trái ô (vd "lock" ở trang đăng nhập); dùng chung lớp .input-icon để chữ không bị icon đè.
 */
export default function PasswordInput({ id, icon, ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <div className={icon ? 'pw input-icon' : 'pw'}>
      {icon && <Icon name={icon} size={18} />}
      <input id={id} type={show ? 'text' : 'password'} spellCheck={false} autoCapitalize="off" {...rest} />
      <button type="button" className="pw-toggle" onClick={() => setShow((v) => !v)}
        aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={show} aria-controls={id}
        title={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
        <Icon name={show ? 'eyeOff' : 'eye'} size={18} />
      </button>
    </div>
  );
}
