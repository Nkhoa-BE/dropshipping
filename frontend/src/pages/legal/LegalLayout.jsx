import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, homeFor } from '../../auth/AuthContext';
import Icon from '../../components/Icon';
import ThemeToggle from '../../components/ThemeToggle';
import { EFFECTIVE_DATE } from './legalConfig';

/**
 * Khung chung cho trang pháp lý: xem được khi chưa đăng nhập để thông báo rõ trước khi thu thập dữ liệu
 * (Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 và Nghị định 356/2025/NĐ-CP).
 */
export default function LegalLayout({ title, subtitle, sections = [], children }) {
  const { user } = useAuth();
  const [activeId, setActiveId] = useState(sections[0]?.id || '');
  const [tocOpen, setTocOpen] = useState(false);
  const backTo = user ? homeFor(user.role) : '/';
  const backLabel = user ? 'Quay lại ứng dụng' : 'Về trang chủ';

  useEffect(() => {
    setActiveId(sections[0]?.id || '');
  }, [sections]);

  useEffect(() => {
    if (!sections.length || typeof IntersectionObserver === 'undefined') return undefined;
    const elements = sections.map((s) => document.getElementById(s.id)).filter(Boolean);
    if (!elements.length) return undefined;

    const visible = new Map();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) visible.set(entry.target.id, entry.boundingClientRect.top);
          else visible.delete(entry.target.id);
        });
        if (visible.size > 0) {
          const topmost = [...visible.entries()].sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]))[0][0];
          setActiveId(topmost);
        }
      },
      { rootMargin: '-88px 0px -65% 0px', threshold: [0, 1] },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sections]);

  const handleJump = (e, id) => {
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    setActiveId(id);
    setTocOpen(false);
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (window.history?.replaceState) window.history.replaceState(null, '', `#${id}`);
  };

  return (
    <div className="legal">
      <header className="legal-top">
        <div className="legal-top-inner">
          <div className="legal-top-left">
            <Link to={backTo} className="brand brand-plain">
              <span className="brand-logo"><Icon name="box" size={18} /></span>
              <span>Dropship Assistant</span>
            </Link>
          </div>
          <div className="legal-top-right">
            <Link to={backTo} className="legal-back">{backLabel}</Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className={`legal-shell${sections.length ? ' has-toc' : ''}`}>
        {sections.length > 0 && (
          <aside className="legal-toc-col" aria-label="Mục lục trang">
            <nav className="legal-toc-desktop">
              <p className="legal-toc-title">Mục lục</p>
              <ol>
                {sections.map((s) => (
                  <li key={s.id}>
                    <a
                      href={`#${s.id}`}
                      className={activeId === s.id ? 'is-active' : ''}
                      onClick={(e) => handleJump(e, s.id)}
                    >
                      {s.label}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>
        )}

        <main className="legal-main">
          <article className="legal-body">
            <header className="legal-head">
              <h1>{title}</h1>
              <p className="legal-meta">Có hiệu lực từ <strong>{EFFECTIVE_DATE}</strong></p>
              {subtitle && <p className="legal-subtitle">{subtitle}</p>}
            </header>

            {sections.length > 0 && (
              <details
                className="legal-toc-mobile"
                open={tocOpen}
                onToggle={(e) => setTocOpen(e.currentTarget.open)}
              >
                <summary>
                  <span>Mục lục nội dung</span>
                  <Icon name="chevronDown" size={16} />
                </summary>
                <ol>
                  {sections.map((s) => (
                    <li key={s.id}>
                      <a
                        href={`#${s.id}`}
                        className={activeId === s.id ? 'is-active' : ''}
                        onClick={(e) => handleJump(e, s.id)}
                      >
                        {s.label}
                      </a>
                    </li>
                  ))}
                </ol>
              </details>
            )}

            <div className="legal-content">{children}</div>

            <footer className="legal-nav">
              <div className="legal-nav-links">
                <Link to="/privacy">Chính sách bảo mật</Link>
                <Link to="/terms">Điều khoản sử dụng</Link>
                <Link to={backTo}>{backLabel}</Link>
              </div>
            </footer>
          </article>
        </main>
      </div>
    </div>
  );
}

/** Link nhỏ dùng ở chân trang đăng nhập/đăng ký và sidebar; mở tab mới để không mất dữ liệu đang nhập. */
export function LegalLinks({ className = '' }) {
  return (
    <p className={`legal-links small ${className}`}>
      <a href="/privacy" target="_blank" rel="noopener noreferrer">Chính sách bảo mật</a>
      <span aria-hidden="true"> · </span>
      <a href="/terms" target="_blank" rel="noopener noreferrer">Điều khoản sử dụng</a>
    </p>
  );
}
