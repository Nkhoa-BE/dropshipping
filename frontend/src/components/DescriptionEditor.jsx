import { useEffect, useState } from 'react';

// Các mục gợi ý (trùng với những gì AI hay báo thiếu qua missingInfo). Bỏ trống mục nào cũng được.
export const DESC_FIELDS = [
  { label: 'Chất liệu', example: 'VD: Cotton, da PU, nhựa ABS, thép không gỉ…' },
  { label: 'Kích thước', example: 'VD: 20 × 15 × 5 cm, size S–XL, dung tích 500 ml…' },
  { label: 'Màu sắc', example: 'VD: Đen, trắng, be (có nhiều màu để chọn)' },
  { label: 'Công dụng', example: 'VD: Dùng hằng ngày, đi làm, đi du lịch, làm quà tặng…' },
  { label: 'Đối tượng sử dụng', example: 'VD: Nam/nữ, trẻ em trên 3 tuổi, dân văn phòng…' },
  { label: 'Xuất xứ', example: 'VD: Việt Nam, Trung Quốc, Hàn Quốc…' },
  { label: 'Bộ sản phẩm gồm', example: 'VD: 1 sản phẩm, 1 hộp, 1 sách hướng dẫn' },
  { label: 'Bảo hành', example: 'VD: Đổi trả trong 7 ngày nếu lỗi do nhà sản xuất' },
];

/**
 * Ghép các mục thành một chuỗi description duy nhất — API và AI Service KHÔNG đổi:
 *   "Chất liệu: …\nKích thước: …\n\n<mô tả thêm>"; mục trống thì không ghi dòng đó.
 */
export function composeDescription(values, extra) {
  const lines = DESC_FIELDS.filter((f) => values[f.label]?.trim()).map((f) => `${f.label}: ${values[f.label].trim()}`);
  const more = (extra || '').trim();
  return [lines.join('\n'), more].filter(Boolean).join('\n\n');
}

/** Tách ngược khi sửa: dòng "Nhãn: giá trị" của mục đã biết vào ô tương ứng, phần còn lại vào "Mô tả thêm". */
export function parseDescription(text) {
  const values = {};
  const rest = [];
  (text || '').split('\n').forEach((line) => {
    const m = line.match(/^\s*([^:]{2,40}):\s*(.*)$/);
    const f = m && DESC_FIELDS.find((x) => x.label.toLowerCase() === m[1].trim().toLowerCase());
    if (f && values[f.label] === undefined) values[f.label] = m[2].trim();
    else rest.push(line);
  });
  return { values, extra: rest.join('\n').trim() };
}

/** Khung mô tả kiểu Shopee: mỗi mục một dòng có nhãn + ví dụ mờ, đường kẻ, rồi ô mô tả tự do. */
export default function DescriptionEditor({ id, value, onChange, max = 5000 }) {
  const [state, setState] = useState(() => parseDescription(value));

  // Form mở lại với sản phẩm khác → nạp lại; bỏ qua khi chính ô này vừa ghép ra value
  useEffect(() => {
    if (composeDescription(state.values, state.extra) !== (value || '')) setState(parseDescription(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const update = (next) => { setState(next); onChange(composeDescription(next.values, next.extra)); };
  const length = (value || '').length;

  return (
    <div className={`desc-box ${length > max ? 'desc-over' : ''}`}>
      {DESC_FIELDS.map((f, i) => (
        <div key={f.label} className="desc-row">
          <label htmlFor={`${id}-${i}`}>{f.label}:</label>
          <input id={`${id}-${i}`} maxLength={300} placeholder={f.example} value={state.values[f.label] || ''}
            onChange={(e) => update({ ...state, values: { ...state.values, [f.label]: e.target.value } })} />
        </div>
      ))}
      <hr />
      <label htmlFor={`${id}-extra`} className="sr-only">Mô tả thêm</label>
      <textarea id={`${id}-extra`} rows={4} placeholder="Mô tả thêm về sản phẩm (điểm nổi bật, cách dùng, lưu ý…)"
        value={state.extra} onChange={(e) => update({ ...state, extra: e.target.value })} />
      <div className="desc-foot">
        <span>Bỏ trống mục nào cũng được.</span>
        <span className={length > max ? 'text-red' : ''}>{length}/{max}</span>
      </div>
    </div>
  );
}
