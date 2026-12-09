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
import MiniBars from '../../components/MiniBars';
import Icon from '../../components/Icon';
import Pagination from '../../components/Pagination';
import QueryChip from '../../components/QueryChip';
import { SkeletonList } from '../../components/Skeleton';
import { formatInt } from '../../utils/format';
import { COMPLIANCE_STATUS, CONTENT_STATUS, labelOf } from '../../utils/labels';
import { STEP_DONE, flowState } from '../../utils/productSteps';
import { COMPLIANCE_TABS, pickContent, reasonOf, riskOrder, summarize, tabOf, versionLabel } from '../../utils/complianceGroups';
import { BlockTitle, NeedStep, NoProducts, PAGE_SIZES, ProductMini, StatStrip, ToolHeader, mapLimit, matchName, useToolPaging, useToolParams, useToolProducts } from './shared';

/**
 * Kiểm tra tuân thủ — "Nội dung nào có nguy cơ vi phạm quy định quảng cáo?".
 * Chỉ với sản phẩm có nội dung (#4): gọi #20 (chọn bản READY, không có thì bản mới nhất chưa lưu trữ) rồi #26 (lần kiểm tra mới nhất),
 * tối đa 4 request cùng lúc; mỗi dòng có trạng thái tải/lỗi riêng. Không hiển thị legalReference.
 * Bố cục: tổng quan 2 nhóm (Tình trạng kiểm tra · Kết quả lần kiểm tra mới nhất, có mẫu số) → danh sách theo tab
 * Cần kiểm tra lại | Chưa kiểm tra | Có cảnh báo | Không phát hiện (utils/complianceGroups.js), mỗi dòng: bản nào, vì sao, 1 nút
 * → quy tắc bị vi phạm nhiều nhất. Tìm theo tên bằng ô tìm ở thanh trên (?q=), tab trên URL (?tab=).
 */
const LIMIT = 4;
const TAB_KEYS = COMPLIANCE_TABS.map((t) => t.key);
const TAB_TONE = { stale: 'purple', unchecked: 'gray', warn: 'amber', safe: 'green' };
const EMPTY_TAB = {
  stale: 'Không có bản nào thay đổi sau lần kiểm tra.',
  unchecked: 'Mọi bản đang xét đều đã được kiểm tra.',
  warn: 'Không có bản nào có cảnh báo trong lần kiểm tra mới nhất.',
  safe: 'Chưa có bản nào được kiểm tra mà không phát hiện dấu hiệu rủi ro.',
};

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
  const [rows, setRows] = useState({}); // productId → { state: loading|ok|error, content, check, error, busy, runError }
  const run = useRef(0);
  const listRef = useRef(null);
  // Dòng vừa kiểm tra ở lại tab cũ (productId → tab trước khi kiểm tra) để không biến mất ngay; bỏ giữ khi đổi tab,
  // tìm kiếm, trang hoặc tải lại trang.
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

  // Dòng đã tải và có bản nội dung → được xét; dòng chỉ còn bản lưu trữ chuyển xuống dòng "chưa có nội dung" ở cuối
  const evaluated = targets.filter((p) => rows[p.id]?.state === 'ok' && rows[p.id].content);
  const loadingCount = targets.filter((p) => !rows[p.id] || rows[p.id].state === 'loading').length;
  const failed = targets.filter((p) => rows[p.id]?.state === 'error');
  const stats = summarize(evaluated.map((p) => rows[p.id]));
  const tabCount = Object.fromEntries(TAB_KEYS.map((k) => [k, evaluated.filter((p) => tabOf(rows[p.id]) === k).length]));
  // Chưa chọn tab: tab đầu tiên có dữ liệu (chỉ chốt khi đã tải xong, tránh nhảy tab trong lúc tải)
  const firstTab = loadingCount ? 'stale' : TAB_KEYS.find((k) => tabCount[k] > 0) || 'stale';
  const { q, tab, hasTab, setTab, clearQ } = useToolParams(TAB_KEYS, firstTab);
  const tabKeyOf = (p) => held[p.id] || tabOf(rows[p.id]);

  const list = evaluated.filter((p) => tabKeyOf(p) === tab && matchName(p, q))
    .sort((a, b) => riskOrder(rows[a.id]) - riskOrder(rows[b.id]));
  const paged = useToolPaging(list, listRef);
  useEffect(() => { setHeld((h) => (Object.keys(h).length ? {} : h)); }, [tab, q, paged.page, paged.size]);

  const retryFailed = () => fetchRows(failed);
  /** #25: kiểm tra lại bản đang xét; kết quả mới thành lần kiểm tra mới nhất của dòng. */
  const check = async (p) => {
    const r = rows[p.id];
    const before = tabOf(r);
    if (!hasTab) setTab(tab); // ghim tab đang xem: dòng vừa kiểm tra đổi nhóm không làm tab tự nhảy
    setRows((old) => ({ ...old, [p.id]: { ...r, busy: true, runError: null } }));
    try {
      const res = await complianceApi.check(r.content.id);
      setHeld((h) => (h[p.id] ? h : { ...h, [p.id]: before }));
      setRows((old) => ({ ...old, [p.id]: { ...old[p.id], busy: false, check: res } }));
      toast(`Đã kiểm tra ${p.name}: ${labelOf(COMPLIANCE_STATUS, res.status).label}`, 'success');
    } catch (e) {
      setRows((old) => ({ ...old, [p.id]: { ...old[p.id], busy: false, runError: e } }));
    }
  };

  const header = <ToolHeader icon="shield" title="Kiểm tra tuân thủ" question="Nội dung nào có nguy cơ vi phạm quy định quảng cáo?"
    description="Hệ thống đối chiếu nội dung với bộ quy tắc do quản trị viên quản lý. Cảnh báo không phải kết luận pháp lý." />;
  if (products.loading && !products.data) return <div className="page tool-compliance">{header}<SkeletonList rows={5} /></div>;
  if (products.error) return <div className="page tool-compliance">{header}<ErrorState error={products.error} onRetry={products.reload} /></div>;
  if (!products.data.length) return <div className="page tool-compliance">{header}<NoProducts /></div>;

  const loaded = targets.filter((p) => rows[p.id]?.state === 'ok');
  // Sản phẩm chưa có nội dung theo #4, cộng sản phẩm mà #20 cho thấy chỉ còn bản đã lưu trữ
  const noContent = products.data.length - targets.length + (loaded.length - evaluated.length);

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

  const renderRow = (p) => {
    const r = rows[p.id];
    const t = tabOf(r);
    const cst = labelOf(CONTENT_STATUS, r.content.status);
    const res = t === 'warn' || t === 'safe' ? labelOf(COMPLIANCE_STATUS, r.check.status) : null;
    const step = flowState(p).steps.find((s) => s.key === 'compliance');
    const url = `/products/${p.id}/compliance?content=${r.content.id}`;
    const tone = held[p.id] ? 'held' : t === 'warn' ? (r.check.status === 'ERROR' ? 'red' : 'amber') : TAB_TONE[t];
    // Một nút nổi bật mỗi dòng: chưa kiểm tra/cần kiểm tra lại → Kiểm tra (#25 ngay tại đây);
    // có cảnh báo → Gợi ý sửa (chỉ mở Bước 4 đúng bản này, không gọi #61 ở danh sách); an toàn → Xem chi tiết.
    let action;
    if (!step.unlocked) action = <NeedStep productId={p.id} step={step} />;
    else if (t === 'stale' || t === 'unchecked') {
      action = (
        <>
          <Button loading={r.busy} onClick={() => check(p)} aria-label={`${r.check ? 'Kiểm tra lại' : 'Kiểm tra'} ${p.name}`}>
            <Icon name="shield" size={16} />{r.check ? 'Kiểm tra lại' : 'Kiểm tra'}</Button>
          <Link className="btn btn-ghost" to={url} aria-label={`Xem chi tiết ${p.name}`}>Xem chi tiết</Link>
        </>
      );
    } else if (t === 'warn') {
      action = <Link className="btn btn-primary" to={url} aria-label={`Gợi ý sửa ${p.name} ở Bước 4`}><Icon name="sparkle" size={16} />Gợi ý sửa</Link>;
    } else action = <Link className="btn btn-secondary" to={url} aria-label={`Xem chi tiết ${p.name}`}>Xem chi tiết</Link>;
    return (
      <li key={p.id} className={`risk-row risk-${tone}`}>
        <ProductMini p={p} images={images} size={40} to={url} />
        <span className="risk-info">
          <span className="risk-badges">
            <Badge tone={cst.tone}>{versionLabel(r.content)}</Badge>
            {res && <Badge tone={res.tone}>{res.label}</Badge>}
            {held[p.id] && <Badge tone="gray">Vừa kiểm tra</Badge>}
          </span>
          <span className="small risk-reason">{reasonOf(r)}</span>
          {r.runError && <span className="row-error" role="alert">{runErrorText(r.runError, !!r.check)}{isRetryable(r.runError) ? ' Bấm kiểm tra lại để thử lần nữa.' : ''}</span>}
        </span>
        <span className="risk-actions">{action}</span>
      </li>
    );
  };

  return (
    <div className="page tool-compliance">
      {header}
      {!targets.length ? (
        <EmptyState art="list" title="Chưa có nội dung để kiểm tra" text="Tạo nội dung cho sản phẩm trước, sau đó quay lại đây để kiểm tra tuân thủ."
          action={<Link className="btn btn-primary" to="/tools/content">Sang Nội dung AI</Link>} />
      ) : (
        <>
          <section className="card cc-summary" aria-labelledby="cc-sum">
            <h2 id="cc-sum" className="sr-only">Tổng quan kiểm tra tuân thủ</h2>
            <p className="cc-denominator">
              <strong>{formatInt(stats.total)} bản nội dung đang xét</strong>: mỗi sản phẩm có nội dung một bản (bản Sẵn sàng, chưa có thì bản nháp mới nhất).
              {loadingCount > 0 && <span className="muted" role="status"> Đang tải {formatInt(targets.length - loadingCount)}/{formatInt(targets.length)} sản phẩm…</span>}
            </p>
            <div className="cc-groups">
              <div className="cc-group">
                <h3>Tình trạng kiểm tra</h3>
                <StatStrip flat label="Tình trạng kiểm tra" items={[
                  { label: 'Chưa kiểm tra', value: formatInt(stats.UNCHECKED) },
                  { label: 'Cần kiểm tra lại', value: formatInt(stats.STALE) },
                  { label: 'Đã kiểm tra', value: formatInt(stats.CHECKED) },
                ]} />
              </div>
              <div className="cc-group">
                <h3>Kết quả lần kiểm tra mới nhất <span className="muted small">({formatInt(stats.CHECKED)} bản đã kiểm tra)</span></h3>
                <StatStrip flat label="Kết quả lần kiểm tra mới nhất" items={[
                  { label: COMPLIANCE_STATUS.ERROR.label, value: formatInt(stats.ERROR), tone: stats.ERROR ? 'red' : undefined },
                  { label: COMPLIANCE_STATUS.WARNING.label, value: formatInt(stats.WARNING), tone: stats.WARNING ? 'amber' : undefined },
                  { label: COMPLIANCE_STATUS.SAFE.label, value: formatInt(stats.SAFE), tone: stats.SAFE ? 'green' : undefined },
                ]} />
              </div>
            </div>
            <p className="muted small cc-legal"><Icon name="info" size={14} />Cảnh báo không phải kết luận pháp lý.</p>
          </section>

          <section className="card tool-table" aria-labelledby="risk" ref={listRef}>
            <BlockTitle id="risk" extra={<QueryChip q={q} onClear={clearQ} />}>Danh sách bản nội dung</BlockTitle>
            <div className="seg tool-tabs" role="group" aria-label="Lọc theo tình trạng">
              {COMPLIANCE_TABS.map((t) => (
                <button key={t.key} type="button" className={tab === t.key ? 'on' : ''} aria-pressed={tab === t.key} onClick={() => setTab(t.key)}>
                  {t.label} ({formatInt(tabCount[t.key])})</button>
              ))}
            </div>
            {failed.length > 0 && (
              <div className="alert alert-amber" role="alert">
                <span>Không tải được kết quả của {formatInt(failed.length)} sản phẩm: {failed.slice(0, 3).map((p) => p.name).join(', ')}{failed.length > 3 ? '…' : ''}</span>
                <Button variant="secondary" onClick={retryFailed}>Thử lại</Button>
              </div>
            )}
            {!list.length ? (
              loadingCount > 0 && !hasTab && !evaluated.length ? <SkeletonList rows={3} /> : (
                <EmptyState compact art={q ? 'search' : 'check'} title={q ? `Không có bản nội dung khớp “${q}”` : EMPTY_TAB[tab]}
                  action={q ? <button type="button" className="btn btn-secondary" onClick={clearQ}>Xóa tìm kiếm</button> : undefined} />
              )
            ) : (
              <ul className="risk-list">{paged.pageItems.map(renderRow)}</ul>
            )}
            {list.length > 0 && (
              <Pagination page={paged.page} size={paged.size} total={paged.total} sizes={PAGE_SIZES} onPage={paged.setPage} onSize={paged.setSize} label="bản nội dung" />
            )}
            {noContent > 0 && (
              <p className="muted small risk-foot"><Icon name="info" size={14} />{formatInt(noContent)} sản phẩm chưa có nội dung để kiểm tra. <Link to="/tools/content?tab=none">Sang Nội dung AI</Link></p>
            )}
          </section>

          <section className="card" aria-labelledby="rules">
            <BlockTitle id="rules">Quy tắc bị vi phạm nhiều nhất</BlockTitle>
            {!topRules.length ? <p className="muted small">{loadingCount ? 'Đang tải…' : 'Chưa có cảnh báo nào trong các lần kiểm tra mới nhất.'}</p>
              : <MiniBars items={topRules} label="Số cảnh báo theo quy tắc, tối đa 5 quy tắc" format={formatInt} unit=" cảnh báo" />}
            <p className="muted small">Đếm cảnh báo trong lần kiểm tra mới nhất của mỗi bản; cảnh báo do AI tự phát hiện gộp thành "AI phát hiện".</p>
          </section>
        </>
      )}
    </div>
  );
}
