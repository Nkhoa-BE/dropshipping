/**
 * Hình minh họa TẠM THỜI cho sơ đồ "Dropshipping là gì" ở trang giới thiệu (sẽ thay bằng hình chính thức).
 * SVG tự vẽ, màu lấy từ token (class la-* trong landing.css) nên tự đổi theo sáng/tối. Chỉ trang trí: aria-hidden.
 * kind: list (đăng sản phẩm) | order (khách đặt và thanh toán) | supplier (đặt hàng nhà cung cấp) | ship (giao hàng).
 */
const line = (x, y, w) => <rect x={x} y={y} width={w} height="5" rx="2.5" className="la-bar" />;

const DRAW = {
  list: (<>
    <rect x="28" y="12" width="144" height="94" rx="9" className="la-paper" />
    <path d="M28 26h144" className="la-stroke" />
    <circle cx="38" cy="19" r="2.5" className="la-dot" /><circle cx="46" cy="19" r="2.5" className="la-dot" /><circle cx="54" cy="19" r="2.5" className="la-dot" />
    <rect x="40" y="36" width="48" height="42" rx="6" className="la-acc-soft" />
    <path d="M46 70l11-13 8 9 6-6 11 10Z" className="la-acc" />
    <circle cx="74" cy="47" r="4" className="la-acc" />
    {line(98, 40, 60)}{line(98, 52, 44)}{line(98, 64, 52)}
    <rect x="98" y="78" width="38" height="13" rx="6.5" className="la-acc" />
    <circle cx="164" cy="96" r="16" className="la-acc" />
    <path d="M164 89v14M157 96h14" className="la-white-line" />
  </>),
  order: (<>
    <rect x="72" y="6" width="58" height="108" rx="11" className="la-paper" />
    <rect x="94" y="11" width="14" height="3" rx="1.5" className="la-bar" />
    <path d="M86 34h5l5 20h18l4-14H93" className="la-acc-line" />
    <circle cx="99" cy="60" r="3" className="la-acc" /><circle cx="112" cy="60" r="3" className="la-acc" />
    {line(84, 72, 34)}
    <rect x="82" y="88" width="38" height="13" rx="6.5" className="la-acc" />
    <rect x="18" y="52" width="54" height="36" rx="6" className="la-acc-soft la-acc-stroke" />
    <path d="M18 62h54" className="la-acc-line" />
    {line(26, 74, 20)}
    <circle cx="156" cy="40" r="15" className="la-acc-soft la-acc-stroke" />
    <text x="156" y="45.5" textAnchor="middle" className="la-acc-text">₫</text>
    <circle cx="146" cy="94" r="13" className="la-ok" />
    <path d="M140 94l4.5 4.5L153 90" className="la-white-line" />
  </>),
  supplier: (<>
    <rect x="22" y="16" width="62" height="86" rx="7" className="la-paper" />
    <rect x="22" y="16" width="62" height="16" rx="7" className="la-acc-soft" />
    {line(32, 42, 42)}{line(32, 54, 34)}{line(32, 66, 40)}{line(32, 78, 26)}
    <path d="M92 59h26" className="la-acc-line la-dash" />
    <path d="M113 53l7 6-7 6" className="la-acc-line" />
    <path d="M128 104V58l14 10V58l14 10V58l22 14v32Z" className="la-paper" />
    <rect x="164" y="36" width="9" height="30" rx="2" className="la-paper" />
    <rect x="137" y="82" width="14" height="22" rx="2" className="la-acc-soft la-acc-stroke" />
    <rect x="158" y="82" width="12" height="10" rx="2" className="la-soft-fill" />
  </>),
  ship: (<>
    <path d="M150 28c-8 0-14 6-14 14 0 10 14 22 14 22s14-12 14-22c0-8-6-14-14-14Z" className="la-acc" />
    <circle cx="150" cy="42" r="5" className="la-white" />
    <path d="M150 70c0 10-30 4-38 12" className="la-acc-line la-dash" />
    <rect x="14" y="44" width="88" height="46" rx="5" className="la-paper" />
    <rect x="34" y="56" width="30" height="24" rx="3" className="la-acc-soft la-acc-stroke" />
    <path d="M34 66h30M49 56v10" className="la-acc-line" />
    <path d="M102 58h24l14 16v16h-38Z" className="la-paper" />
    <path d="M108 63h15l8 10h-23Z" className="la-soft-fill" />
    <circle cx="38" cy="92" r="10" className="la-wheel" /><circle cx="38" cy="92" r="4" className="la-soft-fill" />
    <circle cx="120" cy="92" r="10" className="la-wheel" /><circle cx="120" cy="92" r="4" className="la-soft-fill" />
  </>),
};

export default function LandingArt({ kind }) {
  return (
    <svg className="la" viewBox="0 0 200 120" aria-hidden="true" focusable="false">{DRAW[kind]}</svg>
  );
}
