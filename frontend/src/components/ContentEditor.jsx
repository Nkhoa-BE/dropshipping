import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { contentApi } from '../api/contents';
import { errorMessage } from '../api/client';
import { useToast } from './Toast';
import Badge from './Badge';
import Button from './Button';
import Field from './Field';
import ChipInput from './ChipInput';
import ConfirmDialog from './ConfirmDialog';
import UnsavedDialog from './UnsavedDialog';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import CopyButton from './CopyButton';
import Icon from './Icon';
import { formatDateTime } from '../utils/format';
import { CONTENT_STATUS, labelOf } from '../utils/labels';
import { contentKey } from '../utils/contentSync';

/**
 * Form sửa một phiên bản nội dung (tách từ Bước 3 để Bước 4 dùng chung).
 * Lưu bằng #21; lỗi 400 hiện theo từng ô (fieldErrors); bản không phải Nháp thì hỏi trước vì lưu sẽ đưa về Nháp;
 * còn thay đổi chưa lưu thì chặn rời trang (useUnsavedGuard).
 * variant 'full' (Bước 3, mặc định): đủ nút Lưu trữ/Khôi phục, nút sang Bước 4 và khung xem trước tin đăng.
 * variant 'fix' (Bước 4, Gợi ý sửa): chỉ các ô nhập + Lưu.
 * draft = { key, form }: bản nháp đưa vào form mỗi khi key đổi (Áp dụng gợi ý); onFormChange(form, dirty) báo ngược lên;
 * actionsRef.current.save(): cho nút Lưu đặt ngoài form (Bước 4) gọi đúng luồng Lưu của form.
 */
export default function ContentEditor({ content, onSaved, variant = 'full', draft = null, onFormChange, actionsRef }) {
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
    // Theo khóa phiên bản, không theo đối tượng: tải lại #20 cùng dữ liệu (sau Lưu/Kiểm tra lại) không xóa chữ đang gõ
  }, [contentKey(content)]); // eslint-disable-line react-hooks/exhaustive-deps

  // Bước 4 (Gợi ý sửa): "Áp dụng" đưa bản nháp vào form (draft.key đổi mỗi lần áp dụng), KHÔNG tự lưu
  useEffect(() => {
    if (draft?.form) { setForm(draft.form); setErrors({}); setFormError(''); }
  }, [draft?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Còn thay đổi chưa lưu thì chặn chuyển trang/tab/phiên bản và cảnh báo khi tải lại (hook phải gọi trước return sớm)
  const dirty = !!form && (form.title !== (content.title || '') || form.description !== (content.description || '')
    || JSON.stringify(form.keywords) !== JSON.stringify(content.keywords || [])
    || JSON.stringify(form.hashtags) !== JSON.stringify(content.hashtags || []));
  const { blocker, allowNext } = useUnsavedGuard(dirty);
  useEffect(() => { if (form) onFormChange?.(form, dirty, busy === 'save'); }, [form, dirty, busy]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!form) return null;
  const full = variant === 'full';
  if (actionsRef) actionsRef.current = { save: () => save() }; // Bước 4: nút Lưu nằm cạnh danh sách gợi ý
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
      // Đã lưu: form vẫn khác bản cũ cho tới lần vẽ sau, nên cho qua điều hướng onSaved gọi ngay (ghim ?content=)
      allowNext();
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
          {full && <div className="row wrap">
            {content.status !== 'ARCHIVED' && <Button variant="ghost" loading={busy === 'archive'} onClick={() => move('archive', 'Đã ẩn bản này (lưu trữ). Xem lại ở mục Lưu trữ.')} title="Không xóa để giữ lịch sử kiểm tra tuân thủ; khôi phục được">Ẩn bản này (lưu trữ)</Button>}
            {content.status === 'ARCHIVED' && <Button variant="secondary" loading={busy === 'restore'} onClick={() => move('restore', 'Đã khôi phục về nháp')}>Khôi phục</Button>}
          </div>}
        </div>
        {full && <p className="muted small">Nội dung ổn rồi? Sang Bước 4 để kiểm tra tuân thủ và đánh dấu bản dùng để đăng.</p>}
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
          {full ? <Button variant="ghost" onClick={goCheck} disabled={busy === 'save'}><Icon name="shield" size={16} />Kiểm tra tuân thủ bản này (Bước 4)</Button> : <span />}
          {dirty ? (
            <Button onClick={() => save()} loading={busy === 'save'}>Lưu thay đổi</Button>
          ) : (
            <span className="saved-note"><Icon name="check" size={16} />Đã lưu, chưa có thay đổi</span>
          )}
        </div>
      </div>
      {full && <section className="card listing" aria-label="Xem trước tin đăng">
        <div className="row-between">
          <p className="muted small">Xem trước tin đăng{dirty ? ' · đang có thay đổi chưa lưu' : ''}</p>
          <CopyButton label="Sao chép" what="tin đăng" text={listingText} />
        </div>
        <p className="listing-title">{form.title || 'Tiêu đề'}</p>
        <p className="pre readable">{form.description}</p>
        <p className="tags">{hashtagLine}</p>
      </section>}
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
