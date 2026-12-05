import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import ThemeToggle from '../components/ThemeToggle';
import LandingArt from './LandingArt';
import LandingMock, { ScoreBar } from './LandingMock';
import { visualOf } from '../utils/categoryArt';
import {
  BENEFITS, CONS, FEATURES, FOOTER_FEATURES, FOOTER_SUPPORT, HERO_FACTS, LANDING_CATEGORIES, MODEL_STEPS, NAV, PROS,
  START_STEPS, contactItems,
} from './landingData';
import '../styles/landing.css';

/**
 * Trang giới thiệu công khai ở "/" khi chưa đăng nhập. Viết theo góc nhìn người bán nhỏ: làm gì để được lợi ích gì.
 * Phần mở đầu luôn nền tối; các mục bên dưới theo giao diện sáng/tối. Không gọi API; nội dung và số liệu minh họa
 * ở landingData.js. Đã đăng nhập thì App.jsx chuyển thẳng về trang chủ của vai trò.
 * Hiệu ứng: vào trang (CSS, chạy một lần), hiện dần khi cuộn tới (IntersectionObserver), tắt hết khi giảm chuyển động.
 * Màu: cam thương hiệu + trung tính; xanh lá chỉ cho nghĩa "lãi/tốt". Không chữ gradient, không nhãn chữ hoa trên tiêu đề.
 */

const FAQ = [
  { q: 'Có mất phí không?', a: 'Hiện tại bạn đăng ký và dùng tất cả chức năng mà không mất phí.' },
  { q: 'Hệ thống có tự đăng bán lên sàn không?',
    a: 'Không. Hệ thống giúp bạn chọn sản phẩm, chuẩn bị và kiểm tra nội dung. Bạn tự sao chép nội dung và đăng lên sàn hoặc kênh bán của mình; đơn hàng, thanh toán và giao vận bạn xử lý ngoài hệ thống.' },
  { q: 'Kết quả AI có chắc chắn đúng không?',
    a: 'Không. Điểm tiềm năng là ước tính dựa trên dữ liệu bạn nhập, nội dung do AI viết có thể sai hoặc thiếu, và kiểm tra tuân thủ dựa trên bộ quy tắc từ khóa nên có thể bỏ sót. Hãy xem đây là gợi ý và tự xem lại trước khi dùng.' },
  { q: 'Dữ liệu của tôi có bị người khác xem không?',
    a: (<>Mỗi tài khoản chỉ xem được dữ liệu của mình. Quản trị viên chỉ thấy email và trạng thái tài khoản, không có màn hình xem sản phẩm hay số liệu kinh doanh của bạn. Khi bạn tạo nội dung bằng AI, tên, danh mục và mô tả sản phẩm được gửi tới Google Gemini để sinh nội dung. Chi tiết xem <Link to="/privacy">Chính sách bảo mật</Link>.</>) },
];

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Hiện dần khi cuộn tới, mỗi phần một lần. Chỉ ẩn trước khi có IntersectionObserver (lỗi JS thì nội dung vẫn hiện). */
function useReveal(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || reducedMotion() || typeof IntersectionObserver === 'undefined') return undefined;
    const items = [...root.querySelectorAll('.lp-reveal')];
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    root.classList.add('is-armed');
    items.forEach((el) => io.observe(el));
    return () => { io.disconnect(); root.classList.remove('is-armed'); };
  }, [rootRef]);
}

function Brand() {
  return (
    <Link to="/" className="lp-brand">
      <span className="lp-brand-logo" aria-hidden="true"><Icon name="box" size={18} /></span>
      <span className="lp-brand-name">Dropship Assistant</span>
    </Link>
  );
}

function TopBar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const btnRef = useRef(null);
  const navRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Menu màn hình hẹp: Esc đóng và trả focus về nút; bấm ra ngoài thì đóng.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus(); } };
    const onDown = (e) => {
      if (!navRef.current?.contains(e.target) && !btnRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
  }, [open]);

  return (
    <header className={`lp-top lp-in${scrolled ? ' is-scrolled' : ''}`} style={{ '--i': 0 }}>
      <div className="lp-pill">
        <Brand />
        <nav id="lp-nav" ref={navRef} className={`lp-nav${open ? ' is-open' : ''}`} aria-label="Các mục của trang">
          <ul>
            {NAV.map((n) => (
              <li key={n.id}><a href={`#${n.id}`} onClick={() => setOpen(false)}>{n.label}</a></li>
            ))}
          </ul>
        </nav>
        <div className="lp-top-actions">
          <ThemeToggle />
          <Link to="/login" className="lp-btn lp-btn-line lp-btn-sm">Đăng nhập</Link>
          <Link to="/register" className="lp-btn lp-btn-primary lp-btn-sm">Đăng ký</Link>
          <button type="button" ref={btnRef} className="lp-menu-btn" aria-controls="lp-nav" aria-expanded={open}
            aria-label={open ? 'Đóng menu mục' : 'Mở menu mục'} onClick={() => setOpen((v) => !v)}>
            <Icon name={open ? 'close' : 'menu'} size={20} />
          </button>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="lp-hero" aria-labelledby="lp-title">
      <div className="lp-hero-bg" aria-hidden="true"><span className="lp-orb" /><span className="lp-grid-dots" /></div>
      <div className="lp-wrap lp-hero-intro">
        <h1 id="lp-title" className="lp-in" style={{ '--i': 2 }}>
          <span>Trợ lý thông minh cho</span> <span className="lp-h1-acc">người bán Dropshipping</span>
        </h1>
        <p className="lp-hero-desc lp-in" style={{ '--i': 3 }}>
          Tìm sản phẩm đáng bán, viết nội dung, kiểm tra vi phạm và theo dõi lãi lỗ, tất cả ở một nơi.
        </p>
        <div className="lp-hero-cta lp-in" style={{ '--i': 4 }}>
          <Link to="/register" className="lp-btn lp-btn-primary">Bắt đầu miễn phí<Icon name="arrowRight" size={16} /></Link>
          <a href="#cach-hoat-dong" className="lp-btn lp-btn-line">Xem cách hoạt động</a>
        </div>
        <ul className="lp-facts lp-in" style={{ '--i': 5 }} aria-label="Tóm tắt">
          {HERO_FACTS.map((f) => <li key={f}>{f}</li>)}
        </ul>
      </div>
      <div className="lp-wrap lp-hero-mock lp-in lp-in-far" style={{ '--i': 6 }}><LandingMock /></div>
    </section>
  );
}

function CategoryPill({ name }) {
  const v = visualOf(name, '');
  return (
    <li className="lp-chip">
      <span className="lp-chip-ico" aria-hidden="true"><Icon name={v.type === 'icon' ? v.icon : 'gem'} size={15} /></span>{name}
    </li>
  );
}

function Marquee() {
  return (
    <section className="lp-marquee-sec lp-reveal" aria-labelledby="lp-cat-title">
      <div className="lp-wrap"><h2 id="lp-cat-title" className="lp-strip-title">Sản phẩm có sẵn trong Kho, đã dịch tiếng Việt</h2></div>
      <div className="lp-marquee" tabIndex={0} role="region" aria-labelledby="lp-cat-title">
        <div className="lp-marquee-track">
          <ul aria-label={`${LANDING_CATEGORIES.length} danh mục`}>{LANDING_CATEGORIES.map((c) => <CategoryPill key={c} name={c} />)}</ul>
          {/* Bản sao để chạy vòng liền mạch, trình đọc màn hình bỏ qua */}
          <ul aria-hidden="true" className="lp-marquee-dup">{LANDING_CATEGORIES.map((c) => <CategoryPill key={c} name={c} />)}</ul>
        </div>
      </div>
    </section>
  );
}

function SectionHead({ id, title, lead }) {
  return (
    <div className="lp-head lp-reveal">
      <h2 id={id} className="lp-h2">{title}</h2>
      {lead && <p className="lp-lead">{lead}</p>}
    </div>
  );
}

/** Cột doanh thu và lợi nhuận theo tuần trang trí cho thẻ "Theo dõi lãi lỗ theo tuần" (không phải dữ liệu), màu như Trang chủ. */
const WEEKS = [[48, 14], [62, 22], [55, 16], [78, 30], [70, 26], [92, 38]];

/** Icon cùng hàng, bên trái tiêu đề thẻ (không đặt ô icon chồng trên tiêu đề). */
function CardHead({ icon, as: H = 'h3', children }) {
  return (
    <div className="lp-card-head">
      <span className="lp-ico" aria-hidden="true"><Icon name={icon} size={20} /></span>
      <H>{children}</H>
    </div>
  );
}

function Benefits() {
  return (
    <section id="loi-ich" className="lp-section" aria-labelledby="lp-benefits-title">
      <div className="lp-wrap">
        <SectionHead id="lp-benefits-title" title="Bạn được gì khi dùng hệ thống"
          lead="Dành cho người bán cá nhân và cửa hàng nhỏ: bớt đoán mò, bớt việc tay, biết rõ lãi lỗ." />
        <ul className="lp-bento">
          {BENEFITS.map((b, i) => (
            <li key={b.key} id={b.anchor} className={`lp-tile lp-tile-${b.size} lp-reveal`} style={{ '--d': `${i * 60}ms` }}>
              <CardHead icon={b.icon}>{b.title}</CardHead>
              <p>{b.text}</p>
              <ul className="lp-ticks">{b.bullets.map((t) => <li key={t}><Icon name="check" size={14} />{t}</li>)}</ul>
              {b.key === 'research' && (
                <div className="lp-tile-demo" aria-hidden="true">
                  <ScoreBar small />
                  <span className="lp-legend"><span><i className="lp-seg-1" />Lợi nhuận</span><span><i className="lp-seg-2" />Nhu cầu</span><span><i className="lp-seg-3" />Ít cạnh tranh</span></span>
                </div>
              )}
              {b.key === 'finance' && (
                <div className="lp-weeks-box" aria-hidden="true">
                  <span className="lp-weeks">
                    {WEEKS.map(([rev, profit], k) => (
                      <span key={k} className="lp-week"><i className="lp-bar-rev" style={{ height: `${rev}%` }} /><i className="lp-bar-profit" style={{ height: `${profit}%` }} /></span>
                    ))}
                  </span>
                  <span className="lp-legend"><span><i className="lp-bar-rev" />Doanh thu</span><span><i className="lp-bar-profit" />Lợi nhuận</span></span>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function IoList({ input, output }) {
  return (
    <dl className="lp-io">
      <div className="lp-io-in"><dt>Bạn cần làm</dt><dd>{input}</dd></div>
      <span className="lp-io-arrow" aria-hidden="true"><Icon name="arrowRight" size={16} /></span>
      <div className="lp-io-out"><dt>Bạn nhận được</dt><dd>{output}</dd></div>
    </dl>
  );
}

function HowItWorks() {
  return (
    <section id="cach-hoat-dong" className="lp-section lp-section-alt" aria-labelledby="lp-how-title">
      <div className="lp-wrap">
        <SectionHead id="lp-how-title" title="Bắt đầu trong 3 bước"
          lead="Mỗi bước ghi rõ bạn cần làm gì và nhận được gì, từ chọn sản phẩm đến theo dõi lãi lỗ." />
        <ol className="lp-timeline lp-reveal">
          {START_STEPS.map((s, i) => (
            <li key={s.title} className="lp-tl-step" style={{ '--d': `${200 + i * 180}ms` }}>
              <span className="lp-tl-no" aria-hidden="true">{i + 1}</span>
              <div className="lp-tl-card">
                <h3><span className="sr-only">Bước {i + 1}: </span>{s.title}</h3>
                <IoList input={s.input} output={s.output} />
              </div>
            </li>
          ))}
        </ol>

        <h3 id="lp-five-title" className="lp-h3 lp-reveal">5 bước cho mỗi sản phẩm</h3>
        <ol className="lp-five" aria-labelledby="lp-five-title">
          {FEATURES.map((f, i) => (
            <li key={f.title} className="lp-five-card lp-reveal" style={{ '--d': `${i * 60}ms` }}>
              <div className="lp-five-top">
                <CardHead icon={f.icon} as="h4"><span className="sr-only">Bước {i + 1}: </span>{f.title}</CardHead>
                <span className="lp-five-no" aria-hidden="true">Bước {i + 1}</span>
              </div>
              <IoList input={f.input} output={f.output} />
            </li>
          ))}
        </ol>

        <aside className="lp-note lp-reveal" aria-label="Lưu ý">
          <Icon name="info" size={20} />
          <p><strong>Lưu ý:</strong> điểm phân tích, nội dung do AI tạo và cảnh báo tuân thủ chỉ mang tính gợi ý. Hệ thống không đăng bán thay bạn, không xử lý đơn hàng, thanh toán hay giao vận.</p>
        </aside>
      </div>
    </section>
  );
}

function Dropshipping() {
  return (
    <section id="dropshipping" className="lp-section" aria-labelledby="lp-ds-title">
      <div className="lp-wrap">
        <div className="lp-ds lp-reveal">
          <SectionHead id="lp-ds-title" title="Dropshipping là gì?"
            lead="Dropshipping là mô hình bán hàng không cần giữ kho. Người bán đăng sản phẩm; khi có đơn, người bán đặt hàng với nhà cung cấp và nhà cung cấp giao thẳng cho khách." />
          <ol className="lp-model" aria-label="Một đơn hàng Dropshipping đi qua 4 bước">
            {MODEL_STEPS.map((s, i) => (
              <li key={s.text} className="lp-model-step">
                <span className="lp-model-art"><LandingArt kind={s.art} /></span>
                <span className="lp-model-no" aria-hidden="true">{i + 1}</span>
                <p>{s.text}</p>
                {i < MODEL_STEPS.length - 1 && <span className="lp-model-arrow" aria-hidden="true"><Icon name="arrowRight" size={18} /></span>}
              </li>
            ))}
          </ol>
          <div className="lp-procon">
            <div className="lp-pc lp-pc-pro">
              <h3><Icon name="check" size={18} />Ưu điểm</h3>
              <ul>{PROS.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
            <div className="lp-pc lp-pc-con">
              <h3><Icon name="alert" size={18} />Khó khăn</h3>
              <ul>{CONS.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={`lp-faq-item${open ? ' is-open' : ''}`}>
      <h3>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          <span>{q}</span><Icon name="chevronDown" size={18} />
        </button>
      </h3>
      <div id={id} className="lp-faq-panel" role="region" aria-label={q} inert={open ? undefined : ''}>
        <div><p>{a}</p></div>
      </div>
    </div>
  );
}

function Faq() {
  return (
    <section id="hoi-dap" className="lp-section lp-section-alt" aria-labelledby="lp-faq-title">
      <div className="lp-wrap lp-faq-wrap">
        <SectionHead id="lp-faq-title" title="Câu hỏi thường gặp" />
        <div className="lp-faq lp-reveal">{FAQ.map((f) => <FaqItem key={f.q} q={f.q} a={f.a} />)}</div>
      </div>
    </section>
  );
}

function FootLink({ item }) {
  return item.to ? <Link to={item.to}>{item.label}</Link> : <a href={item.href}>{item.label}</a>;
}

/**
 * Chân trang luôn nền tối (khép trang, đồng bộ phần mở đầu). Chỉ liên kết có thật.
 * Cột "Liên hệ" lấy từ SITE_CONTACT (landingData.js): dòng trống thì ẩn, cả cột trống thì ẩn cột (còn 4 cột).
 */
function Footer() {
  const contacts = contactItems();
  const toTop = () => {
    window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    document.getElementById('lp-main')?.focus({ preventScroll: true });
  };
  return (
    <footer className="lp-foot">
      <div className="lp-wrap">
        <div className={`lp-foot-grid${contacts.length ? ' lp-foot-grid-5' : ''}`}>
          <div className="lp-foot-about">
            <Brand />
            <p>Trợ lý AI giúp người bán dropshipping nhỏ chọn sản phẩm, viết nội dung, kiểm tra vi phạm và theo dõi lãi lỗ.</p>
            <Link to="/register" className="lp-btn lp-btn-primary lp-btn-sm">Đăng ký miễn phí</Link>
          </div>
          <nav className="lp-foot-col" aria-labelledby="lp-f-features">
            <h2 id="lp-f-features">Tính năng</h2>
            <ul>{FOOTER_FEATURES.map((f) => <li key={f.label}><FootLink item={f} /></li>)}</ul>
          </nav>
          <nav className="lp-foot-col" aria-labelledby="lp-f-support">
            <h2 id="lp-f-support">Hỗ trợ</h2>
            <ul>{FOOTER_SUPPORT.map((f) => <li key={f.label}><FootLink item={f} /></li>)}</ul>
          </nav>
          <nav className="lp-foot-col" aria-labelledby="lp-f-info">
            <h2 id="lp-f-info">Thông tin</h2>
            <ul>
              <li><Link to="/privacy">Chính sách bảo mật</Link></li>
              <li><Link to="/terms">Điều khoản sử dụng</Link></li>
            </ul>
          </nav>
          {contacts.length > 0 && (
            <nav className="lp-foot-col" aria-labelledby="lp-f-contact">
              <h2 id="lp-f-contact">Liên hệ</h2>
              <ul>
                {contacts.map((c) => (
                  <li key={c.key}>{c.href ? <a href={c.href}>{c.label}</a> : <span className="lp-foot-text">{c.label}</span>}</li>
                ))}
              </ul>
            </nav>
          )}
        </div>
        <div className="lp-foot-bottom">
          <p>© 2026 Dropship Assistant</p>
          <button type="button" className="lp-totop" onClick={toTop}>Lên đầu trang<Icon name="arrowRight" size={16} /></button>
        </div>
      </div>
    </footer>
  );
}

export default function LandingPage() {
  const rootRef = useRef(null);
  useReveal(rootRef);
  return (
    <div className="lp" ref={rootRef}>
      <a className="lp-skip" href="#lp-main">Bỏ qua, tới nội dung chính</a>
      <TopBar />

      <main id="lp-main" tabIndex={-1}>
        <Hero />
        <Marquee />
        <Benefits />
        <HowItWorks />
        <Dropshipping />
        <Faq />

        <section className="lp-section lp-cta-sec" aria-labelledby="lp-cta-title">
          <div className="lp-wrap">
            <div className="lp-cta lp-reveal">
              <span className="lp-orb" aria-hidden="true" />
              <h2 id="lp-cta-title">Bắt đầu với sản phẩm đầu tiên của bạn</h2>
              <p>Tạo tài khoản, chọn một sản phẩm trong Kho và đi hết 5 bước.</p>
              <div className="lp-hero-cta">
                <Link to="/register" className="lp-btn lp-btn-primary">Đăng ký miễn phí<Icon name="arrowRight" size={16} /></Link>
                <Link to="/login" className="lp-btn lp-btn-line">Đăng nhập</Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
