/**
 * Biểu đồ thanh nhỏ bằng HTML (không cần tooltip vì số ghi ngay trên thanh, trình đọc màn hình đọc được trực tiếp).
 * items: [{ key, label, value, sub?, tone? }]; vertical=true: cột đứng (phân bố), mặc định: thanh ngang (xếp hạng).
 * tone: màu thanh (accent | red | amber | green | purple | gray).
 * table: { caption, rowHeader, valueHeader } → thêm bảng số liệu ẩn (sr-only) và ẩn danh sách hình với trình đọc màn hình.
 */
export default function MiniBars({ items, vertical = false, format = String, label, unit = '', table }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  const list = (
    <ul className={`mb ${vertical ? 'mb-v' : 'mb-h'}`} aria-label={table ? undefined : label} aria-hidden={table ? true : undefined}>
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
  if (!table) return list;
  return (
    <>
      {list}
      <div className="sr-only">
        <table>
          <caption>{table.caption || label}</caption>
          <thead><tr><th scope="col">{table.rowHeader}</th><th scope="col">{table.valueHeader}</th></tr></thead>
          <tbody>{items.map((i) => <tr key={i.key}><th scope="row">{i.label}</th><td>{format(i.value)}{unit}</td></tr>)}</tbody>
        </table>
      </div>
    </>
  );
}
