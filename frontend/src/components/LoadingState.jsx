import Spinner from './Spinner';

export default function LoadingState({ text = 'Đang tải…' }) {
  return (
    <div className="state-box">
      <Spinner label={text} />
      <p className="muted">{text}</p>
    </div>
  );
}
