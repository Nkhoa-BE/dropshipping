import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { researchApi } from '../../api/research';
import { isRetryable, runErrorText } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../components/Toast';
import QueryChip from '../../components/QueryChip';
import ProductThumb from '../../components/ProductThumb';
import Button from '../../components/Button';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import TrendChart from '../../components/TrendChart';
import ScoreRadar from '../../components/ScoreRadar';
import Pagination from '../../components/Pagination';
import MiniBars from '../../components/MiniBars';
import Icon from '../../components/Icon';
import { SkeletonList, SkeletonStats } from '../../components/Skeleton';
import { formatDecimal, formatInt, formatScore } from '../../utils/format';
import { flowState, readBlocked, writeBlocked } from '../../utils/productSteps';
import { explainScore } from '../../utils/scoreBreakdown';
import { BlockTitle, NeedStep, NoProducts, PAGE_SIZES, ProductMini, StatStrip, ToolHeader, matchName, useToolPaging, useToolParams, useToolProducts } from './shared';

/**
 * Phân tích sản phẩm — "Nên ưu tiên bán sản phẩm nào?". Bố cục: dải số liệu → Top 3 (thẻ ngang gọn) → Bảng xếp hạng
 * (phần chính) → biểu đồ điểm, phân bố, radar so sánh Top 3. Tìm theo tên bằng ô tìm ở thanh trên (?q=), tab trên URL (?tab=).
 * Dữ liệu: #4 (điểm, hạng, giá, giá vốn), #18 chỉ cho Top 3
 * (chia nhỏ điểm bằng explainScore của utils/scoreBreakdown — không viết công thức lần hai), #17 khi bấm "Phân tích ngay".
 * Chia nhỏ điểm của Top 3: (V2.11) #18 có scoreBreakdown thì dùng nguyên số của AI Service; null (kết quả trước V2.11 hoặc
 * AI tắt giải thích) thì như cũ: cần competitivenessScore + analyzedAt để tính lại P và suy ngược D.
 */
const signedPct = (v) => (v == null ? '—' : `${v < 0 ? '−' : ''}${formatDecimal(Math.abs(v), 1)}%`);
/** Biên lợi nhuận % từ price, cost của #4 (null khi chưa có giá vốn). */
const marginOf = (p) => (p.cost == null || !(Number(p.price) > 0) ? null : ((Number(p.price) - Number(p.cost)) * 100) / Number(p.price));
const SCORE_SERIES = [{ key: 'score', label: 'Điểm tổng', color: 'var(--tool)' }];
const CHART_MAX = 10;
/** Nhãn trục X: tên rút gọn vừa ô (~7px/ký tự ở cỡ chữ 12px), ô quá hẹp (nhiều cột trên điện thoại) thì hiện #hạng. */
const scoreTick = (pt, slot) => {
  const chars = Math.min(18, Math.floor((slot - 6) / 7));
  if (chars < 5) return `#${pt.rank}`;
  return pt.name.length > chars ? `${pt.name.slice(0, chars - 1).trimEnd()}…` : pt.name;
};
const BINS = [[0, 40], [40, 60], [60, 80], [80, 100]];
const TIE_NOTE = 'Sản phẩm bằng điểm được xếp đồng hạng.';
const TAB_KEYS = ['done', 'pending', 'blocked'];
/** Màu của #1, #2, #3: dùng chung cho radar so sánh và chấm màu trên huy hiệu Top 3. */
const TOP_COLORS = ['var(--tool)', 'var(--rev)', 'var(--purple-fg)'];
const SORTS = {
  rank: { label: 'Hạng', fn: (a, b) => (a.p.rank ?? 1e9) - (b.p.rank ?? 1e9) },
  score: { label: 'Điểm tổng', fn: (a, b) => Number(b.p.overallScore) - Number(a.p.overallScore) },
  margin: { label: 'Biên lợi nhuận', fn: (a, b) => (b.margin ?? -1e9) - (a.margin ?? -1e9) },
};

/**
 * So sánh Top 3 bằng radar: chỉ lấy sản phẩm có phần chia nhỏ điểm (đã tải #18 và explainScore ok — số API hoặc suy ngược);
 * còn dưới 2 sản phẩm thì không vẽ. Màu theo hạng (TOP_COLORS), khớp chấm màu trên huy hiệu.
 */
function TopCompare({ top, analyses, loading }) {
  if (top.length < 2) return null;
  const items = top.map((r, i) => {
    const b = analyses?.[i] ? explainScore(r.p, analyses[i]) : null;
    return { r, place: i + 1, b };
  });
  const ok = items.filter((x) => x.b?.ok);
  const skipped = items.filter((x) => !x.b?.ok);
  return (
    <section className="card top-compare" aria-labelledby="top-compare">
      <BlockTitle id="top-compare">So sánh Top 3 theo thành phần</BlockTitle>
      {loading ? <span className="sk top-compare-sk" aria-hidden="true" />
        : ok.length < 2 ? (
          <p className="muted small">Cần ít nhất 2 sản phẩm có phần chia nhỏ điểm để so sánh. Sản phẩm đổi giá bán/giá vốn sau lần phân tích cần được phân tích lại.</p>
        ) : (
          <>
            <ScoreRadar caption={`So sánh điểm từng thành phần của ${ok.length} sản phẩm trong Top 3, thang 0–100`}
              items={ok.map((x) => ({ key: String(x.r.p.id), label: `#${x.place} ${x.r.p.name}`, color: TOP_COLORS[x.place - 1], parts: x.b.parts }))} />
            {skipped.length > 0 && (
              <p className="muted small">Không gồm {skipped.map((x) => `#${x.place} ${x.r.p.name}`).join(', ')}: chưa có phần chia nhỏ điểm (không tải được hoặc giá đã đổi sau lần phân tích).</p>
            )}
          </>
        )}
    </section>
  );
}

/**
 * Một mục Top 3 dạng thẻ ngang: huy hiệu #thứ tự (chấm màu khớp đường trên radar), ảnh nhỏ (ảnh kho nếu có, không thì
 * biểu tượng danh mục), tên, điểm, hạng, nút "Xem phân tích". #18 chỉ dùng để biết giá đã đổi sau lần phân tích chưa.
 */
function TopRow({ row, place, analysis, images }) {
  const { p } = row;
  const b = analysis ? explainScore(p, analysis) : null;
  return (
    <li className="card top-row" aria-labelledby={`top-${p.id}`}>
      <span className={`top-place top-place-${place}`}>
        {place > 1 && <i className="top-dot" style={{ background: TOP_COLORS[place - 1] }} aria-hidden="true" />}
        #{place}<span className="sr-only"> trong 3 sản phẩm nên ưu tiên</span>
      </span>
      <ProductThumb product={p} images={images} size={48} />
      <span className="top-row-main">
        <h3 id={`top-${p.id}`} className="clamp-2" title={p.name}>{p.name}</h3>
        <span className="muted small">{p.category || 'Chưa phân loại'}</span>
        {b && !b.ok && <span className="muted small">Giá bán/giá vốn đã đổi sau lần phân tích, mở để xem lại.</span>}
      </span>
      <span className="top-row-score"><strong>{formatScore(p.overallScore)}</strong><span className="muted small">/100 · Hạng {p.rank}/{p.analyzedCount}</span></span>
      <Link className="btn btn-secondary btn-sm top-btn" to={`/products/${p.id}/research`} aria-label={`Xem phân tích ${p.name}`}>Xem phân tích<Icon name="arrowRight" size={14} /></Link>
    </li>
  );
}

export default function ResearchToolPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const { products, images } = useToolProducts();
  const { q, tab, setTab, clearQ } = useToolParams(TAB_KEYS, 'done');
  const [sort, setSort] = useState('rank');
  const [rowState, setRowState] = useState({}); // id → { busy, error }
  const tableRef = useRef(null);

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
  const top = [...done].sort(SORTS.rank.fn).slice(0, 3);
  const topKey = top.map((r) => r.p.id).join(',');
  // Bảng xếp hạng: lọc tab → tìm → sắp xếp → cắt trang. Chỉ số, Top 3, biểu đồ, số đếm trên tab vẫn tính trên toàn bộ.
  const list = (tab === 'done' ? [...done].sort(SORTS[sort].fn) : tab === 'pending' ? pending : blocked).filter((r) => matchName(r.p, q));
  const paged = useToolPaging(list, tableRef);
  const changeTab = (v) => setTab(v); // useToolParams tự về trang 1
  const changeSort = (v) => { setSort(v); paged.resetPage(); };
  const topAnalyses = useAsync(() => Promise.all(top.map((r) => researchApi.get(r.p.id).catch(() => null))), [topKey]);

  const avg = done.length ? done.reduce((s, r) => s + Number(r.p.overallScore), 0) / done.length : null;
  const best = [...done].sort(SORTS.score.fn)[0];
  // Biểu đồ cột: tối đa 10 sản phẩm theo hạng (hạng 1 bên trái)
  const chartPoints = [...done].sort(SORTS.rank.fn).slice(0, CHART_MAX).map((r) => ({
    id: r.p.id, name: r.p.name, score: Number(r.p.overallScore), rank: r.p.rank, of: r.p.analyzedCount, margin: r.margin,
  }));
  const dist = BINS.map(([lo, hi], i) => ({
    key: `${lo}`, label: `${lo}–${hi}`,
    value: done.filter((r) => { const s = Number(r.p.overallScore); return s >= lo && (i === BINS.length - 1 ? s <= hi : s < hi); }).length,
  }));

  const analyze = async (p) => {
    setRowState((s) => ({ ...s, [p.id]: { busy: true } }));
    try {
      await researchApi.analyze(p.id);
      writeBlocked(p.id, null);
      setRowState((s) => ({ ...s, [p.id]: {} }));
      toast(`Đã phân tích ${p.name}`, 'success');
      products.reload();
    } catch (e) {
      if (e.error === 'PRODUCT_PROHIBITED') { writeBlocked(p.id, e.message); setRowState((s) => ({ ...s, [p.id]: {} })); products.reload(); }
      else setRowState((s) => ({ ...s, [p.id]: { error: e } }));
    }
  };

  const header = <ToolHeader icon="search" title="Phân tích sản phẩm" question="Nên ưu tiên bán sản phẩm nào?"
    description="AI so sánh sản phẩm của bạn với dữ liệu sản phẩm tham chiếu và chấm điểm theo lợi nhuận, nhu cầu, mức cạnh tranh." />;
  if (products.loading && !products.data) return <div className="page tool-research">{header}<SkeletonStats count={1} /><SkeletonList rows={4} /></div>;
  if (products.error) return <div className="page tool-research">{header}<ErrorState error={products.error} onRetry={products.reload} /></div>;
  if (!products.data.length) return <div className="page tool-research">{header}<NoProducts /></div>;

  const TABS = [['done', 'Đã phân tích', done], ['pending', 'Chờ phân tích', pending], ['blocked', 'Chưa đủ điều kiện', blocked]];
  const sortBtn = (key) => (
    <button type="button" className={`th-sort ${sort === key ? 'on' : ''}`} onClick={() => changeSort(key)}>
      {SORTS[key].label}{sort === key && <Icon name="chevronDown" size={14} />}
    </button>
  );

  return (
    <div className="page tool-research">
      {header}
      <StatStrip label="Chỉ số phân tích" items={[
        { label: 'Đã phân tích', value: `${formatInt(done.length)}/${formatInt(rows.length)}`, sub: 'sản phẩm có điểm AI' },
        { label: 'Điểm tổng trung bình', value: avg == null ? '—' : formatScore(avg), sub: 'thang 0–100' },
        { label: 'Điểm cao nhất', value: best ? formatScore(best.p.overallScore) : '—', sub: best ? best.p.name : 'chưa có' },
        { label: 'Chờ phân tích', value: formatInt(pending.length), sub: 'đủ điều kiện, chưa phân tích' },
      ]} />

      <section aria-labelledby="top3">
        <BlockTitle id="top3" extra={<span className="muted small">Theo hạng điểm tổng trong các sản phẩm của bạn</span>}>Top 3 nên ưu tiên</BlockTitle>
        {!top.length ? (
          <EmptyState compact art="chart" title="Chưa có sản phẩm được phân tích"
            text={pending.length ? `Có ${pending.length} sản phẩm đủ điều kiện, bấm "Phân tích ngay" ở bảng bên dưới.` : 'Hoàn thành bước Nguồn hàng (có nguồn và giá vốn) để phân tích.'} />
        ) : (
          <>
            <ol className="top-list">
              {top.map((r, i) => <TopRow key={r.p.id} row={r} place={i + 1} images={images} analysis={topAnalyses.data?.[i]} />)}
            </ol>
            <p className="muted small tie-note"><Icon name="info" size={14} />{TIE_NOTE}</p>
          </>
        )}
      </section>

      <section className="card tool-table" aria-labelledby="rank" ref={tableRef}>
        <BlockTitle id="rank" extra={<QueryChip q={q} onClear={clearQ} />}>Bảng xếp hạng</BlockTitle>
        <div className="seg tool-tabs" role="group" aria-label="Nhóm sản phẩm">
          {TABS.map(([key, label, arr]) => (
            <button key={key} type="button" className={tab === key ? 'on' : ''} aria-pressed={tab === key} onClick={() => changeTab(key)}>{label} ({arr.length})</button>
          ))}
        </div>
        {!list.length ? (
          <EmptyState compact art={q ? 'search' : 'check'} title={q ? `Không có sản phẩm khớp “${q}”` : tab === 'pending' ? 'Không có sản phẩm chờ phân tích' : tab === 'blocked' ? 'Mọi sản phẩm đều đủ điều kiện' : 'Chưa có sản phẩm được phân tích'}
            action={q ? <button type="button" className="btn btn-secondary" onClick={clearQ}>Xóa tìm kiếm</button> : undefined} />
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
                  if (tab === 'done') {
                    return (
                      <tr key={r.p.id}>
                        <td className="rank-cell">#{r.p.rank}</td>
                        <td><ProductMini p={r.p} images={images} to={`/products/${r.p.id}/research`} size={36} showCategory={false} /></td>
                        <td className="small">{r.p.category || 'Chưa phân loại'}</td>
                        <td><span className="score-cell"><strong>{formatScore(r.p.overallScore)}</strong><span className="meter" aria-hidden="true"><span style={{ width: `${Number(r.p.overallScore)}%` }} /></span></span></td>
                        <td className="num">{signedPct(r.margin)}</td>
                        <td className="num"><Link className="btn btn-secondary btn-sm" to={`/products/${r.p.id}/research`} aria-label={`Xem phân tích ${r.p.name}`}>Xem phân tích</Link></td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={r.p.id}>
                      <td><ProductMini p={r.p} images={images} size={36} showCategory={false} /></td>
                      <td className="small">{r.p.category || 'Chưa phân loại'}</td>
                      <td className="num">{signedPct(r.margin)}</td>
                      <td className="num">
                        {tab === 'blocked' ? <NeedStep productId={r.p.id} step={r.step} banned={r.banned} /> : (
                          <span className="row-action">
                            <Button onClick={() => analyze(r.p)} loading={st.busy} aria-label={`Phân tích ngay ${r.p.name}`}><Icon name="sparkle" size={16} />Phân tích ngay</Button>
                            {st.error && (
                              <span className="row-error" role="alert">{runErrorText(st.error)}
                                {isRetryable(st.error) && <button type="button" className="link-btn" onClick={() => analyze(r.p)}>Thử lại</button>}</span>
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

      <div className="tool-charts">
        <section className="card" aria-labelledby="score-chart">
          <BlockTitle id="score-chart">Điểm AI theo sản phẩm</BlockTitle>
          {!chartPoints.length ? (
            <EmptyState compact art="chart" title="Chưa có sản phẩm được phân tích"
              text={pending.length ? `Có ${pending.length} sản phẩm đủ điều kiện, bấm "Phân tích ngay" ở bảng bên dưới.` : 'Hoàn thành bước Nguồn hàng (có nguồn và giá vốn) để phân tích.'} />
          ) : (
            <>
              <TrendChart kind="bar" points={chartPoints} series={SCORE_SERIES} yMax={100} initialFocus="first" rowHeader="Sản phẩm"
                caption={`Điểm tổng của ${chartPoints.length} sản phẩm đã phân tích, xếp theo hạng từ cao xuống thấp`}
                labelOf={(pt) => pt.name} tickOf={scoreTick}
                axisFormat={(v) => formatInt(v)} valueFormat={(v) => `${formatScore(v)}/100`}
                tipExtra={(pt) => [['Hạng', `${pt.rank}/${pt.of}`], ['Biên lợi nhuận', signedPct(pt.margin), pt.margin < 0 ? 'text-red' : '']]}
                emptyText="Các sản phẩm đều có điểm tổng 0"
                onSelect={(pt) => navigate(`/products/${pt.id}/research`)} />
              <p className="muted small">Điểm tổng của các sản phẩm đã phân tích, xếp theo hạng. Bấm vào cột để xem chi tiết.</p>
            </>
          )}
        </section>
        <section className="card" aria-labelledby="dist">
          <BlockTitle id="dist">Phân bố điểm</BlockTitle>
          {!done.length ? <p className="muted small">Chưa có sản phẩm được phân tích.</p>
            : <MiniBars vertical items={dist} label="Số sản phẩm theo khoảng điểm tổng" format={formatInt} unit=" sản phẩm" />}
          <p className="muted small">Số sản phẩm theo khoảng điểm tổng.</p>
        </section>
      </div>

      <TopCompare top={top} analyses={topAnalyses.data} loading={topAnalyses.loading && !topAnalyses.data} />
    </div>
  );
}
