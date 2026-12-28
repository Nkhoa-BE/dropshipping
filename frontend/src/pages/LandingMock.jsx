import { useState } from 'react';
import Icon from '../components/Icon';
import ProductVisual from '../components/ProductVisual';
import { formatDecimal, formatVnd } from '../utils/format';
import {
  CATALOG_SIZE, FEATURED, SAMPLE_PARTS, SAMPLE_PRODUCTS, SAMPLE_PROFIT, SAMPLE_TOTAL, contributionOf,
} from './landingData';

/**
 * Khung sản phẩm ở phần mở đầu: bản thu nhỏ giao diện Kho sản phẩm, dựng tĩnh bằng HTML/CSS, KHÔNG gọi API.
 * 4 thẻ là sản phẩm THẬT trong Kho (ảnh, tên, giá nguồn, điểm, hạng chép từ seed – landingData.js); cách chia điểm
 * 3 phần và thẻ "Lãi tháng này" là ví dụ, ghi rõ trên giao diện. Chỉ trang trí nên aria-hidden; nội dung tương ứng
 * đã có bằng chữ ở các mục bên dưới. 3 thẻ kính nổi đè lên mép khung (ẩn ở màn ≤ 560px).
 */
const PART_TONE = { profit: 1, demand: 2, competition: 3 };

export function ScoreBar({ small = false }) {
  return (
    <span className={`lp-scorebar${small ? ' lp-scorebar-sm' : ''}`}>
      {SAMPLE_PARTS.map((p) => (
        <span key={p.key} className={`lp-seg lp-seg-${PART_TONE[p.key]}`} style={{ flexGrow: contributionOf(p) }} />
      ))}
    </span>
  );
}

/** Ảnh sản phẩm thật; lỗi tải (mất mạng, ảnh bị gỡ) thì rơi về hình minh họa theo danh mục như CatalogCard. */
export function MockImage({ p }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <ProductVisual category={p.category} name={p.name} seed={p.rank} label={false} />;
  return (
    <img className="lp-mcard-img" src={p.imageUrl} alt={p.name} width="240" height="240" loading="lazy" decoding="async"
      referrerPolicy="no-referrer" onError={() => setFailed(true)} />
  );
}

function MockCard({ p }) {
  return (
    <div className="lp-mcard">
      <div className="lp-mcard-media">
        <MockImage p={p} />
        <span className="lp-mcard-rank">#{p.rank}</span>
      </div>
      <div className="lp-mcard-body">
        <span className="lp-mcard-cat">{p.category}</span>
        <span className="lp-mcard-name">{p.name}</span>
        <span className="lp-mcard-price"><strong>{formatVnd(p.cost)}</strong> giá nguồn</span>
        <span className="lp-mcard-score"><Icon name="sparkle" size={12} />Điểm AI <strong>{formatDecimal(p.score)}</strong></span>
      </div>
    </div>
  );
}

export default function LandingMock() {
  return (
    <div className="lp-mock" aria-hidden="true">
      <div className="lp-browser">
        <div className="lp-browser-bar">
          <span className="lp-dots"><i /><i /><i /></span>
          <span className="lp-url"><Icon name="lock" size={12} />dropship-assistant · Kho sản phẩm</span>
          <span className="lp-mock-note">Sản phẩm trong Kho · điểm và cách chia là ví dụ</span>
        </div>
        <div className="lp-browser-body">
          <div className="lp-app-head">
            <span className="lp-app-title"><Icon name="store" size={16} />Kho sản phẩm</span>
            <span className="lp-app-chips"><i className="on">Tất cả {CATALOG_SIZE}</i><i>Nhẫn</i><i>Thú cưng</i><i>Đồ gia dụng nhà bếp</i></span>
          </div>
          <div className="lp-app-main">
            <div className="lp-app-grid">{SAMPLE_PRODUCTS.map((p) => <MockCard key={p.referenceId} p={p} />)}</div>
            <div className="lp-app-score">
              <span className="lp-app-score-title">Điểm được tính thế nào <em>(ví dụ)</em></span>
              <span className="lp-app-score-total"><strong>{formatDecimal(SAMPLE_TOTAL)}</strong>/100</span>
              <ScoreBar />
              <ul>
                {SAMPLE_PARTS.map((p) => (
                  <li key={p.key}>
                    <i className={`lp-dot lp-seg-${PART_TONE[p.key]}`} />
                    <span>{p.label} <em>{formatDecimal(p.weight * 100, 0)}%</em></span>
                    <b>{formatDecimal(contributionOf(p))}</b>
                  </li>
                ))}
              </ul>
              <span className="lp-app-score-sum">
                {SAMPLE_PARTS.map((p) => formatDecimal(contributionOf(p))).join(' + ')} = {formatDecimal(SAMPLE_TOTAL)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="lp-float lp-float-1"><div className="lp-float-in">
        <span className="lp-float-ico lp-float-ico-acc"><Icon name="trophy" size={16} /></span>
        <span><strong>Điểm AI {formatDecimal(FEATURED.score)}</strong><small>Hạng {FEATURED.rank}/{CATALOG_SIZE}</small></span>
      </div></div>
      <div className="lp-float lp-float-2"><div className="lp-float-in">
        <span className="lp-float-ico lp-float-ico-warn"><Icon name="alert" size={16} /></span>
        <span><strong>Cảnh báo: chứa số điện thoại</strong><small>Mức cao · Sửa trước khi đăng</small></span>
      </div></div>
      <div className="lp-float lp-float-3"><div className="lp-float-in">
        <span className="lp-float-ico lp-float-ico-ok"><Icon name="trendUp" size={16} /></span>
        <span><small>Lãi tháng này · ví dụ</small><strong className="lp-up">+{formatVnd(SAMPLE_PROFIT)}</strong></span>
      </div></div>
    </div>
  );
}
