import { useState } from 'react';
import Icon from './Icon';

/**
 * Ô mật khẩu có nút con mắt để xem lại chữ đã gõ, giúp không nhập sai rồi bị chặn 15 phút (429).
 * Nút là <button type="button"> nên không gửi form; aria-pressed + aria-label cho trình đọc màn hình.
 * Chuyển sang type="text" chỉ khi người dùng bấm; gửi form xong không tự hiện lại.
 */
export default function PasswordInput({ id, ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <div className="pw">
      <input id={id} type={show ? 'text' : 'password'} spellCheck={false} autoCapitalize="off" {...rest} />
      <button type="button" className="pw-toggle" onClick={() => setShow((v) => !v)}
        aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={show} aria-controls={id}
        title={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
        <Icon name={show ? 'eyeOff' : 'eye'} size={18} />
      </button>
    </div>
  );
}
