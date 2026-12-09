import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Badge from '../../components/Badge';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import Icon from '../../components/Icon';
import QueryChip from '../../components/QueryChip';
import { SkeletonList } from '../../components/Skeleton';
import { formatInt } from '../../utils/format';
import { CONTENT_TABS, STAGE, contentAction, contentRows, tabRows } from '../../utils/contentGroups';
import { BlockTitle, NeedStep, NoProducts, ProductMini, ToolHeader, matchName, useToolParams, useToolProducts } from './shared';

/**
 * Nội dung AI — "Sản phẩm nào đã có nội dung sẵn sàng đăng bán?". Chỉ dùng #4 (utils/contentGroups.js).
 * Bố cục: khối Tiến độ nội dung (số + tỷ lệ + thanh) → tab Tất cả / Chưa có nội dung / Bản nháp / Sẵn sàng đăng
 * → danh sách dạng hàng (ảnh, tên, danh mục, trạng thái, 1 nút theo trạng thái); sản phẩm chưa đủ điều kiện
 * tách thành nhóm cuối tab với nút mở bước còn thiếu. Tìm theo tên bằng ô tìm ở thanh trên (?q=), tab trên URL (?tab=).
 */
const PAGE = 10;
const TAB_KEYS = CONTENT_TABS.map((t) => t.key);
const AI_MAKES = [
  { icon: 'pen', title: 'Tiêu đề', text: 'Ngắn gọn, có từ khóa chính để khách tìm thấy trên sàn.' },
  { icon: 'list', title: 'Mô tả', text: 'Công dụng, chất liệu, kích thước… dựa trên thông tin sản phẩm bạn nhập.' },
  { icon: 'search', title: 'Từ khóa', text: 'Cụm từ khách hay gõ khi tìm, dùng cho ô tìm kiếm của sàn.' },
  { icon: 'tag', title: 'Hashtag', text: 'Thẻ # để tin đăng xuất hiện trong các chủ đề liên quan.' },
];
const EMPTY_TAB = {
  all: 'Không có sản phẩm.',
  none: 'Mọi sản phẩm đều đã có nội dung.',
  draft: 'Không có sản phẩm nào đang ở bản nháp.',
  ready: 'Chưa có sản phẩm nào có bản Sẵn sàng đăng. Hoàn thiện bản nháp, kiểm tra tuân thủ rồi đánh dấu Sẵn sàng ở Bước 4.',
};

function Row({ r, images }) {
  const { p, stage } = r;
  if (r.locked) {
    return (
      <li className="ct-row is-locked">
        <ProductMini p={p} images={images} size={40} />
        <NeedStep productId={p.id} step={r.step} />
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
  const [shown, setShown] = useState({ active: PAGE, blocked: PAGE });
  useEffect(() => { setShown({ active: PAGE, blocked: PAGE }); }, [tab, q]);

  const { rows, counts } = useMemo(() => contentRows(products.data || []), [products.data]);

  const header = <ToolHeader icon="pen" title="Nội dung AI" question="Sản phẩm nào đã có nội dung sẵn sàng đăng bán?"
    description="AI viết tiêu đề, mô tả, từ khóa, hashtag; bạn chỉnh sửa và đánh dấu Sẵn sàng khi hài lòng." />;
  if (products.loading && !products.data) return <div className="page tool-content">{header}<SkeletonList rows={5} /></div>;
  if (products.error) return <div className="page tool-content">{header}<ErrorState error={products.error} onRetry={products.reload} /></div>;
  if (!products.data.length) return <div className="page tool-content">{header}<NoProducts /></div>;

  const total = counts.all;
  const { active, blocked } = tabRows(rows, tab, (p) => matchName(p, q));
  const stages = CONTENT_TABS.filter((t) => t.key !== 'all');

  return (
    <div className="page tool-content">
      {header}

      <section className="card ct-progress" aria-labelledby="progress">
        <div className="ct-progress-head">
          <h2 id="progress" className="card-title">Tiến độ nội dung</h2>
          <p className="ct-progress-num"><strong>{formatInt(counts.ready)}/{formatInt(total)}</strong> sản phẩm Sẵn sàng đăng
            <span className="muted"> ({Math.round((counts.ready * 100) / total)}%)</span></p>
        </div>
        <div className="stack-bar" role="img" aria-label={stages.map((t) => `${t.label} ${counts[t.key]}`).join(', ') + ` trên ${total} sản phẩm`}>
          {stages.map((t) => counts[t.key] > 0 && <span key={t.key} className={`sb-${t.tone}`} style={{ width: `${(counts[t.key] * 100) / total}%` }} />)}
        </div>
        <ul className="stack-legend" aria-hidden="true">
          {stages.map((t) => <li key={t.key}><i className={`sb-${t.tone}`} />{t.label}: <strong>{formatInt(counts[t.key])}</strong></li>)}
        </ul>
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

      <section className="card tool-table" aria-labelledby="board">
        <BlockTitle id="board" extra={<QueryChip q={q} onClear={clearQ} />}>Danh sách sản phẩm</BlockTitle>
        <div className="seg tool-tabs" role="group" aria-label="Lọc theo trạng thái nội dung">
          {CONTENT_TABS.map((t) => (
            <button key={t.key} type="button" className={tab === t.key ? 'on' : ''} aria-pressed={tab === t.key} onClick={() => setTab(t.key)}>
              {t.label} ({formatInt(counts[t.key])})</button>
          ))}
        </div>
        {!active.length && !blocked.length ? (
          <EmptyState compact art={q ? 'search' : 'check'} title={q ? `Không có sản phẩm khớp “${q}”` : EMPTY_TAB[tab]}
            action={q ? <button type="button" className="btn btn-secondary" onClick={clearQ}>Xóa tìm kiếm</button> : undefined} />
        ) : (
          <>
            {active.length > 0 && (
              <ul className="ct-list">{active.slice(0, shown.active).map((r) => <Row key={r.p.id} r={r} images={images} />)}</ul>
            )}
            {active.length > shown.active && (
              <button type="button" className="link-btn ct-more" onClick={() => setShown((s) => ({ ...s, active: s.active + PAGE }))}>
                Xem thêm {formatInt(active.length - shown.active)} sản phẩm</button>
            )}
            {blocked.length > 0 && (
              <section className="ct-blocked" aria-labelledby="ct-blocked">
                <h3 id="ct-blocked" className="ct-blocked-title">Chưa đủ điều kiện ({formatInt(blocked.length)})
                  <span className="muted small"> · cần xong các bước trước mới tạo được nội dung</span></h3>
                <ul className="ct-list">{blocked.slice(0, shown.blocked).map((r) => <Row key={r.p.id} r={r} images={images} />)}</ul>
                {blocked.length > shown.blocked && (
                  <button type="button" className="link-btn ct-more" onClick={() => setShown((s) => ({ ...s, blocked: s.blocked + PAGE }))}>
                    Xem thêm {formatInt(blocked.length - shown.blocked)} sản phẩm</button>
                )}
              </section>
            )}
          </>
        )}
      </section>
    </div>
  );
}
