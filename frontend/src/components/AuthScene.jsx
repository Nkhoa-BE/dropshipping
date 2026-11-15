import { useState } from 'react';

/**
 * Nền phong cảnh cho các trang đăng nhập/đăng ký: núi nhiều lớp, mặt trời lặn, mặt nước phản chiếu.
 * Vẽ bằng SVG inline (không tải ảnh ngoài), màu lấy từ token --scene-* (PA1) trong tokens.css.
 * viewBox 1600×1000 + preserveAspectRatio "xMidYMid slice": phủ kín mọi khung hình, không méo;
 * mặt trời đặt ở giữa (x = 800) nên điện thoại dọc (chỉ thấy khoảng x 570–1030) vẫn thấy đủ.
 *
 * Phương án ảnh: nếu lúc build có public/login-bg.webp (cờ __LOGIN_BG__ do vite.config.js gán) thì
 * hiện ảnh đè lên SVG; ảnh lỗi thì ẩn đi, SVG bên dưới là phương án dự phòng. Không có file thì không
 * gửi request nào (tránh lỗi 404 trong console).
 */
const HAS_IMAGE = typeof __LOGIN_BG__ !== 'undefined' && __LOGIN_BG__;

const stop = (offset, color, opacity) => (
  <stop offset={offset} style={{ stopColor: `var(${color})`, stopOpacity: opacity ?? 1 }} />
);

export default function AuthScene() {
  const [imgOk, setImgOk] = useState(HAS_IMAGE);
  return (
    <div className="auth-scene" aria-hidden="true">
      <svg className="auth-scene-svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" focusable="false">
        <defs>
          <linearGradient id="as-sky" x1="0" y1="0" x2="0" y2="1">
            {stop('0', '--scene-sky-top')}
            {stop('.38', '--scene-sky-mid')}
            {stop('.58', '--scene-sky-low')}
            {stop('.66', '--scene-horizon')}
          </linearGradient>
          <radialGradient id="as-sun" cx=".5" cy=".42" r=".6">
            {stop('0', '--scene-sun-core')}
            {stop('.55', '--scene-sun-mid')}
            {stop('1', '--scene-sun-edge')}
          </radialGradient>
          <radialGradient id="as-glow" cx=".5" cy=".5" r=".5">
            {stop('0', '--scene-sun-mid', 0.55)}
            {stop('1', '--scene-sun-mid', 0)}
          </radialGradient>
          <linearGradient id="as-water" x1="0" y1="0" x2="0" y2="1">
            {stop('0', '--scene-water-top')}
            {stop('1', '--scene-water-deep')}
          </linearGradient>
          <linearGradient id="as-reflect" x1="0" y1="0" x2="0" y2="1">
            {stop('0', '--scene-sun-mid', 0.7)}
            {stop('1', '--scene-sun-mid', 0)}
          </linearGradient>
        </defs>

        <rect width="1600" height="660" fill="url(#as-sky)" />
        {/* sao nhỏ ở vùng trời tối */}
        <g className="as-stars" fill="#FFFFFF">
          <circle cx="210" cy="120" r="1.6" opacity=".55" /><circle cx="420" cy="70" r="1.2" opacity=".45" />
          <circle cx="640" cy="150" r="1.4" opacity=".5" /><circle cx="905" cy="95" r="1.2" opacity=".45" />
          <circle cx="1090" cy="170" r="1.6" opacity=".5" /><circle cx="1320" cy="80" r="1.3" opacity=".5" />
          <circle cx="1480" cy="200" r="1.2" opacity=".4" /><circle cx="760" cy="40" r="1.1" opacity=".4" />
        </g>

        {/* mặt trời + quầng sáng (chuyển động chậm khi người dùng không tắt hiệu ứng) */}
        <circle className="as-glow" cx="800" cy="560" r="330" fill="url(#as-glow)" />
        <circle className="as-sun" cx="800" cy="575" r="150" fill="url(#as-sun)" />

        {/* núi xa → gần: càng gần càng tối */}
        <path fill="var(--scene-ridge-far)" opacity=".85"
          d="M0 520 L120 470 L230 500 L360 410 L470 470 L560 440 L650 500 L720 480 L780 540 L860 520 L960 450 L1060 500 L1150 430 L1260 480 L1370 420 L1480 470 L1600 440 L1600 660 L0 660 Z" />
        <path fill="var(--scene-ridge-mid)"
          d="M0 580 L90 520 L190 560 L300 470 L380 520 L470 490 L560 560 L640 600 L700 585 L740 620 L860 625 L930 585 L1010 600 L1100 520 L1190 560 L1290 480 L1380 540 L1500 500 L1600 545 L1600 660 L0 660 Z" />
        <path fill="var(--scene-ridge-near)"
          d="M0 610 L80 575 L170 600 L250 560 L340 615 L430 640 L560 650 L1040 650 L1180 630 L1260 590 L1340 615 L1430 570 L1520 600 L1600 585 L1600 662 L0 662 Z" />

        {/* mặt nước + phản chiếu */}
        <rect y="660" width="1600" height="340" fill="url(#as-water)" />
        <ellipse cx="800" cy="668" rx="150" ry="16" fill="var(--scene-sun-mid)" opacity=".55" />
        <rect x="690" y="672" width="220" height="190" fill="url(#as-reflect)" opacity=".5" />
        <g className="as-shimmer" fill="var(--scene-sun-core)">
          <rect x="700" y="690" width="200" height="3" rx="1.5" opacity=".7" />
          <rect x="735" y="716" width="130" height="3" rx="1.5" opacity=".55" />
          <rect x="680" y="744" width="90" height="2" rx="1" opacity=".45" />
          <rect x="820" y="750" width="110" height="2" rx="1" opacity=".45" />
          <rect x="760" y="782" width="80" height="2" rx="1" opacity=".35" />
          <rect x="720" y="818" width="60" height="2" rx="1" opacity=".25" />
          <rect x="840" y="830" width="70" height="2" rx="1" opacity=".25" />
        </g>
        {/* bóng núi gần in xuống nước */}
        <path fill="var(--scene-ridge-near)" opacity=".55"
          d="M0 662 L0 700 L80 735 L170 712 L250 752 L340 698 L430 672 L560 662 Z M1040 662 L1180 680 L1260 725 L1340 700 L1430 745 L1520 712 L1600 728 L1600 662 Z" />
        {/* bờ đá tiền cảnh hai bên */}
        <path fill="var(--scene-water-deep)"
          d="M0 880 C120 850 230 870 330 910 C380 930 420 960 440 1000 L0 1000 Z M1600 860 C1480 840 1370 875 1290 915 C1250 935 1220 965 1205 1000 L1600 1000 Z" />
      </svg>
      {imgOk && <img className="auth-scene-img" src="/login-bg.webp" alt="" decoding="async" onError={() => setImgOk(false)} />}
      <div className="auth-scene-shade" />
    </div>
  );
}
