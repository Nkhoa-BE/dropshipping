import { Link } from 'react-router-dom';
import Icon from './Icon';
import { usePopover } from '../hooks/usePopover';
import { useAsync } from '../hooks/useAsync';
import { catalogApi, CATEGORY_GROUPS, countByCategory } from '../api/catalog';

/**
 * Menu "Danh mục": 15 danh mục của kho (F.8, V2.12) chia 2 nhóm "Trang sức" và "Ngành hàng khác",
 * mỗi dòng dẫn tới /catalog?category=… kèm số lượng đếm từ #49 (chỉ gọi khi mở menu); menu cuộn dọc khi màn hình thấp.
 * Mở bằng bấm hoặc bàn phím (không dùng rê chuột: dễ mở nhầm trên màn cảm ứng và bàn rê); bấm ra ngoài, Esc
 * hoặc chuyển trang thì đóng. Khi kho có thêm ngành hàng mới, thêm tên vào api/categories.js là xuất hiện ở đây.
 */
export default function CategoryMenu() {
  const { open, toggle, ref } = usePopover();
  return (
    <div className="pop-wrap" ref={ref}>
      <button type="button" className="cat-menu-btn" aria-expanded={open} aria-controls="cat-drop" onClick={toggle}>
        <Icon name="menu" size={18} /><span>Danh mục</span><Icon name="chevronDown" size={14} />
      </button>
      {open && <CategoryPanel />}
    </div>
  );
}

/** Tách component riêng để chỉ gọi #49 khi menu đã mở (mỗi lần mở gọi lại để số lượng luôn mới). */
function CategoryPanel() {
  const { data } = useAsync(() => catalogApi.list({}), []);
  const counts = data ? countByCategory(data.items) : null;
  const count = (c) => (counts ? counts[c] || 0 : null);
  return (
    <nav className="pop cat-drop" id="cat-drop" aria-label="Danh mục sản phẩm">
      <Link to="/catalog" className="cat-sub-link cat-sub-all"><span>Tất cả sản phẩm</span><span className="muted small">{data?.catalogSize ?? ''}</span></Link>
      {CATEGORY_GROUPS.map((g) => (
        <div key={g.key} className="cat-drop-group">
          <p className="cat-drop-title" id={`cat-drop-${g.key}`}>{g.label}</p>
          <ul aria-labelledby={`cat-drop-${g.key}`}>
            {g.items.map((c) => (
              <li key={c}><Link to={`/catalog?category=${encodeURIComponent(c)}`} className="cat-sub-link">
                <span>{c}</span><span className="muted small">{count(c) ?? ''}</span></Link></li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
