import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { adminApi } from '../../api/admin';
import { errorMessage } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Modal from '../../components/Modal';
import RuleForm from '../../components/RuleForm';
import ConfirmDialog from '../../components/ConfirmDialog';
import StatCard from '../../components/StatCard';
import Icon from '../../components/Icon';
import SearchInput from '../../components/SearchInput';
import PageHeader from '../../components/PageHeader';
import Pagination, { usePaged } from '../../components/Pagination';
import { SkeletonStats, SkeletonTable } from '../../components/Skeleton';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import { formatInt } from '../../utils/format';
import { FIELD_LABEL, SEVERITY, labelOf } from '../../utils/labels';

/**
 * Quản lý bộ quy tắc tuân thủ (#40 danh sách, #41 thêm, #42 sửa/bật/tắt) dùng cho chức năng kiểm tra tuân thủ của người bán.
 * Tìm và lọc trên URL (?q=&status=on|off&severity=&type=&page=) để Tổng quan dẫn thẳng tới "quy tắc mức cao đang tắt".
 * legalReference chỉ hiện trong form sửa (RuleForm), không hiện ở bảng.
 */
const toBody = (r, patch = {}) => ({
  ruleCode: r.ruleCode, name: r.name, ruleType: r.ruleType, keywords: r.keywords,
  fields: r.fields && r.fields.length ? r.fields : null,
  exceptions: r.exceptions && r.exceptions.length ? r.exceptions : null,
  severity: r.severity, message: r.message, legalReference: r.legalReference, active: r.active, ...patch,
});
const FILTERS = [
  { key: 'status', label: 'Trạng thái', options: [['', 'Tất cả'], ['on', 'Đang bật'], ['off', 'Đang tắt']] },
  { key: 'severity', label: 'Mức độ', options: [['', 'Tất cả'], ['ERROR', 'Mức cao'], ['WARNING', 'Cần xem lại']] },
  { key: 'type', label: 'Loại', options: [['', 'Tất cả'], ['KEYWORD', 'Từ khóa'], ['REGEX', 'Mẫu ký tự']] },
];

export default function AdminRulesPage() {
  const toast = useToast();
  const listRef = useRef(null);
  const [params, setParams] = useSearchParams();
  const { data, loading, error, reload, setData } = useAsync(() => adminApi.rules(), []);
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [turningOff, setTurningOff] = useState(null); // quy tắc mức cao chờ xác nhận tắt
  const f = Object.fromEntries(['q', 'status', 'severity', 'type'].map((k) => [k, params.get(k) || '']));

  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    next.delete('page');
    setParams(next, { replace: true });
  };
  const items = useMemo(() => {
    const s = f.q.trim().toLowerCase();
    return (data || []).filter((r) => (!f.status || (f.status === 'on') === !!r.active)
      && (!f.severity || r.severity === f.severity) && (!f.type || r.ruleType === f.type)
      && (!s || r.ruleCode.toLowerCase().includes(s) || (r.name || '').toLowerCase().includes(s)));
  }, [data, f.q, f.status, f.severity, f.type]);
  const paged = usePaged(items, params, setParams, { sizes: [10, 20, 50], defaultSize: 20, anchorRef: listRef });
  const replace = (r) => setData((old) => old.map((x) => (x.id === r.id ? r : x)));
  const count = (fn) => (data || []).filter(fn).length;
  const filtered = f.q || f.status || f.severity || f.type;

  const setActive = async (r, active) => {
    setBusyId(r.id);
    try {
      replace(await adminApi.updateRule(r.id, toBody(r, { active })));
      toast(active ? `Đã bật ${r.ruleCode}` : `Đã tắt ${r.ruleCode}`, 'success');
    } catch (e) { toast(errorMessage(e), 'error'); }
    finally { setBusyId(null); }
  };
  // Tắt quy tắc mức cao cần xác nhận; các trường hợp khác đổi ngay
  const toggle = (r) => (r.active && r.severity === 'ERROR' ? setTurningOff(r) : setActive(r, !r.active));

  const submit = async (body) => {
    if (editing.id) replace(await adminApi.updateRule(editing.id, body));
    else { await adminApi.createRule(body); reload(); }
    toast(editing.id ? 'Đã lưu quy tắc' : 'Đã tạo quy tắc', 'success');
    setEditing(null);
  };

  return (
    <div className="page">
      <PageHeader title="Quy tắc tuân thủ"
        description="Bộ quy tắc dùng cho chức năng kiểm tra tuân thủ của người bán. Quy tắc đang bật áp dụng ngay ở lần kiểm tra tiếp theo; quy tắc không xóa được, chỉ tắt."
        actions={<Button onClick={() => setEditing({})}><Icon name="plus" size={16} />Thêm quy tắc</Button>} />

      {loading && !data ? <SkeletonStats /> : data && (
        <section className="adm-kpis" aria-label="Chỉ số quy tắc">
          <StatCard label="Tổng quy tắc" icon="shield" iconTone="blue" value={formatInt(data.length)}
            sub={`${formatInt(count((r) => r.ruleType === 'KEYWORD'))} từ khóa · ${formatInt(count((r) => r.ruleType === 'REGEX'))} mẫu ký tự`} />
          <StatCard label="Đang bật" icon="check" iconTone="green" value={formatInt(count((r) => r.active))}
            sub={`${formatInt(count((r) => !r.active))} quy tắc đang tắt`} />
          <StatCard label="Mức cao" icon="alert" iconTone="red" value={formatInt(count((r) => r.severity === 'ERROR'))}
            sub={`${formatInt(count((r) => r.severity === 'ERROR' && !r.active))} đang tắt`} subTone={count((r) => r.severity === 'ERROR' && !r.active) ? 'text-red' : 'muted'} />
          <StatCard label="Cần xem lại" icon="info" iconTone="amber" value={formatInt(count((r) => r.severity === 'WARNING'))}
            sub={`${formatInt(count((r) => r.severity === 'WARNING' && r.active))} đang bật`} />
        </section>
      )}

      <div className="toolbar adm-toolbar" ref={listRef}>
        <SearchInput className="adm-search" label="Tìm theo mã hoặc tên quy tắc" value={f.q} placeholder="Tìm theo mã hoặc tên" onChange={(e) => setParam('q', e.target.value)} />
        {FILTERS.map((x) => (
          <label key={x.key} className="inline-select">{x.label}
            <select value={f[x.key]} onChange={(e) => setParam(x.key, e.target.value)}>
              {x.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        ))}
        {data && <span className="muted small toolbar-end" role="status">{formatInt(items.length)}/{formatInt(data.length)} quy tắc</span>}
      </div>

      {loading && !data ? <SkeletonTable rows={6} cols={6} /> : error ? <ErrorState error={error} onRetry={reload} /> :
        !items.length ? <EmptyState art="search" title="Không có quy tắc phù hợp" text={filtered ? 'Thử đổi từ khóa tìm hoặc bộ lọc.' : 'Chưa có quy tắc nào.'}
          action={filtered ? <button type="button" className="btn btn-secondary" onClick={() => setParams({}, { replace: true })}>Xem tất cả</button> : undefined} /> : (
          <>
            <div className="card table-wrap">
              <table className="table adm-cards">
                <thead><tr><th>Mã</th><th>Tên</th><th>Loại</th><th>Mức</th><th>Trường áp dụng</th><th>Mẫu</th><th>Bật</th><th className="num">Thao tác</th></tr></thead>
                <tbody>
                  {paged.pageItems.map((r) => {
                    const sev = labelOf(SEVERITY, r.severity);
                    return (
                      <tr key={r.id} className={r.active ? '' : 'row-off'}>
                        <td className="mono small ac-sub">{r.ruleCode}</td>
                        <td className="ac-title">{r.name}</td>
                        <td>{r.ruleType === 'REGEX' ? 'Mẫu ký tự' : 'Từ khóa'}</td>
                        <td className="ac-first"><Badge tone={sev.tone}>{sev.label}</Badge></td>
                        <td className="small ac-full ac-labeled" data-label="Áp dụng">{r.fields && r.fields.length ? r.fields.map((x) => FIELD_LABEL[x] || x).join(', ') : 'Mọi trường'}</td>
                        <td className="small ac-grow">{(r.keywords || []).length} mẫu</td>
                        <td className="ac-labeled" data-label="Bật">
                          <label className="switch">
                            <input type="checkbox" checked={!!r.active} disabled={busyId === r.id} onChange={() => toggle(r)}
                              aria-label={`${r.active ? 'Tắt' : 'Bật'} quy tắc ${r.ruleCode}`} />
                            <span />
                          </label>
                        </td>
                        <td className="num ac-act"><Button variant="secondary" onClick={() => setEditing(r)} aria-label={`Sửa quy tắc ${r.ruleCode}`}>Sửa</Button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={paged.page} size={paged.size} total={paged.total} sizes={[10, 20, 50]} onPage={paged.setPage} onSize={paged.setSize} label="quy tắc" />
          </>
        )}

      <ConfirmDialog open={!!turningOff} title="Tắt quy tắc mức cao?" confirmLabel="Tắt quy tắc"
        message={`Tắt ${turningOff?.ruleCode}? Từ lần kiểm tra tuân thủ tiếp theo, nội dung của người bán sẽ không còn được cảnh báo theo quy tắc mức cao này. Bạn có thể bật lại bất cứ lúc nào.`}
        onCancel={() => setTurningOff(null)}
        onConfirm={async () => { const r = turningOff; setTurningOff(null); await setActive(r, false); }} />
      <Modal open={!!editing} variant="drawer" width={620} title={editing?.id ? `Sửa ${editing.ruleCode}` : 'Thêm quy tắc'} onClose={() => setEditing(null)}>
        <RuleForm initial={editing?.id ? editing : null} onSubmit={submit} onCancel={() => setEditing(null)} />
      </Modal>
    </div>
  );
}
