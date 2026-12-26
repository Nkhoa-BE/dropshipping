import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ContentEditor from '../../components/ContentEditor';
import { contentApi } from '../../api/contents';
import { isRetryable, runErrorText } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import AiNote from '../../components/AiNote';
import Icon from '../../components/Icon';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import { formatDateTime } from '../../utils/format';
import { SkeletonList, SkeletonPanels } from '../../components/Skeleton';
import { CONTENT_STATUS, labelOf } from '../../utils/labels';
import { replaceContent } from '../../utils/contentSync';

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

  // Lưu/sẵn sàng/lưu trữ/khôi phục: danh sách phiên bản đổi ngay, rồi tải lại #20 và sản phẩm (#5) cho khớp Backend.
  // Ghim bản vừa lưu lên URL: bản SẴN SÀNG sửa xong thành NHÁP, chọn theo mặc định sẽ nhảy sang bản khác.
  const onSaved = (c) => {
    setData((old) => replaceContent(old, c));
    if (selectedId !== c.id) select(c.id);
    reload();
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
          <span>{runErrorText(genError, !!data?.length)}</span>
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
          <div className="grow">{selected && <ContentEditor content={selected} onSaved={onSaved} />}</div>
        </div>
      )}
      <AiNote />
    </div>
  );
}
