/**
 * Khung xương khi đang tải, đúng hình dạng nội dung thật (thẻ chỉ số, thẻ sản phẩm, bảng, danh sách)
 * để trang không nhảy bố cục khi dữ liệu về. Chỉ trang trí: aria-hidden, kèm 1 dòng sr-only "Đang tải".
 */
const Bar = ({ w = '100%', h = 12, r }) => <span className="sk" style={{ width: w, height: h, borderRadius: r }} />;

function Wrap({ label = 'Đang tải…', className, children }) {
  return (
    <div className={className} role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="sk-inner">{children}</div>
    </div>
  );
}

export function SkeletonStats({ count = 4 }) {
  return (
    <Wrap className="sk-wrap">
      <div className="kpis">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="card stat">
            <div className="stat-top"><Bar w={40} h={40} r={12} /><Bar w="45%" /></div>
            <Bar w="70%" h={28} r={8} />
            <Bar w="55%" h={10} />
          </div>
        ))}
      </div>
    </Wrap>
  );
}

/** Khối doanh thu Trang chủ: số lớn + 3 chỉ số phụ + vùng biểu đồ. */
export function SkeletonHero() {
  return (
    <Wrap className="card sk-wrap" label="Đang tải doanh thu…">
      <div className="sk-hero">
        <div className="sk-col"><Bar w={120} /><Bar w={300} h={48} r={10} /><Bar w={200} h={14} /></div>
        <div className="sk-hero-side">{[0, 1, 2].map((i) => <div key={i} className="sk-col"><Bar w="60%" /><Bar w="85%" h={22} r={6} /></div>)}</div>
      </div>
      <Bar w="100%" h={200} r={10} />
    </Wrap>
  );
}

export function SkeletonCards({ count = 8, className = 'cat-grid' }) {
  return (
    <Wrap className="sk-wrap">
      <div className={className}>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="cat-card sk-card">
            <span className="sk sk-media" />
            <div className="cat-body"><Bar w="92%" /><Bar w="70%" /><Bar w="50%" h={10} /><Bar w="40%" h={16} r={6} /></div>
          </div>
        ))}
      </div>
    </Wrap>
  );
}

export function SkeletonList({ rows = 3, title = true }) {
  return (
    <Wrap className="card sk-wrap">
      {title && <Bar w="35%" h={16} r={6} />}
      <div className="sk-list">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="sk-row"><Bar w={32} h={32} r={8} /><Bar w={`${60 - i * 8}%`} /><Bar w={28} h={20} r={999} /></div>
        ))}
      </div>
    </Wrap>
  );
}

export function SkeletonTable({ rows = 5, cols = 5 }) {
  return (
    <Wrap className="card sk-wrap">
      <Bar w="30%" h={16} r={6} />
      <div className="sk-table">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="sk-trow">
            <Bar w={32} h={32} r={8} />
            {Array.from({ length: cols - 1 }, (_, j) => <Bar key={j} w={j === 0 ? '80%' : '60%'} />)}
          </div>
        ))}
      </div>
    </Wrap>
  );
}

/** Thẻ dạng bảng tin (sản phẩm, nhà cung cấp, công cụ): ô ảnh nhỏ + vài dòng. */
export function SkeletonPanels({ count = 6, className = 'grid-cards' }) {
  return (
    <Wrap className="sk-wrap">
      <div className={className}>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="card sk-panel">
            <div className="sk-row-plain"><Bar w={44} h={44} r={10} /><Bar w="40%" /></div>
            <Bar w="85%" h={16} r={6} /><Bar w="55%" h={20} r={6} /><Bar w="100%" h={6} r={999} />
          </div>
        ))}
      </div>
    </Wrap>
  );
}

/** Đầu trang chi tiết sản phẩm + thanh tab khi đang tải. */
export function SkeletonDetail() {
  return (
    <Wrap className="sk-wrap">
      <Bar w={220} h={12} />
      <div className="card sk-panel">
        <div className="sk-row-plain"><Bar w={56} h={56} r={12} /><div className="sk-col"><Bar w={320} h={22} r={6} /><Bar w={140} /></div></div>
        <div className="sk-cols">{Array.from({ length: 6 }, (_, i) => <div key={i} className="sk-col"><Bar w="60%" h={10} /><Bar w="80%" h={16} /></div>)}</div>
        <Bar w="70%" h={28} r={999} />
      </div>
      <Bar w="50%" h={36} r={8} />
      <div className="card sk-panel"><Bar w="40%" h={16} /><Bar w="90%" /><Bar w="75%" /><Bar w="60%" /></div>
    </Wrap>
  );
}
