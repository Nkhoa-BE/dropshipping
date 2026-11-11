/**
 * Đầu trang thống nhất cho mọi màn: tiêu đề + mô tả ngắn + vùng hành động bên phải
 * (nút hành động chính, bộ chọn khoảng ngày…). children: nội dung phụ dưới mô tả (vd đường dẫn, nhãn).
 */
export default function PageHeader({ title, description, actions, children }) {
  return (
    <header className="page-head">
      <div className="page-head-text">
        <h1>{title}</h1>
        {description && <p className="page-desc">{description}</p>}
        {children}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}
