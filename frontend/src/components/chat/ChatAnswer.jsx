import { Link } from 'react-router-dom';
import { parseAnswer } from '../../utils/chat';
import { formatScore } from '../../utils/format';

/** Một dòng đã tách: chữ thường hoặc <strong>. React tự thoát ký tự, nên thẻ HTML trong câu trả lời hiện dạng chữ. */
function Inline({ parts }) {
  return parts.map((x, i) => (x.bold ? <strong key={i}>{x.text}</strong> : <span key={i}>{x.text}</span>));
}

/**
 * Câu trả lời của trợ lý (tin ASSISTANT, A.13): đoạn, danh sách, chữ đậm (utils/chat.parseAnswer; không dùng HTML),
 * "Nguồn: …" nếu có, sản phẩm Kho được nhắc tới (catalogId có thì liên kết sang Kho, null thì chỉ hiện tên).
 * inScope = false (lời từ chối) hiển thị như câu trả lời thường.
 */
export default function ChatAnswer({ message, onNavigate }) {
  const blocks = parseAnswer(message.content);
  const sources = (message.sources || []).filter(Boolean);
  const products = message.suggestedProducts || [];
  return (
    <>
      <div className="chat-text">
        {blocks.map((b, i) => (b.type === 'ul' ? (
          <ul key={i}>{b.items.map((parts, j) => <li key={j}><Inline parts={parts} /></li>)}</ul>
        ) : (
          <p key={i}>{b.lines.map((parts, j) => <span key={j}>{j > 0 && <br />}<Inline parts={parts} /></span>)}</p>
        )))}
      </div>
      {products.length > 0 && (
        <ul className="chat-products" aria-label="Sản phẩm trong Kho được nhắc tới">
          {products.map((p, i) => {
            const body = <><span className="chat-product-name clamp-1">{p.name}</span><span className="chat-product-score">Điểm {formatScore(p.overallScore)}</span></>;
            return (
              <li key={`${p.referenceId}-${i}`}>
                {p.catalogId != null
                  ? <Link className="chat-product" to={`/catalog/${p.catalogId}`} onClick={onNavigate}>{body}</Link>
                  : <span className="chat-product is-plain">{body}</span>}
              </li>
            );
          })}
        </ul>
      )}
      {sources.length > 0 && <p className="chat-sources">Nguồn: {sources.join('; ')}</p>}
    </>
  );
}
