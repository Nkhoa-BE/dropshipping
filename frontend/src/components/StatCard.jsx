import Icon from './Icon';

/**
 * Thẻ chỉ số: ô biểu tượng màu + nhãn + số lớn + dòng phụ.
 * tone: màu số (green | red); iconTone: màu ô biểu tượng (blue | slate | green | red | amber | orange | purple).
 * subTone: màu dòng phụ (text-green | text-red), mặc định chữ phụ.
 */
export default function StatCard({ label, value, tone, sub, subTone, icon, iconTone = 'orange' }) {
  return (
    <div className="card stat">
      <div className="stat-top">
        {icon && <span className={`stat-icon tint-${iconTone}`} aria-hidden="true"><Icon name={icon} size={20} /></span>}
        <span className="stat-label">{label}</span>
      </div>
      <span className={`stat-value ${tone ? `text-${tone}` : ''}`}>{value}</span>
      {sub && <span className={`stat-sub ${subTone || 'muted'}`}>{sub}</span>}
    </div>
  );
}
