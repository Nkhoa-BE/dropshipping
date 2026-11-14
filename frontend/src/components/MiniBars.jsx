/**
 * Biểu đồ thanh nhỏ bằng HTML (không cần tooltip vì số ghi ngay trên thanh, trình đọc màn hình đọc được trực tiếp).
 * items: [{ key, label, value, sub?, tone? }]; vertical=true: cột đứng (phân bố), mặc định: thanh ngang (xếp hạng).
 * tone: màu thanh (accent | red | amber | green | purple | gray).
 */
export default function MiniBars({ items, vertical = false, format = String, label, unit = '' }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className={`mb ${vertical ? 'mb-v' : 'mb-h'}`} aria-label={label}>
      {items.map((i) => (
        <li key={i.key}>
          {vertical ? (
            <>
              {/* thứ tự đọc: nhãn → số; CSS (order) đưa số lên đỉnh cột, nhãn xuống chân */}
              <span className="mb-label">{i.label}<span className="sr-only">:</span></span>
              <span className="mb-val">{format(i.value)}<span className="sr-only">{unit}</span></span>
              <span className="mb-track" aria-hidden="true"><span className={`mb-fill mb-${i.tone || 'accent'}`} style={{ height: `${(i.value / max) * 100}%` }} /></span>
            </>
          ) : (
            <>
              <span className="mb-row"><span className="mb-label">{i.label}{i.sub && <span className="mb-sub">{i.sub}</span>}</span>
                <span className="mb-val">{format(i.value)}{unit}</span></span>
              <span className="mb-track" aria-hidden="true"><span className={`mb-fill mb-${i.tone || 'accent'}`} style={{ width: `${(i.value / max) * 100}%` }} /></span>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
