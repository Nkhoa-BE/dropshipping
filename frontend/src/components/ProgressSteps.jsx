import Icon from './Icon';

/**
 * Các bước chuẩn bị một sản phẩm, chỉ đánh dấu từ dữ liệu API có thật (không suy đoán).
 * Thẻ sản phẩm (#4) dùng 4 bước đầu; trang chi tiết thêm bước Doanh thu từ #33.
 * Không có bước "Tuân thủ" vì #4/#5 không trả kết quả kiểm tra (muốn có phải gọi thêm API cho từng nội dung).
 */
export function productSteps(p, effectiveness) {
  const steps = [
    { label: 'Nguồn hàng', done: (p.sourceCount || 0) > 0 },
    { label: 'Phân tích AI', done: p.overallScore != null },
    { label: 'Nội dung', done: !!p.latestContentStatus },
    { label: 'Sẵn sàng', done: p.readyContentId != null }, // V2.4 dòng 16: có bản sẵn sàng, không chỉ bản mới nhất
  ];
  if (effectiveness) steps.push({ label: 'Doanh thu', done: Number(effectiveness.totalRevenue) > 0 });
  return steps;
}

export default function ProgressSteps({ steps, compact = false }) {
  const done = steps.filter((s) => s.done).length;
  return (
    <ol className={`steps ${compact ? 'steps-compact' : ''}`} aria-label={`Đã xong ${done}/${steps.length} bước`}>
      {steps.map((s) => (
        <li key={s.label} className={s.done ? 'step-done' : ''}>
          <span className="step-dot" aria-hidden="true">{s.done && <Icon name="check" size={compact ? 10 : 12} />}</span>
          <span className="step-label">{s.label}<span className="sr-only">{s.done ? ': đã xong' : ': chưa'}</span></span>
        </li>
      ))}
    </ol>
  );
}
