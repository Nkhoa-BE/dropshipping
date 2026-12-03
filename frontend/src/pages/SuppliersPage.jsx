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
import { QuickContacts } from '../components/SupplierProfile';
import { formatInt } from '../utils/format';
import { fold, initialOf } from '../utils/supplier';

/**
 * Danh bạ nhà cung cấp (#9), CHỈ XEM: quản trị viên quản lý, người bán chọn khi gắn nguồn hàng.
 * #9 đã lọc nhà cung cấp đang hoạt động và sắp A–Z. Tìm theo tên (?q=, ô tìm ở thanh trên cũng ghi vào đây)
 * Thẻ (V2.7): tên, địa chỉ kho 1 dòng, tối đa 3 chip danh mục + "+n", thời gian giao hàng, số lượng đặt tối thiểu, liên hệ nhanh, số sản phẩm đang gắn.
 * và lọc theo danh mục hàng (?cat=) ngay phía Frontend; so khớp không phân biệt hoa thường và dấu.
 */
const MAX_CHIPS = 3;

export default function SuppliersPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const cat = params.get('cat') || '';
  const { data, loading, error, reload } = useAsync(() => supplierApi.list(), []);

  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
  };

  // Danh mục hàng gộp từ mọi nhà cung cấp, kèm số nhà cung cấp mỗi danh mục, sắp A–Z
  const categories = useMemo(() => {
    const map = new Map();
    (data || []).forEach((s) => (s.productCategories || []).forEach((c) => map.set(c, (map.get(c) || 0) + 1)));
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], 'vi'));
  }, [data]);

  const items = useMemo(() => {
    const k = fold(q);
    return (data || []).filter((s) => (!k || fold(s.name).includes(k))
      && (!cat || (s.productCategories || []).includes(cat)));
  }, [data, q, cat]);
  const filtered = !!(q || cat);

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
        {categories.length > 0 && (
          <div className="sup-cats" role="group" aria-label="Lọc theo danh mục hàng">
            <span className="muted small sup-cats-label">Danh mục hàng</span>
            <div className="chips-filter">
              <button type="button" className={!cat ? 'on' : ''} aria-pressed={!cat} onClick={() => setParam('cat', '')}>Tất cả</button>
              {categories.map(([c, n]) => (
                <button key={c} type="button" className={cat === c ? 'on' : ''} aria-pressed={cat === c} onClick={() => setParam('cat', cat === c ? '' : c)}>
                  {c}<span className="chip-n" aria-label={`${n} nhà cung cấp`}>{n}</span>
                </button>
              ))}
            </div>
          </div>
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
