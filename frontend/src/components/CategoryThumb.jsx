import Icon from './Icon';

// Chưa có ảnh sản phẩm (chọn A: để hướng phát triển) → ô màu + biểu tượng theo danh mục.
const RULES = [
  ['bag', ['tui', 'balo', 'vi da', 'cap ']],
  ['gamepad', ['do choi', 'mo hinh', 'game', 'lego', 'figure']],
  ['gem', ['nhan', 'trang suc', 'vong', 'day chuyen', 'bong tai', 'lac']],
  ['shirt', ['ao', 'quan', 'vay', 'dam', 'thoi trang', 'giay', 'dep', 'mu ']],
  ['phone', ['dien thoai', 'phu kien', 'tai nghe', 'sac', 'dien tu', 'cap sac', 'loa']],
  ['heart', ['my pham', 'lam dep', 'son', 'skincare', 'kem', 'nuoc hoa']],
  ['home', ['gia dung', 'nha', 'bep', 'noi', 'chao', 'binh', 'decor', 'noi that', 'den']],
];
const COLORS = [
  ['#FFEDD5', '#C2410C'], ['#DBEAFE', '#1D4ED8'], ['#DCFCE7', '#15803D'], ['#FCE7F3', '#BE185D'],
  ['#EDE9FE', '#6D28D9'], ['#FEF3C7', '#B45309'], ['#CFFAFE', '#0E7490'], ['#E5E7EB', '#374151'],
];

const plain = (s) => ` ${(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')} `;

export function iconFor(category, name) {
  for (const text of [plain(category), plain(name)]) {
    const hit = RULES.find(([, words]) => words.some((w) => text.includes(` ${w.trim()}`)));
    if (hit) return hit[0];
  }
  return 'tag';
}

/** Màu cố định theo tên danh mục (cùng danh mục luôn cùng màu); chưa phân loại → xám. */
function colorFor(category) {
  if (!category) return COLORS[COLORS.length - 1];
  let h = 0;
  for (const ch of category.toLowerCase()) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return COLORS[h % (COLORS.length - 1)];
}

export default function CategoryThumb({ category, name, size = 44 }) {
  const [bg, fg] = colorFor(category);
  return (
    <span className="cat-thumb" style={{ width: size, height: size, background: bg, color: fg }} aria-hidden="true">
      <Icon name={iconFor(category, name)} size={Math.round(size * 0.48)} />
    </span>
  );
}
