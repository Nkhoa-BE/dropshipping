import Icon from './Icon';
import Sparkline from './Sparkline';

/** Dòng so với kỳ trước: mũi tên + màu + chữ cho trình đọc màn hình (không chỉ dựa vào màu). */
function ChangeLine({ change }) {
  if (!change) return <span className="kpi-chg muted">&nbsp;</span>;
  if (change.noBase) return <span className="kpi-chg muted">{change.text}</span>;
  return (
    <span className="kpi-chg">
      <span className={`chg chg-${change.tone}`}>
        {change.dir !== 0 && <span aria-hidden="true">{change.dir > 0 ? '▲' : '▼'}</span>}
        <span className="sr-only">{change.sr}</span><span aria-hidden="true">{change.text}</span>
      </span>
      <span className="muted">so với kỳ trước</span>
    </span>
  );
}

/**
 * Thẻ chỉ số dùng chung (Trang chủ, Sản phẩm của tôi).
 * - Kiểu Trang chủ: change (dòng so với kỳ trước) + spark (sparkline).
 * - Kiểu đơn giản: sub (một dòng phụ đề), không có sparkline.
 * onClick: thẻ thành nút (vd áp bộ lọc), pressed = bộ lọc đó đang bật.
 * Tùy chọn (Kiểm tra tuân thủ): tone="red" thẻ nổi bật (viền + biểu tượng đỏ, nền giữ nguyên), icon cạnh nhãn,
 * aside: phần tử nhỏ bên phải số (vd vòng tròn tỷ lệ).
 */
export default function KpiCard({ label, value, big = false, loss = false, change, spark, sparkLabel, sub, onClick, pressed, tone, icon, aside }) {
  const body = (
    <>
      <span className="kpi-label">{icon && <Icon name={icon} size={16} />}{label}</span>
      {aside ? (
        <span className="kpi-main"><span className={`kpi-value ${loss ? 'text-red' : ''}`}>{value}</span>{aside}</span>
      ) : <span className={`kpi-value ${loss ? 'text-red' : ''}`}>{value}</span>}
      {sub !== undefined ? <span className="kpi-sub">{sub}</span> : (
        <>
          <ChangeLine change={change} />
          <div className="kpi-spark">{spark && <Sparkline values={spark} label={sparkLabel} />}</div>
        </>
      )}
    </>
  );
  const cls = `card kpi ${big ? 'kpi-big' : ''} ${tone ? `kpi-${tone}` : ''}`;
  if (onClick) {
    return <button type="button" className={`${cls} kpi-btn ${pressed ? 'on' : ''}`} aria-pressed={!!pressed} onClick={onClick}>{body}</button>;
  }
  return <div className={cls}>{body}</div>;
}
