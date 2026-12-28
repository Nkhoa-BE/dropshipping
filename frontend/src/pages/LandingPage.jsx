import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import ThemeToggle from '../components/ThemeToggle';
import { homeFor, useAuth } from '../auth/AuthContext';
import LandingArt from './LandingArt';
import LandingMock, { MockImage, ScoreBar } from './LandingMock';
import { visualOf } from '../utils/categoryArt';
import { formatDecimal, formatVnd } from '../utils/format';
import {
  ADVICE, ASSISTANT_TOPICS, BENEFITS, CATALOG_SIZE, CATEGORY_COUNTS, CHALLENGES, FOOTER_FEATURES, FOOTER_SUPPORT, HERO_FACTS,
  LANDING_CATEGORIES, MODEL_STEPS, NAV, PROCESS, SAMPLE_CHAT, SAMPLE_PARTS, SAMPLE_PRODUCTS, SAMPLE_TOTAL, contactItems, contributionOf,
} from './landingData';
import '../styles/landing.css';

/**
 * Trang giới thiệu công khai ở "/". Chỉ mô tả chức năng đang có, nói rõ phần nào do AI làm và phần nào là quy tắc.
 * Phần mở đầu và mục Trợ lý AI luôn nền tối; các mục bên dưới theo giao diện sáng/tối. Không gọi API; nội dung và số liệu minh họa
 * ở landingData.js. Đã đăng nhập thì vẫn hiện, nút đăng ký/đăng nhập đổi thành "Vào trang làm việc".
 * Hiệu ứng: vào trang (CSS, chạy một lần), hiện dần khi cuộn tới (IntersectionObserver), tắt hết khi giảm chuyển động.
 * Màu: cam thương hiệu + trung tính; xanh lá chỉ cho nghĩa "lãi/tốt". Không chữ gradient, không nhãn chữ hoa trên tiêu đề.
 */

const FAQ = [
  { q: 'Sử dụng hệ thống có mất phí không?', a: 'Hiện tại bạn đăng ký và dùng các chức năng mà không mất phí.' },
  { q: 'Hệ thống có tự đăng bán lên sàn không?',
    a: 'Không. Hệ thống hỗ trợ chọn sản phẩm, chuẩn bị và kiểm tra nội dung. Bạn tự sao chép nội dung và đăng lên kênh bán của mình. Đơn hàng, thanh toán và giao vận được xử lý ngoài hệ thống.' },
  { q: 'Chức năng nào sử dụng AI?',
    a: 'Google Gemini tạo nội dung, gợi ý câu sửa khi có cảnh báo và trả lời trong Trợ lý AI. Phân tích sản phẩm dùng mô hình ngôn ngữ chạy trên máy chủ của hệ thống để tìm sản phẩm tương tự, sau đó tính điểm theo công thức. Kiểm tra tuân thủ, cố vấn tài chính và số liệu lãi lỗ được xử lý bằng quy tắc, không dùng AI.' },
  { q: 'Kết quả phân tích và kiểm tra có chính xác tuyệt đối không?',
    a: 'Không. Điểm phân tích dùng để so sánh các sản phẩm với nhau, không phải dự báo doanh số. Nội dung và câu trả lời do AI tạo có thể sai hoặc thiếu. Kiểm tra tuân thủ dựa trên bộ quy tắc nên có thể bỏ sót, và không phải ý kiến pháp lý. Bạn nên xem lại trước khi sử dụng.' },
  { q: 'Ai xem được dữ liệu của tôi?',
    a: (<>Người bán khác không xem được sản phẩm và số liệu của bạn. Quản trị viên thấy email, trạng thái, ngày tạo tài khoản và số liệu sử dụng chung; hệ thống không có màn hình để quản trị viên xem sản phẩm hay kết quả kinh doanh của từng người bán. Xem thêm <Link to="/privacy">Chính sách bảo mật</Link> và <Link to="/terms">Điều khoản sử dụng</Link>.</>) },
  { q: 'Dữ liệu nào được gửi tới Google Gemini?',
    a: 'Khi tạo nội dung: tên, danh mục và mô tả sản phẩm. Khi yêu cầu gợi ý chỉnh sửa, hệ thống gửi phần nội dung có cảnh báo và các thông tin liên quan cần thiết để đề xuất cách sửa (ngoại trừ các mục thuộc nhóm hàng cấm/hàng giả). Khi hỏi Trợ lý AI: câu hỏi, tối đa 6 tin nhắn gần nhất (đã che mẫu email và số điện thoại), thông tin sản phẩm đang xem (gồm giá bán, giá vốn, điểm AI) và số liệu kinh doanh 30 ngày gần nhất. Không nên nhập thông tin cá nhân hoặc nhạy cảm vào mô tả sản phẩm, nội dung bán hàng hay khung chat.' },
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
    }, { rootMargin: '0px 0px -8% 0px' });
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

/** Nút đăng ký/đăng nhập (children); đã đăng nhập thì thay bằng một nút về trang chủ của vai trò. */
function AuthCta({ small = false, children }) {
  const { user } = useAuth();
  if (!user) return children;
  return (
    <Link to={homeFor(user.role)} className={`lp-btn lp-btn-primary${small ? ' lp-btn-sm' : ''}`}>
      Vào trang làm việc{!small && <Icon name="arrowRight" size={16} />}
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
          <AuthCta small>
            <Link to="/login" className="lp-btn lp-btn-line lp-btn-sm">Đăng nhập</Link>
            <Link to="/register" className="lp-btn lp-btn-primary lp-btn-sm">Đăng ký</Link>
          </AuthCta>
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
          <span>{'Nền tảng hỗ\u00a0trợ kinh\u00a0doanh'}</span> <span className="lp-h1-acc">{'Dropshipping thông\u00a0minh'}</span>
        </h1>
        <p className="lp-hero-desc lp-in" style={{ '--i': 3 }}>
          Phân tích sản phẩm, tạo nội dung bằng AI, kiểm tra tuân thủ và theo dõi lợi nhuận trên cùng một nền tảng.
        </p>
        <div className="lp-hero-cta lp-in" style={{ '--i': 4 }}>
          <AuthCta><Link to="/register" className="lp-btn lp-btn-primary">Bắt đầu miễn phí<Icon name="arrowRight" size={16} /></Link></AuthCta>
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

function Categories() {
  return (
    <section id="kho-san-pham" className="lp-section lp-cat-sec" aria-labelledby="lp-cat-title">
      <div className="lp-wrap">
        <SectionHead id="lp-cat-title" title="Khám phá kho sản phẩm"
          lead="Tham khảo sản phẩm thuộc nhiều danh mục với thông tin mô tả bằng tiếng Việt." />
        <ul className="lp-cats lp-reveal" aria-label={`${LANDING_CATEGORIES.length} danh mục, ${CATALOG_SIZE} sản phẩm`}>
          {LANDING_CATEGORIES.map((c) => {
            const v = visualOf(c, '');
            return (
              <li key={c}>
                <span className="lp-ico" aria-hidden="true"><Icon name={v.type === 'icon' ? v.icon : 'gem'} size={20} /></span>
                <span><strong>{c}</strong><small>{CATEGORY_COUNTS[c]} sản phẩm</small></span>
              </li>
            );
          })}
        </ul>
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

/** Cột doanh thu và lợi nhuận theo tuần trang trí cho thẻ Theo dõi tài chính (không phải dữ liệu), màu như Trang chủ. */
const WEEKS = [[48, 14], [62, 22], [55, 16], [78, 30], [70, 26], [92, 38], [84, 33], [100, 44]];

function CardHead({ icon, children }) {
  return (
    <div className="lp-card-head">
      <span className="lp-ico" aria-hidden="true"><Icon name={icon} size={20} /></span>
      <h3>{children}</h3>
    </div>
  );
}

/** Hình minh họa của từng thẻ tính năng, dựng theo giao diện thật; chỉ trang trí nên aria-hidden. */
const DEMOS = {
  research: () => (
    <div className="lp-demo lp-demo-score">
      <span className="lp-demo-total"><b>{formatDecimal(SAMPLE_TOTAL)}</b>/100<span>Điểm ví dụ của một sản phẩm trong Kho</span></span>
      <ScoreBar />
      <ul>
        {SAMPLE_PARTS.map((p, i) => (
          <li key={p.key}><i className={`lp-key lp-seg-${i + 1}`} />{p.label}<b>{formatDecimal(contributionOf(p))}</b></li>
        ))}
      </ul>
    </div>
  ),
  content: () => (
    <div className="lp-demo lp-demo-draft">
      <span className="lp-demo-label">Tiêu đề</span>
      <strong>Bát ăn đôi bằng sứ cho chó mèo</strong>
      <span className="lp-demo-label">Mô tả</span>
      <i className="lp-line" /><i className="lp-line lp-line-s" />
      <span className="lp-demo-tags"><em>#thucung</em><em>#batanchomeo</em></span>
    </div>
  ),
  compliance: () => (
    <div className="lp-demo lp-demo-check">
      <p>Sứ dễ lau rửa. <mark>Gọi 09xx xxx xxx</mark> để đặt hàng.</p>
      <span className="lp-demo-warn"><Icon name="alert" size={14} />Chứa số điện thoại</span>
      <span className="lp-demo-sub"><Icon name="pen" size={14} />Gợi ý: nhắn tin cho shop để đặt hàng.</span>
      <p>Chất lượng <mark className="is-warn">tốt nhất</mark>, bền và dễ dùng.</p>
      <span className="lp-demo-warn is-warn"><Icon name="alert" size={14} />Từ ngữ tuyệt đối, cần có căn cứ</span>
    </div>
  ),
  advisor: () => (
    <ul className="lp-demo lp-demo-advice">
      {ADVICE.map((a) => <li key={a.name}><i className={`lp-tone-${a.tone}`} /><strong>{a.name}</strong><span>{a.when}</span></li>)}
    </ul>
  ),
  catalog: () => (
    <ul className="lp-demo lp-demo-stock">
      {SAMPLE_PRODUCTS.slice(1, 4).map((p) => (
        <li key={p.referenceId}><span className="lp-stock-img"><MockImage p={p} /></span><span>{p.name}</span><b>{formatVnd(p.cost)}</b></li>
      ))}
    </ul>
  ),
  finance: () => (
    <div className="lp-demo lp-demo-weeks">
      <span className="lp-weeks">
        {WEEKS.map(([rev, profit], k) => (
          <span key={k} className="lp-week"><i className="lp-bar-rev" style={{ height: `${rev}%` }} /><i className="lp-bar-profit" style={{ height: `${profit}%` }} /></span>
        ))}
      </span>
      <span className="lp-legend"><span><i className="lp-key lp-bar-rev" />Doanh thu</span><span><i className="lp-key lp-bar-profit" />Lợi nhuận</span><span>Biểu đồ minh họa theo tuần</span></span>
    </div>
  ),
};

function Dropshipping() {
  const featureOf = (key) => BENEFITS.find((b) => b.key === key);
  return (
    <section id="dropshipping" className="lp-section lp-section-alt" aria-labelledby="lp-ds-title">
      <div className="lp-wrap lp-ds">
        <ol className="lp-model lp-reveal" aria-label="Một đơn hàng Dropshipping đi qua 4 bước">
          {MODEL_STEPS.map((s, i) => (
            <li key={s.text}>
              <LandingArt kind={s.art} />
              <p><span className="lp-model-no" aria-hidden="true">{i + 1}</span>{s.text}</p>
            </li>
          ))}
        </ol>
        <div className="lp-reveal">
          <h2 id="lp-ds-title" className="lp-h2">Dropshipping là gì?</h2>
          <p className="lp-lead">Mô hình bán hàng không cần nhập kho trước: khi có đơn, người bán đặt hàng với nhà cung cấp và nhà cung cấp giao thẳng cho khách. Vốn ban đầu thấp, nhưng người bán vẫn gặp một số khó khăn.</p>
          <ul className="lp-pains">
            {CHALLENGES.map((c) => {
              const f = featureOf(c.feature);
              return (
                <li key={c.feature}>
                  <span>{c.text}</span>
                  <a href={`#${f.anchor}`}>{f.title}<Icon name="arrowRight" size={14} /></a>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Benefits() {
  return (
    <section id="loi-ich" className="lp-section" aria-labelledby="lp-benefits-title">
      <div className="lp-wrap">
        <SectionHead id="lp-benefits-title" title="Công cụ hỗ trợ người bán Dropshipping"
          lead="Hỗ trợ người bán cá nhân và cửa hàng nhỏ trong quá trình lựa chọn sản phẩm, chuẩn bị nội dung và theo dõi hiệu quả kinh doanh." />
        <ul className="lp-bento">
          {BENEFITS.map((b) => {
            const Demo = DEMOS[b.key];
            return (
              <li key={b.key} id={b.anchor} className={`lp-tile lp-span-${b.span} lp-reveal`}>
                <CardHead icon={b.icon}>{b.title}</CardHead>
                <p>{b.text}</p>
                <div className="lp-tile-demo" aria-hidden="true"><Demo /></div>
                <p className="lp-how">{b.how}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** Hội thoại minh họa tĩnh theo giao diện khung chat thật (components/chat). KHÔNG gọi API, không có ô nhập thật. */
function SampleChat() {
  const c = SAMPLE_CHAT;
  const pct = (a, b) => `${formatDecimal((a / b) * 100, 0)}%`;
  return (
    <figure className="lp-chat lp-reveal">
      <div className="lp-chat-head"><span className="lp-chat-ico" aria-hidden="true"><Icon name="sparkle" size={16} /></span><strong>Trợ lý AI</strong><span>Hội thoại ví dụ</span></div>
      <ul className="lp-chat-body">
        <li className="is-user"><span className="sr-only">Người bán hỏi: </span>Sản phẩm này mỗi đơn lời bao nhiêu?</li>
        <li className="is-bot">
          <span className="sr-only">Trợ lý trả lời: </span>
          <p>Với giá bán {formatVnd(c.price)} và giá vốn {formatVnd(c.cost)}, mỗi đơn lãi <strong>{formatVnd(c.price - c.cost)}</strong>, biên lợi nhuận {pct(c.price - c.cost, c.price)}.</p>
          <p>Con số này chưa tính phí vận chuyển, quảng cáo, phí sàn và chi phí khác.</p>
          <small>Nguồn: Tài chính: lãi, lỗ, hòa vốn: Lãi một đơn hàng</small>
        </li>
        <li className="is-user"><span className="sr-only">Người bán hỏi: </span>Shop tôi đang lời hay lỗ?</li>
        <li className="is-bot">
          <span className="sr-only">Trợ lý trả lời: </span>
          <p>30 ngày gần nhất, shop đang lãi <strong>{formatVnd(c.revenue - c.expense)}</strong>: doanh thu {formatVnd(c.revenue)}, chi phí {formatVnd(c.expense)}.</p>
        </li>
      </ul>
      <figcaption>Số liệu trong hội thoại là ví dụ, không phải của người dùng thật.</figcaption>
    </figure>
  );
}

function Assistant() {
  return (
    <section id="tro-ly-ai" className="lp-section lp-ai" aria-labelledby="lp-ai-title">
      <div className="lp-ai-bg" aria-hidden="true">
        <span className="lp-orb" />
        <svg viewBox="0 0 1200 600" preserveAspectRatio="none"><path d="M0 470C260 470 330 180 600 220S960 430 1200 120" /><path d="M0 540C300 540 380 270 640 300S980 480 1200 210" /></svg>
      </div>
      <div className="lp-wrap lp-ai-grid">
        <div className="lp-reveal">
          <h2 id="lp-ai-title" className="lp-h2">Hỏi Trợ lý AI ngay trong lúc làm việc</h2>
          <p className="lp-lead">Trợ lý trả lời bằng tiếng Việt, dựa trên tài liệu hướng dẫn và số liệu trong tài khoản của bạn. Khi mở từ trang chi tiết, trợ lý biết bạn đang hỏi về sản phẩm nào.</p>
          <ul className="lp-topics">
            {ASSISTANT_TOPICS.map((x) => (
              <li key={x.title}><Icon name={x.icon} size={20} /><span><strong>{x.title}</strong><small>“{x.ask}”</small></span></li>
            ))}
          </ul>
          <p className="lp-ai-note">Dành cho tài khoản người bán. Câu trả lời do Gemini tạo, chỉ để tham khảo.</p>
        </div>
        <SampleChat />
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="cach-hoat-dong" className="lp-section" aria-labelledby="lp-how-title">
      <div className="lp-wrap">
        <SectionHead id="lp-how-title" title={'Quy trình quản\u00a0lý sản\u00a0phẩm'}
          lead="Bắt đầu với một sản phẩm từ Kho hoặc sản phẩm bạn tự thêm, sau đó thực hiện lần lượt 5 bước." />
        <ol className="lp-steps lp-reveal">
          {PROCESS.map((s, i) => (
            <li key={s.title} style={{ '--d': `${i * 70}ms` }}>
              <span className="lp-step-ico" aria-hidden="true"><Icon name={s.icon} size={22} /></span>
              <div>
                <span className="lp-step-no" aria-hidden="true">0{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="lp-note lp-reveal"><Icon name="info" size={18} /><span>Hệ thống không tự đăng bán, không xử lý đơn hàng, thanh toán hay giao vận. Kết quả phân tích và cảnh báo để tham khảo, quyết định cuối cùng thuộc về bạn.</span></p>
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
            <p>Nền tảng hỗ trợ người bán Dropshipping phân tích sản phẩm, tạo nội dung, kiểm tra tuân thủ và theo dõi tài chính.</p>
            <AuthCta small><Link to="/register" className="lp-btn lp-btn-primary lp-btn-sm">Đăng ký miễn phí</Link></AuthCta>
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
        <Categories />
        <Dropshipping />
        <Benefits />
        <Assistant />
        <HowItWorks />
        <Faq />

        <section className="lp-section lp-cta-sec" aria-labelledby="lp-cta-title">
          <div className="lp-wrap">
            <div className="lp-cta lp-reveal">
              <span className="lp-orb" aria-hidden="true" /><span className="lp-grid-dots" aria-hidden="true" />
              <h2 id="lp-cta-title">{'Bắt đầu quản\u00a0lý hoạt\u00a0động Dropshipping'}</h2>
              <p>Tạo tài khoản miễn phí để khám phá kho sản phẩm và trải nghiệm các công cụ hỗ trợ kinh doanh.</p>
              <div className="lp-hero-cta">
                <AuthCta>
                  <Link to="/register" className="lp-btn lp-btn-primary">Đăng ký miễn phí<Icon name="arrowRight" size={16} /></Link>
                  <Link to="/login" className="lp-btn lp-btn-line">Đăng nhập</Link>
                </AuthCta>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
