import { useState } from 'react';
import { todayIso } from '../utils/format';

export const PRESETS = [
  { key: '7', label: '7 ngày', days: 7 },
  { key: '30', label: '30 ngày', days: 30 },
  { key: '90', label: '90 ngày', days: 90 },
];

/** Khoảng N ngày tính cả hôm nay (khớp mặc định 30 ngày của Backend: from = to − 29). */
export function presetRange(days) {
  return { from: todayIso(-(days - 1)), to: todayIso() };
}

/** Chọn nhanh 7/30/90 ngày hoặc tùy chọn từ–đến. Gọi onChange({from,to}) khi khoảng hợp lệ. */
export default function RangePicker({ onChange, initial = '30' }) {
  const [mode, setMode] = useState(initial);
  const [custom, setCustom] = useState(presetRange(30));
  const [error, setError] = useState('');

  const pick = (p) => { setMode(p.key); setError(''); onChange(presetRange(p.days)); };
  const applyCustom = (e) => {
    e.preventDefault();
    if (!custom.from || !custom.to) { setError('Chọn đủ từ ngày và đến ngày'); return; }
    if (custom.from > custom.to) { setError('Từ ngày phải trước hoặc bằng đến ngày'); return; }
    setError('');
    onChange(custom);
  };

  return (
    <div className="range">
      <div className="seg" role="group" aria-label="Khoảng thời gian">
        {PRESETS.map((p) => (
          <button key={p.key} type="button" className={mode === p.key ? 'on' : ''} aria-pressed={mode === p.key} onClick={() => pick(p)}>{p.label}</button>
        ))}
        <button type="button" className={mode === 'custom' ? 'on' : ''} aria-pressed={mode === 'custom'} onClick={() => setMode('custom')}>Tùy chọn</button>
      </div>
      {mode === 'custom' && (
        <form className="range-custom" onSubmit={applyCustom}>
          <label>Từ ngày<input type="date" value={custom.from} max={todayIso()} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></label>
          <label>Đến ngày<input type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></label>
          <button type="submit" className="btn btn-secondary">Xem</button>
          {error && <span className="field-error" role="alert">{error}</span>}
        </form>
      )}
    </div>
  );
}
