import { useRef, useState } from 'react';
import Icon from './Icon';
import { IMAGE_ACCEPT, readImage } from '../utils/productImage';

/** Ô chọn ảnh sản phẩm: xem trước, đổi, gỡ; kéo thả file vào cũng được. onChange nhận data URL, '' = gỡ ảnh. */
export default function ImagePicker({ id, src, onChange, onError }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);

  const pick = async (file) => {
    if (!file || busy) return;
    setBusy(true);
    onError('');
    try {
      onChange(await readImage(file));
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`img-pick ${over ? 'is-over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0]); }}>
      {src
        ? <img className="img-pick-view" src={src} alt="Ảnh sản phẩm đã chọn" />
        : <span className="img-pick-view" aria-hidden="true"><Icon name="camera" size={26} /></span>}
      <div className="img-pick-side">
        <div className="row">
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => input.current.click()}>
            {busy ? 'Đang xử lý…' : src ? 'Đổi ảnh' : 'Chọn ảnh'}
          </button>
          {src && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { onError(''); onChange(''); }}>Gỡ ảnh</button>}
        </div>
        <span className="muted small">JPG, PNG hoặc WebP. Kéo thả ảnh vào đây cũng được.</span>
      </div>
      <input ref={input} id={id} type="file" accept={IMAGE_ACCEPT} className="sr-only" tabIndex={-1}
        onChange={(e) => { pick(e.target.files[0]); e.target.value = ''; }} />
    </div>
  );
}
