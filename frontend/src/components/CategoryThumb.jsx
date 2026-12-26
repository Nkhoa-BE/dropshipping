import Icon from './Icon';
import { iconFor } from '../utils/categoryArt';

// iconFor: 10 ngành của Kho (V2.12) tra bảng trước, còn lại đoán theo từ khóa (utils/categoryArt.js).

// Chưa có ảnh sản phẩm (chọn A: để hướng phát triển) → ô màu + biểu tượng theo danh mục.
const COLORS = [
  ['#FFEDD5', '#C2410C'], ['#DBEAFE', '#1D4ED8'], ['#DCFCE7', '#15803D'], ['#FCE7F3', '#BE185D'],
  ['#EDE9FE', '#6D28D9'], ['#FEF3C7', '#B45309'], ['#CFFAFE', '#0E7490'], ['#E5E7EB', '#374151'],
];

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
