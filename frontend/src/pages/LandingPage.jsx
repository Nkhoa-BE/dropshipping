import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import ThemeToggle from '../components/ThemeToggle';
import LandingArt from './LandingArt';
import '../styles/landing.css';

/**
 * Trang giới thiệu công khai ở "/" khi chưa đăng nhập (góp ý hội đồng giữa kỳ: web hướng tới cả người mới
 * tìm hiểu Dropshipping). Viết theo góc nhìn người bán: làm gì để được lợi ích gì; nhấn giá trị (giá, lợi nhuận,
 * nhu cầu, điểm), không lấy nguồn gốc dữ liệu làm điểm chính và không ghi cứng số lượng dữ liệu tham chiếu.
 * Chỉ mô tả chức năng ĐANG CÓ; không gọi API nào. Đã đăng nhập thì App.jsx chuyển thẳng về trang chủ của vai trò.
 */

const NAV = [
  { id: 'dropshipping', label: 'Dropshipping là gì' },
  { id: 'ho-tro', label: 'Cách hệ thống hỗ trợ' },
  { id: 'hoi-dap', label: 'Câu hỏi thường gặp' },
];

const MODEL_STEPS = [
  { art: 'list', text: 'Người bán đăng sản phẩm' },
  { art: 'order', text: 'Khách đặt hàng và thanh toán cho người bán' },
  { art: 'supplier', text: 'Người bán đặt hàng với nhà cung cấp' },
  { art: 'ship', text: 'Nhà cung cấp giao hàng cho khách' },
];

const PROS = ['Không cần vốn nhập kho', 'Bắt đầu nhanh', 'Dễ thử nhiều sản phẩm'];
const CONS = [
  'Khó biết sản phẩm nào tiềm năng',
  'Tốn thời gian viết nội dung',
  'Dễ vi phạm quy định quảng cáo, chính sách sàn',
  'Khó theo dõi lãi lỗ',
];

/** Phần mở đầu: người bán được gì (cá nhân, doanh nghiệp nhỏ). Chỉ nêu điều hệ thống làm được. */
const BENEFITS = [
  { icon: 'trophy', text: 'Biết nên ưu tiên bán sản phẩm nào, nhờ điểm tiềm năng 0–100 và thứ hạng.' },
  { icon: 'pen', text: 'Có sẵn tiêu đề, mô tả, từ khóa, hashtag tiếng Việt để đăng bán.' },
  { icon: 'shield', text: 'Giảm rủi ro nội dung vi phạm quy định quảng cáo và chính sách sàn.' },
  { icon: 'wallet', text: 'Biết sản phẩm nào đang lãi, sản phẩm nào đang lỗ.' },
  { icon: 'store', text: 'Bắt đầu nhanh từ Kho sản phẩm tham khảo có sẵn giá nhập và nhà cung cấp.' },
];

const START_STEPS = [
  { title: 'Đăng ký tài khoản', text: 'Chỉ cần email và mật khẩu.' },
  { title: 'Chọn sản phẩm từ Kho hoặc tự thêm sản phẩm', text: 'Sản phẩm trong Kho có sẵn giá nhập và nhà cung cấp; sản phẩm của riêng bạn thì tự nhập tên và giá bán.' },
  { title: 'Đi qua 5 bước cho mỗi sản phẩm', text: 'Nguồn hàng, phân tích AI, nội dung, tuân thủ, tài chính. Chi tiết từng bước ở các thẻ bên dưới.' },
];

// "Bạn cần làm" dùng đúng nhãn nút trong ứng dụng để người bán nhận ra khi bắt đầu dùng
const CATALOG = {
  icon: 'store',
  title: 'Kho sản phẩm',
  input: 'Duyệt kho theo danh mục, xem giá nhập và giá gợi ý, bấm “Chọn bán” món bạn muốn bán.',
  output: 'Sản phẩm vào danh sách của bạn, đã gắn sẵn nhà cung cấp, kèm điểm tham khảo.',
};

const FEATURES = [
  { icon: 'truck', title: 'Nguồn hàng', input: 'Thêm nhà cung cấp và giá nhập, bấm “Áp dụng làm giá vốn” cho giá bạn chọn.',
    output: 'Giá vốn để tính lợi nhuận, so được giá giữa các nguồn.' },
  { icon: 'chart', title: 'Phân tích AI', input: 'Nhập giá bán và chọn giá vốn từ nhà cung cấp, rồi bấm “Phân tích bằng AI”.',
    output: 'Điểm tiềm năng 0–100, thứ hạng trong các sản phẩm của bạn và các sản phẩm tương tự để so sánh.' },
  { icon: 'pen', title: 'Nội dung AI', input: 'Bấm “Tạo nội dung bằng AI”, đọc lại và sửa bản nháp.',
    output: 'Tiêu đề, mô tả, từ khóa, hashtag tiếng Việt, sao chép để đăng bán.' },
  { icon: 'shield', title: 'Kiểm tra tuân thủ', input: 'Bấm “Kiểm tra tuân thủ” cho bản nội dung, sửa theo cảnh báo.',
    output: 'Cảnh báo đúng vị trí vi phạm, mức độ và căn cứ; bản đạt thì bấm “Đánh dấu sẵn sàng”.' },
  { icon: 'wallet', title: 'Tài chính', input: 'Ghi các khoản chi phí và doanh thu của sản phẩm.',
    output: 'Lợi nhuận, biên lợi nhuận, cảnh báo sản phẩm đang lỗ.' },
];

const FAQ = [
  { q: 'Có mất phí không?', a: 'Hiện tại bạn đăng ký và dùng tất cả chức năng mà không mất phí.' },
  { q: 'Hệ thống có tự đăng bán lên sàn không?',
    a: 'Không. Hệ thống giúp bạn chọn sản phẩm, chuẩn bị và kiểm tra nội dung. Bạn tự sao chép nội dung và đăng lên sàn hoặc kênh bán của mình; đơn hàng, thanh toán và giao vận bạn xử lý ngoài hệ thống.' },
  { q: 'Kết quả AI có chắc chắn đúng không?',
    a: 'Không. Điểm tiềm năng là ước tính dựa trên dữ liệu bạn nhập, nội dung do AI viết có thể sai hoặc thiếu, và kiểm tra tuân thủ dựa trên bộ quy tắc từ khóa nên có thể bỏ sót. Hãy xem đây là gợi ý và tự xem lại trước khi dùng.' },
  { q: 'Dữ liệu của tôi có bị người khác xem không?',
    a: (<>Mỗi tài khoản chỉ xem được dữ liệu của mình. Quản trị viên chỉ thấy email và trạng thái tài khoản, không có màn hình xem sản phẩm hay số liệu kinh doanh của bạn. Khi bạn tạo nội dung bằng AI, tên, danh mục và mô tả sản phẩm được gửi tới Google Gemini để sinh nội dung. Chi tiết xem <Link to="/privacy">Chính sách bảo mật</Link>.</>) },
];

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
  const btnRef = useRef(null);
  const navRef = useRef(null);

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
    <header className="lp-top">
      <div className="lp-wrap lp-top-row">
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
          <Link to="/login" className="btn btn-secondary lp-top-btn">Đăng nhập</Link>
          <Link to="/register" className="btn btn-primary lp-top-btn">Đăng ký</Link>
          <button type="button" ref={btnRef} className="icon-btn lp-menu-btn" aria-controls="lp-nav" aria-expanded={open}
            aria-label={open ? 'Đóng menu mục' : 'Mở menu mục'} onClick={() => setOpen((v) => !v)}>
            <Icon name={open ? 'close' : 'menu'} size={20} />
          </button>
        </div>
      </div>
    </header>
  );
}

/** Minh họa phần mở đầu: một sản phẩm đi qua quy trình. Chỉ trang trí, số liệu không phải dữ liệu thật. */
function HeroArt() {
  return (
    <div className="lp-hero-art" aria-hidden="true">
      <div className="lp-mock">
        <div className="lp-mock-head">
          <span className="lp-mock-thumb"><Icon name="laptop" size={20} /></span>
          <div>
            <p className="lp-mock-name">Giá đỡ laptop gấp gọn</p>
            <p className="lp-mock-sub">Điểm tiềm năng</p>
          </div>
          <span className="lp-mock-score">82<small>/100</small></span>
        </div>
        <div className="lp-mock-bar"><span style={{ width: '82%' }} /></div>
        <ul className="lp-mock-steps">
          {FEATURES.map((f, i) => (
            <li key={f.title} className={i < 4 ? 'is-done' : ''}>
              <Icon name={i < 4 ? 'check' : f.icon} size={14} />
              <span>{f.title}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function IoList({ input, output }) {
  return (
    <dl className="lp-io">
      <div><dt>Bạn cần làm</dt><dd>{input}</dd></div>
      <div><dt>Bạn nhận được</dt><dd>{output}</dd></div>
    </dl>
  );
}

export default function LandingPage() {
  return (
    <div className="lp">
      <a className="lp-skip" href="#lp-main">Bỏ qua, tới nội dung chính</a>
      <TopBar />

      <main id="lp-main" tabIndex={-1}>
        {/* 2. Mở đầu */}
        <section className="lp-hero" aria-labelledby="lp-title">
          <div className="lp-wrap lp-hero-grid">
            <div className="lp-hero-text">
              <h1 id="lp-title">Trợ lý thông minh cho người bán Dropshipping</h1>
              <p className="lp-hero-desc">Chọn sản phẩm, viết nội dung và kiểm tra tuân thủ bằng AI, theo dõi lãi lỗ, tất cả trong một quy trình.</p>
              <div className="lp-hero-cta">
                <Link to="/register" className="btn btn-primary lp-btn-lg">Đăng ký miễn phí<Icon name="arrowRight" size={16} /></Link>
                <Link to="/login" className="btn lp-btn-lg lp-btn-onDark">Đăng nhập</Link>
              </div>
            </div>
            <HeroArt />
          </div>
          <div className="lp-wrap">
            <div className="lp-benefits">
              <h2 id="lp-benefits-title" className="lp-benefits-title">Bạn được gì khi dùng hệ thống</h2>
              <ul aria-labelledby="lp-benefits-title">
                {BENEFITS.map((b) => (
                  <li key={b.text}><span className="lp-benefit-icon" aria-hidden="true"><Icon name={b.icon} size={18} /></span><span>{b.text}</span></li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 3. Dropshipping là gì */}
        <section id="dropshipping" className="lp-section" aria-labelledby="lp-ds-title">
          <div className="lp-wrap">
            <h2 id="lp-ds-title" className="lp-h2">Dropshipping là gì?</h2>
            <p className="lp-lead">Dropshipping là mô hình bán hàng không cần giữ kho. Người bán đăng sản phẩm; khi có đơn, người bán đặt hàng với nhà cung cấp và nhà cung cấp giao thẳng cho khách.</p>

            <ol className="lp-model" aria-label="Một đơn hàng Dropshipping đi qua 4 bước">
              {MODEL_STEPS.map((s, i) => (
                <li key={s.text} className="lp-model-step">
                  {/* Hình minh họa tạm thời (LandingArt), sẽ thay bằng hình chính thức */}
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
        </section>

        {/* 4. Cách hệ thống hỗ trợ */}
        <section id="ho-tro" className="lp-section lp-section-alt" aria-labelledby="lp-help-title">
          <div className="lp-wrap">
            <h2 id="lp-help-title" className="lp-h2">Cách hệ thống hỗ trợ</h2>
            <p className="lp-lead">Mỗi chức năng ghi rõ bạn cần làm gì và nhận được gì, từ chọn sản phẩm đến theo dõi lãi lỗ.</p>

            <h3 id="lp-start-title" className="lp-h3">Bắt đầu trong 3 bước</h3>
            <ol className="lp-start" aria-labelledby="lp-start-title">
              {START_STEPS.map((s, i) => (
                <li key={s.title}>
                  <span className="lp-start-no" aria-hidden="true">{i + 1}</span>
                  <div><p className="lp-start-title">{s.title}</p><p className="lp-start-text">{s.text}</p></div>
                </li>
              ))}
            </ol>

            <article className="lp-card lp-card-start">
              <span className="lp-card-icon" aria-hidden="true"><Icon name={CATALOG.icon} size={22} /></span>
              <div className="lp-card-body">
                <p className="lp-card-kicker">Điểm bắt đầu</p>
                <h3>{CATALOG.title}</h3>
                <IoList input={CATALOG.input} output={CATALOG.output} />
              </div>
            </article>

            <ol className="lp-steps">
              {FEATURES.map((f, i) => (
                <li key={f.title} className="lp-card">
                  <span className="lp-card-icon" aria-hidden="true"><Icon name={f.icon} size={22} /></span>
                  <div className="lp-card-body">
                    <p className="lp-card-kicker">Bước {i + 1}</p>
                    <h3>{f.title}</h3>
                    <IoList input={f.input} output={f.output} />
                  </div>
                </li>
              ))}
            </ol>

            {/* 5. Lưu ý */}
            <aside className="lp-note" aria-label="Lưu ý">
              <Icon name="info" size={20} />
              <p><strong>Lưu ý:</strong> điểm phân tích, nội dung do AI tạo và cảnh báo tuân thủ chỉ mang tính gợi ý. Hệ thống không đăng bán thay bạn, không xử lý đơn hàng, thanh toán hay giao vận.</p>
            </aside>
          </div>
        </section>

        {/* 6. Câu hỏi thường gặp */}
        <section id="hoi-dap" className="lp-section" aria-labelledby="lp-faq-title">
          <div className="lp-wrap lp-faq-wrap">
            <h2 id="lp-faq-title" className="lp-h2">Câu hỏi thường gặp</h2>
            <div className="lp-faq">
              {FAQ.map((f) => (
                <details key={f.q}>
                  <summary><span>{f.q}</span><Icon name="chevronDown" size={18} /></summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Kêu gọi cuối trang */}
        <section className="lp-cta" aria-labelledby="lp-cta-title">
          <div className="lp-wrap lp-cta-inner">
            <h2 id="lp-cta-title">Bắt đầu với sản phẩm đầu tiên của bạn</h2>
            <p>Tạo tài khoản, chọn một sản phẩm trong kho tham khảo và đi hết 5 bước.</p>
            <Link to="/register" className="btn btn-primary lp-btn-lg">Đăng ký<Icon name="arrowRight" size={16} /></Link>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="lp-wrap lp-foot-row">
          <Brand />
          <p className="small">
            <Link to="/privacy">Chính sách bảo mật</Link>
            <span aria-hidden="true"> · </span>
            <Link to="/terms">Điều khoản sử dụng</Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
