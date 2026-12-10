import { NONE, ownedGroups } from '../utils/productFilters';
import { formatInt } from '../utils/format';

/**
 * Ô chọn danh mục gom theo nhóm (optgroup, utils/categoryGroups.js) cho danh sách sản phẩm CỦA NGƯỜI BÁN.
 * counts: { [danh mục | NONE]: n } (countCategories của utils/productFilters.js); chỉ hiện danh mục có sản phẩm,
 * "Chưa phân loại" (NONE = '__none') nằm cuối nhóm Khác. value '' = Tất cả. Chỉ để lọc ở Frontend, không gửi lên API.
 */
export default function CategorySelect({ counts, value, onChange, label = 'Danh mục', total }) {
  const groups = ownedGroups(counts);
  const known = !value || groups.some((g) => g.cats.some((c) => c.name === value));
  return (
    <label className="inline-select">{label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Tất cả danh mục{total != null ? ` (${formatInt(total)})` : ''}</option>
        {groups.map((g) => (
          <optgroup key={g.key} label={g.label}>
            {g.cats.map((c) => <option key={c.name} value={c.name}>{c.label} ({formatInt(c.count)})</option>)}
          </optgroup>
        ))}
        {!known && <option value={value}>{value === NONE ? 'Chưa phân loại' : value} (0)</option>}
      </select>
    </label>
  );
}
