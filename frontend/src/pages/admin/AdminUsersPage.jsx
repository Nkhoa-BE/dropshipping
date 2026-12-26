import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { adminApi } from '../../api/admin';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import ConfirmDialog from '../../components/ConfirmDialog';
import StatCard from '../../components/StatCard';
import PageHeader from '../../components/PageHeader';
import Pagination, { usePaged } from '../../components/Pagination';
import { SkeletonStats, SkeletonTable } from '../../components/Skeleton';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import SearchInput from '../../components/SearchInput';
import { formatDate, formatInt } from '../../utils/format';
import { USER_STATUS, labelOf } from '../../utils/labels';
import { createdWithin, daysAgo } from './adminData';

/**
 * Quản lý người dùng (#37 danh sách, #38/#39 khóa/mở khóa). Lọc và tìm trên URL (?status=&q=&page=) để
 * khối "Cần chú ý" ở Tổng quan dẫn thẳng tới danh sách tài khoản bị khóa. Quản trị viên không khóa được (Backend chặn).
 */
const NEW_DAYS = 30;

export default function AdminUsersPage() {
  const toast = useToast();
  const listRef = useRef(null);
  const [params, setParams] = useSearchParams();
  const { data, loading, error, reload, setData } = useAsync(() => adminApi.users(), []);
  const [confirm, setConfirm] = useState(null); // { user, action: 'lock' | 'unlock' }
  const status = params.get('status') || '';
  const q = params.get('q') || '';

  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    next.delete('page'); // đổi bộ lọc thì về trang 1
    setParams(next, { replace: true });
  };
  const items = useMemo(() => (data || []).filter((u) => (!status || u.status === status)
    && (!q || u.email.toLowerCase().includes(q.trim().toLowerCase()))), [data, status, q]);
  const paged = usePaged(items, params, setParams, { sizes: [10, 20, 50], defaultSize: 20, anchorRef: listRef });
  const count = (s) => (data || []).filter((u) => u.status === s).length;
  const replace = (u) => setData((old) => old.map((x) => (x.id === u.id ? u : x)));

  const run = async () => {
    const { user, action } = confirm;
    replace(await adminApi[action](user.id)); // lỗi: ConfirmDialog hiện message của Backend
    toast(action === 'lock' ? `Đã khóa ${user.email}` : `Đã mở khóa ${user.email}`, 'success');
    setConfirm(null);
  };

  return (
    <div className="page">
      <PageHeader title="Người dùng" description="Xem và khóa/mở khóa tài khoản người bán. Khóa có hiệu lực ở lần thao tác kế tiếp của người bán." />
      {loading && !data ? <SkeletonStats /> : data && (
        <section className="adm-kpis" aria-label="Chỉ số tài khoản">
          <StatCard label="Tổng tài khoản" icon="users" iconTone="blue" value={formatInt(data.length)} sub="Gồm cả quản trị viên" />
          <StatCard label="Đang hoạt động" icon="userCheck" iconTone="green" value={formatInt(count('ACTIVE'))} sub="Đăng nhập và dùng được hệ thống" />
          <StatCard label="Bị khóa" icon="lock" iconTone="red" value={formatInt(count('LOCKED'))} tone={count('LOCKED') ? 'red' : undefined} sub="Không đăng nhập được" />
          <StatCard label={`Mới trong ${NEW_DAYS} ngày`} icon="userPlus" iconTone="purple" value={formatInt(createdWithin(data, NEW_DAYS))} sub="Theo ngày tạo tài khoản" />
        </section>
      )}

      <div className="toolbar adm-toolbar" ref={listRef}>
        <SearchInput className="adm-search" label="Tìm theo email" value={q} placeholder="Tìm theo email" onChange={(e) => setParam('q', e.target.value)} />
        <label className="inline-select">Trạng thái
          <select value={status} onChange={(e) => setParam('status', e.target.value)}>
            <option value="">Tất cả</option><option value="ACTIVE">Hoạt động</option><option value="LOCKED">Bị khóa</option>
          </select>
        </label>
        {data && <span className="muted small toolbar-end" role="status">{formatInt(items.length)}/{formatInt(data.length)} tài khoản</span>}
      </div>

      {loading && !data ? <SkeletonTable rows={5} cols={5} /> : error ? <ErrorState error={error} onRetry={reload} /> :
        !items.length ? <EmptyState art="search" title="Không có tài khoản phù hợp" text="Thử đổi từ khóa tìm hoặc bộ lọc trạng thái."
          action={<button type="button" className="btn btn-secondary" onClick={() => setParams({}, { replace: true })}>Xem tất cả</button>} /> : (
          <>
            <div className="card table-wrap">
              <table className="table adm-cards">
                <thead><tr><th>Email</th><th>Vai trò</th><th>Trạng thái</th><th>Ngày tạo</th><th className="num">Thao tác</th></tr></thead>
                <tbody>
                  {paged.pageItems.map((u) => {
                    const s = labelOf(USER_STATUS, u.status);
                    const admin = u.role === 'ADMIN';
                    return (
                      <tr key={u.id}>
                        <td className="strong ac-title">{u.email}</td>
                        <td>{admin ? <Badge tone="blue">Quản trị viên</Badge> : 'Người bán'}</td>
                        <td><Badge tone={s.tone}>{s.label}</Badge></td>
                        <td className="ac-full ac-labeled" data-label="Ngày tạo"><span className="adm-date">{formatDate(u.createdAt)}<span className="muted small">{daysAgo(u.createdAt)}</span></span></td>
                        <td className="num ac-full">
                          {admin ? <span className="muted small adm-nolock"><Icon name="info" size={14} />Không khóa được quản trị viên</span>
                            : u.status === 'LOCKED'
                              ? <Button variant="secondary" onClick={() => setConfirm({ user: u, action: 'unlock' })} aria-label={`Mở khóa ${u.email}`}>Mở khóa</Button>
                              : <Button variant="danger-outline" onClick={() => setConfirm({ user: u, action: 'lock' })} aria-label={`Khóa ${u.email}`}>Khóa</Button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={paged.page} size={paged.size} total={paged.total} sizes={[10, 20, 50]} onPage={paged.setPage} onSize={paged.setSize} label="tài khoản" />
            <p className="muted small">Quản trị viên không truy cập dữ liệu kinh doanh (sản phẩm, doanh thu) của người bán; tài khoản quản trị viên không thể bị khóa.</p>
          </>
        )}

      <ConfirmDialog open={!!confirm} danger={confirm?.action === 'lock'}
        title={confirm?.action === 'lock' ? 'Khóa tài khoản người bán?' : 'Mở khóa tài khoản?'}
        confirmLabel={confirm?.action === 'lock' ? 'Khóa tài khoản' : 'Mở khóa'}
        message={confirm?.action === 'lock'
          ? `Khóa ${confirm?.user.email}? Người bán bị đăng xuất ở lần thao tác kế tiếp và không đăng nhập được cho tới khi được mở khóa.`
          : `Mở khóa ${confirm?.user.email}? Người bán đăng nhập và dùng lại hệ thống được ngay.`}
        onCancel={() => setConfirm(null)} onConfirm={run} />
    </div>
  );
}
