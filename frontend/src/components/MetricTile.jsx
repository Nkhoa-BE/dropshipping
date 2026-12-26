/**
 * Ô số liệu dùng chung: MỘT chỉ số mỗi ô — số lớn, nhãn bên dưới, chú thích nhỏ.
 * tone: màu số (green | red); unit: đơn vị nhỏ cạnh số (vd "giây");
 * progress (0–100): thanh tiến độ mảnh; flag: nhãn cảnh báo cam (kèm viền cam) — có chữ, không chỉ dựa vào màu.
 */
export default function MetricTile({ label, value, unit, tone, note, progress, flag }) {
  return (
    <div className={`metric ${flag ? 'metric-flag' : ''}`}>
      <span className={`metric-value ${tone ? `text-${tone}` : ''}`}>{value}{unit && <span className="metric-unit">{unit}</span>}</span>
      <span className="metric-label">{label}</span>
      {progress != null && (
        <span className="metric-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} /></span>
      )}
      {flag && <span className="badge badge-amber metric-flag-text">{flag}</span>}
      {note && <span className="metric-note">{note}</span>}
    </div>
  );
}
