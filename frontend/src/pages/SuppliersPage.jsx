import { useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supplierApi } from '../api/suppliers';
import { productApi } from '../api/products';
import { useAsync } from '../hooks/useAsync';
import Icon from '../components/Icon';
import PageHeader from '../components/PageHeader';
import KpiCard from '../components/KpiCard';
import { SkeletonPanels } from '../components/Skeleton';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import CategoryFilter from '../components/CategoryFilter';
import QueryChip from '../components/QueryChip';
import { formatDecimal, formatInt } from '../utils/format';
import { initialsOf } from '../utils/supplier';
import { activeGroup, applyPick, cleanGroupParam, groupOf } from '../utils/categoryFilter';
import { GROUP_KEYS, groupLabel as labelOfGroup } from '../utils/categoryGroups';
import {
  SUPPLIER_SORTS, contactItems, filterSuppliers, sortKey, sortSuppliers, sourceStats, supplierStats,
} from '../utils/supplierList';

/**
 * Danh bạ nhà cung cấp (#9), CHỈ XEM: quản trị viên quản lý, người bán chọn khi gắn nguồn hàng (không có nút thêm/sửa).
 * - Hàng thống kê: Nhà cung cấp (#9) · Sản phẩm đã có nguồn (#4: sourceCount > 0, lỗi/đang tải → "—", không chặn danh sách)
 *   · Thời gian giao trung bình (chỉ nhà cung cấp có leadTimeDays; không ai có thì ẩn thẻ).
 * - Thanh lọc: nút nhóm (ẩn nhóm 0) + Sắp xếp (?sort=name; mặc định Đang dùng nhiều nhất). Tìm theo tên bằng ô ở thanh trên (?q=).
 *   ?cat= (liên kết cũ / từ nơi khác) lọc đúng một danh mục, có chip "Danh mục: … ×".
 * - Danh sách: một khung, mỗi nhà cung cấp một hàng. Tên là liên kết tới /suppliers/:id phủ cả hàng (::after);
 *   điện thoại/email/website là liên kết riêng nằm trên lớp đó nên không lồng thẻ a trong a.
 */
const MAX_CHIPS = 3;

function SupplierRow({ s }) {
  const cats = s.productCategories || [];
  const contacts = contactItems(s);
  const n = s.productCount || 0;
  return (
    <li className="sl-row">
      <span className="sup-avatar sl-avatar" aria-hidden="true">{initialsOf(s)}</span>
      <div className="sl-main">
        <Link to={`/suppliers/${s.id}`} className="sl-name">
          {s.name}<span className="sr-only">, {formatInt(n)} sản phẩm của bạn đang dùng nguồn này</span>
        </Link>
        <span className="sl-count sl-count-inline" aria-hidden="true"><strong>{formatInt(n)}</strong> sản phẩm của bạn</span>
        {contacts.length ? (
          <ul className="sl-contacts" aria-label={`Thông tin liên hệ ${s.name}`}>
            {contacts.map((x) => (
              <li key={x.key} className={`sl-ct sl-ct-${x.key}`}>
                {x.href ? (
                  <a href={x.href} className="sl-ct-link" aria-label={`${x.label}${x.external ? ' (mở tab mới)' : ''}`}
                    {...(x.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                    <Icon name={x.icon} size={14} /><span className="sl-ct-text">{x.text}</span>
                  </a>
                ) : (
                  <span title={x.key === 'address' ? x.text : undefined}><Icon name={x.icon} size={14} /><span className="sl-ct-text">{x.text}</span></span>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="sl-none">Chưa có thông tin liên hệ</p>}
        {cats.length > 0 && (
          <ul className="chips sl-chips" aria-label="Danh mục hàng">
            {cats.slice(0, MAX_CHIPS).map((c) => <li key={c} className="chip chip-static">{c}</li>)}
            {cats.length > MAX_CHIPS && (
              <li className="chip chip-static chip-more" title={cats.slice(MAX_CHIPS).join(', ')}>
                +{cats.length - MAX_CHIPS}<span className="sr-only"> danh mục: {cats.slice(MAX_CHIPS).join(', ')}</span>
              </li>
            )}
          </ul>
        )}
      </div>
      <span className="sl-count sl-count-side" aria-hidden="true"><strong>{formatInt(n)}</strong><span>sản phẩm của bạn</span></span>
      <span className="sl-arrow" aria-hidden="true"><Icon name="chevronRight" size={18} /></span>
    </li>
  );
}

export default function SuppliersPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const cat = params.get('cat') || '';
  const group = activeGroup(cat, params.get('group') || '');
  const sort = sortKey(params.get('sort') || '');
  const { data, loading, error, reload } = useAsync(() => supplierApi.list(), []);
  // #4 chỉ để đếm sản phẩm đã có nguồn; lỗi thì thẻ hiện "—", danh sách nhà cung cấp vẫn hiện bình thường
  const products = useAsync(() => productApi.list(), []);

  // Số nhà cung cấp theo nhóm (một nhà cung cấp có thể thuộc nhiều nhóm nên đếm riêng từng nhóm)
  const groupTotals = useMemo(() => {
    const g = Object.fromEntries(GROUP_KEYS.map((k) => [k, 0]));
    (data || []).forEach((s) => { new Set((s.productCategories || []).map(groupOf)).forEach((k) => { g[k] += 1; }); });
    return g;
  }, [data]);
  const stats = useMemo(() => supplierStats(data), [data]);
  const src = products.data ? sourceStats(products.data) : null;
  const items = useMemo(() => sortSuppliers(filterSuppliers(data, { q, group, cat }), sort), [data, q, group, cat, sort]);
  const filtered = !!(q || cat || group !== 'all');

  const update = (fn) => { const next = new URLSearchParams(params); fn(next); setParams(next, { replace: true }); };
  const clearQ = () => update((p) => p.delete('q'));
  const clearCat = () => update((p) => p.delete('cat'));
  const clearFilters = () => update((p) => { ['q', 'cat', 'group'].forEach((k) => p.delete(k)); });
  // Liên kết cũ ?group=industries: coi như Tất cả, tự bỏ khỏi URL
  useEffect(() => { const next = cleanGroupParam(params); if (next) setParams(next, { replace: true }); }, [params, setParams]);

  return (
    <div className="page">
      <PageHeader title="Danh bạ nhà cung cấp"
        description="Do quản trị viên quản lý. Chọn nhà cung cấp khi gắn nguồn hàng cho sản phẩm." />

      {data && data.length > 0 && (
        <>
          <section className={`kpi-row sl-kpis ${stats.leadAvg == null ? 'sl-kpis-2' : ''}`} aria-label="Tổng quan nhà cung cấp">
            <KpiCard label="Nhà cung cấp" value={formatInt(stats.total)} sub="Đang hoạt động" />
            <KpiCard label="Sản phẩm đã có nguồn" value={src ? formatInt(src.withSource) : '—'}
              sub={src ? (src.total ? `${formatInt(src.withSource)}/${formatInt(src.total)} sản phẩm của bạn` : 'Bạn chưa có sản phẩm nào')
                : products.error ? 'Chưa tải được sản phẩm của bạn' : 'Đang tải…'} />
            {stats.leadAvg != null && (
              <KpiCard label="Thời gian giao trung bình" value={`${formatDecimal(stats.leadAvg, 1)} ngày`}
                sub={`(${formatInt(stats.leadN)} nhà cung cấp có dữ liệu)`} />
            )}
          </section>

          <div className="sl-bar">
            <CategoryFilter label="Nhóm hàng" unit="nhà cung cấp" chips={false} hideEmpty counts={{}} total={data.length} groupTotals={groupTotals}
              group={group} onPick={(pick) => setParams(applyPick(params, pick, 'cat'), { replace: true })} />
            <label className="inline-select sl-sort">Sắp xếp
              <select value={sort} onChange={(e) => update((p) => { if (e.target.value) p.set('sort', e.target.value); else p.delete('sort'); })}>
                {SUPPLIER_SORTS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
              </select>
            </label>
          </div>
          <p className="sl-count-line" role="status">
            {cat && (
              <span className="filter-chip">Danh mục: {cat}
                <button type="button" aria-label="Bỏ lọc danh mục" onClick={clearCat}><Icon name="close" size={12} /></button>
              </span>
            )}
            <QueryChip q={q} onClear={clearQ} />
            <span className="muted small">Hiển thị <strong>{formatInt(items.length)}</strong>{filtered && `/${formatInt(data.length)}`} nhà cung cấp</span>
          </p>
        </>
      )}

      {loading && !data ? <SkeletonPanels count={4} /> : error ? <ErrorState error={error} onRetry={reload} /> :
        !data.length ? <EmptyState art="list" title="Chưa có nhà cung cấp"
          text="Quản trị viên chưa thêm nhà cung cấp nào đang hoạt động. Khi có, bạn sẽ chọn được ở bước Nguồn hàng của sản phẩm." /> : (
          <div className="card sl-box">
            {items.length ? (
              <ul className="sl-list" aria-label={filtered ? 'Kết quả lọc nhà cung cấp' : 'Danh sách nhà cung cấp'}>
                {items.map((s) => <SupplierRow key={s.id} s={s} />)}
              </ul>
            ) : (
              <p className="sl-empty">
                <span>{q ? `Không có nhà cung cấp khớp “${q}”` : `Không có nhà cung cấp nào ${cat ? `bán ${cat}` : `nhóm ${labelOfGroup(group)}`}`}.</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>Xóa bộ lọc</button>
              </p>
            )}
          </div>
        )}
    </div>
  );
}
