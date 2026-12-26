/**
 * Minh họa SVG cho trạng thái rỗng, vẽ bằng màu token (đổi theo sáng/tối, theo khu vực người bán/admin).
 * kind: box | search | chart | store | check | list | alert. Chỉ trang trí nên aria-hidden.
 */
const DRAW = {
  box: (<>
    <path d="M60 30 92 46 60 62 28 46Z" className="ea-fill" />
    <path d="M28 46v28l32 16V62M92 46v28L60 90" className="ea-line" />
    <path d="M44 38l32 16" className="ea-line ea-thin" />
  </>),
  search: (<>
    <rect x="26" y="30" width="56" height="44" rx="8" className="ea-fill" />
    <path d="M36 44h30M36 54h22M36 64h26" className="ea-line ea-thin" />
    <circle cx="80" cy="66" r="14" className="ea-paper ea-line" />
    <path d="M90 76l10 10" className="ea-line" />
  </>),
  chart: (<>
    <rect x="24" y="28" width="72" height="56" rx="8" className="ea-paper ea-line ea-thin" />
    <rect x="36" y="58" width="10" height="16" rx="2" className="ea-fill" />
    <rect x="55" y="46" width="10" height="28" rx="2" className="ea-accent" />
    <rect x="74" y="52" width="10" height="22" rx="2" className="ea-fill" />
  </>),
  store: (<>
    <path d="M28 44l6-14h52l6 14Z" className="ea-accent" />
    <path d="M28 44h64v4a8 8 0 0 1-16 0 8 8 0 0 1-16 0 8 8 0 0 1-16 0 8 8 0 0 1-16 0Z" className="ea-fill" />
    <path d="M32 54v32h56V54" className="ea-line" />
    <rect x="52" y="66" width="16" height="20" rx="2" className="ea-fill" />
  </>),
  check: (<>
    <circle cx="60" cy="58" r="28" className="ea-fill" />
    <path d="M47 58l9 9 18-19" className="ea-line" />
  </>),
  list: (<>
    <rect x="26" y="26" width="68" height="60" rx="8" className="ea-paper ea-line ea-thin" />
    <circle cx="40" cy="42" r="4" className="ea-accent" /><path d="M50 42h30" className="ea-line ea-thin" />
    <circle cx="40" cy="56" r="4" className="ea-fill" /><path d="M50 56h24" className="ea-line ea-thin" />
    <circle cx="40" cy="70" r="4" className="ea-fill" /><path d="M50 70h28" className="ea-line ea-thin" />
  </>),
  alert: (<>
    <path d="M60 28 94 86H26Z" className="ea-fill" />
    <path d="M60 50v16M60 74v1" className="ea-line" />
  </>),
};

export default function EmptyArt({ kind = 'box' }) {
  return (
    <svg className="empty-art" viewBox="0 0 120 104" width="120" height="104" aria-hidden="true" focusable="false">
      <ellipse cx="60" cy="94" rx="40" ry="6" className="ea-shadow" />
      {DRAW[kind] || DRAW.box}
      <path d="M98 24l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" className="ea-accent" />
    </svg>
  );
}
