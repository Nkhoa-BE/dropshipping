import Icon from './Icon';

/** "Tìm: “từ khóa” ✕" khi danh sách đang lọc theo ô tìm ở thanh trên (?q=); bấm ✕ để bỏ lọc. */
export default function QueryChip({ q, onClear }) {
  if (!q) return null;
  return (
    <span className="filter-chip">Tìm: “{q}”
      <button type="button" aria-label="Bỏ lọc tìm kiếm" onClick={onClear}><Icon name="close" size={12} /></button>
    </span>
  );
}
