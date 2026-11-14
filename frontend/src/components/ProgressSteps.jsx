import { Link } from 'react-router-dom';
import Icon from './Icon';

/**
 * Các bước chuẩn bị một sản phẩm, chỉ đánh dấu từ dữ liệu API có thật (không suy đoán).
 * Thẻ sản phẩm (#4) dùng 4 bước đầu; trang chi tiết thêm bước Doanh thu từ #33.
 * Không có bước "Tuân thủ" vì #4/#5 không trả kết quả kiểm tra (muốn có phải gọi thêm API cho từng nội dung).
 */
export function productSteps(p, effectiveness) {
  const steps = [
    { label: 'Nguồn hàng', tab: 'sources', cta: 'Gắn nguồn hàng', done: (p.sourceCount || 0) > 0 },
    { label: 'Phân tích AI', tab: 'research', cta: 'Phân tích bằng AI', done: p.overallScore != null },
    { label: 'Nội dung', tab: 'content', cta: 'Tạo nội dung', done: !!p.latestContentStatus },
    { label: 'Sẵn sàng', tab: 'content', cta: 'Đánh dấu một bản nội dung là sẵn sàng', done: p.readyContentId != null }, // V2.4 dòng 16: có bản sẵn sàng, không chỉ bản mới nhất
  ];
  if (effectiveness) steps.push({ label: 'Doanh thu', tab: 'finance', cta: 'Ghi doanh thu', done: Number(effectiveness.totalRevenue) > 0 });
  return steps;
}

/**
 * compact (thẻ sản phẩm): thanh chia đoạn + "x/y bước · Tiếp: …".
 * Đầy đủ (đầu trang chi tiết): các bước nối bằng đường kẻ, bước tiếp theo được làm nổi.
 * Có basePath (vd /products/12) thì mỗi bước là liên kết tới tab tương ứng, kèm nút "Tiếp theo: …" cho bước chưa làm đầu tiên.
 * Trạng thái không chỉ dựa vào màu: có dấu ✓, số thứ tự và chữ cho trình đọc màn hình.
 */
export default function ProgressSteps({ steps, compact = false, basePath }) {
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);
  if (compact) {
    return (
      <div className="steps-bar" role="img" aria-label={`Đã xong ${done}/${steps.length} bước${next ? `, tiếp theo: ${next.label}` : ''}`}>
        <div className="steps-seg" aria-hidden="true">{steps.map((s) => <span key={s.label} className={s.done ? 'on' : ''} title={s.label} />)}</div>
        <span className="steps-text" aria-hidden="true">
          <strong>{done}/{steps.length}</strong> bước{next ? <> · Tiếp: <span className="steps-next">{next.label}</span></> : ' · Hoàn tất'}
        </span>
      </div>
    );
  }
  return (
    <div className="stepper-wrap">
      <ol className="stepper" aria-label={`Đã xong ${done}/${steps.length} bước`}>
        {steps.map((s, i) => {
          const state = s.done ? 'done' : s === next ? 'next' : 'todo';
          const body = (
            <>
              <span className="stepper-dot" aria-hidden="true">{s.done ? <Icon name="check" size={14} /> : i + 1}</span>
              <span className="stepper-label">{s.label}
                <span className="sr-only">{s.done ? ': đã xong' : s === next ? ': bước tiếp theo' : ': chưa'}</span></span>
            </>
          );
          return (
            <li key={s.label} className={`stepper-item stepper-${state}`}>
              {basePath && s.tab ? <Link className="stepper-link" to={`${basePath}/${s.tab}`}>{body}</Link> : body}
            </li>
          );
        })}
      </ol>
      {basePath && next?.tab && (
        <Link className="btn btn-secondary btn-sm stepper-cta" to={`${basePath}/${next.tab}`}>Tiếp theo: {next.cta}<Icon name="arrowRight" size={14} /></Link>
      )}
    </div>
  );
}
