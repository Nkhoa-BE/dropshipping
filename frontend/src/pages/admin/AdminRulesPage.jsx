import { useMemo, useState } from 'react';
import { adminApi } from '../../api/admin';
import { errorMessage } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Modal from '../../components/Modal';
import RuleForm from '../../components/RuleForm';
import Icon from '../../components/Icon';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import { FIELD_LABEL, SEVERITY, labelOf } from '../../utils/labels';

/** Thân PUT #42 đầy đủ từ một rule đang có (Contract: PUT gửi cả quy tắc). */
const toBody = (r, patch = {}) => ({
  ruleCode: r.ruleCode, name: r.name, ruleType: r.ruleType, keywords: r.keywords,
  fields: r.fields && r.fields.length ? r.fields : null,
  exceptions: r.exceptions && r.exceptions.length ? r.exceptions : null,
  severity: r.severity, message: r.message, legalReference: r.legalReference, active: r.active, ...patch,
});

export default function AdminRulesPage() {
  const toast = useToast();
  const { data, loading, error, reload, setData } = useAsync(() => adminApi.rules(), []);
  const [active, setActive] = useState('');
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const items = useMemo(() => (data || []).filter((r) => active === '' || String(r.active) === active), [data, active]);
  const replace = (r) => setData((old) => old.map((x) => (x.id === r.id ? r : x)));

  const toggle = async (r) => {
    setBusyId(r.id);
    try {
      replace(await adminApi.updateRule(r.id, toBody(r, { active: !r.active })));
      toast(r.active ? `Đã tắt ${r.ruleCode}` : `Đã bật ${r.ruleCode}`, 'success');
    } catch (e) { toast(errorMessage(e), 'error'); }
    finally { setBusyId(null); }
  };

  const submit = async (body) => {
    if (editing.id) replace(await adminApi.updateRule(editing.id, body));
    else { await adminApi.createRule(body); reload(); }
    toast(editing.id ? 'Đã lưu quy tắc' : 'Đã tạo quy tắc', 'success');
    setEditing(null);
  };

  return (
    <div className="page">
      <header className="page-head">
        <div><h1>Quy tắc tuân thủ</h1><p className="muted">Quy tắc đang bật được áp dụng ngay ở lần kiểm tra tiếp theo. Quy tắc không xóa được, chỉ tắt.</p></div>
        <Button onClick={() => setEditing({})}><Icon name="plus" size={16} />Thêm quy tắc</Button>
      </header>
      <div className="toolbar">
        <label className="inline-select">Trạng thái
          <select value={active} onChange={(e) => setActive(e.target.value)}>
            <option value="">Tất cả</option><option value="true">Đang bật</option><option value="false">Đang tắt</option>
          </select>
        </label>
      </div>
      {loading && !data ? <LoadingState /> : error ? <ErrorState error={error} onRetry={reload} /> :
        !items.length ? <EmptyState icon="shield" title="Không có quy tắc phù hợp" /> : (
          <div className="card table-wrap">
            <table className="table">
              <thead><tr><th>Mã</th><th>Tên</th><th>Loại</th><th>Mức</th><th>Trường</th><th>Mẫu</th><th>Bật</th><th className="num">Thao tác</th></tr></thead>
              <tbody>
                {items.map((r) => {
                  const sev = labelOf(SEVERITY, r.severity);
                  return (
                    <tr key={r.id} className={r.active ? '' : 'row-off'}>
                      <td className="mono small">{r.ruleCode}</td>
                      <td>{r.name}</td>
                      <td>{r.ruleType === 'REGEX' ? 'Regex' : 'Từ khóa'}</td>
                      <td><Badge tone={sev.tone}>{sev.label}</Badge></td>
                      <td className="small">{r.fields && r.fields.length ? r.fields.map((f) => FIELD_LABEL[f] || f).join(', ') : 'Mọi trường'}</td>
                      <td className="small">{(r.keywords || []).length} mẫu</td>
                      <td>
                        <label className="switch">
                          <input type="checkbox" checked={!!r.active} disabled={busyId === r.id} onChange={() => toggle(r)} aria-label={`Bật/tắt ${r.ruleCode}`} />
                          <span />
                        </label>
                      </td>
                      <td className="num"><Button variant="secondary" onClick={() => setEditing(r)}>Sửa</Button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      <Modal open={!!editing} variant="drawer" width={620} title={editing?.id ? `Sửa ${editing.ruleCode}` : 'Thêm quy tắc'} onClose={() => setEditing(null)}>
        <RuleForm initial={editing?.id ? editing : null} onSubmit={submit} onCancel={() => setEditing(null)} />
      </Modal>
    </div>
  );
}
