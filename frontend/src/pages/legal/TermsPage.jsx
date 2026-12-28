import { Link } from 'react-router-dom';
import LegalLayout from './LegalLayout';
import { CONTACT_EMAIL, OPERATOR } from './legalConfig';

const SECTIONS = [
  { id: 'pham-vi', label: '1. Phạm vi dịch vụ' },
  { id: 'tai-khoan', label: '2. Tài khoản và khóa tài khoản' },
  { id: 'trach-nhiem', label: '3. Trách nhiệm của người dùng' },
  { id: 'gioi-han-ai', label: '4. Giới hạn của kết quả AI' },
  { id: 'du-lieu', label: '5. Dữ liệu cá nhân' },
  { id: 'khong-bao-dam', label: '6. Không bảo đảm' },
  { id: 'lien-he', label: '7. Liên hệ' },
];

/** Điều khoản sử dụng: phạm vi dịch vụ, trách nhiệm người dùng, giới hạn của kết quả AI. */
export default function TermsPage() {
  return (
    <LegalLayout
      title="Điều khoản sử dụng"
      subtitle="Khi tạo tài khoản và sử dụng AI Dropship Assistant, bạn đồng ý với các điều khoản dưới đây."
      sections={SECTIONS}
    >
      <h2 id="pham-vi">1. Phạm vi dịch vụ</h2>
      <p>
        Hệ thống là sản phẩm đồ án tốt nghiệp của {OPERATOR}. Ứng dụng hỗ trợ người bán dropshipping phân tích sản phẩm,
        tạo bản nháp nội dung bán hàng, rà soát nội dung theo bộ quy tắc, gợi ý chỉnh sửa câu cảnh báo, hỏi đáp với Trợ lý AI
        và tổng hợp số liệu tài chính do bạn nhập. Hệ thống không bán hàng, không xử lý đơn hàng hay thanh toán,
        và không kết nối trực tiếp với sàn thương mại điện tử.
      </p>

      <h2 id="tai-khoan">2. Tài khoản và khóa tài khoản</h2>
      <ul>
        <li>Bạn chịu trách nhiệm giữ bí mật mật khẩu và mọi thao tác thực hiện trên tài khoản của mình.</li>
        <li>Quản trị viên có thể khóa tài khoản khi phát hiện sử dụng sai mục đích (ví dụ chuẩn bị nội dung hàng cấm). Tài khoản bị khóa không đăng nhập được cho đến khi được mở khóa; việc khóa không tự động xóa dữ liệu đã lưu.</li>
        <li>Hệ thống hiện chưa có chức năng tự xóa tài khoản trên giao diện. Khi cần hỗ trợ xử lý tài khoản hoặc dữ liệu, vui lòng liên hệ email ở mục 7.</li>
      </ul>

      <h2 id="trach-nhiem">3. Trách nhiệm của người dùng</h2>
      <ul>
        <li>Chỉ nhập dữ liệu bạn có quyền sử dụng. Không nhập thông tin cá nhân của người khác hoặc dữ liệu nhạy cảm vào tên/mô tả sản phẩm, nội dung bán hàng hay khung Trợ lý AI.</li>
        <li>Chỉ tải lên hình ảnh sản phẩm hợp lệ; không tải lên ảnh chứa giấy tờ tùy thân hoặc thông tin riêng tư nhạy cảm.</li>
        <li>Không sử dụng hệ thống để chuẩn bị nội dung cho hàng hóa bị cấm kinh doanh, hàng giả hoặc quảng cáo sai sự thật.</li>
        <li>Tự kiểm tra và chịu trách nhiệm về nội dung cũng như quyết định kinh doanh trước khi đăng lên sàn hoặc mạng xã hội.</li>
      </ul>

      <h2 id="gioi-han-ai">4. Giới hạn của kết quả AI</h2>
      <ul>
        <li><strong>Điểm phân tích</strong> được tính nội bộ từ việc so sánh với bộ dữ liệu sản phẩm tham chiếu (không gửi ra Google Gemini). Điểm dùng để so sánh các sản phẩm với nhau, không phải dự báo doanh số.</li>
        <li><strong>Nội dung và gợi ý sửa từ Google Gemini</strong> có thể sai, thiếu hoặc chưa phù hợp với quy định của từng sàn. Bạn là người quyết định áp dụng và chịu trách nhiệm cuối cùng.</li>
        <li><strong>Trợ lý AI</strong> trả lời dựa trên tài liệu hướng dẫn, sản phẩm đang xem và số liệu 30 ngày bạn nhập; câu trả lời chỉ mang tính tham khảo, không phải tư vấn tài chính, thuế hay pháp lý.</li>
        <li><strong>Kiểm tra tuân thủ</strong> dựa trên bộ quy tắc nội bộ nên có thể bỏ sót hoặc cảnh báo nhầm. Kết quả “Chưa phát hiện dấu hiệu rủi ro” không đồng nghĩa nội dung chắc chắn hợp lệ.</li>
        <li><strong>Trạng thái “Sẵn sàng”</strong> là xác nhận của bạn, không phải kết luận tuân thủ pháp luật.</li>
      </ul>

      <h2 id="du-lieu">5. Dữ liệu cá nhân</h2>
      <p>
        Việc thu thập, lưu trữ và gửi dữ liệu tới bên thứ ba (bao gồm Google Gemini khi tạo nội dung, gợi ý chỉnh sửa
        và dùng Trợ lý AI) tuân theo <Link to="/privacy">Chính sách bảo mật</Link>.
      </p>

      <h2 id="khong-bao-dam">6. Không bảo đảm</h2>
      <p>
        Hệ thống được cung cấp “nguyên trạng” cho mục đích học tập và trình diễn. Nhóm phát triển không chịu trách nhiệm về
        các quyết định kinh doanh hoặc thiệt hại phát sinh từ việc sử dụng kết quả của hệ thống.
      </p>

      <h2 id="lien-he">7. Liên hệ</h2>
      <p>
        Góp ý hoặc khiếu nại, vui lòng gửi về <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </LegalLayout>
  );
}
