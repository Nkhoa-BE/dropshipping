import Icon from './Icon';

export default function EmptyState({ icon = 'box', title, text, action }) {
  return (
    <div className="state-box">
      <span className="state-icon"><Icon name={icon} size={22} /></span>
      <h2 className="state-title">{title}</h2>
      {text && <p className="muted">{text}</p>}
      {action}
    </div>
  );
}
