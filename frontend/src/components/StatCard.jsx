export default function StatCard({ label, value, tone, sub }) {
  return (
    <div className="card stat">
      <span className="stat-label">{label}</span>
      <span className={`stat-value ${tone ? `text-${tone}` : ''}`}>{value}</span>
      {sub && <span className="muted small">{sub}</span>}
    </div>
  );
}
