import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import StatCard from '../../components/StatCard';
import ErrorState from '../../components/ErrorState';
import Icon from '../../components/Icon';
import { SkeletonList, SkeletonStats } from '../../components/Skeleton';
import { formatInt } from '../../utils/format';
import { STEP_DONE, flowState } from '../../utils/productSteps';
import { BlockTitle, NeedStep, NoProducts, ProductMini, ToolHeader, matchName, useToolProducts } from './shared';

/**
 * Nội dung AI — "Sản phẩm nào đã có nội dung sẵn sàng đăng bán?". Chỉ dùng #4: nhóm theo điều kiện bước dùng chung
 * (Nội dung = có bản chưa lưu trữ; Sẵn sàng = có readyContentId). Kanban 3 cột; màn hẹp chuyển thành 3 nút chọn cột.
 */
const COLS = [
  { key: 'none', title: 'Chưa có nội dung', tone: 'gray', hint: 'Tạo bản nháp đầu tiên bằng AI' },
  { key: 'draft', title: 'Bản nháp', tone: 'amber', hint: 'Chỉnh sửa, kiểm tra tuân thủ rồi đánh dấu Sẵn sàng' },
  { key: 'ready', title: 'Sẵn sàng đăng', tone: 'green', hint: 'Đã có bản dùng để đăng' },
];
const PAGE = 8;
const AI_MAKES = [
  { icon: 'pen', title: 'Tiêu đề', text: 'Ngắn gọn, có từ khóa chính để khách tìm thấy trên sàn.' },
  { icon: 'list', title: 'Mô tả', text: 'Công dụng, chất liệu, kích thước… dựa trên thông tin sản phẩm bạn nhập.' },
  { icon: 'search', title: 'Từ khóa', text: 'Cụm từ khách hay gõ khi tìm, dùng cho ô tìm kiếm của sàn.' },
  { icon: 'tag', title: 'Hashtag', text: 'Thẻ # để tin đăng xuất hiện trong các chủ đề liên quan.' },
];

function KanbanCard({ p, col, images }) {
  const step = col === 'none' ? flowState(p).steps.find((s) => s.key === 'content') : null;
  const locked = step && !step.unlocked;
  const action = col === 'none' ? ['Tạo nội dung', `/products/${p.id}/content`, 'btn-primary']
    : col === 'draft' ? ['Hoàn thiện', `/products/${p.id}/content`, 'btn-secondary']
      : ['Xem bản sẵn sàng', `/products/${p.id}/content?content=${p.readyContentId}`, 'btn-secondary'];
  return (
    <li className={`kb-card ${locked ? 'is-locked' : ''}`}>
      <ProductMini p={p} images={images} size={40} />
      {locked ? <NeedStep productId={p.id} step={step} />
        : <Link className={`btn btn-sm ${action[2]}`} to={action[1]} aria-label={`${action[0]}: ${p.name}`}>{action[0]}</Link>}
    </li>
  );
}

export default function ContentToolPage() {
  const { products, images } = useToolProducts();
  const [q, setQ] = useState('');
  const [active, setActive] = useState('none'); // cột đang xem trên màn hẹp
  const [shown, setShown] = useState({ none: PAGE, draft: PAGE, ready: PAGE });

  const groups = useMemo(() => {
    const g = { none: [], draft: [], ready: [] };
    (products.data || []).forEach((p) => {
      const key = STEP_DONE.compliance(p) ? 'ready' : STEP_DONE.content(p) ? 'draft' : 'none';
      g[key].push(p);
    });
    // Cột đầu: sản phẩm làm được ngay lên trước, chưa đủ điều kiện (làm mờ) xuống cuối
    g.none.sort((a, b) => Number(!flowState(a).steps[2].unlocked) - Number(!flowState(b).steps[2].unlocked));
    return g;
  }, [products.data]);

  const header = <ToolHeader icon="pen" title="Nội dung AI" question="Sản phẩm nào đã có nội dung sẵn sàng đăng bán?"
    description="AI viết tiêu đề, mô tả, từ khóa, hashtag; bạn chỉnh sửa và đánh dấu Sẵn sàng khi hài lòng." q={q} onQ={setQ} />;
  if (products.loading && !products.data) return <div className="page tool-content">{header}<SkeletonStats /><SkeletonList rows={4} /></div>;
  if (products.error) return <div className="page tool-content">{header}<ErrorState error={products.error} onRetry={products.reload} /></div>;
  if (!products.data.length) return <div className="page tool-content">{header}<NoProducts /></div>;

  const total = products.data.length;
  const n = { none: groups.none.length, draft: groups.draft.length, ready: groups.ready.length };
  const readyPct = Math.round((n.ready * 100) / total);

  return (
    <div className="page tool-content">
      {header}
      <section className="tool-kpis" aria-label="Chỉ số nội dung">
        <StatCard label="Chưa có nội dung" icon="list" iconTone="slate" value={formatInt(n.none)} sub="Chưa có bản nội dung đang dùng" />
        <StatCard label="Đang ở bản nháp" icon="pen" iconTone="amber" value={formatInt(n.draft)} sub="Có nội dung, chưa có bản sẵn sàng" />
        <StatCard label="Đã sẵn sàng" icon="check" iconTone="green" value={formatInt(n.ready)} tone="green" sub="Có bản dùng để đăng" />
        <StatCard label="Tỷ lệ sẵn sàng" icon="percent" iconTone="purple" value={`${readyPct}%`} sub={`${formatInt(n.ready)}/${formatInt(total)} sản phẩm`} />
      </section>

      <section className="card" aria-labelledby="progress">
        <BlockTitle id="progress">Tiến độ nội dung</BlockTitle>
        <div className="stack-bar" role="img" aria-label={`Chưa có nội dung ${n.none}, bản nháp ${n.draft}, sẵn sàng ${n.ready} trên ${total} sản phẩm`}>
          {COLS.map((c) => n[c.key] > 0 && <span key={c.key} className={`sb-${c.tone}`} style={{ width: `${(n[c.key] * 100) / total}%` }} />)}
        </div>
        <ul className="stack-legend" aria-hidden="true">
          {COLS.map((c) => <li key={c.key}><i className={`sb-${c.tone}`} />{c.title}: <strong>{formatInt(n[c.key])}</strong></li>)}
        </ul>
      </section>

      <section aria-labelledby="board">
        <BlockTitle id="board" extra={<span className="muted small">Từ trái sang phải theo đúng quy trình</span>}>Bảng nội dung</BlockTitle>
        <div className="seg kb-switch" role="group" aria-label="Chọn cột">
          {COLS.map((c) => (
            <button key={c.key} type="button" className={active === c.key ? 'on' : ''} aria-pressed={active === c.key}
              aria-controls={`kb-${c.key}`} onClick={() => setActive(c.key)}>{c.title} ({n[c.key]})</button>
          ))}
        </div>
        <div className="kb">
          {COLS.map((c, i) => {
            const items = groups[c.key].filter((p) => matchName(p, q));
            return (
              <section key={c.key} id={`kb-${c.key}`} className={`kb-col kb-${c.tone} ${active === c.key ? 'is-active' : ''}`} aria-labelledby={`kb-h-${c.key}`}>
                <header className="kb-head">
                  <h3 id={`kb-h-${c.key}`}><span className="kb-no" aria-hidden="true">{i + 1}</span>{c.title}<span className="kb-count">{items.length}</span></h3>
                  <p className="muted small">{c.hint}</p>
                </header>
                {!items.length ? <p className="muted small kb-empty">{q ? 'Không có sản phẩm khớp bộ lọc.' : 'Không có sản phẩm.'}</p> : (
                  <ul className="kb-list">
                    {items.slice(0, shown[c.key]).map((p) => <KanbanCard key={p.id} p={p} col={c.key} images={images} />)}
                  </ul>
                )}
                {items.length > shown[c.key] && (
                  <button type="button" className="link-btn kb-more" onClick={() => setShown((s) => ({ ...s, [c.key]: s[c.key] + PAGE }))}>
                    Xem thêm {items.length - shown[c.key]} sản phẩm
                  </button>
                )}
              </section>
            );
          })}
        </div>
      </section>

      <section className="card" aria-labelledby="makes">
        <BlockTitle id="makes">AI tạo ra những gì</BlockTitle>
        <ul className="ai-makes">
          {AI_MAKES.map((m) => (
            <li key={m.title}><span className="tool-tile tool-tile-sm" aria-hidden="true"><Icon name={m.icon} size={16} /></span>
              <span><strong>{m.title}</strong><span className="muted small">{m.text}</span></span></li>
          ))}
        </ul>
        <p className="muted small">Mỗi lần tạo là một phiên bản mới, bản cũ vẫn được giữ. Bạn chỉnh sửa được mọi phần trước khi đánh dấu Sẵn sàng.</p>
      </section>
    </div>
  );
}
