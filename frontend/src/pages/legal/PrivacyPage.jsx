import LegalLayout from './LegalLayout';
import { CONTACT_EMAIL, OPERATOR } from './legalConfig';

/**
 * Chính sách bảo mật theo Nghị định 13/2023/NĐ-CP (bảo vệ dữ liệu cá nhân): nêu loại dữ liệu, mục đích,
 * bên nhận, thời gian lưu, biện pháp bảo vệ và quyền của người dùng.
 * Chỉ mô tả đúng chức năng ĐANG CÓ trong hệ thống; thêm hoặc bỏ chức năng (quên mật khẩu, đăng nhập Google,
 * xóa tài khoản đã bỏ ở Contract V2.8) thì phải cập nhật trang này.
 */
export default function PrivacyPage() {
  return (
    <LegalLayout title="Chính sách bảo mật">
      <p>AI Dropship Assistant là hệ thống do {OPERATOR} xây dựng trong khuôn khổ đồ án tốt nghiệp, hỗ trợ người bán dropshipping phân tích sản phẩm, tạo và rà soát nội dung bán hàng, theo dõi chi phí và doanh thu. Chính sách này cho biết hệ thống thu thập dữ liệu gì, dùng để làm gì và bạn có quyền gì với dữ liệu của mình.</p>

      <h2>1. Dữ liệu được thu thập</h2>
      <ul>
        <li><strong>Tài khoản:</strong> email và mật khẩu. Mật khẩu được lưu dưới dạng mã băm BCrypt, hệ thống không lưu và không xem được mật khẩu gốc. Nếu đăng nhập bằng Google, hệ thống chỉ nhận email đã được Google xác minh, không nhận tên, ảnh hay danh bạ.</li>
        <li><strong>Đặt lại mật khẩu:</strong> khi bạn dùng “Quên mật khẩu”, hệ thống lưu mã băm của liên kết đặt lại (hết hạn sau 15 phút, dùng một lần) và gửi liên kết tới email của bạn.</li>
        <li><strong>Dữ liệu kinh doanh do bạn nhập:</strong> sản phẩm (tên, danh mục, giá bán, giá vốn, mô tả), nhà cung cấp (tên, số điện thoại, email, link, địa chỉ của nhà cung cấp), nội dung bán hàng, các khoản chi phí và doanh thu.</li>
        <li><strong>Kết quả do hệ thống tạo:</strong> điểm phân tích sản phẩm, nội dung do AI gợi ý, kết quả kiểm tra tuân thủ.</li>
        <li><strong>Nhật ký sử dụng AI:</strong> mỗi lần gọi chức năng AI, hệ thống ghi tài khoản, loại chức năng, thành công hay lỗi, mã lỗi và thời gian xử lý. Nhật ký không lưu nội dung sản phẩm.</li>
      </ul>
      <p>Hệ thống không thu thập số điện thoại, địa chỉ hay thông tin thanh toán của chính bạn, và không dùng cookie theo dõi hay công cụ phân tích hành vi của bên thứ ba.</p>

      <h2>2. Mục đích sử dụng</h2>
      <ul>
        <li>Xác thực đăng nhập và giữ phiên làm việc.</li>
        <li>Cung cấp các chức năng: phân tích sản phẩm, tạo nội dung, kiểm tra tuân thủ, tổng hợp hiệu quả kinh doanh.</li>
        <li>Quản trị viên theo dõi số lượng tài khoản và tỷ lệ thành công của các chức năng AI để vận hành hệ thống. Quản trị viên xem được email và trạng thái tài khoản, không có màn hình xem sản phẩm hay số liệu kinh doanh của bạn.</li>
      </ul>
      <p>Dữ liệu chỉ dùng cho các mục đích trên, không bán hay chia sẻ cho mục đích quảng cáo.</p>

      <h2>3. Bên xử lý dữ liệu</h2>
      <ul>
        <li><strong>Google Gemini:</strong> khi bạn bấm “Tạo nội dung bằng AI”, tên, danh mục và mô tả sản phẩm được gửi tới dịch vụ Gemini của Google để sinh nội dung. Không gửi email, giá vốn hay số liệu tài chính. Vì vậy, đừng ghi thông tin cá nhân vào mô tả sản phẩm.</li>
        <li><strong>Phân tích sản phẩm và kiểm tra tuân thủ</strong> chạy trên máy chủ của hệ thống, không gửi dữ liệu ra ngoài.</li>
        <li><strong>Google (đăng nhập):</strong> nếu bạn chọn “Đăng nhập bằng Google”, trang đăng nhập tải mã của Google và Google biết bạn đăng nhập vào hệ thống này.</li>
        <li><strong>Dịch vụ gửi email (Gmail SMTP):</strong> dùng để gửi liên kết đặt lại mật khẩu tới email của bạn.</li>
        <li><strong>Google Fonts:</strong> trình duyệt tải phông chữ từ máy chủ của Google, nên Google nhận được địa chỉ IP của bạn khi tải trang.</li>
      </ul>

      <h2>4. Lưu trữ trên trình duyệt</h2>
      <p>Trình duyệt lưu trong localStorage: mã đăng nhập (hết hạn sau 30 phút không hoạt động), email và vai trò của bạn, lựa chọn giao diện sáng/tối và kiểu hiển thị danh sách. Đăng xuất sẽ xóa mã đăng nhập và thông tin tài khoản khỏi trình duyệt.</p>

      <h2>5. Thời gian lưu trữ</h2>
      <p>Dữ liệu được lưu trong thời gian tài khoản còn tồn tại. Trong lúc dùng, nội dung bán hàng không xóa riêng lẻ mà chỉ lưu trữ, để giữ lịch sử kiểm tra tuân thủ của từng phiên bản. Sản phẩm, khoản chi phí và doanh thu bạn tự xóa trong ứng dụng thì không còn hiển thị và không khôi phục được.</p>

      <h2>6. Biện pháp bảo vệ</h2>
      <ul>
        <li>Mật khẩu băm bằng BCrypt; phiên đăng nhập dùng JWT có thời hạn; nhập sai mật khẩu quá 5 lần trong 15 phút thì tạm khóa đăng nhập.</li>
        <li>Mỗi tài khoản chỉ truy cập được dữ liệu của mình; các chức năng quản trị chỉ dành cho tài khoản quản trị.</li>
        <li>Khóa truy cập dịch vụ AI chỉ lưu ở máy chủ, không có trong giao diện.</li>
        <li>Khi triển khai thực tế, hệ thống phải chạy qua HTTPS. Bản demo đồ án chạy trên máy cục bộ.</li>
      </ul>

      <h2>7. Quyền của bạn</h2>
      <p>Bạn có quyền xem và chỉnh sửa dữ liệu kinh doanh của mình ngay trong ứng dụng, và tự xóa sản phẩm, khoản chi phí, doanh thu khi không còn cần. Hệ thống không có chức năng tự xóa tài khoản. Để yêu cầu xóa tài khoản hoặc rút lại sự đồng ý xử lý dữ liệu, bạn gửi email theo mục 8. Quản trị viên sẽ khóa tài khoản và xử lý yêu cầu của bạn.</p>

      <h2>8. Liên hệ</h2>
      <p>Mọi câu hỏi về dữ liệu cá nhân, vui lòng liên hệ {OPERATOR} qua email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
    </LegalLayout>
  );
}
