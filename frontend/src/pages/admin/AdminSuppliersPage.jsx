import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { adminSupplierApi } from '../../api/admin';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import StatCard from '../../components/StatCard';
import Icon from '../../components/Icon';
import SearchInput from '../../components/SearchInput';
import PageHeader from '../../components/PageHeader';
import Pagination, { usePaged } from '../../components/Pagination';
import { SkeletonStats, SkeletonTable } from '../../components/Skeleton';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import { formatInt } from '../../utils/format';
import { initialsOf, isCjSupplier } from '../../utils/supplier';
import SupplierStatusDialog from './SupplierStatusDialog';

/**
 * Quản lý nhà cung cấp (#53 danh sách, #57/#58 ngừng/kích hoạt). Tìm và lọc trên URL (?q=&active=&page=&size=).
 * #53 lọc phía Backend (V2.7: q chỉ tìm theo tên, mới nhất trước). Hàng KPI luôn tính trên toàn bộ danh sách
 * (một lần gọi không lọc); khi có bộ lọc mới gọi thêm #53 kèm tham số.
 * Hiển thị (U37): nhà cung cấp đang hoạt động lên trước, giữ thứ tự của #53 trong mỗi nhóm; ô trống trong bảng là "—".
 */
const SIZES = [10, 20, 50];
const MAX_CHIPS = 3;
/** Ô trống trong bảng: gạch ngang cho gọn, trình đọc màn hình vẫn đọc "Chưa cập nhật". */
const EMPTY = <span className="faint" title="Chưa cập nhật"><span aria-hidden="true">—</span><span className="sr-only">Chưa cập nhật</span></span>;

function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export default function AdminSuppliersPage() {
  const toast = useToast();
  const listRef = useRef(null);
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const active = ['true', 'false'].includes(params.get('active')) ? params.get('active') : '';
  const qDebounced = useDebounced(q.trim());
  const filtered = !!(qDebounced || active);

  const all = useAsync(() => adminSupplierApi.list(), []);
  const list = useAsync(() => (filtered ? adminSupplierApi.list({ q: qDebounced, active }) : Promise.resolve(null)), [qDebounced, active]);
  const [confirm, setConfirm] = useState(null); // { supplier, action: 'deactivate' | 'activate' }

  const raw = filtered ? list.data : all.data;
  // Sắp xếp chỉ ở giao diện (sort ổn định): đang hoạt động trước, ngừng sử dụng sau
  const items = useMemo(() => (raw ? [...raw].sort((a, b) => Number(!!b.active) - Number(!!a.active)) : raw), [raw]);
  const loading = filtered ? list.loading && !list.data : all.loading && !all.data;
  const error = filtered ? list.error : all.error;
  const paged = usePaged(items || [], params, setParams, { sizes: SIZES, defaultSize: 20, anchorRef: listRef });

  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    next.delete('page');
    setParams(next, { replace: true });
  };
  const replace = (s) => {
    const swap = (old) => (old ? old.map((x) => (x.id === s.id ? { ...x, ...s } : x)) : old);
    all.setData(swap);
    // Đang lọc theo trạng thái: tải lại để dòng vừa đổi rời khỏi danh sách
    if (filtered && active) list.reload(); else list.setData(swap);
  };

  const data = all.data || [];
  const activeCount = data.filter((s) => s.active).length;
  const links = data.reduce((sum, s) => sum + (Number(s.linkedProductCount) || 0), 0);

  return (
    <div className="page">
      <PageHeader title="Nhà cung cấp"
        description="Quản lý danh sách nhà cung cấp người bán được chọn khi gắn nguồn hàng. Nhà cung cấp không xóa được, chỉ ngừng sử dụng."
        actions={<Link to="/admin/suppliers/new" className="btn btn-primary"><Icon name="plus" size={16} />Thêm nhà cung cấp</Link>} />

      {all.loading && !all.data ? <SkeletonStats /> : all.data && (
        <section className="adm-kpis" aria-label="Chỉ số nhà cung cấp">
          <StatCard label="Tổng nhà cung cấp" icon="truck" iconTone="blue" value={formatInt(data.length)} sub="Gồm cả nhà cung cấp đã ngừng" />
          <StatCard label="Đang hoạt động" icon="check" iconTone="green" value={formatInt(activeCount)} sub="Người bán chọn được khi gắn nguồn" />
          <StatCard label="Ngừng sử dụng" icon="ban" iconTone="slate" value={formatInt(data.length - activeCount)} sub="Nguồn hàng đã gắn vẫn giữ nguyên" />
          <StatCard label="Tổng liên kết nguồn hàng" icon="box" iconTone="purple" value={formatInt(links)} sub="Số sản phẩm của người bán đang gắn" />
        </section>
      )}

      <div className="toolbar adm-toolbar" ref={listRef}>
        <SearchInput className="adm-search" label="Tìm theo tên nhà cung cấp" value={q} placeholder="Tìm theo tên nhà cung cấp"
          onChange={(e) => setParam('q', e.target.value)} />
        <label className="inline-select">Trạng thái
          <select value={active} onChange={(e) => setParam('active', e.target.value)}>
            <option value="">Tất cả</option><option value="true">Đang hoạt động</option><option value="false">Ngừng sử dụng</option>
          </select>
        </label>
        {items && <span className="muted small toolbar-end" role="status">{formatInt(items.length)}/{formatInt(data.length)} nhà cung cấp</span>}
      </div>

      {loading ? <SkeletonTable rows={6} cols={8} /> : error ? <ErrorState error={error} onRetry={filtered ? list.reload : all.reload} /> :
        !items?.length ? (filtered
          ? <EmptyState art="search" title="Không có nhà cung cấp phù hợp" text="Thử đổi từ khóa tìm hoặc bộ lọc trạng thái."
              action={<button type="button" className="btn btn-secondary" onClick={() => setParams({}, { replace: true })}>Xem tất cả</button>} />
          : <EmptyState art="list" title="Chưa có nhà cung cấp" text="Thêm nhà cung cấp để người bán chọn khi gắn nguồn hàng cho sản phẩm."
              action={<Link to="/admin/suppliers/new" className="btn btn-primary">Thêm nhà cung cấp</Link>} />) : (
          <>
            <div className="card table-wrap" tabIndex={0} role="region" aria-label="Bảng nhà cung cấp, cuộn ngang khi màn hình hẹp">
              <table className="table sup-table adm-cards">
                <thead>
                  <tr>
                    <th>Tên</th><th>Địa chỉ kho</th><th>Danh mục hàng</th><th className="num" title="Thời gian giao hàng">Giao hàng</th><th className="num" title="Số lượng đặt tối thiểu">Đặt tối thiểu</th>
                    <th className="num">Liên kết</th><th>Trạng thái</th><th className="num">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.pageItems.map((s) => {
                    const cj = isCjSupplier(s);
                    const cats = s.productCategories || [];
                    return (
                      <tr key={s.id} className={s.active ? '' : 'row-off'}>
                        <td className="ac-title">
                          <span className="sup-cell">
                            <span className="sup-avatar sup-avatar-sm" aria-hidden="true">{initialsOf(s)}</span>
                            <span className="sup-cell-text">
                              <Link to={`/admin/suppliers/${s.id}`} className="strong sup-link">{s.name}</Link>
                            </span>
                          </span>
                        </td>
                        <td className="small sup-addr ac-hide">{s.address ? <span className="clamp-2" title={s.address}>{s.address}</span> : EMPTY}</td>
                        <td className="ac-hide">
                          {cats.length ? (
                            <ul className="chips sup-chips">
                              {cats.slice(0, MAX_CHIPS).map((c) => <li key={c} className="chip chip-static">{c}</li>)}
                              {cats.length > MAX_CHIPS && <li className="chip chip-static chip-more" title={cats.slice(MAX_CHIPS).join(', ')}>+{cats.length - MAX_CHIPS}</li>}
                            </ul>
                          ) : EMPTY}
                        </td>
                        <td className="num ac-hide">{s.leadTimeDays == null ? EMPTY : `${formatInt(s.leadTimeDays)} ngày`}</td>
                        <td className="num ac-hide">{s.moq == null ? EMPTY : formatInt(s.moq)}</td>
                        <td className="num ac-grow ac-labeled" data-label="Liên kết">{formatInt(s.linkedProductCount || 0)}</td>
                        <td className="ac-first">{s.active ? <Badge tone="green">Đang hoạt động</Badge> : <Badge tone="gray">Ngừng sử dụng</Badge>}</td>
                        <td className="num ac-full">
                          <span className="sup-actions">
                            <Link to={`/admin/suppliers/${s.id}`} className="btn btn-ghost btn-sm" aria-label={`Xem ${s.name}`}><Icon name="eye" size={15} />Xem</Link>
                            <Link to={`/admin/suppliers/${s.id}/edit`} className="btn btn-secondary btn-sm" aria-label={`Sửa ${s.name}`}><Icon name="pen" size={15} />Sửa</Link>
                            {cj ? <Badge tone="blue" title="Không ngừng được: Kho sản phẩm dùng nhà cung cấp này">Nhà cung cấp của Kho sản phẩm</Badge>
                              : s.active
                                ? <Button variant="ghost" className="btn-sm text-red" onClick={() => setConfirm({ supplier: s, action: 'deactivate' })} aria-label={`Ngừng sử dụng ${s.name}`}>Ngừng</Button>
                                : <Button variant="secondary" className="btn-sm" onClick={() => setConfirm({ supplier: s, action: 'activate' })} aria-label={`Kích hoạt lại ${s.name}`}>Kích hoạt</Button>}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={paged.page} size={paged.size} total={paged.total} sizes={SIZES} onPage={paged.setPage} onSize={paged.setSize} label="nhà cung cấp" />
          </>
        )}

      <SupplierStatusDialog confirm={confirm} onCancel={() => setConfirm(null)}
        onDone={(s, action) => { replace(s); setConfirm(null); toast(action === 'deactivate' ? `Đã ngừng sử dụng ${s.name}` : `Đã kích hoạt lại ${s.name}`, 'success'); }} />
    </div>
  );
}
