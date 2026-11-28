import LegalLayout from './LegalLayout';
import { CONTACT_EMAIL, OPERATOR } from './legalConfig';

/** Điều khoản sử dụng: phạm vi dịch vụ, trách nhiệm người dùng, giới hạn của kết quả AI. */
export default function TermsPage() {
  return (
    <LegalLayout title="Điều khoản sử dụng">
      <p>Khi tạo tài khoản và sử dụng AI Dropship Assistant, bạn đồng ý với các điều khoản dưới đây.</p>

      <h2>1. Phạm vi dịch vụ</h2>
      <p>Hệ thống là sản phẩm đồ án tốt nghiệp của {OPERATOR}. Hệ thống hỗ trợ ra quyết định: phân tích sản phẩm, gợi ý nội dung bán hàng, rà soát nội dung theo bộ quy tắc và tổng hợp số liệu tài chính do bạn nhập. Hệ thống không bán hàng, không xử lý đơn hàng hay thanh toán, và không kết nối trực tiếp với sàn thương mại điện tử.</p>

      <h2>2. Tài khoản</h2>
      <ul>
        <li>Bạn chịu trách nhiệm giữ bí mật mật khẩu và mọi thao tác trên tài khoản của mình.</li>
        <li>Quản trị viên có thể khóa tài khoản sử dụng hệ thống sai mục đích, ví dụ đăng nội dung hàng cấm. Tài khoản bị khóa không đăng nhập được cho đến khi được mở khóa.</li>
      </ul>

      <h2>3. Trách nhiệm của người dùng</h2>
      <ul>
        <li>Chỉ nhập dữ liệu bạn có quyền sử dụng; không nhập thông tin cá nhân của người khác khi không cần thiết.</li>
        <li>Không dùng hệ thống để chuẩn bị nội dung cho hàng hóa bị cấm kinh doanh hoặc quảng cáo sai sự thật.</li>
        <li>Tự kiểm tra và chịu trách nhiệm về nội dung trước khi đăng lên sàn hoặc mạng xã hội.</li>
      </ul>

      <h2>4. Giới hạn của kết quả AI</h2>
      <ul>
        <li><strong>Điểm phân tích</strong> được tính bằng cách so sánh với bộ dữ liệu sản phẩm tham chiếu (sản phẩm thật thu thập từ danh mục công khai của CJ Dropshipping, đã làm sạch; với sản phẩm ngoài nhóm trang sức, điểm chỉ mang tính minh họa). Điểm dùng để so sánh các sản phẩm của bạn với nhau, không phải dự báo doanh số.</li>
        <li><strong>Nội dung do AI tạo</strong> có thể sai hoặc thiếu; bạn là người quyết định cuối cùng.</li>
        <li><strong>Kiểm tra tuân thủ</strong> dựa trên bộ quy tắc từ khóa và chỉ mang tính tham khảo. Kết quả “Chưa phát hiện dấu hiệu rủi ro” không có nghĩa nội dung chắc chắn hợp lệ, và không phải ý kiến pháp lý.</li>
        <li>Trạng thái “Sẵn sàng” là xác nhận của bạn, không phải kết luận tuân thủ pháp luật.</li>
      </ul>

      <h2>5. Dữ liệu cá nhân</h2>
      <p>Việc thu thập và xử lý dữ liệu tuân theo <a href="/privacy">Chính sách bảo mật</a>.</p>

      <h2>6. Không bảo đảm</h2>
      <p>Hệ thống được cung cấp “nguyên trạng” cho mục đích học tập và trình diễn. Nhóm phát triển không chịu trách nhiệm về quyết định kinh doanh dựa trên kết quả của hệ thống.</p>

      <h2>7. Liên hệ</h2>
      <p>Góp ý hoặc khiếu nại, vui lòng gửi về <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
    </LegalLayout>
  );
}
