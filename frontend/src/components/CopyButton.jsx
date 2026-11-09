import { useState } from 'react';
import Icon from './Icon';
import { useToast } from './Toast';

/** Sao chép vào clipboard. navigator.clipboard cần localhost/HTTPS; hỏng thì dùng cách cũ (textarea + execCommand). */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export default function CopyButton({ text, label = 'Sao chép', what, primary = false }) {
  const toast = useToast();
  const [done, setDone] = useState(false);
  const empty = !text || !text.trim();

  const click = async () => {
    if (await copyText(text)) {
      setDone(true);
      setTimeout(() => setDone(false), 1500);
      toast(`Đã sao chép ${what || ''}`.trim(), 'success');
    } else {
      toast('Trình duyệt chặn sao chép, hãy bôi đen và nhấn Ctrl+C', 'error');
    }
  };

  return (
    <button type="button" className={`btn ${primary ? 'btn-primary' : 'btn-secondary'} btn-sm`} onClick={click} disabled={empty}
      aria-label={what ? `${label} ${what}` : label}>
      <Icon name={done ? 'check' : 'copy'} size={15} />{done ? 'Đã chép' : label}
    </button>
  );
}
