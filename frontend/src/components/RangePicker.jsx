import { useId, useState } from 'react';
import DateInput from './DateInput';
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
  const uid = useId();

  const pick = (p) => { setMode(p.key); setError(''); onChange(presetRange(p.days)); };
  const applyCustom = (e) => {
    e.preventDefault();
    if (!custom.from || !custom.to) { setError('Nhập đủ từ ngày và đến ngày theo dạng dd/mm/yyyy'); return; }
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
          <div className="range-field"><label htmlFor={`${uid}-from`}>Từ ngày</label>
            <DateInput id={`${uid}-from`} value={custom.from} max={todayIso()} label="Chọn từ ngày trên lịch" onChange={(v) => setCustom({ ...custom, from: v })} /></div>
          <div className="range-field"><label htmlFor={`${uid}-to`}>Đến ngày</label>
            <DateInput id={`${uid}-to`} value={custom.to} label="Chọn đến ngày trên lịch" onChange={(v) => setCustom({ ...custom, to: v })} /></div>
          <button type="submit" className="btn btn-secondary">Xem</button>
          {error && <span className="field-error" role="alert">{error}</span>}
        </form>
      )}
    </div>
  );
}
