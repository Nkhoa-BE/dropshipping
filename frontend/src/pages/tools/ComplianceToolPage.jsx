import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { contentApi } from '../../api/contents';
import { complianceApi } from '../../api/compliance';
import { isRetryable, runErrorText } from '../../api/client';
import { useToast } from '../../components/Toast';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import Icon from '../../components/Icon';
import KpiCard from '../../components/KpiCard';
import Pagination from '../../components/Pagination';
import QueryChip from '../../components/QueryChip';
import { SkeletonList, SkeletonStats } from '../../components/Skeleton';
import { formatInt, timeAgo } from '../../utils/format';
import { COMPLIANCE_STATUS, labelOf } from '../../utils/labels';
import { STEP_DONE, flowState } from '../../utils/productSteps';
import {
  COMPLIANCE_TABS, checkState, fieldLabel, pickContent, queueStats, reasonOf, riskOrder, sortedWarnings, tabOf, topRisk, topRules, versionLabel, warningCounts,
} from '../../utils/complianceGroups';
import { BlockTitle, NeedStep, NoProducts, PAGE_SIZES, ToolHeader, mapLimit, matchName, useCategoryScope, useToolPaging, useToolParams, useToolProducts } from './shared';

/**
 * Kiểm tra tuân thủ. Chỉ với sản phẩm có nội dung (#4): gọi #20 (chọn bản READY, không có thì bản mới nhất chưa lưu trữ)
 * rồi #26 (lần kiểm tra mới nhất), tối đa 4 request cùng lúc. KHÔNG gọi #61 (Gợi ý sửa) ở trang này: nút chỉ mở Bước 4.
 * Bố cục: 4 thẻ số liệu (= 4 tab) → khung chi tiết bản rủi ro nhất + quy tắc bị vi phạm nhiều nhất → hàng đợi kiểm tra
 * (tab, sắp theo mức rủi ro, phân trang) → khung lưu ý pháp lý. Nút đầu trang chạy #25 lần lượt cho mọi bản Chờ kiểm tra.
 * Tìm theo tên bằng ô tìm ở thanh trên (?q=), tab trên URL (?tab=). Không hiển thị legalReference.
 */
const LIMIT = 4;
const TAB_KEYS = COMPLIANCE_TABS.map((t) => t.key);
const ROW_ICON = { high: 'alert', review: 'eye', pending: 'refresh', safe: 'check' };
const EMPTY_TAB = {
  all: 'Chưa có bản nội dung nào.',
  high: 'Không có bản nào có cảnh báo mức cao trong lần kiểm tra mới nhất.',
  review: 'Không có bản nào cần xem lại.',
  pending: 'Mọi bản đều đã được kiểm tra sau lần sửa gần nhất.',
  safe: 'Chưa có bản nào được kiểm tra mà không phát hiện dấu hiệu rủi ro.',
};

async function loadRow(p) {
  const contents = await contentApi.list(p.id);
  const content = pickContent(p, contents);
  if (!content) return { content: null, check: null };
  const history = await complianceApi.history(content.id); // mới nhất trước
  return { content, check: history[0] || null };
}

/** Vòng tròn nhỏ tỷ lệ (thẻ Không phát hiện); số đã có ở thẻ nên ẩn với trình đọc màn hình. */
function Ring({ value, total }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const pct = total ? value / total : 0;
  return (
    <span className="cc-ring" aria-hidden="true">
      <svg width="56" height="56" viewBox="0 0 56 56">
        <circle cx="28" cy="28" r={r} className="cc-ring-bg" />
        {pct > 0 && <circle cx="28" cy="28" r={r} className="cc-ring-fg" strokeDasharray={`${c * pct} ${c}`} transform="rotate(-90 28 28)" />}
      </svg>
      <span>{total ? `${Math.round(pct * 100)}%` : '—'}</span>
    </span>
  );
}

export default function ComplianceToolPage() {
  const toast = useToast();
  const { products } = useToolProducts();
  const [rows, setRows] = useState({}); // productId → { state: loading|ok|error, content, check, error, busy, runError }
  const run = useRef(0);
  const listRef = useRef(null);
  const scope = useCategoryScope(); // ?group= / ?category= từ menu Danh mục: chỉ lọc hàng đợi, như ô tìm
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const [batch, setBatch] = useState(null); // { done, total } khi đang kiểm tra hàng loạt
  // Dòng vừa kiểm tra (nút ở hàng) ở lại tab cũ để không biến mất ngay; bỏ giữ khi đổi tab, tìm kiếm, trang.
  const [held, setHeld] = useState({});

  const targets = useMemo(() => (products.data || []).filter((p) => STEP_DONE.content(p)), [products.data]);
  const targetKey = targets.map((p) => p.id).join(',');

  /** Tải #20 + #26; silent: không chuyển dòng về trạng thái đang tải (tải lại sau khi kiểm tra hàng loạt), giữ lỗi #25 của dòng. */
  const fetchRows = (list, silent = false) => {
    const id = ++run.current;
    if (!silent) setRows((old) => ({ ...old, ...Object.fromEntries(list.map((p) => [p.id, { state: 'loading' }])) }));
    mapLimit(list, LIMIT, loadRow, (p, res, err) => {
      if (id !== run.current) return;
      setRows((old) => ({ ...old, [p.id]: err ? { state: 'error', error: err } : { state: 'ok', ...res, runError: silent ? old[p.id]?.runError : null } }));
    }, () => id !== run.current);
  };
  useEffect(() => { if (targets.length) fetchRows(targets); }, [targetKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Dòng đã tải và có bản nội dung → được xét; dòng chỉ còn bản lưu trữ tính vào "chưa có nội dung" ở cuối
  const evaluated = targets.filter((p) => rows[p.id]?.state === 'ok' && rows[p.id].content);
  const loadingCount = targets.filter((p) => !rows[p.id] || rows[p.id].state === 'loading').length;
  const failed = targets.filter((p) => rows[p.id]?.state === 'error');
  const stats = queueStats(evaluated.map((p) => rows[p.id]));
  const { q, tab, setTab, clearQ } = useToolParams(TAB_KEYS, 'all');
  const tabKeyOf = (p) => held[p.id] || tabOf(rows[p.id]);
  const unlocked = (p) => flowState(p).steps.find((s) => s.key === 'compliance').unlocked;

  const list = evaluated.filter((p) => (tab === 'all' || tabKeyOf(p) === tab) && matchName(p, q) && scope.match(p))
    .sort((a, b) => riskOrder(rows[a.id]) - riskOrder(rows[b.id]));
  const paged = useToolPaging(list, listRef);
  useEffect(() => { setHeld((h) => (Object.keys(h).length ? {} : h)); }, [tab, q, paged.page, paged.size]);

  // Hàng loạt: mọi bản Chờ kiểm tra (chưa kiểm tra + cần kiểm tra lại), bỏ qua bản có bước Tuân thủ còn khóa
  const pendingAll = evaluated.filter((p) => tabOf(rows[p.id]) === 'pending');
  const runnable = pendingAll.filter(unlocked);
  const lockedPending = pendingAll.length - runnable.length;

  /** #25 cho một bản; trả true nếu thành công. Lỗi ghi ở đúng dòng. */
  const checkOne = async (p) => {
    setRows((old) => ({ ...old, [p.id]: { ...old[p.id], busy: true, runError: null } }));
    try {
      const res = await complianceApi.check(rows[p.id].content.id);
      if (alive.current) setRows((old) => ({ ...old, [p.id]: { ...old[p.id], busy: false, check: res } }));
      return res;
    } catch (e) {
      if (alive.current) setRows((old) => ({ ...old, [p.id]: { ...old[p.id], busy: false, runError: e } }));
      return null;
    }
  };
  /** Nút ở hàng / khung chi tiết: dòng ở lại tab đang xem cho tới khi đổi tab. */
  const check = async (p, hold = true) => {
    const before = tabOf(rows[p.id]);
    const res = await checkOne(p);
    if (!res || !alive.current) return;
    if (hold && tab !== 'all') setHeld((h) => (h[p.id] ? h : { ...h, [p.id]: before }));
    toast(`Đã kiểm tra ${p.name}: ${labelOf(COMPLIANCE_STATUS, res.status).label}`, 'success');
  };
  const runBatch = async () => {
    if (batch || !runnable.length) return;
    const todo = [...runnable];
    let ok = 0;
    setBatch({ done: 0, total: todo.length });
    for (let i = 0; i < todo.length; i += 1) {
      if (!alive.current) return;
      if (await checkOne(todo[i])) ok += 1;
      if (alive.current) setBatch({ done: i + 1, total: todo.length });
    }
    if (!alive.current) return;
    setBatch(null);
    setHeld({});
    toast(`Đã kiểm tra ${formatInt(ok)}/${formatInt(todo.length)} bản${ok < todo.length ? '. Bản lỗi có thông báo ở hàng đợi bên dưới.' : ''}`, ok === todo.length ? 'success' : 'error');
    fetchRows(targets, true);
  };

  const progress = batch ? `Đang kiểm tra ${formatInt(Math.min(batch.done + 1, batch.total))}/${formatInt(batch.total)}…` : '';
  const action = runnable.length > 0 && (
    <span className="cc-batch">
      <Button onClick={runBatch} loading={!!batch} disabled={!!batch}>
        <Icon name="shield" size={16} />{batch ? progress : `Kiểm tra ${formatInt(runnable.length)} bản chờ kiểm tra`}
      </Button>
      {lockedPending > 0 && <span className="muted small">{formatInt(lockedPending)} bản chưa đủ điều kiện</span>}
    </span>
  );
  const header = <ToolHeader icon="shield" title="Kiểm tra tuân thủ" actions={action || null}
    description="Đối chiếu nội dung đăng bán với bộ quy tắc quảng cáo do quản trị viên quản lý." />;
  if (products.loading && !products.data) return <div className="page tool-compliance">{header}<SkeletonStats count={4} /><SkeletonList rows={4} /></div>;
  if (products.error) return <div className="page tool-compliance">{header}<ErrorState error={products.error} onRetry={products.reload} /></div>;
  if (!products.data.length) return <div className="page tool-compliance">{header}<NoProducts /></div>;

  const loaded = targets.filter((p) => rows[p.id]?.state === 'ok');
  // Sản phẩm chưa có nội dung theo #4, cộng sản phẩm mà #20 cho thấy chỉ còn bản đã lưu trữ
  const noContent = products.data.length - targets.length + (loaded.length - evaluated.length);
  const top = topRisk(evaluated.map((p) => rows[p.id]));
  const topP = top && evaluated.find((p) => rows[p.id] === top);
  const rules = topRules(evaluated.map((p) => rows[p.id].check));
  const urlOf = (p) => `/products/${p.id}/compliance?content=${rows[p.id].content.id}`;
  const toQueue = (key) => {
    setTab(key);
    requestAnimationFrame(() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const v = (n) => (loadingCount && !evaluated.length ? '—' : formatInt(n));

  const renderDetail = () => {
    const r = rows[topP.id];
    const warnings = sortedWarnings(r.check);
    const { total } = warningCounts(r.check);
    const url = urlOf(topP);
    return (
      <section className="card cc-detail" aria-labelledby="cc-detail">
        <div className="cc-detail-head">
          <div className="cc-detail-title">
            <span className="tool-label">Bản rủi ro nhất</span>
            <h2 id="cc-detail"><Link to={url}>{topP.name}</Link></h2>
            <p className="muted small">{versionLabel(r.content)} · Kiểm tra {timeAgo(r.check.checkedAt)} · <strong>{formatInt(total)} cảnh báo</strong></p>
          </div>
          <div className="cc-detail-actions">
            <Button variant="secondary" loading={r.busy} disabled={!!batch} onClick={() => check(topP, false)} aria-label={`Kiểm tra lại ${topP.name}`}>
              <Icon name="refresh" size={16} />Kiểm tra lại</Button>
            <Link className="btn btn-secondary" to={url}>Mở Bước 4<Icon name="arrowRight" size={16} /></Link>
          </div>
        </div>
        {r.runError && <p className="row-error" role="alert">{runErrorText(r.runError, true)}</p>}
        <ul className="cc-warns">
          {warnings.slice(0, 2).map((w, i) => {
            const high = w.severity === 'ERROR';
            return (
              <li key={i} className={`cc-warn ${high ? 'is-high' : ''}`}>
                <div className="cc-warn-head">
                  <strong>{w.source === 'LLM' && !w.message ? 'AI phát hiện' : w.message || 'Quy tắc khác'}</strong>
                  <Badge tone={high ? 'red' : 'amber'}>{high ? 'Mức cao' : 'Cần xem lại'}</Badge>
                </div>
                <p className="small cc-warn-where">{fieldLabel(w)}{w.source === 'LLM' ? ' · AI phát hiện' : ''}{w.matched ? <>: <q>{w.matched}</q></> : ''}</p>
                <Link className="link-btn cc-warn-fix" to={url}>Gợi ý sửa ở Bước 4<Icon name="arrowRight" size={14} /></Link>
              </li>
            );
          })}
        </ul>
        {warnings.length > 2 && <p className="small muted cc-more"><Link to={url}>+{formatInt(warnings.length - 2)} cảnh báo khác</Link></p>}
      </section>
    );
  };

  const renderRow = (p) => {
    const r = rows[p.id];
    const t = tabOf(r);
    const st = checkState(r);
    const step = flowState(p).steps.find((s) => s.key === 'compliance');
    const url = urlOf(p);
    const status = t === 'pending' ? { label: st === 'STALE' ? 'Cần kiểm tra lại' : 'Chưa kiểm tra', tone: 'purple' } : labelOf(COMPLIANCE_STATUS, r.check.status);
    let action;
    if (!step.unlocked) action = <NeedStep productId={p.id} step={step} />;
    else if (t === 'pending') {
      action = <Button loading={r.busy} disabled={!!batch} onClick={() => check(p)} aria-label={`Kiểm tra ngay ${p.name}`}><Icon name="shield" size={16} />Kiểm tra ngay</Button>;
    } else action = <Link className="btn btn-secondary" to={url} aria-label={`Xem chi tiết ${p.name}`}>Xem chi tiết</Link>;
    return (
      <li key={p.id} className={`cq-row cq-${held[p.id] ? 'held' : t}`}>
        <span className="cq-icon" aria-hidden="true"><Icon name={step.unlocked ? ROW_ICON[t] : 'lock'} size={18} /></span>
        <span className="cq-name">
          <Link to={url} className="clamp-2" title={p.name}>{p.name}</Link>
          <span className="muted small">{p.category || 'Chưa phân loại'} · {versionLabel(r.content)}</span>
        </span>
        <span className="cq-status">
          <span className="cq-badges"><Badge tone={status.tone}>{status.label}</Badge>{held[p.id] && <Badge tone="gray">Vừa kiểm tra</Badge>}</span>
          <span className="small cq-reason">{reasonOf(r)}</span>
          {r.runError && <span className="row-error" role="alert">{runErrorText(r.runError, !!r.check)}{isRetryable(r.runError) ? ' Bấm Kiểm tra ngay để thử lần nữa.' : ''}</span>}
        </span>
        <span className="cq-time small muted">{r.check ? <time dateTime={r.check.checkedAt} title={r.check.checkedAt}>{timeAgo(r.check.checkedAt)}</time> : 'Chưa kiểm tra'}</span>
        <span className="cq-action">{action}</span>
      </li>
    );
  };

  const counts = { all: stats.total, high: stats.high, review: stats.review, pending: stats.pending, safe: stats.safe };

  return (
    <div className="page tool-compliance">
      {header}
      {!targets.length ? (
        <EmptyState art="list" title="Chưa có nội dung để kiểm tra" text="Tạo nội dung cho sản phẩm trước, sau đó quay lại đây để kiểm tra tuân thủ."
          action={<Link className="btn btn-primary" to="/tools/content">Sang Nội dung AI</Link>} />
      ) : (
        <>
          <section className="kpi-row cc-kpis" aria-label="Tổng quan kiểm tra tuân thủ">
            <KpiCard tone="red" icon="alert" label="Cảnh báo mức cao" value={v(stats.high)} sub="Cần xử lý trước" onClick={() => toQueue('high')} pressed={tab === 'high'} />
            <KpiCard label="Cần xem lại" value={v(stats.review)} sub="Có cảnh báo mức thấp" onClick={() => toQueue('review')} pressed={tab === 'review'} />
            <KpiCard label="Chờ kiểm tra" value={v(stats.pending)} sub={`${formatInt(stats.fresh)} mới · ${formatInt(stats.changed)} thay đổi`} onClick={() => toQueue('pending')} pressed={tab === 'pending'} />
            <KpiCard label="Không phát hiện dấu hiệu" value={loadingCount && !evaluated.length ? '—' : `${formatInt(stats.safe)}/${formatInt(stats.checked)}`}
              sub="trên số bản đã kiểm tra" aside={<Ring value={stats.safe} total={stats.checked} />} onClick={() => toQueue('safe')} pressed={tab === 'safe'} />
          </section>
          {loadingCount > 0 && <p className="muted small" role="status">Đang tải kết quả {formatInt(targets.length - loadingCount)}/{formatInt(targets.length)} sản phẩm…</p>}

          {(topP || rules.length > 0) && (
            <div className={`cc-insight ${topP ? '' : 'is-solo'}`}>
              {topP && renderDetail()}
              <section className="card cc-rules" aria-labelledby="cc-rules">
                <h2 id="cc-rules" className="cc-rules-title">Quy tắc bị vi phạm nhiều nhất</h2>
                <ol className="cc-rule-list">
                  {rules.map((x) => (
                    <li key={x.key}>
                      <i className={`cc-dot ${x.high ? 'is-high' : ''}`} aria-hidden="true" />
                      <span className="cc-rule-name">{x.label}<span className="sr-only">{x.high ? ' (có mức cao)' : ' (cần xem lại)'}</span></span>
                      <strong>{formatInt(x.value)}</strong>
                    </li>
                  ))}
                </ol>
                <p className="muted small">Đếm cảnh báo trong lần kiểm tra mới nhất của mỗi bản. Một đoạn nội dung có thể khớp nhiều quy tắc.</p>
                <p className="cc-legend small muted" aria-hidden="true"><i className="cc-dot is-high" />Có mức cao <i className="cc-dot" />Cần xem lại</p>
              </section>
            </div>
          )}

          <section className="card tool-table" aria-labelledby="queue" ref={listRef}>
            <BlockTitle id="queue" extra={<span className="tool-chips">{scope.chip}<QueryChip q={q} onClear={clearQ} /></span>}>Hàng đợi kiểm tra</BlockTitle>
            <div className="seg tool-tabs" role="group" aria-label="Lọc theo kết quả kiểm tra">
              {COMPLIANCE_TABS.map((t) => (
                <button key={t.key} type="button" className={tab === t.key ? 'on' : ''} aria-pressed={tab === t.key} onClick={() => setTab(t.key)}>
                  {t.label} ({formatInt(counts[t.key])})</button>
              ))}
            </div>
            {failed.length > 0 && (
              <div className="alert alert-amber" role="alert">
                <span>Không tải được kết quả của {formatInt(failed.length)} sản phẩm: {failed.slice(0, 3).map((p) => p.name).join(', ')}{failed.length > 3 ? '…' : ''}</span>
                <Button variant="secondary" onClick={() => fetchRows(failed)}>Thử lại</Button>
              </div>
            )}
            {!list.length ? (
              loadingCount > 0 && !evaluated.length ? <SkeletonList rows={3} /> : (
                <EmptyState compact art={q || scope.active ? 'search' : 'check'}
                  title={q ? `Không có bản nội dung khớp “${q}”` : scope.active ? 'Không có bản nội dung thuộc nhóm/danh mục đang lọc ở tab này' : EMPTY_TAB[tab]}
                  action={q || scope.active ? <button type="button" className="btn btn-secondary" onClick={() => { scope.clear(); clearQ(); }}>Xóa bộ lọc</button> : undefined} />
              )
            ) : (
              <>
                <ul className="cq-list">{paged.pageItems.map(renderRow)}</ul>
                <Pagination page={paged.page} size={paged.size} total={paged.total} sizes={PAGE_SIZES} onPage={paged.setPage} onSize={paged.setSize} label="bản nội dung" />
              </>
            )}
            {noContent > 0 && (
              <p className="muted small risk-foot"><Icon name="info" size={14} />{formatInt(noContent)} sản phẩm chưa có nội dung để kiểm tra. <Link to="/tools/content?tab=none">Sang Nội dung AI</Link></p>
            )}
          </section>
        </>
      )}

      <aside className="cc-legal-box" aria-label="Lưu ý">
        <Icon name="info" size={18} />
        <p>Kết quả là cảnh báo hỗ trợ dựa trên bộ quy tắc hiện tại, không phải kết luận pháp lý. Bạn vẫn nên tự đọc lại nội dung và quy định của sàn trước khi đăng bán.</p>
      </aside>
    </div>
  );
}
