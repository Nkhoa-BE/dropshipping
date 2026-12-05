import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { contentApi } from '../../api/contents';
import { complianceApi } from '../../api/compliance';
import { errorMessage, isRetryable, runErrorText } from '../../api/client';
import { useToast } from '../../components/Toast';
import StatCard from '../../components/StatCard';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import MiniBars from '../../components/MiniBars';
import Icon from '../../components/Icon';
import Pagination from '../../components/Pagination';
import { SkeletonList, SkeletonStats } from '../../components/Skeleton';
import { formatDateTime, formatInt } from '../../utils/format';
import { COMPLIANCE_STATUS, CONTENT_STATUS, labelOf } from '../../utils/labels';
import { STEP_DONE, flowState } from '../../utils/productSteps';
import { BlockTitle, NeedStep, NoProducts, PAGE_SIZES, ProductMini, ToolHeader, mapLimit, matchName, useToolPaging, useToolProducts } from './shared';

/**
 * Kiểm tra tuân thủ — "Nội dung nào có nguy cơ vi phạm quy định quảng cáo?".
 * Chỉ với sản phẩm có nội dung (#4): gọi #20 (chọn bản READY, không có thì bản mới nhất chưa lưu trữ) rồi #26 (lần kiểm tra mới nhất),
 * tối đa 4 request cùng lúc; mỗi dòng có trạng thái tải/lỗi riêng. Không hiển thị legalReference.
 */
const LIMIT = 4;
// Mức của một sản phẩm, loại trừ nhau: chưa kiểm tra → đã sửa sau lần kiểm tra → kết quả lần kiểm tra mới nhất
const LEVELS = [
  { key: 'ERROR', label: COMPLIANCE_STATUS.ERROR.label, tone: 'red', icon: 'alert', bar: 'red' },
  { key: 'WARNING', label: COMPLIANCE_STATUS.WARNING.label, tone: 'amber', icon: 'info', bar: 'amber' },
  { key: 'STALE', label: 'Đã sửa sau lần kiểm tra', tone: 'purple', icon: 'pen', bar: 'purple' },
  { key: 'UNCHECKED', label: 'Chưa kiểm tra', tone: 'slate', icon: 'shield', bar: 'gray' },
  { key: 'SAFE', label: COMPLIANCE_STATUS.SAFE.label, tone: 'green', icon: 'check', bar: 'green' },
];
const ORDER = Object.fromEntries(LEVELS.map((l, i) => [l.key, i]));

/** Chọn bản nội dung để đánh giá: READY (readyContentId) trước, không có thì bản mới nhất chưa lưu trữ. */
function pickContent(p, contents) {
  return contents.find((c) => c.id === p.readyContentId)
    || [...contents].filter((c) => c.status !== 'ARCHIVED')
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || b.id - a.id)[0] || null;
}
const levelOf = (row) => (!row.check ? 'UNCHECKED'
  : String(row.content.updatedAt) > String(row.check.checkedAt) ? 'STALE' : row.check.status);

async function loadRow(p) {
  const contents = await contentApi.list(p.id);
  const content = pickContent(p, contents);
  if (!content) return { content: null, check: null };
  const history = await complianceApi.history(content.id); // mới nhất trước
  return { content, check: history[0] || null };
}

/** "Đoạn khớp: “hotline”, “zalo” +2" (tối đa 2 đoạn, mỗi đoạn tối đa 24 ký tự) hoặc null nếu không có. */
function matchedSummary(list) {
  if (!list.length) return null;
  const cut = (t) => (t.length > 24 ? `${t.slice(0, 23)}…` : t);
  const shown = list.slice(0, 2).map((t) => `“${cut(t)}”`).join(', ');
  return `Đoạn khớp: ${shown}${list.length > 2 ? ` +${list.length - 2}` : ''}`;
}

export default function ComplianceToolPage() {
  const toast = useToast();
  const { products, images } = useToolProducts();
  const [q, setQ] = useState('');
  const [rows, setRows] = useState({}); // productId → { state: loading|ok|error, content, check, error, busy, runError }
  const run = useRef(0);
  const listRef = useRef(null);
  // Dòng vừa kiểm tra giữ vị trí cũ (productId → khóa sắp xếp trước khi kiểm tra) để không nhảy sang trang khác;
  // bỏ giữ khi đổi tìm kiếm, đổi trang, đổi cỡ trang hoặc tải lại trang (state mất).
  const [held, setHeld] = useState({});

  const targets = useMemo(() => (products.data || []).filter((p) => STEP_DONE.content(p)), [products.data]);
  const targetKey = targets.map((p) => p.id).join(',');

  const fetchRows = (list) => {
    const id = ++run.current;
    setRows((old) => ({ ...old, ...Object.fromEntries(list.map((p) => [p.id, { state: 'loading' }])) }));
    mapLimit(list, LIMIT, loadRow, (p, res, err) => {
      if (id !== run.current) return;
      setRows((old) => ({ ...old, [p.id]: err ? { state: 'error', error: err } : { state: 'ok', ...res } }));
    }, () => id !== run.current);
  };
  useEffect(() => { if (targets.length) fetchRows(targets); }, [targetKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Khóa sắp xếp theo rủi ro: mức (dòng đang tải/lỗi xếp cuối) rồi số cảnh báo giảm dần
  const sortKey = (id) => {
    if (held[id]) return held[id];
    const r = rows[id];
    return { o: r?.state === 'ok' ? ORDER[levelOf(r)] : 9, w: r?.check?.warningDetails?.length || 0 };
  };
  // Dòng đang tải/lỗi vẫn hiện; dòng đã tải mà không còn bản nội dung nào thì chuyển xuống dòng "chưa có nội dung".
  // Thứ tự: tìm → sắp theo rủi ro → cắt trang (KPI, biểu đồ vẫn tính trên toàn bộ).
  const list = targets.filter((p) => matchName(p, q) && (rows[p.id]?.state !== 'ok' || !!rows[p.id].content))
    .sort((a, b) => { const ka = sortKey(a.id); const kb = sortKey(b.id); return ka.o - kb.o || kb.w - ka.w; });
  const paged = useToolPaging(list, listRef);
  useEffect(() => { setHeld((h) => (Object.keys(h).length ? {} : h)); }, [paged.page, paged.size]);
  const changeQ = (v) => { setQ(v); setHeld({}); paged.resetPage(); };

  const retryRow = (p) => {
    setRows((old) => ({ ...old, [p.id]: { state: 'loading' } }));
    loadRow(p).then((res) => setRows((old) => ({ ...old, [p.id]: { state: 'ok', ...res } })))
      .catch((e) => setRows((old) => ({ ...old, [p.id]: { state: 'error', error: e } })));
  };
  /** #25: kiểm tra lại bản đang xét; kết quả mới thành lần kiểm tra mới nhất của dòng. */
  const check = async (p) => {
    const r = rows[p.id];
    const before = sortKey(p.id);
    setRows((old) => ({ ...old, [p.id]: { ...r, busy: true, runError: null } }));
    try {
      const res = await complianceApi.check(r.content.id);
      setHeld((h) => (h[p.id] ? h : { ...h, [p.id]: before }));
      setRows((old) => ({ ...old, [p.id]: { ...old[p.id], busy: false, check: res } }));
      toast(`Đã kiểm tra ${p.name}`, 'success');
    } catch (e) {
      setRows((old) => ({ ...old, [p.id]: { ...old[p.id], busy: false, runError: e } }));
    }
  };

  const header = <ToolHeader icon="shield" title="Kiểm tra tuân thủ" question="Nội dung nào có nguy cơ vi phạm quy định quảng cáo?"
    description="Hệ thống đối chiếu nội dung với bộ quy tắc do quản trị viên quản lý. Cảnh báo không phải kết luận pháp lý." q={q} onQ={changeQ} />;
  if (products.loading && !products.data) return <div className="page tool-compliance">{header}<SkeletonStats count={5} /><SkeletonList rows={4} /></div>;
  if (products.error) return <div className="page tool-compliance">{header}<ErrorState error={products.error} onRetry={products.reload} /></div>;
  if (!products.data.length) return <div className="page tool-compliance">{header}<NoProducts /></div>;

  const loaded = targets.filter((p) => rows[p.id]?.state === 'ok');
  const evaluated = loaded.filter((p) => rows[p.id].content);
  const pendingCount = targets.length - loaded.length - targets.filter((p) => rows[p.id]?.state === 'error').length;
  // Sản phẩm chưa có nội dung theo #4, cộng sản phẩm mà #20 cho thấy chỉ còn bản đã lưu trữ
  const noContent = products.data.length - targets.length + (loaded.length - evaluated.length);
  const count = Object.fromEntries(LEVELS.map((l) => [l.key, evaluated.filter((p) => levelOf(rows[p.id]) === l.key).length]));

  // Quy tắc bị vi phạm nhiều nhất: đếm cảnh báo trong lần kiểm tra mới nhất; cảnh báo do AI (LLM) gộp một nhóm.
  // Vẫn gộp theo mã quy tắc nhưng không hiện mã (mã kỹ thuật dành cho quản trị viên); hai quy tắc trùng nhận xét
  // được phân biệt bằng vài đoạn khớp tiêu biểu.
  const ruleMap = {};
  evaluated.forEach((p) => (rows[p.id].check?.warningDetails || []).forEach((w) => {
    const key = w.source === 'LLM' ? 'LLM' : w.ruleCode || 'KHAC';
    const e = ruleMap[key] || (ruleMap[key] = { key, value: 0, error: false, matched: [],
      label: key === 'LLM' ? 'AI phát hiện' : w.message || 'Quy tắc khác' });
    e.value += 1;
    if (w.severity === 'ERROR') e.error = true;
    const m = (w.matched || '').trim();
    if (m && !e.matched.some((x) => x.toLowerCase() === m.toLowerCase())) e.matched.push(m);
  }));
  const topRules = Object.values(ruleMap).sort((a, b) => b.value - a.value).slice(0, 5)
    .map((r) => ({ ...r, tone: r.error ? 'red' : 'amber', sub: r.key === 'LLM' ? null : matchedSummary(r.matched) }));

  const totalEval = evaluated.length;

  return (
    <div className="page tool-compliance">
      {header}
      {!targets.length ? (
        <EmptyState art="list" title="Chưa có nội dung để kiểm tra" text="Tạo nội dung cho sản phẩm trước, sau đó quay lại đây để kiểm tra tuân thủ."
          action={<Link className="btn btn-primary" to="/tools/content">Sang Nội dung AI</Link>} />
      ) : (
        <>
          <section className="tool-kpis tool-kpis-5" aria-label="Chỉ số theo mức rủi ro">
            {LEVELS.map((l) => (
              <StatCard key={l.key} label={l.label} icon={l.icon} iconTone={l.tone} value={formatInt(count[l.key])}
                tone={l.key === 'ERROR' && count.ERROR ? 'red' : undefined}
                sub={l.key === 'STALE' ? 'Bản có thay đổi sau lần kiểm tra (gồm cả khi chỉ đánh dấu Sẵn sàng)' : l.key === 'UNCHECKED' ? 'Bản đang xét chưa được kiểm tra' : 'Theo lần kiểm tra mới nhất'} />
            ))}
          </section>
          {pendingCount > 0 && <p className="muted small" role="status">Đang tải kết quả kiểm tra {formatInt(loaded.length)}/{formatInt(targets.length)} sản phẩm…</p>}

          <div className="tool-charts">
            <section className="card" aria-labelledby="levels">
              <BlockTitle id="levels">Tỷ lệ các mức</BlockTitle>
              {!totalEval ? <p className="muted small">Đang tải…</p> : (
                <>
                  <div className="stack-bar" role="img" aria-label={LEVELS.map((l) => `${l.label}: ${count[l.key]}`).join(', ')}>
                    {LEVELS.map((l) => count[l.key] > 0 && <span key={l.key} className={`sb-${l.bar}`} style={{ width: `${(count[l.key] * 100) / totalEval}%` }} />)}
                  </div>
                  <ul className="stack-legend" aria-hidden="true">
                    {LEVELS.map((l) => <li key={l.key}><i className={`sb-${l.bar}`} />{l.label}: <strong>{formatInt(count[l.key])}</strong></li>)}
                  </ul>
                </>
              )}
              <p className="muted small">Mỗi sản phẩm xét một bản nội dung: bản Sẵn sàng, chưa có thì bản mới nhất chưa lưu trữ.</p>
            </section>
            <section className="card" aria-labelledby="rules">
              <BlockTitle id="rules">Quy tắc bị vi phạm nhiều nhất</BlockTitle>
              {!topRules.length ? <p className="muted small">{pendingCount ? 'Đang tải…' : 'Chưa có cảnh báo nào trong các lần kiểm tra mới nhất.'}</p>
                : <MiniBars items={topRules} label="Số cảnh báo theo quy tắc, tối đa 5 quy tắc" format={formatInt} unit=" cảnh báo" />}
              <p className="muted small">Đếm cảnh báo trong lần kiểm tra mới nhất của mỗi bản; cảnh báo do AI tự phát hiện gộp thành "AI phát hiện".</p>
            </section>
          </div>

          <section className="card tool-table" aria-labelledby="risk" ref={listRef}>
            <BlockTitle id="risk" extra={<span className="muted small">Sắp theo rủi ro: mức cao → cần xem lại → đã sửa → chưa kiểm tra → an toàn</span>}>Danh sách theo rủi ro</BlockTitle>
            {!list.length ? <EmptyState compact art="search" title="Không có sản phẩm khớp bộ lọc" action={<button type="button" className="btn btn-secondary" onClick={() => changeQ('')}>Xóa bộ lọc</button>} /> : (
              <ul className="risk-list">
                {paged.pageItems.map((p) => {
                  const r = rows[p.id] || { state: 'loading' };
                  if (r.state === 'loading') {
                    return <li key={p.id} className="risk-row" aria-busy="true"><ProductMini p={p} images={images} size={40} /><span className="sk risk-sk" aria-hidden="true" /><span className="sr-only">Đang tải</span></li>;
                  }
                  if (r.state === 'error') {
                    return (
                      <li key={p.id} className="risk-row">
                        <ProductMini p={p} images={images} size={40} />
                        <span className="row-error" role="alert">Không tải được kết quả: {errorMessage(r.error)}</span>
                        <Button variant="secondary" onClick={() => retryRow(p)}>Thử lại</Button>
                      </li>
                    );
                  }
                  const level = levelOf(r);
                  const lv = LEVELS[ORDER[level]];
                  const cst = labelOf(CONTENT_STATUS, r.content.status);
                  const step = flowState(p).steps.find((s) => s.key === 'compliance');
                  const prev = level === 'STALE' ? labelOf(COMPLIANCE_STATUS, r.check.status).label : null;
                  return (
                    <li key={p.id} className={`risk-row risk-${lv.bar}${held[p.id] ? ' risk-held' : ''}`}>
                      <ProductMini p={p} images={images} size={40} to={`/products/${p.id}/compliance?content=${r.content.id}`} />
                      <span className="risk-info">
                        <span className="risk-badges"><Badge tone={lv.tone === 'slate' ? 'gray' : lv.tone}>{lv.label}</Badge><Badge tone={cst.tone}>{r.content.status === 'READY' ? 'Bản Sẵn sàng' : 'Bản Nháp'}</Badge></span>
                        <span className="muted small">
                          {r.check ? `${formatInt(r.check.warningDetails?.length || 0)} cảnh báo · kiểm tra lúc ${formatDateTime(r.check.checkedAt)}` : 'Bản này chưa được kiểm tra'}
                          {prev && ` · lần trước: ${prev}`}
                        </span>
                        {held[p.id] && <span className="sr-only">Vừa kiểm tra, tạm giữ vị trí cũ trong danh sách cho tới khi đổi trang.</span>}
                        {r.runError && <span className="row-error" role="alert">{runErrorText(r.runError, !!r.check)}{isRetryable(r.runError) ? ' Bấm kiểm tra lại để thử lần nữa.' : ''}</span>}
                      </span>
                      <span className="risk-actions">
                        {step.unlocked ? (
                          <Button variant={level === 'UNCHECKED' || level === 'STALE' ? 'primary' : 'secondary'} loading={r.busy} onClick={() => check(p)}
                            aria-label={`${r.check ? 'Kiểm tra lại' : 'Kiểm tra'} ${p.name}`}><Icon name="shield" size={16} />{r.check ? 'Kiểm tra lại' : 'Kiểm tra'}</Button>
                        ) : <NeedStep productId={p.id} step={step} />}
                        {/* Gợi ý sửa (#61) chỉ chạy ở Bước 4 khi người dùng bấm: liên kết tới đó, không tự gọi AI */}
                        {step.unlocked && r.check?.warningDetails?.length > 0 && (
                          <Link className="btn btn-secondary" to={`/products/${p.id}/compliance?content=${r.content.id}`} aria-label={`Gợi ý sửa ${p.name}`}>
                            <Icon name="sparkle" size={16} />Gợi ý sửa</Link>
                        )}
                        <Link className="btn btn-ghost" to={`/products/${p.id}/compliance?content=${r.content.id}`} aria-label={`Xem chi tiết ${p.name}`}>Xem chi tiết</Link>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {list.length > 0 && (
              <Pagination page={paged.page} size={paged.size} total={paged.total} sizes={PAGE_SIZES} onPage={paged.setPage} onSize={paged.setSize} label="sản phẩm" />
            )}
            {noContent > 0 && (
              <p className="muted small risk-foot"><Icon name="info" size={14} />{formatInt(noContent)} sản phẩm chưa có nội dung để kiểm tra. <Link to="/tools/content">Sang Nội dung AI</Link></p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
