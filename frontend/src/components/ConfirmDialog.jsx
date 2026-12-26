import { useState } from 'react';
import Modal from './Modal';
import Button from './Button';
import { errorMessage } from '../api/client';

/** Xác nhận thao tác khó hoàn tác (xóa, khóa). onConfirm có thể là async; lỗi hiện ngay trong hộp. */
export default function ConfirmDialog({ open, title, message, confirmLabel = 'Xác nhận', cancelLabel = 'Hủy', danger = true, onConfirm, onCancel }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const close = () => { setError(null); onCancel?.(); };
  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} title={title} onClose={close} width={460} dismissible={!busy}
      footer={<>
        <Button variant="secondary" onClick={close} disabled={busy}>{cancelLabel}</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={confirm} loading={busy}>{confirmLabel}</Button>
      </>}>
      <p>{message}</p>
      {error && <p className="form-error" role="alert">{errorMessage(error)}</p>}
    </Modal>
  );
}
