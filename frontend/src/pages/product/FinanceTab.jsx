import { useState } from 'react';
import { financeApi } from '../../api/finance';
import { errorMessage } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import Button from '../../components/Button';
import EmptyState from '../../components/EmptyState';
import MoneyInput from '../../components/MoneyInput';
import { isNegativeMoney } from '../../components/moneyInputUtils';
import DateInput from '../../components/DateInput';
import ConfirmDialog from '../../components/ConfirmDialog';
import StatCard from '../../components/StatCard';
import ErrorState from '../../components/ErrorState';
import { SkeletonList, SkeletonPanels } from '../../components/Skeleton';
import { formatDate, formatMargin, formatVnd, marginOf, todayIso } from '../../utils/format';

/** Bảng chi phí hoặc doanh thu, có dòng thêm nhanh ở đầu. Không có sửa: nhập sai thì xóa rồi nhập lại (đúng Contract). */
function EntryTable({ title, kind, productId, list, add, remove, onChanged }) {
  const toast = useToast();
  const empty = { date: todayIso(), amount: '', description: '' };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const p = `${kind}-`;

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!form.date) local.date = 'Nhập ngày theo dạng dd/mm/yyyy';
    else if (form.date > todayIso()) local.date = 'Không được ở tương lai';
    const negativeAmount = isNegativeMoney(form.amount);
    if (!negativeAmount && !(Number(form.amount) > 0)) local.amount = 'Số tiền phải lớn hơn 0';
    if (!form.description.trim()) local.description = 'Nhập mô tả';
    setErrors(local);
    if (Object.keys(local).length || negativeAmount) return;
    setBusy(true);
    setFormError('');
    try {
      await add(productId, { date: form.date, amount: Number(form.amount), description: form.description.trim() });
      setForm(empty);
      toast(`Đã thêm ${title.toLowerCase()}`, 'success');
      onChanged();
    } catch (err) {
      if (err.status === 400 && err.fieldErrors.length) setErrors(err.fieldMap());
      else setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const total = (list.data || []).reduce((s, x) => s + Number(x.amount), 0);
  return (
    <section className="card entry-card">
      <div className="card-head"><h2>{title}</h2><span className="strong">{formatVnd(total)}</span></div>
      <form className="quick-add" onSubmit={submit} noValidate>
        <div className="field field-date">
          <label htmlFor={`${p}date`}>Ngày</label>
          <DateInput id={`${p}date`} max={todayIso()} value={form.date} onChange={(v) => setForm({ ...form, date: v })} />
          {errors.date && <span className="field-error">{errors.date}</span>}
        </div>
        <div className="field field-amount">
          <label htmlFor={`${p}amount`}>Số tiền</label>
          <MoneyInput id={`${p}amount`} value={form.amount} onChange={(v) => { setForm({ ...form, amount: v }); setErrors((er) => (er.amount ? { ...er, amount: '' } : er)); }} />
          {errors.amount && <span className="field-error">{errors.amount}</span>}
        </div>
        <div className="field grow">
          <label htmlFor={`${p}desc`}>Mô tả</label>
          <input id={`${p}desc`} maxLength={255} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          {errors.description && <span className="field-error">{errors.description}</span>}
        </div>
        <div className="field field-btn"><Button type="submit" loading={busy}>Thêm</Button></div>
      </form>
      {formError && <div className="alert alert-red" role="alert">{formError}</div>}
      {list.loading && !list.data ? <SkeletonList rows={3} title={false} /> : list.error ? <ErrorState error={list.error} onRetry={list.reload} /> :
        !list.data.length ? <EmptyState compact art="chart" title={`Chưa có khoản ${title.toLowerCase()} nào`} text="Nhập ngày, số tiền và mô tả ở ô phía trên rồi bấm Thêm." /> : (
          <div className="table-wrap">
            <table className="table entry-table">
              <thead><tr><th>Ngày</th><th>Mô tả</th><th className="num">Số tiền</th><th><span className="sr-only">Thao tác</span></th></tr></thead>
              <tbody>
                {list.data.map((x) => (
                  <tr key={x.id}>
                    <td>{formatDate(x.date)}</td>
                    <td className="entry-desc">{x.description}</td>
                    <td className="num">{formatVnd(x.amount)}</td>
                    <td className="num"><button type="button" className="link-btn text-red" onClick={() => setDeleting(x)}>Xóa</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      <ConfirmDialog open={!!deleting} title={`Xóa khoản ${title.toLowerCase()}?`} confirmLabel="Xóa"
        message={deleting ? `${formatDate(deleting.date)} · ${deleting.description} · ${formatVnd(deleting.amount)}` : ''}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => { await remove(deleting.id); setDeleting(null); toast('Đã xóa', 'success'); onChanged(); }} />
    </section>
  );
}

export default function FinanceTab({ productId, onChanged }) {
  const eff = useAsync(() => financeApi.effectiveness(productId), [productId]);
  const costs = useAsync(() => financeApi.costs(productId), [productId]);
  const revenues = useAsync(() => financeApi.revenues(productId), [productId]);

  const e = eff.data;
  const margin = e ? marginOf(e.profit, e.totalRevenue) : null;
  const tone = e && Number(e.profit) < 0 ? 'red' : e && Number(e.profit) > 0 ? 'green' : undefined;

  return (
    <div className="stack">
      {eff.error ? <ErrorState error={eff.error} onRetry={eff.reload} /> : (
        <div className="grid-4 fin-kpis">
          <StatCard label="Tổng doanh thu" icon="wallet" iconTone="blue" value={e ? formatVnd(e.totalRevenue) : '…'} sub="Toàn thời gian" />
          <StatCard label="Tổng chi phí" icon="receipt" iconTone="slate" value={e ? formatVnd(e.totalCost) : '…'} sub="Toàn thời gian" />
          <StatCard label="Lợi nhuận" icon="trendUp" iconTone={tone === 'red' ? 'red' : 'green'} value={e ? formatVnd(e.profit) : '…'} tone={tone} sub="Doanh thu − chi phí" />
          <StatCard label="Biên lợi nhuận" icon="percent" iconTone="amber" value={e ? formatMargin(margin) : '…'} sub={margin == null ? 'Chưa có doanh thu' : 'Lợi nhuận / doanh thu'} />
        </div>
      )}
      <div className="grid-2">
        <EntryTable title="Chi phí" kind="cost" productId={productId} list={costs} add={financeApi.addCost} remove={financeApi.removeCost}
          onChanged={() => { costs.reload(); eff.reload(); onChanged?.(); }} />
        <EntryTable title="Doanh thu" kind="rev" productId={productId} list={revenues} add={financeApi.addRevenue} remove={financeApi.removeRevenue}
          onChanged={() => { revenues.reload(); eff.reload(); onChanged?.(); }} />
      </div>
    </div>
  );
}
