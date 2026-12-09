import { useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supplierApi } from '../api/suppliers';
import { useAsync } from '../hooks/useAsync';
import Badge from '../components/Badge';
import Icon from '../components/Icon';
import PageHeader from '../components/PageHeader';
import { SkeletonPanels } from '../components/Skeleton';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import CategoryFilter from '../components/CategoryFilter';
import { QuickContacts } from '../components/SupplierProfile';
import { formatInt } from '../utils/format';
import { fold, initialOf } from '../utils/supplier';
import { activeGroup, applyPick, cleanGroupParam, groupOf, inGroup } from '../utils/categoryFilter';
import { GROUP_KEYS, groupLabel as labelOfGroup } from '../utils/categoryGroups';
import QueryChip from '../components/QueryChip';

/**
 * Danh bạ nhà cung cấp (#9), CHỈ XEM: quản trị viên quản lý, người bán chọn khi gắn nguồn hàng.
 * #9 chỉ trả nhà cung cấp đang hoạt động, sắp A–Z, không có trường trạng thái nên thẻ không hiện nhãn hoạt động/ngừng.
 * Tìm theo tên bằng ô tìm ở thanh trên (?q=, giữ nhóm đang chọn); lọc theo nhóm danh mục (?group=) bằng các nút
 * Tất cả + các nhóm có nhà cung cấp (utils/categoryGroups.js) của CategoryFilter (không còn hàng chip từng danh mục). So khớp không phân biệt hoa thường và dấu.
 * Thẻ chỉ hiện trường có dữ liệu (địa chỉ kho, tối đa 3 chip danh mục + "+n", giao hàng, đặt tối thiểu, liên hệ nhanh);
 * trường còn trống xem ở trang chi tiết.
 */
const MAX_CHIPS = 3;

export default function SuppliersPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const group = activeGroup('', params.get('group') || '');
  const { data, loading, error, reload } = useAsync(() => supplierApi.list(), []);

  // Số nhà cung cấp theo nhóm (một nhà cung cấp có thể thuộc nhiều nhóm nên đếm riêng từng nhóm)
  const groupTotals = useMemo(() => {
    const g = Object.fromEntries(GROUP_KEYS.map((k) => [k, 0]));
    (data || []).forEach((s) => { new Set((s.productCategories || []).map(groupOf)).forEach((k) => { g[k] += 1; }); });
    return g;
  }, [data]);

  const items = useMemo(() => {
    const k = fold(q);
    return (data || []).filter((s) => (!k || fold(s.name).includes(k)) && inGroup(group, s.productCategories));
  }, [data, q, group]);
  const filtered = !!(q || group !== 'all');
  const clearQ = () => { const next = new URLSearchParams(params); next.delete('q'); setParams(next, { replace: true }); };
  const groupLabel = labelOfGroup(group);
  // Liên kết cũ ?group=industries: coi như Tất cả, tự bỏ khỏi URL
  useEffect(() => { const next = cleanGroupParam(params); if (next) setParams(next, { replace: true }); }, [params, setParams]);

  return (
    <div className="page">
      <PageHeader title="Danh bạ nhà cung cấp"
        description="Danh sách nhà cung cấp do quản trị viên quản lý. Chọn nhà cung cấp khi gắn nguồn hàng cho sản phẩm." />

      {data && data.length > 0 && (
        <div className="sup-filter">
          <CategoryFilter label="Nhóm hàng" unit="nhà cung cấp" chips={false} hideEmpty counts={{}} total={data.length} groupTotals={groupTotals}
            group={group} onPick={(pick) => setParams(applyPick(params, pick, 'cat'), { replace: true })} />
          <span className="row sup-filter-end">
            <QueryChip q={q} onClear={clearQ} />
            <span className="muted small" role="status">{formatInt(items.length)}/{formatInt(data.length)} nhà cung cấp</span>
          </span>
        </div>
      )}

      {loading && !data ? <SkeletonPanels count={6} /> : error ? <ErrorState error={error} onRetry={reload} /> :
        !data.length ? <EmptyState art="list" title="Chưa có nhà cung cấp"
          text="Quản trị viên chưa thêm nhà cung cấp nào đang hoạt động. Khi có, bạn sẽ chọn được ở bước Nguồn hàng của sản phẩm." /> :
        !items.length ? (q
          ? <EmptyState art="search" title={`Không có nhà cung cấp khớp “${q}”`} text={group === 'all' ? 'Thử từ khóa khác.' : `Đang xem nhóm ${groupLabel}. Thử từ khóa khác hoặc xem tất cả nhóm.`}
            action={<button type="button" className="btn btn-secondary" onClick={() => setParams({}, { replace: true })}>Xóa bộ lọc</button>} />
          : <EmptyState art="list" title={`Chưa có nhà cung cấp nhóm ${groupLabel}`} text="Quản trị viên chưa thêm nhà cung cấp nào cho nhóm hàng này."
            action={<button type="button" className="btn btn-secondary" onClick={() => setParams({}, { replace: true })}>Xem tất cả nhà cung cấp</button>} />
        ) : (
          <ul className="grid-cards" aria-label={filtered ? 'Kết quả lọc nhà cung cấp' : 'Danh sách nhà cung cấp'}>
            {items.map((s) => {
              const cats = s.productCategories || [];
              const facts = [
                s.leadTimeDays != null && ['Giao hàng', `${formatInt(s.leadTimeDays)} ngày`],
                s.moq != null && ['Đặt tối thiểu', `${formatInt(s.moq)} sản phẩm`],
              ].filter(Boolean);
              return (
                <li key={s.id} className="card supplier-card">
                  <div className="sup-card-head">
                    <span className="sup-avatar" aria-hidden="true">{initialOf(s)}</span>
                    <div className="sup-card-title">
                      <h2 className="card-title clamp-2">{s.name}</h2>
                      {s.address && <span className="muted small sup-card-addr" title={s.address}><Icon name="store" size={14} /><span className="clamp-1">{s.address}</span></span>}
                    </div>
                  </div>
                  {cats.length > 0 && (
                    <ul className="chips sup-chips" aria-label="Danh mục hàng">
                      {cats.slice(0, MAX_CHIPS).map((c) => <li key={c} className="chip chip-static">{c}</li>)}
                      {cats.length > MAX_CHIPS && <li className="chip chip-static chip-more" title={cats.slice(MAX_CHIPS).join(', ')}>+{cats.length - MAX_CHIPS}</li>}
                    </ul>
                  )}
                  {facts.length > 0 && (
                    <dl className="sup-facts">
                      {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                    </dl>
                  )}
                  <QuickContacts s={s} compact />
                  <div className="sup-card-foot">
                    {s.productCount
                      ? <Badge tone="blue">{formatInt(s.productCount)} sản phẩm của bạn dùng nguồn này</Badge>
                      : <span className="muted small">Chưa có sản phẩm của bạn dùng nguồn này</span>}
                    <Link to={`/suppliers/${s.id}`} className="btn btn-secondary btn-sm" aria-label={`Xem thông tin và nguồn hàng của ${s.name}`}>
                      Xem thông tin và nguồn hàng<Icon name="arrowRight" size={14} />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
    </div>
  );
}
