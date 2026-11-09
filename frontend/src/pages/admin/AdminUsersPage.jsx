import { useMemo, useState } from 'react';
import { adminApi } from '../../api/admin';
import { errorMessage } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import ConfirmDialog from '../../components/ConfirmDialog';
import StatCard from '../../components/StatCard';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import { formatDate } from '../../utils/format';
import { USER_STATUS, labelOf } from '../../utils/labels';

export default function AdminUsersPage() {
  const toast = useToast();
  const { data, loading, error, reload, setData } = useAsync(() => adminApi.users(), []);
  const [status, setStatus] = useState('');
  const [locking, setLocking] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const items = useMemo(() => (data || []).filter((u) => !status || u.status === status), [data, status]);
  const count = (s) => (data || []).filter((u) => u.status === s).length;
  const replace = (u) => setData((old) => old.map((x) => (x.id === u.id ? u : x)));

  const unlock = async (u) => {
    setBusyId(u.id);
    try { replace(await adminApi.unlock(u.id)); toast(`Đã mở khóa ${u.email}`, 'success'); }
    catch (e) { toast(errorMessage(e), 'error'); }
    finally { setBusyId(null); }
  };

  return (
    <div className="page">
      <header className="page-head"><div><h1>Người dùng</h1><p className="muted">Khóa tài khoản có hiệu lực ngay ở request kế tiếp của người dùng.</p></div></header>
      {data && (
        <div className="grid-3">
          <StatCard label="Tổng tài khoản" value={data.length} />
          <StatCard label="Đang hoạt động" value={count('ACTIVE')} />
          <StatCard label="Bị khóa" value={count('LOCKED')} tone="red" />
        </div>
      )}
      <div className="toolbar">
        <label className="inline-select">Trạng thái
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tất cả</option><option value="ACTIVE">Hoạt động</option><option value="LOCKED">Bị khóa</option>
          </select>
        </label>
      </div>
      {loading && !data ? <LoadingState /> : error ? <ErrorState error={error} onRetry={reload} /> :
        !items.length ? <EmptyState icon="users" title="Không có tài khoản phù hợp" /> : (
          <div className="card table-wrap">
            <table className="table">
              <thead><tr><th>Email</th><th>Vai trò</th><th>Trạng thái</th><th>Ngày tạo</th><th className="num">Thao tác</th></tr></thead>
              <tbody>
                {items.map((u) => {
                  const s = labelOf(USER_STATUS, u.status);
                  return (
                    <tr key={u.id}>
                      <td className="strong">{u.email}</td>
                      <td>{u.role === 'ADMIN' ? <Badge tone="blue">Quản trị viên</Badge> : 'Người kinh doanh'}</td>
                      <td><Badge tone={s.tone}>{s.label}</Badge></td>
                      <td>{formatDate(u.createdAt)}</td>
                      <td className="num">
                        {u.role === 'ADMIN' ? <span className="muted small">—</span> : u.status === 'LOCKED'
                          ? <Button variant="secondary" loading={busyId === u.id} onClick={() => unlock(u)}>Mở khóa</Button>
                          : <Button variant="danger" onClick={() => setLocking(u)}>Khóa</Button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      <ConfirmDialog open={!!locking} title="Khóa tài khoản?" confirmLabel="Khóa"
        message={`Khóa ${locking?.email}? Người dùng sẽ bị đăng xuất ở lần thao tác tiếp theo và không đăng nhập được cho đến khi mở khóa.`}
        onCancel={() => setLocking(null)}
        onConfirm={async () => { replace(await adminApi.lock(locking.id)); toast(`Đã khóa ${locking.email}`, 'success'); setLocking(null); }} />
    </div>
  );
}
