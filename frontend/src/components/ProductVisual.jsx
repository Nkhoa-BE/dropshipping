import { useState } from 'react';
import Icon from './Icon';
import { iconFor } from './CategoryThumb';

/**
 * Ảnh sản phẩm kho. Có imageUrl (khi dữ liệu kho có ảnh CJ) thì hiện ảnh thật; ảnh lỗi hoặc chưa có
 * thì hiện ảnh minh họa vẽ bằng SVG theo danh mục (nhẫn, bông tai, dây chuyền, vòng tay, bộ trang sức),
 * có nhãn "Ảnh minh họa" để không ai hiểu nhầm là ảnh thật của sản phẩm.
 * Màu đá quý đổi theo seed (id) để các sản phẩm cùng danh mục không giống hệt nhau.
 */
const GEMS = ['#E11D48', '#2563EB', '#059669', '#7C3AED', '#0891B2', '#DB2777', '#D97706'];
const HUES = { ring: 345, earring: 28, necklace: 205, bracelet: 155, set: 265, gem: 220 };

const plain = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

function kindOf(category, name) {
  const t = `${plain(category)} ${plain(name)}`;
  if (t.includes('bo trang suc') || /\bset\b/.test(t)) return 'set';
  if (t.includes('bong tai') || t.includes('earring')) return 'earring';
  if (t.includes('day chuyen') || t.includes('necklace') || t.includes('pendant')) return 'necklace';
  if (t.includes('vong') || t.includes('bracelet') || t.includes('bangle')) return 'bracelet';
  if (t.includes('nhan') || t.includes('ring')) return 'ring';
  return 'gem';
}

function Gem({ x, y, r, color }) {
  return (
    <g>
      <polygon points={`${x - r},${y - r * 0.35} ${x - r * 0.5},${y - r} ${x + r * 0.5},${y - r} ${x + r},${y - r * 0.35} ${x},${y + r}`} fill={color} />
      <polyline points={`${x - r},${y - r * 0.35} ${x + r},${y - r * 0.35}`} stroke="#fff" strokeOpacity=".55" strokeWidth="1.2" fill="none" />
      <polyline points={`${x - r * 0.5},${y - r} ${x - r * 0.2},${y - r * 0.35} ${x},${y + r} ${x + r * 0.2},${y - r * 0.35} ${x + r * 0.5},${y - r}`} stroke="#fff" strokeOpacity=".45" strokeWidth="1" fill="none" />
    </g>
  );
}

function Drawing({ kind, gem }) {
  const metal = { stroke: 'var(--pv-metal)', fill: 'none', strokeLinecap: 'round' };
  switch (kind) {
    case 'ring':
      return (<>
        <circle cx="60" cy="70" r="28" {...metal} strokeWidth="7" />
        <circle cx="60" cy="70" r="28" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" fill="none" strokeDasharray="30 150" />
        <path d="M50 44 L54 36 M70 44 L66 36" {...metal} strokeWidth="3" />
        <Gem x={60} y={32} r={13} color={gem} />
      </>);
    case 'earring':
      return (<>
        {[38, 82].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="30" r="4" fill="var(--pv-metal)" />
            <path d={`M${cx} 34 v6`} {...metal} strokeWidth="2.5" />
            <circle cx={cx} cy="60" r="19" {...metal} strokeWidth="5" />
            <Gem x={cx} y={86} r={8} color={gem} />
          </g>
        ))}
      </>);
    case 'necklace':
      return (<>
        <path d="M18 18 Q60 98 102 18" {...metal} strokeWidth="3.5" strokeDasharray="1 5" />
        <path d="M60 58 v8" {...metal} strokeWidth="3" />
        <path d="M60 66 C72 78 70 94 60 98 C50 94 48 78 60 66 Z" fill={gem} />
        <path d="M56 76 C55 82 56 88 59 92" stroke="#fff" strokeOpacity=".55" strokeWidth="2" fill="none" strokeLinecap="round" />
      </>);
    case 'bracelet': {
      const beads = Array.from({ length: 7 }, (_, i) => {
        const t = (Math.PI * (i + 1)) / 8;
        return [60 + 42 * Math.cos(t), 60 + 24 * Math.sin(t)];
      });
      return (<>
        <ellipse cx="60" cy="60" rx="42" ry="24" {...metal} strokeWidth="6" />
        {beads.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 3 ? 7 : 5} fill={i === 3 ? gem : 'var(--pv-metal)'} />)}
      </>);
    }
    case 'set':
      return (<>
        <path d="M26 14 Q60 72 94 14" {...metal} strokeWidth="3" strokeDasharray="1 4.5" />
        <Gem x={60} y={52} r={10} color={gem} />
        {[30, 90].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="80" r="11" {...metal} strokeWidth="4" />
            <circle cx={cx} cy="97" r="4.5" fill={gem} />
          </g>
        ))}
      </>);
    default:
      return <Gem x={60} y={56} r={30} color={gem} />;
  }
}

export default function ProductVisual({ imageUrl, category, name, seed = 0, label = true }) {
  const [failed, setFailed] = useState(false);
  if (imageUrl && !failed) {
    return <img className="pv-img" src={imageUrl} alt={name} loading="lazy" onError={() => setFailed(true)} />;
  }
  const kind = kindOf(category, name);
  const gem = GEMS[Math.abs(Number(seed) || 0) % GEMS.length];
  // Ngoài nhóm trang sức (sản phẩm tự nhập: túi, đồ chơi…) thì dùng biểu tượng danh mục, không vẽ đá quý
  const generic = kind === 'gem' && (category || name);
  return (
    <div className="pv" style={{ '--h': HUES[kind] }} role="img" aria-label={`Ảnh minh họa ${category || 'sản phẩm'}`}>
      {generic
        ? <span className="pv-icon" aria-hidden="true"><Icon name={iconFor(category, name)} size={64} /></span>
        : <svg viewBox="0 0 120 120" aria-hidden="true"><Drawing kind={kind} gem={gem} /></svg>}
      {label && <span className="pv-label">Ảnh minh họa</span>}
    </div>
  );
}
