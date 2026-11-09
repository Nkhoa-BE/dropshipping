import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { productApi } from '../api/products';
import { useAsync } from '../hooks/useAsync';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import ProductForm from '../components/ProductForm';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Icon from '../components/Icon';
import CategoryThumb from '../components/CategoryThumb';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { DASH, formatScore, formatVnd } from '../utils/format';
import { CONTENT_STATUS, labelOf } from '../utils/labels';

const VIEW_KEY = 'da.productsView';
const readView = () => { try { return localStorage.getItem(VIEW_KEY) || 'grid'; } catch { return 'grid'; } };

export function ScoreCell({ p }) {
  if (p.overallScore == null) return <span className="muted">Chưa phân tích</span>;
  return <span><strong>{formatScore(p.overallScore)}</strong><span className="muted small"> · Hạng {p.rank}/{p.analyzedCount}</span></span>;
}

export function ContentCell({ status }) {
  if (!status) return <span className="muted">Chưa có</span>;
  const s = labelOf(CONTENT_STATUS, status);
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

/** Lọc phía Frontend theo ?q= (từ thanh tìm kiếm) — Contract không có API tìm kiếm. */
export function matchQuery(p, q) {
  if (!q) return true;
  const s = q.toLowerCase();
  return [p.name, p.category, p.description].some((v) => v && v.toLowerCase().includes(s));
}

export default function ProductsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const creating = params.get('new') === '1';
  const [view, setView] = useState(readView);
  const [category, setCategory] = useState('');
  const { data, loading, error, reload } = useAsync(() => productApi.list(), []);

  const categories = useMemo(() => [...new Set((data || []).map((p) => p.category).filter(Boolean))].sort(), [data]);
  const items = useMemo(() => (data || []).filter((p) => matchQuery(p, q) && (!category || p.category === category)), [data, q, category]);

  const changeView = (v) => { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* bỏ qua */ } };
  const setNew = (open) => {
    const next = new URLSearchParams(params);
    if (open) next.set('new', '1'); else next.delete('new');
    setParams(next, { replace: true });
  };

  const create = async (body) => {
    const p = await productApi.create(body);
    toast('Đã thêm sản phẩm. Hãy gắn nguồn hàng để chọn giá vốn.', 'success');
    navigate(`/products/${p.id}/sources`);
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Sản phẩm</h1>
          <p className="muted">{data ? `${data.length} sản phẩm` : 'Danh sách sản phẩm của bạn'}</p>
        </div>
        <Button onClick={() => setNew(true)}><Icon name="plus" size={16} />Thêm sản phẩm</Button>
      </header>

      <div className="toolbar">
        <label className="inline-select">Danh mục
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Tất cả</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        {q && (
          <span className="filter-chip">Tìm: “{q}”
            <button type="button" aria-label="Bỏ lọc tìm kiếm" onClick={() => setParams({}, { replace: true })}>×</button>
          </span>
        )}
        <div className="seg seg-icons" role="group" aria-label="Kiểu hiển thị">
          <button type="button" className={view === 'grid' ? 'on' : ''} aria-pressed={view === 'grid'} onClick={() => changeView('grid')} aria-label="Dạng lưới"><Icon name="grid" size={16} /></button>
          <button type="button" className={view === 'table' ? 'on' : ''} aria-pressed={view === 'table'} onClick={() => changeView('table')} aria-label="Dạng bảng"><Icon name="list" size={16} /></button>
        </div>
      </div>

      {loading && !data ? <LoadingState /> : error ? <ErrorState error={error} onRetry={reload} /> :
        !data.length ? (
          <EmptyState title="Chưa có sản phẩm" text="Thêm sản phẩm đầu tiên để bắt đầu phân tích, tạo nội dung và theo dõi lợi nhuận."
            action={<Button onClick={() => setNew(true)}>Thêm sản phẩm</Button>} />
        ) : !items.length ? (
          <EmptyState icon="search" title="Không có sản phẩm phù hợp" text="Thử từ khóa hoặc danh mục khác." />
        ) : view === 'grid' ? (
          <div className="grid-cards">
            {items.map((p) => (
              <Link key={p.id} to={`/products/${p.id}/research`} className="card product-card">
                <div className="pc-top">
                  <span className="row"><CategoryThumb category={p.category} name={p.name} /><span className="muted small">{p.category || 'Chưa phân loại'}</span></span>
                  <ContentCell status={p.latestContentStatus} />
                </div>
                <h2 className="card-title">{p.name}</h2>
                <dl className="kv">
                  <div><dt>Giá bán</dt><dd>{formatVnd(p.price)}</dd></div>
                  <div><dt>Giá vốn</dt><dd>{p.cost == null ? <span className="muted">Chưa chọn</span> : formatVnd(p.cost)}</dd></div>
                  <div><dt>Điểm AI</dt><dd><ScoreCell p={p} /></dd></div>
                  <div><dt>Nguồn hàng</dt><dd>{p.sourceCount ?? DASH}</dd></div>
                </dl>
              </Link>
            ))}
          </div>
        ) : (
          <div className="card table-wrap">
            <table className="table">
              <thead><tr><th>Sản phẩm</th><th>Danh mục</th><th className="num">Giá bán</th><th className="num">Giá vốn</th><th>Điểm AI</th><th className="num">Nguồn</th><th>Nội dung</th></tr></thead>
              <tbody>
                {items.map((p) => (
                  <tr key={p.id}>
                    <td><span className="row"><CategoryThumb category={p.category} name={p.name} size={30} /><Link to={`/products/${p.id}/research`} className="strong">{p.name}</Link></span></td>
                    <td>{p.category || DASH}</td>
                    <td className="num">{formatVnd(p.price)}</td>
                    <td className="num">{p.cost == null ? <span className="muted">Chưa chọn</span> : formatVnd(p.cost)}</td>
                    <td><ScoreCell p={p} /></td>
                    <td className="num">{p.sourceCount ?? DASH}</td>
                    <td><ContentCell status={p.latestContentStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      <Modal open={creating} variant="drawer" title="Thêm sản phẩm" onClose={() => setNew(false)}>
        <ProductForm onSubmit={create} onCancel={() => setNew(false)} submitLabel="Thêm sản phẩm" />
      </Modal>
    </div>
  );
}
