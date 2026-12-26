import { useEffect, useRef, useState } from 'react';
import { currentTheme } from '../utils/theme';

/**
 * Nút "Đăng nhập bằng Google" (Google Identity Services). Google trả "credential" (ID token);
 * Frontend chỉ chuyển nó cho Backend (#47) để Backend tự xác minh chữ ký, issuer, audience, email_verified.
 * Script chỉ tải khi chức năng bật (#44) để không gọi Google khi không cần.
 */
const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
let scriptPromise = null;

function loadScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SCRIPT_SRC;
      s.async = true;
      s.onload = resolve;
      s.onerror = () => { scriptPromise = null; reject(new Error('Không tải được Google')); };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

export default function GoogleButton({ clientId, onCredential, text = 'signin_with' }) {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);
  const handler = useRef(onCredential);
  handler.current = onCredential;

  useEffect(() => {
    let alive = true;
    loadScript().then(() => {
      if (!alive || !ref.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (res) => handler.current(res.credential),
      });
      window.google.accounts.id.renderButton(ref.current, {
        type: 'standard', theme: currentTheme() === 'dark' ? 'filled_black' : 'outline',
        size: 'large', text, shape: 'rectangular', locale: 'vi', width: ref.current.offsetWidth || 320,
      });
    }).catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [clientId, text]);

  if (failed) return <p className="muted small text-center">Không tải được nút Google. Kiểm tra kết nối mạng.</p>;
  return <div ref={ref} className="google-btn" />;
}
