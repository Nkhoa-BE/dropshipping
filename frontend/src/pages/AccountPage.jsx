import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PasswordInput from '../components/PasswordInput';
import { accountApi } from '../api/account';
import { errorMessage, storage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../components/Toast';
import { useFeatures } from '../hooks/useFeatures';
import Button from '../components/Button';
import Field from '../components/Field';
import PageHeader from '../components/PageHeader';
import Modal from '../components/Modal';

/**
 * Tài khoản của tôi: thông tin đăng nhập và quyền xóa dữ liệu (#48, V2.4 dòng 20; Nghị định 13/2023).
 * Xóa = ẩn danh hóa: dữ liệu kinh doanh bị xóa hẳn, không khôi phục được; phải nhập lại mật khẩu.
 */
export default function AccountPage() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const features = useFeatures();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const confirmText = 'XOA TAI KHOAN';

  const close = () => { setOpen(false); setPassword(''); setTyped(''); setError(''); };
  const remove = async () => {
    if (!password) { setError('Vui lòng nhập mật khẩu'); return; }
    setBusy(true);
    setError('');
    try {
      await accountApi.remove(password);
      storage.clear();
      toast('Đã xóa tài khoản và toàn bộ dữ liệu của bạn', 'success');
      logout();
      navigate('/login', { replace: true });
    } catch (err) {
      setError(errorMessage(err)); // 400 sai mật khẩu, 429 thử quá nhiều lần
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page narrow-page">
      <PageHeader title="Tài khoản của tôi" description="Thông tin đăng nhập và quyền đối với dữ liệu của bạn." />

      <section className="card stack-sm" aria-labelledby="acc-info">
        <h2 id="acc-info" className="card-title">Thông tin đăng nhập</h2>
        <dl className="kv">
          <div><dt>Email</dt><dd>{user?.email}</dd></div>
          <div><dt>Vai trò</dt><dd>Người kinh doanh</dd></div>
        </dl>
        {features.passwordReset && (
          <p className="muted small">Muốn đổi mật khẩu, hoặc tài khoản tạo bằng Google chưa có mật khẩu: đăng xuất rồi dùng “Quên mật khẩu” ở trang đăng nhập.</p>
        )}
      </section>

      <section className="card stack-sm danger-zone" aria-labelledby="acc-del">
        <h2 id="acc-del" className="card-title">Xóa tài khoản</h2>
        <p className="readable">Xóa vĩnh viễn toàn bộ sản phẩm, nhà cung cấp, nội dung, lịch sử kiểm tra tuân thủ, chi phí và doanh thu của bạn. Email của bạn được gỡ khỏi hệ thống, có thể dùng để đăng ký lại. Hệ thống chỉ giữ nhật ký số lượt dùng AI ở dạng không còn gắn với email để thống kê.</p>
        <p className="readable text-red strong">Thao tác này không hoàn tác được.</p>
        <div><Button variant="danger" onClick={() => setOpen(true)}>Xóa tài khoản</Button></div>
      </section>

      <Modal open={open} title="Xóa tài khoản vĩnh viễn?" onClose={close} width={480}
        footer={<>
          <Button variant="secondary" onClick={close} disabled={busy}>Hủy</Button>
          <Button variant="danger" onClick={remove} loading={busy} disabled={typed !== confirmText}>Xóa vĩnh viễn</Button>
        </>}>
        <div className="form">
          {error && <div className="alert alert-red" role="alert">{error}</div>}
          <Field id="del-confirm" label={`Gõ "${confirmText}" để xác nhận`}>
            <input id="del-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </Field>
          <Field id="del-pass" label="Mật khẩu hiện tại">
            <PasswordInput id="del-pass" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
