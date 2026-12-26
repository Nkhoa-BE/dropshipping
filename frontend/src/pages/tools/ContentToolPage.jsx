import { Fragment, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import Badge from '../../components/Badge';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import Icon from '../../components/Icon';
import Pagination from '../../components/Pagination';
import QueryChip from '../../components/QueryChip';
import { SkeletonList } from '../../components/Skeleton';
import { formatInt } from '../../utils/format';
import { CONTENT_TABS, STAGE, contentAction, contentRows, progressParts, tabRows, todoBoxes } from '../../utils/contentGroups';
import { BlockTitle, NeedStep, NoProducts, PAGE_SIZES, ProductMini, ToolHeader, matchName, useCategoryScope, useToolPaging, useToolParams, useToolProducts } from './shared';

/**
 * Nội dung AI — DANH SÁCH VIỆC, không có trình sửa nội dung trên trang: mọi thao tác sửa/đánh dấu sẵn sàng ở Bước 3/4
 * của trang sản phẩm. Chỉ dùng #4 (utils/contentGroups.js, điều kiện bước của utils/productSteps.js).
 * Bố cục: khối Tiến độ nội dung (thanh 4 phần không giao nhau: Chưa có nội dung / Bản nháp / Sẵn sàng đăng / Chưa đủ điều kiện,
 * tổng = số sản phẩm) → khung việc cần làm (chưa gắn nguồn / chưa chọn giá vốn / chưa phân tích, chỉ khung n > 0)
 * → tab (số trên tab = số trên thanh) → danh sách có phân trang; mỗi hàng 1 nút đúng trạng thái mở Bước 3.
 * Tab Tất cả: nhóm Chưa đủ điều kiện ở cuối, có dòng tiêu đề. Tìm theo tên bằng ô tìm ở thanh trên (?q=), tab trên URL (?tab=).
 */
const TAB_KEYS = CONTENT_TABS.map((t) => t.key);
const AI_MAKES = [
  { icon: 'pen', title: 'Tiêu đề', text: 'Ngắn gọn, có từ khóa chính để khách tìm thấy trên sàn.' },
  { icon: 'list', title: 'Mô tả', text: 'Công dụng, chất liệu, kích thước… dựa trên thông tin sản phẩm bạn nhập.' },
  { icon: 'search', title: 'Từ khóa', text: 'Cụm từ khách hay gõ khi tìm, dùng cho ô tìm kiếm của sàn.' },
  { icon: 'tag', title: 'Hashtag', text: 'Thẻ # để tin đăng xuất hiện trong các chủ đề liên quan.' },
];
const EMPTY_TAB = {
  all: 'Không có sản phẩm.',
  none: 'Không có sản phẩm nào đang chờ tạo nội dung.',
  draft: 'Không có sản phẩm nào đang ở bản nháp.',
  ready: 'Chưa có sản phẩm nào có bản Sẵn sàng đăng. Hoàn thiện bản nháp, kiểm tra tuân thủ rồi đánh dấu Sẵn sàng ở Bước 4.',
  locked: 'Mọi sản phẩm đều đủ điều kiện tạo nội dung.',
};
const BOX_ICON = { nolink: 'truck', nocost: 'wallet', unanalyzed: 'search' };

function Row({ r, images }) {
  const { p, stage } = r;
  if (r.locked) {
    return (
      <li className="ct-row is-locked">
        <ProductMini p={p} images={images} size={40} />
        <NeedStep productId={p.id} step={r.step} banned={r.lock === 'banned'} />
      </li>
    );
  }
  const s = STAGE[stage];
  const act = contentAction(p, stage);
  return (
    <li className="ct-row">
      <ProductMini p={p} images={images} size={40} />
      <Badge tone={s.tone}>{s.label}</Badge>
      <Link className={`btn btn-sm ${stage === 'none' ? 'btn-primary' : 'btn-secondary'}`} to={act.to} aria-label={`${act.label}: ${p.name}`}>{act.label}</Link>
    </li>
  );
}

export default function ContentToolPage() {
  const { products, images } = useToolProducts();
  const { q, tab, setTab, clearQ } = useToolParams(TAB_KEYS, 'all');
  const listRef = useRef(null);
  const scope = useCategoryScope(); // ?group= / ?category= từ menu Danh mục: chỉ lọc danh sách, như ô tìm
  const { rows, counts } = useMemo(() => contentRows(products.data || []), [products.data]);
  const { active, blocked } = tabRows(rows, tab, (p) => matchName(p, q) && scope.match(p));
  const list = [...active, ...blocked]; // một danh sách liền: nhóm bị khóa luôn ở cuối
  const paged = useToolPaging(list, listRef);

  const header = <ToolHeader icon="pen" title="Nội dung AI"
    description="AI viết tiêu đề, mô tả, từ khóa, hashtag; bạn chỉnh sửa và đánh dấu Sẵn sàng ở trang sản phẩm." />;
  if (products.loading && !products.data) return <div className="page tool-content">{header}<SkeletonList rows={5} /></div>;
  if (products.error) return <div className="page tool-content">{header}<ErrorState error={products.error} onRetry={products.reload} /></div>;
  if (!products.data.length) return <div className="page tool-content">{header}<NoProducts /></div>;

  const total = counts.all;
  const parts = progressParts(counts);
  const { boxes, banned } = todoBoxes(rows);
  const firstLocked = paged.pageItems.findIndex((r) => r.locked);

  return (
    <div className="page tool-content">
      {header}

      <section className="card ct-progress" aria-labelledby="progress">
        <div className="ct-progress-main">
          <div className="ct-progress-bar">
            <h2 id="progress" className="ct-title">Tiến độ nội dung</h2>
            <div className="stack-bar ct-stack" role="img"
              aria-label={`${parts.map((t) => `${t.label} ${formatInt(t.value)}`).join(', ')}, trên ${formatInt(total)} sản phẩm`}>
              {parts.map((t) => t.value > 0 && <span key={t.key} className={`sb-${t.tone}`} style={{ width: `${(t.value * 100) / total}%` }} />)}
            </div>
            <ul className="stack-legend" aria-hidden="true">
              {parts.map((t) => <li key={t.key}><i className={`sb-${t.tone}`} />{t.label}: <strong>{formatInt(t.value)}</strong></li>)}
            </ul>
          </div>
          <p className="ct-progress-num"><strong>{formatInt(counts.ready)}/{formatInt(total)}</strong><span>sẵn sàng đăng</span></p>
        </div>
        <details className="ct-makes">
          <summary>AI tạo ra những gì?</summary>
          <ul className="ai-makes">
            {AI_MAKES.map((m) => (
              <li key={m.title}><span className="tool-tile tool-tile-sm" aria-hidden="true"><Icon name={m.icon} size={16} /></span>
                <span><strong>{m.title}</strong><span className="muted small">{m.text}</span></span></li>
            ))}
          </ul>
          <p className="muted small">Mỗi lần tạo là một phiên bản mới, bản cũ vẫn được giữ. Bạn chỉnh sửa được mọi phần trước khi đánh dấu Sẵn sàng.</p>
        </details>
      </section>

      {(boxes.length > 0 || banned > 0) && (
        <section className="ct-todo" aria-label="Việc cần làm trước khi tạo nội dung">
          {boxes.length > 0 && (
            <ul className="ct-boxes">
              {boxes.map((b) => (
                <li key={b.key} className={`ct-box ct-box-${b.tone}`}>
                  <span className="ct-box-icon" aria-hidden="true"><Icon name={BOX_ICON[b.key]} size={18} /></span>
                  <span className="ct-box-text"><strong>{formatInt(b.n)} sản phẩm {b.title}</strong><span className="small">{b.text}</span></span>
                  <Link className="btn btn-secondary btn-sm" to={b.to} aria-label={`Xem danh sách ${formatInt(b.n)} sản phẩm ${b.title}`}>
                    Xem danh sách<Icon name="arrowRight" size={14} /></Link>
                </li>
              ))}
            </ul>
          )}
          {banned > 0 && <p className="muted small ct-banned">{formatInt(banned)} sản phẩm thuộc nhóm cấm, không tạo được nội dung.</p>}
        </section>
      )}

      <section className="card tool-table" aria-labelledby="board" ref={listRef}>
        <BlockTitle id="board" extra={<span className="tool-chips">{scope.chip}<QueryChip q={q} onClear={clearQ} /></span>}>Danh sách sản phẩm</BlockTitle>
        <div className="seg tool-tabs" role="group" aria-label="Lọc theo trạng thái nội dung">
          {CONTENT_TABS.map((t) => (
            <button key={t.key} type="button" className={tab === t.key ? 'on' : ''} aria-pressed={tab === t.key} onClick={() => setTab(t.key)}>
              {t.label} ({formatInt(counts[t.key])})</button>
          ))}
        </div>
        {!list.length ? (
          <EmptyState compact art={q || scope.active ? 'search' : 'check'}
            title={q ? `Không có sản phẩm khớp “${q}”` : scope.active ? 'Không có sản phẩm thuộc nhóm/danh mục đang lọc ở tab này' : EMPTY_TAB[tab]}
            action={q || scope.active ? <button type="button" className="btn btn-secondary" onClick={() => { scope.clear(); clearQ(); }}>Xóa bộ lọc</button> : undefined} />
        ) : (
          <>
            <ul className="ct-list">
              {paged.pageItems.map((r, i) => (
                <Fragment key={r.p.id}>
                  {tab === 'all' && i === firstLocked && (
                    <li className="ct-blocked-head">
                      Chưa đủ điều kiện ({formatInt(blocked.length)})<span className="muted small"> · cần xong các bước trước mới tạo được nội dung</span>
                    </li>
                  )}
                  <Row r={r} images={images} />
                </Fragment>
              ))}
            </ul>
            <Pagination page={paged.page} size={paged.size} total={paged.total} sizes={PAGE_SIZES} onPage={paged.setPage} onSize={paged.setSize} label="sản phẩm" />
          </>
        )}
      </section>
    </div>
  );
}
