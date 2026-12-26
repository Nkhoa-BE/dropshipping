export default function Spinner({ small = false, label }) {
  return <span className={`spinner ${small ? 'spinner-sm' : ''}`} role={label ? 'status' : undefined} aria-label={label} />;
}
