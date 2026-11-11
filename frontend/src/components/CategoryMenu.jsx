import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import { usePopover } from '../hooks/usePopover';
import { useAsync } from '../hooks/useAsync';
import { catalogApi, CATALOG_CATEGORIES } from '../api/catalog';

/**
 * Menu "Danh mục" kiểu sàn bán sỉ: 14 ngành hàng lớn ở cột trái, rê chuột/bấm vào ngành thì cột phải hiện
 * danh mục con. Kho hiện chỉ có trang sức (F.8) nên chỉ "Trang sức & Đồng hồ" có 5 danh mục con dẫn tới
 * /catalog?category=…; các ngành khác để trống (chưa có sản phẩm). Thêm ngành mới chỉ cần sửa mảng GROUPS.
 * Số lượng mỗi danh mục đếm từ #49, chỉ gọi khi mở menu.
 * Mở bằng rê chuột (như sàn sỉ), rời chuột khỏi cả nút lẫn khung thì đóng sau 100 ms (đủ để kéo chuột
 * qua khe giữa nút và khung; khe này được lớp bọc trong suốt .cat-menu-hold phủ kín). Bấm nút cũng mở (màn cảm ứng, bàn phím); bấm ra ngoài hoặc Esc thì đóng.
 * Không dùng bấm để đóng: rê chuột đã mở sẵn, bấm thêm sẽ vô tình đóng lại.
 */
const CLOSE_DELAY_MS = 100;
const JEWELRY = 'Trang sức & Đồng hồ';
const GROUPS = [
  { name: 'Quần áo nữ', icon: 'shirt', h: 330 },
  { name: 'Đồ dùng cho thú cưng', icon: 'paw', h: 30 },
  { name: 'Nhà cửa, sân vườn & nội thất', icon: 'sofa', h: 140 },
  { name: 'Sức khỏe, sắc đẹp & tóc', icon: 'heart', h: 350 },
  { name: JEWELRY, icon: 'gem', h: 45, sub: CATALOG_CATEGORIES },
  { name: 'Quần áo nam', icon: 'shirt', h: 215 },
  { name: 'Túi xách & giày dép', icon: 'bag', h: 20 },
  { name: 'Đồ chơi, trẻ em & em bé', icon: 'gamepad', h: 270 },
  { name: 'Thể thao & hoạt động ngoài trời', icon: 'activity', h: 160 },
  { name: 'Điện tử tiêu dùng', icon: 'camera', h: 200 },
  { name: 'Cải thiện nhà cửa', icon: 'wrench', h: 100 },
  { name: 'Ô tô & xe máy', icon: 'car', h: 0 },
  { name: 'Điện thoại & phụ kiện', icon: 'phone', h: 230 },
  { name: 'Máy tính & văn phòng', icon: 'laptop', h: 250 },
];

export default function CategoryMenu() {
  const { open, setOpen, ref } = usePopover();
  const [active, setActive] = useState(JEWELRY);
  const timer = useRef(null);
  const group = GROUPS.find((g) => g.name === active) || GROUPS[0];

  const cancelClose = () => { clearTimeout(timer.current); };
  const enter = () => { cancelClose(); setOpen(true); };
  const leave = () => { cancelClose(); timer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS); };
  useEffect(() => cancelClose, []);

  return (
    <div className="pop-wrap" ref={ref} onMouseEnter={enter} onMouseLeave={leave}>
      <button type="button" className="cat-menu-btn" aria-expanded={open} aria-haspopup="true" onClick={enter}>
        <Icon name="menu" size={18} /><span>Danh mục</span><Icon name="chevronDown" size={14} />
      </button>
      {open && <CategoryPanel group={group} setActive={setActive} />}
    </div>
  );
}

/** Tách component riêng để chỉ gọi #49 khi menu đã mở (mỗi lần mở gọi lại để số lượng luôn mới). */
function CategoryPanel({ group, setActive }) {
  const { data } = useAsync(() => catalogApi.list({}), []);
  const count = (c) => (data ? data.items.filter((i) => i.category === c).length : null);
  return (
    // Lớp bọc trong suốt bắt đầu ngay sát đáy nút (top: 100%) và đệm 8px phía trên khung:
    // khe hở thuộc về lớp bọc nên chuột đi qua vẫn đang "ở trong" menu, không kích hoạt đóng.
    <div className="cat-menu-hold">
    <div className="pop cat-menu" role="menu" aria-label="Danh mục sản phẩm">
      <ul className="cat-menu-list">
        {GROUPS.map((g) => (
          <li key={g.name}>
            <button type="button" role="menuitem" className={`cat-menu-item ${g.name === group.name ? 'on' : ''}`}
              onMouseEnter={() => setActive(g.name)} onFocus={() => setActive(g.name)} onClick={() => setActive(g.name)}>
              <span className="cat-menu-icon" style={{ '--h': g.h }}><Icon name={g.icon} size={16} /></span>
              <span className="grow">{g.name}</span>
              <Icon name="chevronRight" size={14} />
            </button>
          </li>
        ))}
      </ul>
      <div className="cat-menu-sub">
        <p className="strong">{group.name}</p>
        {group.sub ? (
          <>
            <Link to="/catalog" className="cat-sub-all">Xem tất cả {data ? `(${data.catalogSize})` : ''}</Link>
            <ul>
              {group.sub.map((c) => (
                <li key={c}><Link to={`/catalog?category=${encodeURIComponent(c)}`} className="cat-sub-link">
                  <span>{c}</span><span className="muted small">{count(c) ?? ''}</span></Link></li>
              ))}
            </ul>
          </>
        ) : <p className="muted small">Chưa có sản phẩm trong ngành hàng này.</p>}
      </div>
    </div>
    </div>
  );
}
