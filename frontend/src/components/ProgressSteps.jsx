import { useId } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';

// Điều kiện các bước nằm ở utils/productSteps.js (productSteps cho thẻ, flowState cho trang chi tiết).

const STATE_TEXT = { done: 'đã xong', todo: 'chưa xong', locked: 'đang khóa', open: 'luôn mở' };

/**
 * compact (thẻ sản phẩm): thanh chia đoạn các bước bắt buộc + "Tiếp: Bước 4/5 · …" (đánh số giống trang chi tiết).
 * Đầy đủ (thanh bước đầu trang chi tiết): mỗi bước { label, to, state: done | todo | locked | open, current, lockReason }.
 * - Bước mở được là liên kết (bấm quay lại để sửa); bước hiện tại có aria-current="step".
 * - Bước khóa: aria-disabled, vẫn nhận Tab để đọc được lý do; tooltip hiện khi rê chuột/focus (aria-describedby).
 * Trạng thái không chỉ dựa vào màu: dấu ✓ / ổ khóa / số thứ tự + chữ cho trình đọc màn hình.
 */
export default function ProgressSteps({ steps, compact = false }) {
  const uid = useId();
  const done = steps.filter((s) => s.done || s.state === 'done').length;
  if (compact) {
    const next = steps.find((s) => !s.done);
    const nextNo = next && next.no ? `Bước ${next.no}/${next.total}` : '';
    return (
      <div className="steps-bar" role="img"
        aria-label={`Đã xong ${done}/${steps.length} bước bắt buộc${next ? `, tiếp theo: ${nextNo ? `${nextNo} ` : ''}${next.label}` : ''}`}>
        <div className="steps-seg" aria-hidden="true">{steps.map((s) => <span key={s.label} className={s.done ? 'on' : ''} title={s.label} />)}</div>
        <span className="steps-text" aria-hidden="true">
          {next
            ? <>Tiếp: {nextNo && <strong>{nextNo}</strong>}{nextNo && ' · '}<span className="steps-next">{next.label}</span></>
            : <><strong>Đã xong</strong> {steps.length} bước chuẩn bị</>}
        </span>
      </div>
    );
  }
  return (
    <ol className="flow-stepper" aria-label="Các bước chuẩn bị sản phẩm">
      {steps.map((s, i) => {
        const tipId = `${uid}-tip-${i}`;
        const body = (
          <>
            <span className="fs-dot" aria-hidden="true">
              {s.state === 'done' ? <Icon name="check" size={14} /> : s.state === 'locked' ? <Icon name="lock" size={13} /> : i + 1}
            </span>
            <span className="fs-text">
              <span className="fs-no">Bước {i + 1}</span>
              <span className="fs-label">{s.label}</span>
              <span className="sr-only">: {STATE_TEXT[s.state]}{s.current ? ', đang xem' : ''}</span>
            </span>
          </>
        );
        return (
          <li key={s.label} className={`fs-item fs-${s.state} ${s.current ? 'fs-current' : ''} ${i === 0 ? 'fs-first' : ''} ${i === steps.length - 1 ? 'fs-last' : ''}`}>
            {s.state === 'locked' ? (
              <>
                <span className="fs-link fs-disabled" role="link" tabIndex={0} aria-disabled="true" aria-describedby={tipId}>{body}</span>
                <span role="tooltip" id={tipId} className="fs-tip">{s.lockReason}</span>
              </>
            ) : (
              <Link className="fs-link" to={s.to} aria-current={s.current ? 'step' : undefined}>{body}</Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}
