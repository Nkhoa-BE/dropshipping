import { useState } from 'react';
import { Link } from 'react-router-dom';
import { sourceApi } from '../../api/productSources';
import { supplierApi } from '../../api/suppliers';
import { errorMessage } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Field from '../../components/Field';
import MoneyInput from '../../components/MoneyInput';
import ConfirmDialog from '../../components/ConfirmDialog';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import { SkeletonList, SkeletonPanels } from '../../components/Skeleton';
import { formatVnd } from '../../utils/format';

function AddSourceForm({ productId, linkedIds, onAdded }) {
  const suppliers = useAsync(() => supplierApi.list(), []);
  const [form, setForm] = useState({ supplierId: '', sourcePrice: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const options = (suppliers.data || []).filter((s) => !linkedIds.has(s.id));

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!form.supplierId) local.supplierId = 'Chọn nhà cung cấp';
    if (!(Number(form.sourcePrice) > 0)) local.sourcePrice = 'Giá nguồn phải lớn hơn 0';
    setErrors(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    setFormError('');
    try {
      await sourceApi.add(productId, { supplierId: Number(form.supplierId), sourcePrice: Number(form.sourcePrice) });
      setForm({ supplierId: '', sourcePrice: '' });
      onAdded();
    } catch (err) {
      if (err.status === 400 && err.fieldErrors.length) setErrors(err.fieldMap());
      else setFormError(errorMessage(err)); // 409: đã gắn nhà cung cấp này
    } finally {
      setBusy(false);
    }
  };

  if (suppliers.loading && !suppliers.data) return null;
  if (suppliers.data && !suppliers.data.length) {
    return <div className="alert alert-blue">Chưa có nhà cung cấp nào. <Link to="/suppliers">Thêm nhà cung cấp</Link> trước khi gắn nguồn hàng.</div>;
  }
  return (
    <form className="card form-inline" onSubmit={submit} noValidate>
      <h2 className="card-title">Gắn nguồn hàng</h2>
      {formError && <div className="alert alert-red" role="alert">{formError}</div>}
      <div className="form-row">
        <Field id="src-sup" label="Nhà cung cấp" error={errors.supplierId}>
          <select id="src-sup" value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
            <option value="">Chọn nhà cung cấp</option>
            {options.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field id="src-price" label="Giá nguồn" error={errors.sourcePrice}>
          <MoneyInput id="src-price" value={form.sourcePrice} onChange={(v) => setForm({ ...form, sourcePrice: v })} />
        </Field>
        <div className="field field-btn"><Button type="submit" loading={busy}>Gắn nguồn</Button></div>
      </div>
      {!options.length && <p className="muted small">Đã gắn tất cả nhà cung cấp hiện có.</p>}
    </form>
  );
}

function SourceCard({ s, product, lowest, onApply, onSave, onUnlink }) {
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(String(s.sourcePrice));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isCost = product.cost != null && Number(s.sourcePrice) === Number(product.cost);

  const save = async () => {
    if (!(Number(price) > 0)) { setError('Giá nguồn phải lớn hơn 0'); return; }
    setBusy(true);
    try { await onSave(s, Number(price)); setEditing(false); setError(''); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };
  const apply = async () => {
    setBusy(true);
    try { await onApply(s); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <li className={`card source-card ${isCost ? 'source-on' : ''}`}>
      <div className="row-between">
        <strong>{s.supplier?.name}</strong>
        <span className="badges">
          {lowest && <Badge tone="green">Giá thấp nhất</Badge>}
          {isCost && <Badge tone="blue">Đang là giá vốn</Badge>}
        </span>
      </div>
      {editing ? (
        <div className="form-row">
          <Field id={`sp-${s.id}`} label="Giá nguồn" error={error}>
            <MoneyInput id={`sp-${s.id}`} value={price} onChange={(v) => { setPrice(v); setError(''); }} />
          </Field>
          <div className="field field-btn row">
            <Button variant="secondary" onClick={() => { setEditing(false); setPrice(String(s.sourcePrice)); setError(''); }}>Hủy</Button>
            <Button onClick={save} loading={busy}>Lưu</Button>
          </div>
        </div>
      ) : (
        <>
          <p className="source-price">{formatVnd(s.sourcePrice)}</p>
          {error && <p className="field-error" role="alert">{error}</p>}
          <div className="row wrap">
            <Button variant={isCost ? 'secondary' : 'primary'} onClick={apply} loading={busy} disabled={isCost}>
              {isCost ? 'Đang dùng làm giá vốn' : 'Áp dụng làm giá vốn'}
            </Button>
            <Button variant="secondary" onClick={() => setEditing(true)}>Sửa giá</Button>
            <Button variant="ghost" className="text-red" onClick={() => onUnlink(s)}>Gỡ</Button>
          </div>
        </>
      )}
    </li>
  );
}

export default function SourcesTab({ product, productId, onChanged }) {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => sourceApi.list(productId), [productId]);
  const [unlinking, setUnlinking] = useState(null);

  if (loading && !data) return <SkeletonPanels count={3} />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const sorted = [...data].sort((a, b) => Number(a.sourcePrice) - Number(b.sourcePrice));
  const min = sorted.length ? Number(sorted[0].sourcePrice) : null;
  const linkedIds = new Set(data.map((s) => s.supplier?.id));
  const changed = () => { reload(); onChanged?.(); };

  return (
    <div className="stack">
      <div className="alert alert-blue">Sửa giá nguồn không tự đổi giá vốn. Bấm “Áp dụng làm giá vốn” để dùng giá nguồn đó làm giá vốn của sản phẩm.</div>
      <AddSourceForm productId={productId} linkedIds={linkedIds} onAdded={() => { toast('Đã gắn nguồn hàng', 'success'); changed(); }} />
      {!sorted.length ? <EmptyState compact art="list" title="Chưa có nguồn hàng" text="Gắn ít nhất một nhà cung cấp ở ô phía trên để chọn giá vốn."
          action={<Link className="btn btn-secondary" to="/suppliers">Quản lý nhà cung cấp</Link>} /> : (
        <ul className="grid-cards">
          {sorted.map((s) => (
            <SourceCard key={s.id} s={s} product={product} lowest={Number(s.sourcePrice) === min}
              onApply={async (x) => { await sourceApi.applyCost(x.id); toast('Đã cập nhật giá vốn', 'success'); changed(); }}
              onSave={async (x, price) => { await sourceApi.update(x.id, { sourcePrice: price }); toast('Đã sửa giá nguồn', 'success'); changed(); }}
              onUnlink={setUnlinking} />
          ))}
        </ul>
      )}
      <ConfirmDialog open={!!unlinking} title="Gỡ nguồn hàng?" confirmLabel="Gỡ"
        message={`Gỡ “${unlinking?.supplier?.name}” khỏi sản phẩm? Giá vốn đã chọn vẫn giữ nguyên.`}
        onCancel={() => setUnlinking(null)}
        onConfirm={async () => { await sourceApi.remove(unlinking.id); setUnlinking(null); toast('Đã gỡ nguồn hàng', 'success'); changed(); }} />
    </div>
  );
}
