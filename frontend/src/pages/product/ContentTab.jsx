import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { contentApi } from '../../api/contents';
import { errorMessage, isRetryable } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Field from '../../components/Field';
import ChipInput from '../../components/ChipInput';
import ConfirmDialog from '../../components/ConfirmDialog';
import UnsavedDialog from '../../components/UnsavedDialog';
import { useUnsavedGuard } from '../../hooks/useUnsavedGuard';
import CopyButton from '../../components/CopyButton';
import AiNote from '../../components/AiNote';
import Icon from '../../components/Icon';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import { formatDateTime } from '../../utils/format';
import { SkeletonList, SkeletonPanels } from '../../components/Skeleton';
import { CONTENT_STATUS, labelOf } from '../../utils/labels';

// Không có API xóa (Contract V2.4 dòng 16): bản không dùng thì Lưu trữ; mặc định chỉ hiện bản "Đang dùng" (Nháp + Sẵn sàng)
const FILTERS = [
  { key: 'active', label: 'Đang dùng', test: (c) => c.status !== 'ARCHIVED' },
  { key: 'DRAFT', label: 'Nháp', test: (c) => c.status === 'DRAFT' },
  { key: 'READY', label: 'Sẵn sàng', test: (c) => c.status === 'READY' },
  { key: 'ARCHIVED', label: 'Lưu trữ', test: (c) => c.status === 'ARCHIVED' },
];

/**
 * Trạng thái chờ khi tạo nội dung. AI Service không báo tiến độ thật nên KHÔNG hiện phần trăm:
 * thanh chạy liên tục (chỉ để báo đang xử lý) + số giây đã chờ.
 */
function GeneratingStatus() {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const t = setInterval(() => setSec(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="progress-box" role="status" aria-live="polite">
      <div className="row-between small">
        <span>Đang tạo nội dung bằng AI… thường 10–30 giây, tối đa khoảng 60 giây</span>
        <span aria-label={`Đã chờ ${sec} giây`}>{sec}s</span>
      </div>
      <div className="indeterminate" aria-hidden="true"><div /></div>
    </div>
  );
}

function Editor({ content, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [confirmCheck, setConfirmCheck] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    setForm({ title: content.title || '', description: content.description || '', keywords: content.keywords || [], hashtags: content.hashtags || [] });
    setErrors({});
    setFormError('');
  }, [content]);

  // Còn thay đổi chưa lưu thì chặn chuyển trang/tab/phiên bản và cảnh báo khi tải lại (hook phải gọi trước return sớm)
  const dirty = !!form && (form.title !== (content.title || '') || form.description !== (content.description || '')
    || JSON.stringify(form.keywords) !== JSON.stringify(content.keywords || [])
    || JSON.stringify(form.hashtags) !== JSON.stringify(content.hashtags || []));
  const { blocker, allowNext } = useUnsavedGuard(dirty);
  if (!form) return null;
  const status = labelOf(CONTENT_STATUS, content.status);
  // Định dạng dán thẳng lên sàn: tiêu đề, mô tả, rồi dòng hashtag (từ khóa dùng cho ô tìm kiếm của sàn, chép riêng)
  const hashtagLine = form.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ');
  const listingText = [form.title.trim(), form.description.trim(), hashtagLine].filter(Boolean).join('\n\n');

  const validate = () => {
    const local = {};
    if (!form.title.trim()) local.title = 'Tiêu đề không được để trống';
    if (!form.description.trim()) local.description = 'Mô tả không được để trống';
    setErrors(local);
    return !Object.keys(local).length;
  };

  /** Gửi PUT #21. Trả true khi lưu thành công; lỗi thì hiện ngay trên form và trả false. */
  const persist = async () => {
    setBusy('save');
    setFormError('');
    try {
      const saved = await contentApi.update(content.id, { ...form, title: form.title.trim(), description: form.description.trim() });
      toast('Đã lưu nội dung', 'success');
      onSaved(saved);
      return true;
    } catch (err) {
      if (err.status === 400 && err.fieldErrors.length) {
        // fieldErrors của phần tử danh sách có dạng keywords[2]: gom về ô keywords
        const map = {};
        err.fieldErrors.forEach((fe) => { const k = fe.field.replace(/\[\d+\].*$/, ''); if (!map[k]) map[k] = fe.message; });
        setErrors(map);
      } else setFormError(errorMessage(err));
      return false;
    } finally {
      setBusy('');
    }
  };

  const save = async (confirmed = false) => {
    if (!validate()) return;
    if (content.status !== 'DRAFT' && !confirmed) { setConfirming(true); return; }
    setConfirming(false);
    await persist();
  };

  const complianceUrl = `/products/${content.productId}/compliance?content=${content.id}`;
  // Kiểm tra tuân thủ chạy trên bản ĐÃ LƯU: đang có thay đổi thì phải lưu thành công trước rồi mới chuyển tab
  const goCheck = () => {
    if (!dirty) { navigate(complianceUrl); return; }
    if (validate()) setConfirmCheck(true);
  };
  const saveThenCheck = async () => {
    const ok = await persist();
    setConfirmCheck(false);
    if (ok) { allowNext(); navigate(complianceUrl); } // lỗi: ở lại trang sửa, thông báo lỗi đã hiện trên form
  };

  const move = async (action, msg) => {
    setBusy(action);
    setFormError('');
    try {
      const saved = await contentApi[action](content.id);
      toast(msg, 'success');
      onSaved(saved);
    } catch (err) {
      setFormError(errorMessage(err)); // 400 INVALID_STATE: hiện message Backend
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="stack">
      <div className="card stack">
        <div className="row-between">
          <span className="row"><Badge tone={status.tone}>{status.label}</Badge><span className="muted small">Phiên bản #{content.id} · tạo {formatDateTime(content.createdAt)}</span></span>
          <div className="row wrap">
            {content.status === 'DRAFT' && <Button variant="secondary" loading={busy === 'ready'} disabled={dirty} title={dirty ? 'Lưu thay đổi trước' : undefined} onClick={() => move('ready', 'Đã đánh dấu sẵn sàng')}>Đánh dấu sẵn sàng</Button>}
            {content.status !== 'ARCHIVED' && <Button variant="ghost" loading={busy === 'archive'} onClick={() => move('archive', 'Đã ẩn bản này (lưu trữ). Xem lại ở mục Lưu trữ.')} title="Không xóa để giữ lịch sử kiểm tra tuân thủ; khôi phục được">Ẩn bản này (lưu trữ)</Button>}
            {content.status === 'ARCHIVED' && <Button variant="secondary" loading={busy === 'restore'} onClick={() => move('restore', 'Đã khôi phục về nháp')}>Khôi phục</Button>}
          </div>
        </div>
        <p className="muted small">“Sẵn sàng” là xác nhận của người bán, không phải kết luận tuân thủ pháp luật.</p>
        {formError && <div className="alert alert-red" role="alert">{formError}</div>}
        <Field id="c-title" label="Tiêu đề" required error={errors.title} counter={`${form.title.length}/255`}>
          <input id="c-title" maxLength={255} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field id="c-desc" label="Mô tả" required error={errors.description} counter={`${form.description.length}/5000`}>
          <textarea id="c-desc" rows={9} maxLength={5000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <Field id="c-kw" label="Từ khóa" error={errors.keywords}>
          <ChipInput id="c-kw" value={form.keywords} onChange={(v) => setForm({ ...form, keywords: v })} forbidComma />
        </Field>
        <Field id="c-tag" label="Hashtag" error={errors.hashtags}>
          <ChipInput id="c-tag" value={form.hashtags} onChange={(v) => setForm({ ...form, hashtags: v })} forbidComma placeholder="#hashtag rồi Enter" />
        </Field>
        <div className="row-between wrap">
          <Button variant="ghost" onClick={goCheck} disabled={busy === 'save'}><Icon name="shield" size={16} />Kiểm tra tuân thủ</Button>
          {dirty ? (
            <Button onClick={() => save()} loading={busy === 'save'}>Lưu thay đổi</Button>
          ) : (
            <span className="saved-note"><Icon name="check" size={16} />Đã lưu, chưa có thay đổi</span>
          )}
        </div>
      </div>
      <section className="card listing" aria-label="Xem trước tin đăng">
        <div className="row-between">
          <p className="muted small">Xem trước tin đăng{dirty ? ' · đang có thay đổi chưa lưu' : ''}</p>
          <CopyButton label="Sao chép" what="tin đăng" text={listingText} />
        </div>
        <p className="listing-title">{form.title || 'Tiêu đề'}</p>
        <p className="pre readable">{form.description}</p>
        <p className="tags">{hashtagLine}</p>
      </section>
      <ConfirmDialog open={confirming} danger={false} title="Lưu sẽ đưa nội dung về Nháp" confirmLabel="Lưu và về Nháp"
        message={`Nội dung đang ở trạng thái ${status.label}. Sau khi lưu, phiên bản này trở về NHÁP và cần đánh dấu sẵn sàng lại.`}
        onCancel={() => setConfirming(false)} onConfirm={() => save(true)} />
      <ConfirmDialog open={confirmCheck} danger={false} title="Lưu trước rồi kiểm tra?" confirmLabel="Lưu và kiểm tra"
        message={`Kiểm tra tuân thủ chạy trên bản đã lưu. Thay đổi hiện tại sẽ được lưu trước${content.status !== 'DRAFT' ? `, và phiên bản đang ${status.label} sẽ trở về NHÁP` : ''}. Nếu lưu không thành công, bạn sẽ ở lại trang này để sửa.`}
        onCancel={() => setConfirmCheck(false)} onConfirm={saveThenCheck} />
      <UnsavedDialog blocker={blocker} message="Tiêu đề, mô tả, từ khóa hoặc hashtag bạn vừa sửa chưa được lưu và sẽ mất nếu rời đi." />
    </div>
  );
}

export default function ContentTab({ product, productId, onChanged }) {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const { data, loading, error, reload, setData } = useAsync(() => contentApi.list(productId), [productId]);
  const [filter, setFilter] = useState('active');
  const [busy, setBusy] = useState(false);
  const [genError, setGenError] = useState(null);
  const [missing, setMissing] = useState(null);
  const selectedId = Number(params.get('content')) || null;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const list = useMemo(() => (data || []).filter((FILTERS.find((f) => f.key === filter) || FILTERS[0]).test), [data, filter]);
  const readyId = product?.readyContentId ?? null;
  // Mở mặc định: bản đang chọn trên URL → bản sẵn sàng đang dùng (#4/#5 readyContentId) → bản đang dùng mới nhất
  const selected = (data || []).find((c) => c.id === selectedId)
    || (data || []).find((c) => c.id === readyId)
    || (data || []).find((c) => c.status !== 'ARCHIVED') || (data || [])[0] || null;
  const select = (id) => setParams({ content: String(id) }, { replace: true });

  const generate = async () => {
    setBusy(true);
    setGenError(null);
    setMissing(null);
    try {
      const c = await contentApi.generate(productId);
      if (!mounted.current) return;
      const { missingInfo, ...content } = c;
      setMissing(missingInfo || []);
      setData((old) => [content, ...(old || [])]);
      select(content.id);
      toast('Đã tạo phiên bản nội dung mới (Nháp)', 'success');
      onChanged?.();
    } catch (e) {
      if (mounted.current) setGenError(e);
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const onSaved = (c) => {
    setData((old) => old.map((x) => (x.id === c.id ? c : x)));
    onChanged?.();
  };

  if (loading && !data) return <SkeletonList rows={3} />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  return (
    <div className="stack">
      <div className="row-between wrap">
        <p className="muted">Mỗi lần tạo là một phiên bản mới; phiên bản cũ vẫn được giữ.</p>
        <Button onClick={generate} loading={busy}><Icon name="sparkle" size={16} />Tạo nội dung bằng AI</Button>
      </div>
      {busy && <GeneratingStatus />}
      {genError && genError.error === 'PRODUCT_PROHIBITED' ? (
        // V2.5 dòng 10: AI từ chối vì sản phẩm thuộc nhóm cấm. Chỉ hiện message của Backend (không hiện ruleCode
        // riêng, không mã HTTP), không có "Thử lại" vì gọi lại vẫn bị từ chối nếu chưa sửa sản phẩm.
        <div className="alert alert-red" role="alert">
          <div><strong>Không tạo được nội dung cho sản phẩm này.</strong> {genError.message}
            <span className="muted"> Hãy kiểm tra lại tên, danh mục, mô tả của sản phẩm.</span></div>
        </div>
      ) : genError && (
        <div className="alert alert-amber" role="alert">
          <span>{genError.status ? `(${genError.status}) ` : ''}{errorMessage(genError)}</span>
          {isRetryable(genError) && <Button variant="secondary" onClick={generate}>Thử lại</Button>}
        </div>
      )}
      {missing && missing.length > 0 && (
        <div className="alert alert-blue">
          <div><strong>AI gợi ý bổ sung thông tin sản phẩm:</strong> {missing.join(', ')}.
            <span className="muted"> Cập nhật mô tả sản phẩm rồi tạo lại để nội dung sát hơn.</span></div>
        </div>
      )}

      {!data.length ? (
        <EmptyState art="list" title="Chưa có nội dung" text="Bấm “Tạo nội dung bằng AI” để có bản nháp đầu tiên."
          action={<Button onClick={generate} loading={busy}><Icon name="sparkle" size={16} />Tạo nội dung bằng AI</Button>} />
      ) : (
        <div className="content-layout">
          <aside className="card version-list" aria-label="Danh sách phiên bản">
            <div className="seg seg-small" role="group" aria-label="Lọc trạng thái">
              {FILTERS.map((f) => <button key={f.key} type="button" className={filter === f.key ? 'on' : ''} aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>{f.label}</button>)}
            </div>
            {!list.length ? <p className="muted small">{filter === 'active' ? 'Không còn bản đang dùng. Các bản đã ẩn nằm ở mục Lưu trữ.' : 'Không có phiên bản ở trạng thái này.'}</p> : (
              <ul>
                {list.map((c) => {
                  const s = labelOf(CONTENT_STATUS, c.status);
                  return (
                    <li key={c.id}>
                      <button type="button" className={`version ${selected?.id === c.id ? 'version-on' : ''}`} onClick={() => select(c.id)}>
                        <span className="row-between"><span className="strong">#{c.id}</span><Badge tone={s.tone}>{s.label}</Badge></span>
                        {c.id === readyId && <span className="small text-green strong">Bản dùng để đăng</span>}
                        <span className="clamp">{c.title}</span>
                        <span className="muted small">{formatDateTime(c.updatedAt || c.createdAt)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>
          <div className="grow">{selected && <Editor content={selected} onSaved={onSaved} />}</div>
        </div>
      )}
      <AiNote />
    </div>
  );
}
