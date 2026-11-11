import EmptyArt from './EmptyArt';

const ART_FOR_ICON = { box: 'box', search: 'search', chart: 'chart', check: 'check', store: 'store', truck: 'list', pen: 'list', shield: 'check' };

/**
 * Trạng thái rỗng: minh họa SVG + tiêu đề + mô tả + 1–2 nút hành động.
 * art: kiểu minh họa (EmptyArt); bỏ trống thì suy từ icon (giữ tương thích chỗ gọi cũ).
 * action: một phần tử hoặc nhóm nút; secondaryAction: nút thứ hai.
 */
export default function EmptyState({ icon = 'box', art, title, text, action, secondaryAction, compact = false }) {
  return (
    <div className={`state-box ${compact ? 'state-compact' : ''}`}>
      <EmptyArt kind={art || ART_FOR_ICON[icon] || 'box'} />
      <h2 className="state-title">{title}</h2>
      {text && <p className="muted">{text}</p>}
      {(action || secondaryAction) && <div className="state-actions">{action}{secondaryAction}</div>}
    </div>
  );
}
