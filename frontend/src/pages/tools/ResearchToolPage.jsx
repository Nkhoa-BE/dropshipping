import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { researchApi } from '../../api/research';
import { isRetryable, runErrorText } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import QueryChip from '../../components/QueryChip';
import Button from '../../components/Button';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import KpiCard from '../../components/KpiCard';
import HBarChart from '../../components/HBarChart';
import MiniBars from '../../components/MiniBars';
import CategorySelect from '../../components/CategorySelect';
import Pagination from '../../components/Pagination';
import Icon from '../../components/Icon';
import { SkeletonList, SkeletonStats } from '../../components/Skeleton';
import { formatDecimal, formatInt, formatScore } from '../../utils/format';
import { flowState, readBlocked, writeBlocked } from '../../utils/productSteps';
import { priceChangedSince } from '../../utils/scoreBreakdown';
import { researchStats, scoreBins, topParts } from '../../utils/researchStats';
import { countCategories, pickParams } from '../../utils/productFilters';
import { BlockTitle, NeedStep, NoProducts, PAGE_SIZES, ProductMini, ToolHeader, matchName, useCategoryScope, useToolPaging, useToolParams, useToolProducts } from './shared';

/**
 * Phân tích sản phẩm — "Nên ưu tiên bán sản phẩm nào?". Bố cục: 4 thẻ số liệu → 2 biểu đồ (Điểm AI theo sản phẩm 2/3,
 * Phân bố điểm 1/3) → Top 3 → Bảng xếp hạng. Tìm theo tên bằng ô tìm ở thanh trên (?q=), tab (?tab=), danh mục (?category=,
 * chỉ lọc ở Frontend, '__none' = Chưa phân loại) đều trên URL.
 * Dữ liệu: #4 (điểm, hạng, giá, giá vốn) cho thẻ, biểu đồ, bảng; #18 CHỈ cho Top 3 (3 thanh thành phần qua explainScore và
 * cảnh báo giá đổi qua priceChangedSince — dùng chung với trang chi tiết phân tích); #17 khi bấm phân tích.
 * Thẻ 4 là "Chờ phân tích": #4 không có analyzedAt nên không đếm được "cần phân tích lại" mà không gọi #18 cho từng sản phẩm.
 * Phân tích hàng loạt: gọi #17 LẦN LƯỢT (không song song), khóa nút khi đang chạy, rời trang thì dừng vòng lặp.
 */
const signedPct = (v) => `${v < 0 ? '−' : ''}${formatDecimal(Math.abs(v), 1)}%`;
/** Biên lợi nhuận % từ price, cost của #4 (null khi chưa có giá vốn). */
const marginOf = (p) => (p.cost == null || !(Number(p.price) > 0) ? null : ((Number(p.price) - Number(p.cost)) * 100) / Number(p.price));
const marginText = (r) => (r.p.cost == null ? 'Chưa có giá vốn' : r.margin == null ? '—' : signedPct(r.margin));
const CHART_MAX = 10;
const TIE_NOTE = 'Sản phẩm bằng điểm được xếp đồng hạng.';
const TAB_KEYS = ['done', 'pending', 'blocked'];
const SORTS = {
  rank: { label: 'Hạng', fn: (a, b) => (a.p.rank ?? 1e9) - (b.p.rank ?? 1e9) },
  score: { label: 'Điểm tổng', fn: (a, b) => Number(b.p.overallScore) - Number(a.p.overallScore) },
  margin: { label: 'Biên lợi nhuận', fn: (a, b) => (b.margin ?? -1e9) - (a.margin ?? -1e9) },
};

/**
 * Một thẻ Top 3: hạng, tên, điểm tổng, 3 thanh Nhu cầu / Lợi nhuận / Ít cạnh tranh (0–100) từ #18.
 * Màu thanh như trang chi tiết phân tích: số API → rs-fill-low/mid/high theo points/maxPoints; số suy ngược → rs-fill một màu.
 */
function TopCard({ row, place, analysis, loading }) {
  const { p } = row;
  const parts = topParts(p, analysis);
  return (
    <li className="card top-card" aria-labelledby={`top-${p.id}`}>
      <div className="top-card-head">
        <span className={`top-place top-place-${place}`}>#{place}<span className="sr-only"> trong 3 sản phẩm nên ưu tiên</span></span>
        <span className="top-card-score"><strong>{formatScore(p.overallScore)}</strong><span className="muted small">/100</span></span>
      </div>
      <h3 id={`top-${p.id}`} className="top-card-name clamp-2" title={p.name}>
        <Link to={`/products/${p.id}/research`}>{p.name}</Link>
      </h3>
      <span className="muted small">Hạng {formatInt(p.rank)}/{formatInt(p.analyzedCount)} · {p.category || 'Chưa phân loại'}</span>
      {loading ? <span className="sk top-card-sk" aria-hidden="true" /> : parts ? (
        <ul className="top-parts" aria-label={`Điểm thành phần của ${p.name}, thang 0–100`}>
          {parts.map((x) => (
            <li key={x.key}>
              <span className="top-part-name">{x.label}</span>
              <span className="rs-track" aria-hidden="true">
                <span className={x.level ? `rs-fill rs-fill-${x.level}` : 'rs-fill'} style={{ width: `${Math.min(100, Math.max(0, x.score))}%` }} />
              </span>
              <span className="top-part-val">{formatInt(Math.round(x.score))}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small top-card-none">Chưa tách được điểm thành phần. Mở phân tích để xem chi tiết.</p>
      )}
      <Link className="btn btn-secondary btn-sm top-btn" to={`/products/${p.id}/research`} aria-label={`Xem phân tích ${p.name}`}>Xem phân tích<Icon name="arrowRight" size={14} /></Link>
    </li>
  );
}

export default function ResearchToolPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const { products, images } = useToolProducts();
  const { q, tab, setTab, clearQ } = useToolParams(TAB_KEYS, 'done');
  const [params, setParams] = useSearchParams();
  const scope = useCategoryScope(); // ?group= / ?category= từ menu Danh mục hoặc ô chọn ở bảng
  const { category } = scope;
  const [sort, setSort] = useState('rank');
  const [rowState, setRowState] = useState({}); // id → { busy, error }
  const [batch, setBatch] = useState(null); // { kind: 'pending' | 'stale', done, total } khi đang chạy hàng loạt
  const alive = useRef(true);
  const tableRef = useRef(null);
  // Rời trang → vòng lặp hàng loạt dừng ở sản phẩm kế tiếp. Đặt lại true khi gắn (StrictMode chạy effect 2 lần ở dev)
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  // Chia nhóm: đã phân tích · chờ phân tích (bước Phân tích AI đã mở khóa) · chưa đủ điều kiện (thiếu bước trước hoặc thuộc nhóm cấm)
  const rows = useMemo(() => (products.data || []).map((p) => {
    const step = flowState(p).steps.find((s) => s.key === 'research');
    const banned = !!readBlocked(p.id);
    const group = p.overallScore != null ? 'done' : banned || !step.unlocked ? 'blocked' : 'pending';
    return { p, step, banned, group, margin: marginOf(p) };
  }), [products.data]);
  const done = rows.filter((r) => r.group === 'done');
  const pending = rows.filter((r) => r.group === 'pending');
  const blocked = rows.filter((r) => r.group === 'blocked');
  const byRank = [...done].sort(SORTS.rank.fn);
  const top = byRank.slice(0, 3);
  const topKey = top.map((r) => r.p.id).join(',');
  const topAnalyses = useAsync(() => Promise.all(top.map((r) => researchApi.get(r.p.id).catch(() => null))), [topKey]);
  const stats = researchStats(rows);
  const catCounts = useMemo(() => countCategories(products.data || []), [products.data]);

  // Top 3 có giá đổi sau lần phân tích (so với #18 đã tải sẵn, không gọi thêm)
  const stale = top.map((r, i) => ({ r, s: priceChangedSince(r.p, topAnalyses.data?.[i]) })).filter((x) => x.s);

  // Bảng xếp hạng: lọc tab → danh mục → tìm → sắp xếp → cắt trang. Thẻ, biểu đồ, Top 3, số đếm trên tab tính trên toàn bộ.
  const list = (tab === 'done' ? [...done].sort(SORTS[sort].fn) : tab === 'pending' ? pending : blocked)
    .filter((r) => scope.match(r.p) && matchName(r.p, q));
  const paged = useToolPaging(list, tableRef);
  const changeSort = (v) => { setSort(v); paged.resetPage(); };
  const setCategory = (v) => {
    setParams(pickParams(params, { category: v }), { replace: true }); // bỏ ?group= của menu, về trang 1
  };
  const toTable = (t) => {
    if (t && t !== tab) setTab(t);
    requestAnimationFrame(() => tableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const chartItems = byRank.slice(0, CHART_MAX).map((r) => ({
    id: r.p.id, label: r.p.name, value: Number(r.p.overallScore),
    tip: [['Hạng', `${formatInt(r.p.rank)}/${formatInt(r.p.analyzedCount)}`], ['Biên lợi nhuận', marginText(r), r.margin < 0 ? 'text-red' : '']],
  }));
  const dist = scoreBins(done.map((r) => r.p.overallScore));

  /** Phân tích 1 sản phẩm (#17). true = thành công. */
  const analyzeOne = async (p) => {
    setRowState((s) => ({ ...s, [p.id]: { busy: true } }));
    try {
      await researchApi.analyze(p.id);
      writeBlocked(p.id, null);
      if (alive.current) setRowState((s) => ({ ...s, [p.id]: {} }));
      return true;
    } catch (e) {
      if (e.error === 'PRODUCT_PROHIBITED') { writeBlocked(p.id, e.message); if (alive.current) setRowState((s) => ({ ...s, [p.id]: {} })); }
      else if (alive.current) setRowState((s) => ({ ...s, [p.id]: { error: e } }));
      return false;
    }
  };
  const analyze = async (p) => {
    if (await analyzeOne(p)) toast(`Đã phân tích ${p.name}`, 'success');
    products.reload();
  };
  /** Hàng loạt: lần lượt từng sản phẩm, khóa nút khi đang chạy; rời trang thì dừng. */
  const runBatch = async (kind, list) => {
    if (batch || !list.length) return;
    let ok = 0;
    setBatch({ kind, done: 0, total: list.length });
    for (let i = 0; i < list.length; i += 1) {
      if (!alive.current) return;
      if (await analyzeOne(list[i])) ok += 1;
      if (alive.current) setBatch({ kind, done: i + 1, total: list.length });
    }
    if (!alive.current) return;
    setBatch(null);
    toast(`Đã phân tích ${formatInt(ok)}/${formatInt(list.length)} sản phẩm${ok < list.length ? '. Sản phẩm lỗi có thông báo ở bảng bên dưới.' : ''}`, ok === list.length ? 'success' : 'error');
    products.reload();
    topAnalyses.reload();
  };
  const running = (kind) => batch?.kind === kind;
  const progress = batch ? `Đang phân tích ${formatInt(batch.done + 1 > batch.total ? batch.total : batch.done + 1)}/${formatInt(batch.total)}…` : '';

  const action = pending.length > 0 && (
    <Button onClick={() => runBatch('pending', pending.map((r) => r.p))} loading={running('pending')} disabled={!!batch}>
      <Icon name="sparkle" size={16} />{running('pending') ? progress : `Phân tích ${formatInt(pending.length)} sản phẩm chờ`}
    </Button>
  );
  const header = <ToolHeader icon="search" title="Phân tích sản phẩm" actions={products.data ? action : null}
    description="AI chấm điểm sản phẩm của bạn theo nhu cầu, lợi nhuận và mức cạnh tranh để biết nên ưu tiên bán sản phẩm nào." />;
  if (products.loading && !products.data) return <div className="page tool-research">{header}<SkeletonStats count={4} /><SkeletonList rows={4} /></div>;
  if (products.error) return <div className="page tool-research">{header}<ErrorState error={products.error} onRetry={products.reload} /></div>;
  if (!products.data.length) return <div className="page tool-research">{header}<NoProducts /></div>;

  const TABS = [['done', 'Đã phân tích', done], ['pending', 'Chờ phân tích', pending], ['blocked', 'Chưa đủ điều kiện', blocked]];
  const sortBtn = (key) => (
    <button type="button" className={`th-sort ${sort === key ? 'on' : ''}`} onClick={() => changeSort(key)}>
      {SORTS[key].label}{sort === key && <Icon name="chevronDown" size={14} />}
    </button>
  );
  const noneText = pending.length ? `Có ${formatInt(pending.length)} sản phẩm đủ điều kiện, bấm "Phân tích ${formatInt(pending.length)} sản phẩm chờ" ở đầu trang.`
    : 'Hoàn thành bước Nguồn hàng (có nguồn và giá vốn) để phân tích.';

  return (
    <div className="page tool-research">
      {header}
      <section className="kpi-row rt-kpis" aria-label="Chỉ số phân tích">
        <KpiCard label="Đã phân tích" value={formatInt(stats.analyzed)} sub={`trên ${formatInt(stats.total)} sản phẩm`} />
        <KpiCard label="Điểm AI trung bình" value={stats.avg == null ? '—' : formatScore(stats.avg)} sub="thang 0–100" />
        <KpiCard label="Điểm cao nhất" value={stats.best ? formatScore(stats.best.p.overallScore) : '—'}
          sub={stats.best ? <Link to={`/products/${stats.best.p.id}/research`} className="rt-best clamp-1" title={stats.best.p.name}>{stats.best.p.name}</Link> : 'Chưa có'} />
        <KpiCard label="Chờ phân tích" value={formatInt(stats.pending)} sub="Đủ điều kiện, xem danh sách ↓" onClick={() => toTable('pending')} pressed={tab === 'pending'} />
      </section>

      <div className="tool-charts">
        <section className="card" aria-labelledby="score-chart">
          <BlockTitle id="score-chart" extra={chartItems.length > 0 && <span className="muted small">Top {formatInt(chartItems.length)} theo hạng</span>}>Điểm AI theo sản phẩm</BlockTitle>
          {!chartItems.length ? <EmptyState compact art="chart" title="Chưa có sản phẩm được phân tích" text={noneText} /> : (
            <>
              <HBarChart items={chartItems} rowHeader="Sản phẩm" valueHeader="Điểm tổng"
                caption={`Điểm tổng của ${chartItems.length} sản phẩm đã phân tích, xếp theo hạng từ cao xuống thấp, thang 0–100`}
                valueFormat={(v) => `${formatScore(v)}/100`} onSelect={(it) => navigate(`/products/${it.id}/research`)} />
              <button type="button" className="link-btn rt-to-table" onClick={() => toTable('done')}>Xem bảng đầy đủ ↓</button>
            </>
          )}
        </section>
        <section className="card" aria-labelledby="dist">
          <BlockTitle id="dist">Phân bố điểm</BlockTitle>
          <p className="muted small rt-sub">{formatInt(done.length)} sản phẩm, mỗi khoảng 20 điểm</p>
          {!done.length ? <p className="muted small">Chưa có sản phẩm được phân tích.</p>
            : <MiniBars vertical items={dist} label="Số sản phẩm theo khoảng điểm tổng" format={formatInt} unit=" sản phẩm"
              table={{ caption: 'Số sản phẩm theo khoảng điểm tổng', rowHeader: 'Khoảng điểm', valueHeader: 'Số sản phẩm' }} />}
        </section>
      </div>

      {/* Chưa có sản phẩm được phân tích: thông báo trống đã có ở khối biểu đồ, không lặp lại ở Top 3 */}
      {top.length > 0 && (
      <section aria-labelledby="top3">
        <BlockTitle id="top3" extra={<span className="muted small">Theo hạng điểm tổng trong các sản phẩm của bạn</span>}>Top 3 nên ưu tiên</BlockTitle>
        {(
          <>
            {stale.length > 0 && (
              <div className="alert alert-amber rt-stale" role="note">
                <span className="rt-stale-text"><Icon name="alert" size={18} />
                  <span>{stale.length === 1 ? <><strong>{stale[0].r.p.name}</strong>: {stale[0].s.text}. </>
                    : <>{stale.map((x, i) => <span key={x.r.p.id}>{i ? ', ' : ''}<strong>{x.r.p.name}</strong></span>)}: giá bán/giá vốn đã đổi hoặc sản phẩm đã sửa sau lần phân tích. </>}
                  Điểm hiện tại có thể không còn đúng.</span>
                </span>
                <Button variant="secondary" onClick={() => runBatch('stale', stale.map((x) => x.r.p))} loading={running('stale')} disabled={!!batch}>
                  <Icon name="refresh" size={16} />{running('stale') ? progress : 'Phân tích lại'}
                </Button>
              </div>
            )}
            <ol className="top-cards">
              {top.map((r, i) => <TopCard key={r.p.id} row={r} place={i + 1} analysis={topAnalyses.data?.[i]} loading={topAnalyses.loading && !topAnalyses.data} />)}
            </ol>
            <p className="muted small tie-note"><Icon name="info" size={14} />{TIE_NOTE}</p>
          </>
        )}
      </section>
      )}

      <section className="card tool-table" aria-labelledby="rank" ref={tableRef}>
        <BlockTitle id="rank" extra={<span className="tool-chips">{scope.group && scope.chip}<QueryChip q={q} onClear={clearQ} /></span>}>Bảng xếp hạng</BlockTitle>
        <div className="rt-table-bar">
          <div className="seg tool-tabs" role="group" aria-label="Nhóm sản phẩm">
            {TABS.map(([key, label, arr]) => (
              <button key={key} type="button" className={tab === key ? 'on' : ''} aria-pressed={tab === key} onClick={() => setTab(key)}>{label} ({arr.length})</button>
            ))}
          </div>
          <CategorySelect counts={catCounts} value={category} onChange={setCategory} total={rows.length} />
        </div>
        {!list.length ? (
          <EmptyState compact art={q || scope.active ? 'search' : 'check'}
            title={q ? `Không có sản phẩm khớp “${q}”` : scope.active ? 'Không có sản phẩm thuộc nhóm/danh mục đang lọc ở tab này'
              : tab === 'pending' ? 'Không có sản phẩm chờ phân tích' : tab === 'blocked' ? 'Mọi sản phẩm đều đủ điều kiện' : 'Chưa có sản phẩm được phân tích'}
            action={q || scope.active ? <button type="button" className="btn btn-secondary" onClick={() => { scope.clear(); clearQ(); }}>Xóa bộ lọc</button> : undefined} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                {tab === 'done' ? (
                  <tr>
                    <th aria-sort={sort === 'rank' ? 'ascending' : 'none'}>{sortBtn('rank')}</th><th>Sản phẩm</th><th>Danh mục</th>
                    <th aria-sort={sort === 'score' ? 'descending' : 'none'}>{sortBtn('score')}</th>
                    <th className="num" aria-sort={sort === 'margin' ? 'descending' : 'none'}>{sortBtn('margin')}</th><th className="num"><span className="sr-only">Thao tác</span></th>
                  </tr>
                ) : (
                  <tr><th>Sản phẩm</th><th>Danh mục</th><th className="num">Biên lợi nhuận</th><th className="num">{tab === 'pending' ? <span className="sr-only">Thao tác</span> : 'Còn thiếu'}</th></tr>
                )}
              </thead>
              <tbody>
                {paged.pageItems.map((r) => {
                  const st = rowState[r.p.id] || {};
                  const noCost = r.p.cost == null;
                  if (tab === 'done') {
                    return (
                      <tr key={r.p.id}>
                        <td className="rank-cell">#{r.p.rank}</td>
                        <td><ProductMini p={r.p} images={images} to={`/products/${r.p.id}/research`} size={36} showCategory={false} /></td>
                        <td className="small">{r.p.category || 'Chưa phân loại'}</td>
                        <td><span className="score-cell"><strong>{formatScore(r.p.overallScore)}</strong><span className="meter" aria-hidden="true"><span style={{ width: `${Number(r.p.overallScore)}%` }} /></span></span></td>
                        <td className={`num ${noCost ? 'muted small' : r.margin < 0 ? 'text-red' : ''}`}>{marginText(r)}</td>
                        <td className="num"><Link className="btn btn-secondary btn-sm" to={`/products/${r.p.id}/research`} aria-label={`Xem phân tích ${r.p.name}`}>Xem phân tích</Link></td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={r.p.id}>
                      <td><ProductMini p={r.p} images={images} size={36} showCategory={false} /></td>
                      <td className="small">{r.p.category || 'Chưa phân loại'}</td>
                      <td className={`num ${noCost ? 'muted small' : ''}`}>{marginText(r)}</td>
                      <td className="num">
                        {tab === 'blocked' ? <NeedStep productId={r.p.id} step={r.step} banned={r.banned} /> : (
                          <span className="row-action">
                            <Button onClick={() => analyze(r.p)} loading={st.busy} disabled={!!batch && !st.busy} aria-label={`Phân tích ngay ${r.p.name}`}><Icon name="sparkle" size={16} />Phân tích ngay</Button>
                            {st.error && (
                              <span className="row-error" role="alert">{runErrorText(st.error)}
                                {isRetryable(st.error) && !batch && <button type="button" className="link-btn" onClick={() => analyze(r.p)}>Thử lại</button>}</span>
                            )}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {tab === 'done' && list.length > 0 && <p className="muted small tie-note"><Icon name="info" size={14} />{TIE_NOTE}</p>}
        {list.length > 0 && (
          <Pagination page={paged.page} size={paged.size} total={paged.total} sizes={PAGE_SIZES} onPage={paged.setPage} onSize={paged.setSize} label="sản phẩm" />
        )}
      </section>
    </div>
  );
}
