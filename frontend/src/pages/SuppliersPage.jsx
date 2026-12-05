import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supplierApi } from '../api/suppliers';
import { useAsync } from '../hooks/useAsync';
import Badge from '../components/Badge';
import Icon from '../components/Icon';
import PageHeader from '../components/PageHeader';
import SearchInput from '../components/SearchInput';
import { SkeletonPanels } from '../components/Skeleton';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import CategoryFilter from '../components/CategoryFilter';
import { QuickContacts } from '../components/SupplierProfile';
import { formatInt } from '../utils/format';
import { fold, initialOf } from '../utils/supplier';
import { activeGroup, applyPick, groupOf, inGroup } from '../utils/categoryFilter';

/**
 * Danh bạ nhà cung cấp (#9), CHỈ XEM: quản trị viên quản lý, người bán chọn khi gắn nguồn hàng.
 * #9 đã lọc nhà cung cấp đang hoạt động và sắp A–Z. Tìm theo tên (?q=, ô tìm ở thanh trên cũng ghi vào đây)
 * Thẻ (V2.7): tên, địa chỉ kho 1 dòng, tối đa 3 chip danh mục + "+n", thời gian giao hàng, số lượng đặt tối thiểu, liên hệ nhanh, số sản phẩm đang gắn.
 * và lọc theo danh mục hàng (?cat=, nhóm ?group=) ngay phía Frontend bằng CategoryFilter dùng chung với Kho; so khớp không phân biệt hoa thường và dấu.
 */
const MAX_CHIPS = 3;

export default function SuppliersPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const cat = params.get('cat') || '';
  const group = activeGroup(cat, params.get('group') || '');
  const { data, loading, error, reload } = useAsync(() => supplierApi.list(), []);

  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
  };

  // Số nhà cung cấp theo từng danh mục hàng và theo nhóm (một nhà cung cấp có thể thuộc nhiều danh mục nên tổng nhóm đếm riêng)
  const { counts, groupTotals } = useMemo(() => {
    const m = {};
    const g = { jewelry: 0, industries: 0 };
    (data || []).forEach((s) => {
      const cats = s.productCategories || [];
      cats.forEach((c) => { m[c] = (m[c] || 0) + 1; });
      new Set(cats.map(groupOf)).forEach((k) => { g[k] += 1; });
    });
    return { counts: m, groupTotals: g };
  }, [data]);

  const items = useMemo(() => {
    const k = fold(q);
    return (data || []).filter((s) => (!k || fold(s.name).includes(k))
      && (cat ? (s.productCategories || []).includes(cat) : inGroup(group, s.productCategories)));
  }, [data, q, cat, group]);
  const filtered = !!(q || cat || group !== 'all');

  return (
    <div className="page">
      <PageHeader title="Danh bạ nhà cung cấp"
        description="Danh sách nhà cung cấp do quản trị viên quản lý. Chọn nhà cung cấp khi gắn nguồn hàng cho sản phẩm." />

      <div className="stack-sm">
        <div className="toolbar">
          <SearchInput className="adm-search sup-search" label="Tìm nhà cung cấp theo tên" value={q} placeholder="Tìm theo tên nhà cung cấp"
            onChange={(e) => setParam('q', e.target.value)} />
          {data && <span className="muted small toolbar-end" role="status">{formatInt(items.length)}/{formatInt(data.length)} nhà cung cấp</span>}
        </div>
        {data && data.length > 0 && (
          <CategoryFilter label="Danh mục hàng" unit="nhà cung cấp" counts={counts} total={data.length} groupTotals={groupTotals}
            category={cat} group={group} onPick={(pick) => setParams(applyPick(params, pick, 'cat'), { replace: true })} />
        )}
      </div>

      {loading && !data ? <SkeletonPanels count={6} /> : error ? <ErrorState error={error} onRetry={reload} /> :
        !data.length ? <EmptyState art="list" title="Chưa có nhà cung cấp"
          text="Quản trị viên chưa thêm nhà cung cấp nào đang hoạt động. Khi có, bạn sẽ chọn được ở bước Nguồn hàng của sản phẩm." /> :
        !items.length ? <EmptyState art="search" title="Không có nhà cung cấp phù hợp" text="Thử từ khóa khác hoặc bỏ lọc danh mục."
          action={<button type="button" className="btn btn-secondary" onClick={() => setParams({}, { replace: true })}>Xóa bộ lọc</button>} /> : (
          <ul className="grid-cards" aria-label={filtered ? 'Kết quả lọc nhà cung cấp' : 'Danh sách nhà cung cấp'}>
            {items.map((s) => {
              const cats = s.productCategories || [];
              return (
                <li key={s.id} className="card supplier-card">
                  <div className="sup-card-head">
                    <span className="sup-avatar" aria-hidden="true">{initialOf(s)}</span>
                    <div className="sup-card-title">
                      <h2 className="card-title clamp-2">{s.name}</h2>
                      {s.address
                        ? <span className="muted small sup-card-addr" title={s.address}><Icon name="store" size={14} /><span className="clamp-1">{s.address}</span></span>
                        : <span className="faint small">Chưa cập nhật địa chỉ kho</span>}
                    </div>
                  </div>
                  {cats.length ? (
                    <ul className="chips sup-chips" aria-label="Danh mục hàng">
                      {cats.slice(0, MAX_CHIPS).map((c) => <li key={c} className="chip chip-static">{c}</li>)}
                      {cats.length > MAX_CHIPS && <li className="chip chip-static chip-more" title={cats.slice(MAX_CHIPS).join(', ')}>+{cats.length - MAX_CHIPS}</li>}
                    </ul>
                  ) : <p className="faint small">Chưa cập nhật danh mục hàng</p>}
                  <dl className="sup-facts">
                    <div><dt>Giao hàng</dt><dd>{s.leadTimeDays == null ? <span className="faint">Chưa cập nhật</span> : `${formatInt(s.leadTimeDays)} ngày`}</dd></div>
                    <div><dt>Đặt tối thiểu</dt><dd>{s.moq == null ? <span className="faint">Chưa cập nhật</span> : `${formatInt(s.moq)} sản phẩm`}</dd></div>
                  </dl>
                  <QuickContacts s={s} compact />
                  <div className="sup-card-foot">
                    {s.productCount
                      ? <Badge tone="blue">Bạn đang gắn {formatInt(s.productCount)} sản phẩm</Badge>
                      : <span className="muted small">Bạn đang gắn 0 sản phẩm</span>}
                    <Link to={`/suppliers/${s.id}`} className="btn btn-secondary btn-sm" aria-label={`Xem chi tiết ${s.name}`}>
                      Xem chi tiết<Icon name="arrowRight" size={14} />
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
