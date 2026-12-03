// Chọn hình minh họa theo danh mục (hàm thuần, không JSX nên test được bằng node --test).
// Dùng cho ProductVisual (ảnh minh họa khi chưa có ảnh thật) và CategoryThumb (ô màu + icon của sản phẩm tự nhập).
// - 5 danh mục trang sức: vẽ SVG theo kiểu (ring, earring, necklace, bracelet, set).
// - 10 ngành của Kho (Contract V2.12, F.8): icon riêng + màu riêng, KHÔNG xét tên sản phẩm
//   (tránh "Key ring holder" thuộc Đồ gia đình bị vẽ thành nhẫn).
// - Danh mục lạ (sản phẩm người bán tự nhập): đoán theo từ khóa; không khớp → icon "tag" (hình mặc định).
import { INDUSTRIES } from '../api/categories.js';

/** Icon và sắc độ (hue, dùng cho --h của .pv) của 10 ngành, theo đúng tên F.8. */
export const INDUSTRY_ART = {
  'Đồ gia dụng nhà bếp': { icon: 'utensils', hue: 24 },
  'Đồ gia đình': { icon: 'sofa', hue: 36 },
  'Mỹ phẩm và chăm sóc da': { icon: 'droplet', hue: 330 },
  'Thời trang nam': { icon: 'shirt', hue: 215 },
  'Thời trang nữ': { icon: 'bag', hue: 300 },
  'Đồ chơi trẻ em': { icon: 'gamepad', hue: 48 },
  'Thể thao và dã ngoại': { icon: 'dumbbell', hue: 140 },
  'Điện tử nhỏ': { icon: 'phone', hue: 195 },
  'Văn phòng phẩm': { icon: 'pen', hue: 255 },
  'Thú cưng': { icon: 'paw', hue: 20 },
};

/** Sắc độ nền của 5 kiểu trang sức và hình mặc định. */
export const JEWELRY_HUES = { ring: 345, earring: 28, necklace: 205, bracelet: 155, set: 265, gem: 220 };
export const DEFAULT_ART = { type: 'icon', icon: 'tag', hue: 220 };

// Từ khóa cho danh mục tự nhập (không dấu, có khoảng trắng hai đầu để khớp đầu từ)
const RULES = [
  ['bag', ['tui', 'balo', 'vi da', 'cap ']],
  ['gamepad', ['do choi', 'mo hinh', 'game', 'lego', 'figure']],
  ['gem', ['nhan', 'trang suc', 'vong', 'day chuyen', 'bong tai', 'lac']],
  ['shirt', ['ao', 'quan', 'vay', 'dam', 'thoi trang', 'giay', 'dep', 'mu ']],
  ['phone', ['dien thoai', 'phu kien', 'tai nghe', 'sac', 'dien tu', 'cap sac', 'loa']],
  ['heart', ['my pham', 'lam dep', 'son', 'skincare', 'kem', 'nuoc hoa']],
  ['home', ['gia dung', 'nha', 'bep', 'noi', 'chao', 'binh', 'decor', 'noi that', 'den']],
];

const plain = (s) => (typeof s === 'string' ? s : '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
const padded = (s) => ` ${plain(s)} `;

/** Icon theo danh mục/tên: 10 ngành tra bảng trước, còn lại theo từ khóa, không khớp → 'tag'. */
export function iconFor(category, name) {
  if (INDUSTRY_ART[category]) return INDUSTRY_ART[category].icon;
  for (const text of [padded(category), padded(name)]) {
    const hit = RULES.find(([, words]) => words.some((w) => text.includes(` ${w.trim()}`)));
    if (hit) return hit[0];
  }
  return 'tag';
}

/** Kiểu hình trang sức theo danh mục/tên; không phải trang sức → 'gem'. */
export function jewelryKind(category, name) {
  const t = `${plain(category)} ${plain(name)}`;
  if (t.includes('bo trang suc') || /\bset\b/.test(t)) return 'set';
  if (t.includes('bong tai') || t.includes('earring')) return 'earring';
  if (t.includes('day chuyen') || t.includes('necklace') || t.includes('pendant')) return 'necklace';
  if (t.includes('vong') || t.includes('bracelet') || t.includes('bangle')) return 'bracelet';
  if (t.includes('nhan') || t.includes('ring')) return 'ring';
  return 'gem';
}

/**
 * Hình minh họa cho một sản phẩm/danh mục:
 * { type: 'jewelry', kind, hue } — vẽ SVG trang sức; { type: 'icon', icon, hue } — icon trên nền màu.
 * Không có danh mục lẫn tên → viên đá mặc định (type 'jewelry', kind 'gem'), như trước V2.12.
 */
export function visualOf(category, name) {
  const art = INDUSTRY_ART[category];
  if (art) return { type: 'icon', icon: art.icon, hue: art.hue };
  const kind = jewelryKind(category, name);
  if (kind !== 'gem') return { type: 'jewelry', kind, hue: JEWELRY_HUES[kind] };
  if (!plain(category).trim() && !plain(name).trim()) return { type: 'jewelry', kind: 'gem', hue: JEWELRY_HUES.gem };
  return { ...DEFAULT_ART, icon: iconFor(category, name) };
}

/** Mọi ngành trong INDUSTRIES đều có hình (kiểm tra khi thêm ngành mới). */
export const industriesWithoutArt = () => INDUSTRIES.filter((c) => !INDUSTRY_ART[c]);
