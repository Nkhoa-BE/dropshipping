import { useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import ProductThumb from './ProductThumb';
import { sourceApi } from '../api/productSources';
import { useAsync } from '../hooks/useAsync';
import { formatInt, formatScore } from '../utils/format';
import { GROUP_ORDER, LOW_MARGIN_THRESHOLD, MIN_ANALYZED, advise, planActions } from '../utils/advisor';

/**
 * "Cố vấn tài chính" (Trang chủ người bán): mỗi sản phẩm một nhóm khuyến nghị và một hành động cụ thể có con số,
 * kèm nút đi thẳng tới đúng bước. Quy tắc và công thức ở utils/advisor.js.
 * Dữ liệu: #35 theo khoảng ngày đang chọn (perfItems) + #4 (products: điểm, giá, giá vốn, trạng thái nội dung) — trang đã tải sẵn;
 * #13 (giá các nguồn) chỉ gọi cho sản phẩm nhóm Đàm phán có từ 2 nguồn trở lên (1 nguồn thì không có nguồn nào rẻ hơn).
 * Khác khối "Cảnh báo hiệu quả kinh doanh" (#36, cho biết điều gì đang sai): khối này nói nên làm gì.
 * Ô nhóm gọn (biểu tượng, số lượng, tên nhóm); câu khuyến nghị của nhóm hiện trong danh sách khi mở ô.
 */
const GROUPS = {
  cut: { title: 'Cắt lỗ sớm', icon: 'alert', tone: 'red', advice: 'Đang lỗ trong kỳ: sửa giá hoặc tính số đơn cần bán để hòa vốn.' },
  negotiate: { title: 'Đàm phán lại nguồn hàng', icon: 'truck', tone: 'amber',
    advice: `Biên dưới ${LOW_MARGIN_THRESHOLD}%: giảm giá vốn hoặc chuyển sang nguồn rẻ hơn.` },
  content: { title: 'Tối ưu nội dung', icon: 'pen', tone: 'purple', advice: 'Điểm AI cao nhưng chưa bán được: hoàn thiện nội dung đăng bán.' },
  push: { title: 'Đẩy mạnh', icon: 'trendUp', tone: 'green', advice: 'Điểm AI cao và đang lãi tốt: ưu tiên nhập hàng, đăng bán thêm.' },
  none: { title: 'Chưa đủ cơ sở', icon: 'help', tone: 'slate' },
};
const LIMIT = 6;
const hrefOf = (id, button) => `/products/${id}${button.tab ? `/${button.tab}` : ''}${button.edit ? '?edit=1' : ''}`;

export default function FinanceAdvisor({ perfItems, products, images }) {
  const uid = useId();
  const base = useMemo(() => advise(perfItems, products), [perfItems, products]);
  const byId = useMemo(() => Object.fromEntries((products || []).map((p) => [p.id, p])), [products]);

  // #13 chỉ cho nhóm Đàm phán có ≥ 2 nguồn; lỗi một sản phẩm thì bỏ qua sản phẩm đó (ẩn dòng "nguồn rẻ nhất")
  const needSources = base.groups.negotiate.map((x) => x.productId).filter((id) => (byId[id]?.sourceCount || 0) >= 2);
  const sources = useAsync(async () => {
    const res = await Promise.all(needSources.map((id) => sourceApi.list(id).catch(() => null)));
    return Object.fromEntries(needSources.map((id, i) => [id, res[i] || undefined]));
  }, [needSources.join(',')]);
  const result = useMemo(() => planActions(base, products, sources.data || {}), [base, products, sources.data]);

  const firstWithItems = GROUP_ORDER.find((k) => result.groups[k].length) || null;
  const [open, setOpen] = useState(firstWithItems);
  const [all, setAll] = useState(false);
  // Đổi khoảng ngày: nhóm đang mở không còn sản phẩm thì chuyển sang nhóm đầu tiên có sản phẩm
  useEffect(() => {
    setOpen((cur) => (cur && base.groups[cur].length ? cur : firstWithItems));
    setAll(false);
  }, [base, firstWithItems]);

  const toggle = (k) => { setOpen((cur) => (cur === k ? null : k)); setAll(false); };
  const list = open ? result.groups[open] : [];
  const shown = all ? list : list.slice(0, LIMIT);
  const meta = open ? GROUPS[open] : null;
  const noneCount = result.groups.none.length;

  return (
    <section id="advisor" className="card adv" aria-labelledby={`${uid}-t`}>
      <div className="block-head">
        <h2 id={`${uid}-t`}>Cố vấn tài chính</h2>
        <p className="muted">Việc nên làm với từng sản phẩm, dựa trên điểm AI và lãi lỗ trong khoảng ngày đã chọn</p>
      </div>

      <div className="adv-groups">
        {GROUP_ORDER.map((k) => {
          const g = GROUPS[k];
          const n = result.groups[k].length;
          return (
            <button key={k} type="button" className={`adv-tile adv-${g.tone} ${open === k ? 'on' : ''}`} disabled={!n}
              aria-expanded={open === k} aria-controls={`${uid}-list`} onClick={() => toggle(k)}>
              <span className={`step-ico tint-${g.tone}`} aria-hidden="true"><Icon name={g.icon} size={18} /></span>
              <span className="adv-count">{formatInt(n)}<span className="sr-only"> sản phẩm</span></span>
              <span className="adv-title">{g.title}</span>
            </button>
          );
        })}
      </div>

      {noneCount > 0 && (
        <button type="button" className="link-btn adv-none" aria-expanded={open === 'none'} aria-controls={`${uid}-list`} onClick={() => toggle('none')}>
          <Icon name="help" size={16} />{formatInt(noneCount)} sản phẩm chưa đủ cơ sở để gợi ý · {open === 'none' ? 'Ẩn lý do' : 'Xem lý do'}
        </button>
      )}

      <div id={`${uid}-list`} className="adv-panel" aria-live="polite">
        {meta && (
          <>
            <h3 className="adv-panel-title">{meta.title} · {formatInt(list.length)} sản phẩm</h3>
            {meta.advice && <p className="adv-advice">{meta.advice}</p>}
            <ul className="alert-rows">
              {shown.map((x) => {
                const p = byId[x.productId] || { name: x.name };
                const { lines, button } = x.action;
                return (
                  <li key={x.productId} className={`alert-row adv-row adv-${meta.tone}-edge`}>
                    <ProductThumb product={p} images={images} size={40} />
                    <span className="alert-body">
                      <Link to={`/products/${x.productId}`} className="adv-name clamp-2" title={x.name}>{x.name}</Link>
                      <span className="adv-reason">{x.reason}</span>
                      {lines.map((l) => <span key={l} className="adv-do">{l}</span>)}
                    </span>
                    <Link to={hrefOf(x.productId, button)} className="btn btn-secondary btn-sm adv-btn"
                      aria-label={`${button.label}: ${x.name}`}>{button.label}<Icon name="arrowRight" size={14} /></Link>
                  </li>
                );
              })}
            </ul>
            {list.length > LIMIT && (
              <button type="button" className="link-btn alert-more" aria-expanded={all} onClick={() => setAll(!all)}>
                {all ? 'Thu gọn' : `Xem thêm ${list.length - LIMIT} sản phẩm`}
              </button>
            )}
          </>
        )}
        {!meta && !firstWithItems && !noneCount && <p className="muted small">Chưa có sản phẩm để gợi ý.</p>}
      </div>

      <p className="muted small home-note">
        Gợi ý dựa trên điểm AI và số liệu trong khoảng ngày đã chọn; quyết định vẫn là của bạn.
        {result.median != null
          ? ` Điểm cao/thấp so với trung vị điểm AI của bạn: ${formatScore(result.median)} (${formatInt(result.analyzedCount)} sản phẩm đã phân tích).`
          : ` Cần ít nhất ${MIN_ANALYZED} sản phẩm đã phân tích AI để so điểm cao/thấp.`}
        {' '}Giá bán, giá vốn mỗi đơn lấy từ thông tin sản phẩm hiện tại.
      </p>
    </section>
  );
}
