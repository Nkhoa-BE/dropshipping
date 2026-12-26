import ConfirmDialog from './ConfirmDialog';

/** Hộp xác nhận khi người dùng định rời trang lúc còn thay đổi chưa lưu (dùng với useUnsavedGuard). */
export default function UnsavedDialog({ blocker, message = 'Các thay đổi bạn vừa nhập chưa được lưu và sẽ mất nếu rời đi.' }) {
  return (
    <ConfirmDialog open={blocker.state === 'blocked'} title="Rời trang khi chưa lưu?" message={message}
      confirmLabel="Rời đi, bỏ thay đổi" cancelLabel="Ở lại chỉnh sửa"
      onCancel={() => blocker.reset?.()} onConfirm={() => blocker.proceed?.()} />
  );
}
