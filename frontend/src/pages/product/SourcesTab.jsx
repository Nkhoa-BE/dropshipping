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
import { isNegativeMoney } from '../../components/moneyInputUtils';
import ConfirmDialog from '../../components/ConfirmDialog';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import { SkeletonList, SkeletonPanels } from '../../components/Skeleton';
import Icon from '../../components/Icon';
import { formatInt, formatVnd } from '../../utils/format';

/**
 * Bước Nguồn hàng (#12–#16). V2.6: người bán chỉ CHỌN nhà cung cấp (#9 trả nhà cung cấp đang hoạt động, A–Z),
 * không thêm/sửa nhà cung cấp. supplier trong nguồn hàng là { id, name, active }: nguồn đã gắn với nhà cung cấp
 * đã ngừng hiện nhãn "Ngừng hợp tác" nhưng vẫn sửa giá, gỡ và áp giá vốn được.
 */
const supplierHint = (s) => [
  s.leadTimeDays == null ? null : `giao hàng ${formatInt(s.leadTimeDays)} ngày`,
  s.moq == null ? null : `đặt tối thiểu ${formatInt(s.moq)}`,
].filter(Boolean).join(' · ');
const INACTIVE_MSG = 'Nhà cung cấp đã ngừng sử dụng nên không gắn được nguồn mới. Danh sách đã được tải lại, hãy chọn nhà cung cấp khác.';

function AddSourceForm({ productId, linkedIds, onAdded }) {
  const suppliers = useAsync(() => supplierApi.list(), []);
  const [form, setForm] = useState({ supplierId: '', sourcePrice: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const options = (suppliers.data || []).filter((s) => s.active !== false && !linkedIds.has(s.id));
  const picked = options.find((s) => String(s.id) === String(form.supplierId));

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!form.supplierId) local.supplierId = 'Chọn nhà cung cấp';
    const negativePrice = isNegativeMoney(form.sourcePrice);
    if (!negativePrice && !(Number(form.sourcePrice) > 0)) local.sourcePrice = 'Giá nguồn phải lớn hơn 0';
    setErrors(local);
    if (Object.keys(local).length || negativePrice) return;
    setBusy(true);
    setFormError('');
    try {
      await sourceApi.add(productId, { supplierId: Number(form.supplierId), sourcePrice: Number(form.sourcePrice) });
      setForm({ supplierId: '', sourcePrice: '' });
      onAdded();
    } catch (err) {
      if (err.status === 400 && err.fieldErrors.length) setErrors(err.fieldMap());
      else if (err.error === 'INVALID_STATE') {
        // Quản trị viên vừa ngừng nhà cung cấp này: bỏ chọn và tải lại danh sách đang hoạt động
        setForm((f) => ({ ...f, supplierId: '' }));
        setFormError(INACTIVE_MSG);
        suppliers.reload();
      } else setFormError(errorMessage(err)); // 409: đã gắn nhà cung cấp này
    } finally {
      setBusy(false);
    }
  };

  if (suppliers.loading && !suppliers.data) return null;
  if (suppliers.error) return <ErrorState error={suppliers.error} onRetry={suppliers.reload} title="Không tải được danh sách nhà cung cấp" />;
  if (suppliers.data && !suppliers.data.length) {
    return (
      <div className="alert alert-blue" role="status">
        <span>Chưa có nhà cung cấp nào đang hoạt động. Nhà cung cấp do quản trị viên quản lý; khi có, bạn chọn được ở đây.</span>
        <Link to="/suppliers">Xem danh bạ nhà cung cấp</Link>
      </div>
    );
  }
  return (
    <form className="card form-inline" onSubmit={submit} noValidate>
      <h2 className="card-title">Gắn nguồn hàng</h2>
      {formError && <div className="alert alert-red" role="alert">{formError}</div>}
      <div className="form-row">
        <Field id="src-sup" label="Nhà cung cấp" error={errors.supplierId}>
          <select id="src-sup" value={form.supplierId} onChange={(e) => { setForm({ ...form, supplierId: e.target.value }); setErrors({ ...errors, supplierId: '' }); setFormError(''); }}>
            <option value="">Chọn nhà cung cấp</option>
            {options.map((s) => {
              const hint = supplierHint(s);
              return <option key={s.id} value={s.id}>{s.name}{hint ? ` — ${hint}` : ''}</option>;
            })}
          </select>
        </Field>
        <Field id="src-price" label="Giá nguồn" error={errors.sourcePrice}>
          <MoneyInput id="src-price" value={form.sourcePrice} onChange={(v) => { setForm({ ...form, sourcePrice: v }); setErrors((er) => (er.sourcePrice ? { ...er, sourcePrice: '' } : er)); }} />
        </Field>
        <div className="field field-btn"><Button type="submit" loading={busy}>Gắn nguồn</Button></div>
      </div>
      {picked && (
        <dl className="src-pick" aria-live="polite">
          <div><dt>Thời gian giao hàng</dt><dd>{picked.leadTimeDays == null ? <span className="faint">Chưa cập nhật</span> : `${formatInt(picked.leadTimeDays)} ngày`}</dd></div>
          <div><dt>Số lượng đặt tối thiểu</dt><dd>{picked.moq == null ? <span className="faint">Chưa cập nhật</span> : `${formatInt(picked.moq)} sản phẩm`}</dd></div>
          {(picked.productCategories || []).length > 0 && <div><dt>Danh mục hàng</dt><dd>{picked.productCategories.join(', ')}</dd></div>}
          <div><dt>Hồ sơ</dt><dd><Link to={`/suppliers/${picked.id}`}>Xem chi tiết nhà cung cấp</Link></dd></div>
        </dl>
      )}
      {!options.length && <p className="muted small">Đã gắn tất cả nhà cung cấp đang hoạt động.</p>}
    </form>
  );
}

function SourceCard({ s, product, lowest, onApply, onSave, onUnlink }) {
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(String(s.sourcePrice));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isCost = product.cost != null && Number(s.sourcePrice) === Number(product.cost);
  const inactive = s.supplier?.active === false;

  const save = async () => {
    if (isNegativeMoney(price)) { setError(''); return; }
    if (!(Number(price) > 0)) { setError('Giá nguồn phải lớn hơn 0'); return; }
    setBusy(true);
    try { await onSave(s, Number(price)); setEditing(false); setError(''); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };
  const apply = async () => {
    setBusy(true);
    try { await onApply(s); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <li className={`card source-card ${isCost ? 'source-on' : ''} ${inactive ? 'source-off' : ''}`}>
      <div className="row-between">
        {s.supplier?.id ? <Link to={`/suppliers/${s.supplier.id}`} className="strong source-name">{s.supplier.name}</Link> : <strong>{s.supplier?.name}</strong>}
        <span className="badges">
          {inactive && <Badge tone="amber" title="Quản trị viên đã ngừng nhà cung cấp này; nguồn đã gắn vẫn dùng được">Ngừng hợp tác</Badge>}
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
          {inactive && <p className="muted small source-off-note"><Icon name="info" size={14} />Nhà cung cấp đã ngừng hợp tác. Bạn vẫn sửa giá, gỡ hoặc áp giá vốn được.</p>}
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
          action={<Link className="btn btn-secondary" to="/suppliers">Xem danh bạ nhà cung cấp</Link>} /> : (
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
