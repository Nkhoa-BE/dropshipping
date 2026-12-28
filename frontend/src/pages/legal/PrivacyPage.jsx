import LegalLayout from './LegalLayout';
import { CONTACT_EMAIL, OPERATOR } from './legalConfig';

/**
 * Chính sách bảo mật viết cho người bán cá nhân (ngôn ngữ phổ thông, tránh thuật ngữ kỹ thuật không cần thiết).
 * Khung pháp lý tham chiếu: Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 và Nghị định 356/2025/NĐ-CP
 * (hiệu lực từ 01/01/2026). Không khẳng định tuân thủ đầy đủ khi chưa có đánh giá pháp lý chính thức.
 *
 * Căn cứ mã nguồn đã đối chiếu (không hiển thị trực tiếp cho người dùng):
 * - Tài khoản/JWT: JwtService (1800s từ lúc cấp), TokenRenewalInterceptor (X-New-Token sau 900s),
 *   LoginAttemptLimiter (5 lần/15 phút, in-memory), GoogleAuthService (chỉ nhận email verified),
 *   PasswordResetService (SHA-256 token 15 phút, SMTP Gmail).
 * - Lưu trữ trình duyệt: localStorage (da.token, da.user, da.theme, da.productsView),
 *   sessionStorage (da.researchBlocked.<id>).
 * - Dữ liệu kinh doanh/chat: ProfileService (fullName, phone, shopName), Product, ProductImage
 *   (MEDIUMBLOB, GET /api/product-images/{uuid} permitAll, Cache-Control public immutable 365 ngày),
 *   Supplier (dùng chung), Cost, Revenue, Content (chỉ archive, không xóa cứng),
 *   ChatMessage (chat_messages; 6 tin gần nhất; xóa cứng qua DELETE /api/chat/messages; xóa sản phẩm đặt product_id=NULL),
 *   AiUsageLog (ai_usage_logs, @Immutable, không lưu nội dung).
 * - Gemini (AI Service):
 *   1) POST /content/generate (content_generator.py): name, category, description (chặn BANNED-/COUNTERFEIT-).
 *   2) POST /compliance/suggest (compliance_fixer.py): mục cảnh báo không thuộc BANNED-/COUNTERFEIT-.
 *   3) POST /chat (chat_service.py, chat_facts.py): message + 6 history đã redact email/SĐT VN,
 *      tài liệu nội bộ, sản phẩm Kho tham khảo, sản phẩm gắn kèm (tên, danh mục, điểm, giá bán, giá vốn;
 *      description chỉ dùng nội bộ để chấm điểm khi chưa có điểm lưu), dashboard 30 ngày (JSON, không redact).
 * - Kiểm tra tuân thủ thường (POST /compliance/check) và phân tích sản phẩm: nội bộ, không gửi Gemini.
 * - Cố vấn tài chính (advisor.js): tính tại trình duyệt.
 * - Không có job tự xóa định kỳ (@Scheduled). Khóa tài khoản (LOCKED) không xóa dữ liệu.
 * - Chưa có chức năng tự xóa tài khoản (DELETE /api/account đã bỏ từ Contract V2.8).
 * - Ảnh Kho/Landing: cf.cjdropshipping.com, oss-cf.cjdropshipping.com.
 */
const SECTIONS = [
  { id: 'thu-thap', label: '1. Dữ liệu được thu thập' },
  { id: 'muc-dich', label: '2. Ai sử dụng và xem được dữ liệu' },
  { id: 'anh-san-pham', label: '3. Hình ảnh sản phẩm tải lên' },
  { id: 'gemini', label: '4. Dữ liệu gửi tới Google Gemini' },
  { id: 'tuan-thu', label: '5. Kiểm tra tuân thủ nội dung' },
  { id: 'chatbot', label: '6. Lịch sử trò chuyện với Trợ lý AI' },
  { id: 'ben-thu-ba', label: '7. Dịch vụ bên thứ ba' },
  { id: 'phien-dang-nhap', label: '8. Lưu trữ trên trình duyệt và phiên đăng nhập' },
  { id: 'luu-tru', label: '9. Lưu trữ, khóa tài khoản và xóa dữ liệu' },
  { id: 'bao-ve', label: '10. Biện pháp bảo vệ' },
  { id: 'quyen', label: '11. Quyền của bạn và liên hệ' },
];

export default function PrivacyPage() {
  return (
    <LegalLayout
      title="Chính sách bảo mật"
      subtitle={`AI Dropship Assistant do ${OPERATOR} xây dựng trong khuôn khổ đồ án tốt nghiệp. Chính sách này giải thích ngắn gọn hệ thống thu thập dữ liệu gì, sử dụng ra sao và bạn có thể kiểm soát dữ liệu của mình như thế nào.`}
      sections={SECTIONS}
    >
      <h2 id="thu-thap">1. Dữ liệu được thu thập</h2>
      <ul>
        <li>
          <strong>Tài khoản và đăng nhập:</strong> địa chỉ email, mật khẩu (lưu dưới dạng mã băm nên hệ thống không lưu mật khẩu gốc),
          vai trò và trạng thái tài khoản. Nếu đăng nhập bằng Google, hệ thống chỉ nhận và lưu email đã được Google xác minh.
        </li>
        <li>
          <strong>Thông tin cá nhân tùy chọn:</strong> họ tên, số điện thoại và tên cửa hàng tại trang Tài khoản. Bạn có thể tự thêm,
          chỉnh sửa hoặc để trống.
        </li>
        <li>
          <strong>Đặt lại mật khẩu:</strong> khi bạn dùng tính năng quên mật khẩu (nếu được bật), hệ thống chỉ lưu mã băm
          của mã xác nhận, có hiệu lực trong 15 phút và dùng một lần.
        </li>
        <li>
          <strong>Sản phẩm và kinh doanh:</strong> tên, danh mục, giá bán, giá vốn, mô tả, hình ảnh sản phẩm, các khoản chi phí và doanh thu
          do bạn nhập, cùng liên kết nguồn hàng và giá nhập từ nhà cung cấp.
        </li>
        <li>
          <strong>Nội dung và kết quả hỗ trợ:</strong> các bản nháp nội dung bán hàng, lịch sử kiểm tra tuân thủ, điểm phân tích sản phẩm
          và các gợi ý của Cố vấn tài chính.
        </li>
        <li>
          <strong>Lịch sử trò chuyện:</strong> câu hỏi của bạn, câu trả lời của Trợ lý AI, sản phẩm đang gắn kèm (nếu có), tên tài liệu
          tham khảo, sản phẩm gợi ý và thời gian trao đổi.
        </li>
        <li>
          <strong>Thống kê vận hành AI:</strong> mỗi lần bạn dùng chức năng AI, hệ thống ghi nhận loại chức năng, thời gian xử lý
          và trạng thái thành công hay lỗi. Bản ghi này không lưu nội dung sản phẩm, bài đăng hay tin nhắn của bạn.
        </li>
      </ul>
      <p>Hệ thống không thu thập thông tin thanh toán của chính bạn và không sử dụng cookie theo dõi hay công cụ quảng cáo của bên thứ ba.</p>

      <h2 id="muc-dich">2. Ai sử dụng và xem được dữ liệu</h2>
      <ul>
        <li>
          <strong>Bạn (người bán):</strong> trong ứng dụng, bạn chỉ xem và quản lý được dữ liệu thuộc tài khoản của mình.
          Người bán khác không truy cập được sản phẩm, số liệu hay lịch sử trò chuyện của bạn trong giao diện ứng dụng,
          ngoại trừ trường hợp ai đó có đúng đường dẫn trực tiếp của ảnh sản phẩm tải lên (xem mục 3).
        </li>
        <li>
          <strong>Quản trị viên:</strong> quản lý tài khoản (chỉ thấy email, vai trò, trạng thái và ngày tạo; không hiển thị họ tên,
          số điện thoại hay tên cửa hàng), quản lý danh mục nhà cung cấp dùng chung, bộ quy tắc tuân thủ và theo dõi số liệu vận hành chung.
          Hệ thống không có màn hình để quản trị viên xem sản phẩm, nội dung, tài chính hay tin nhắn của từng người bán.
        </li>
        <li>
          <strong>Nhà cung cấp dùng chung:</strong> danh sách nhà cung cấp (tên, địa chỉ, thông tin liên hệ, ngân hàng, năng lực cung ứng)
          là dữ liệu chung của hệ thống do quản trị viên cập nhật để người bán tham khảo.
        </li>
      </ul>
      <p>Dữ liệu chỉ được dùng để vận hành ứng dụng, không bán hoặc chia sẻ cho mục đích quảng cáo.</p>

      <h2 id="anh-san-pham">3. Hình ảnh sản phẩm tải lên</h2>
      <p>
        Khi bạn tải ảnh sản phẩm lên, trình duyệt tự thu nhỏ ảnh rồi lưu trực tiếp trong cơ sở dữ liệu của hệ thống
        (không chuyển sang dịch vụ lưu ảnh bên thứ ba).
      </p>
      <ul>
        <li>
          <strong>Quyền truy cập đường dẫn:</strong> ảnh tải lên hiện được cấp một đường dẫn ngẫu nhiên khó đoán để hiển thị trên ứng dụng.
          Tuy nhiên, bất kỳ ai có đúng đường dẫn trực tiếp này đều có thể mở được ảnh mà không cần đăng nhập.
        </li>
        <li>
          <strong>Lưu đệm trên trình duyệt:</strong> để tải trang nhanh hơn, ảnh có thể được lưu trong bộ nhớ đệm của trình duyệt
          hoặc thiết bị đã mở đường dẫn đó trong thời gian dài, ngay cả sau khi bạn thay ảnh khác hoặc đăng xuất.
        </li>
      </ul>
      <div className="legal-callout">
        <p><strong>Khuyến nghị:</strong> Chỉ tải lên hình ảnh sản phẩm phục vụ bán hàng. Không tải lên ảnh chứa giấy tờ tùy thân, thông tin ngân hàng hoặc dữ liệu cá nhân nhạy cảm.</p>
      </div>

      <h2 id="gemini">4. Dữ liệu gửi tới Google Gemini</h2>
      <p>
        Hệ thống có <strong>ba chức năng</strong> gửi dữ liệu tới Google Gemini để tạo nội dung và trả lời câu hỏi.
        Phân tích sản phẩm và kiểm tra tuân thủ (phát hiện vi phạm) chạy trên máy chủ của hệ thống; Cố vấn tài chính
        được tính ngay trên trình duyệt của bạn. Các chức năng này không gửi dữ liệu tới Google Gemini.
      </p>

      <div className="legal-table-wrap">
        <table className="legal-table">
          <thead>
            <tr>
              <th>Chức năng</th>
              <th>Dữ liệu có thể được gửi</th>
              <th>Mục đích sử dụng</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Tạo nội dung bằng AI</strong></td>
              <td>Tên, danh mục và mô tả sản phẩm. Không gửi giá bán, giá vốn hay số liệu tài chính.</td>
              <td>Soạn bản nháp tiêu đề, mô tả, từ khóa và hashtag khi bạn bấm tạo nội dung.</td>
            </tr>
            <tr>
              <td><strong>Gợi ý chỉnh sửa nội dung</strong></td>
              <td>Các mục nội dung đang có cảnh báo kèm mô tả lỗi (bỏ qua mục hàng cấm/hàng giả).</td>
              <td>Đề xuất câu sửa tham khảo khi bạn chủ động bấm gợi ý sửa.</td>
            </tr>
            <tr>
              <td><strong>Trợ lý AI</strong></td>
              <td>Câu hỏi, 6 tin nhắn gần nhất, thông tin sản phẩm đang gắn (gồm giá bán, giá vốn, điểm đánh giá) và số liệu kinh doanh 30 ngày (chi phí, doanh thu, lợi nhuận).</td>
              <td>Giải đáp cách dùng, điểm sản phẩm và phân tích lãi lỗ khi bạn gửi câu hỏi.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p><strong>Chi tiết phạm vi dữ liệu gửi tới Gemini:</strong></p>
      <ul>
        <li>
          <strong>Tạo nội dung:</strong> nếu bản nháp chưa đạt kiểm tra nội bộ, hệ thống gửi kèm danh sách lỗi để Gemini viết lại.
          Sản phẩm thuộc nhóm hàng cấm hoặc hàng giả bị chặn trước khi gửi.
        </li>
        <li>
          <strong>Gợi ý chỉnh sửa:</strong> với từ khóa và hashtag có cảnh báo, hệ thống gửi kèm các mục còn lại trong cùng danh sách để tránh trùng lặp.
          Các mục có cảnh báo hàng cấm hoặc hàng giả không được gửi tới Gemini.
        </li>
        <li>
          <strong>Trợ lý AI:</strong> ngoài câu hỏi và 6 tin nhắn gần nhất, hệ thống gửi kèm tài liệu hướng dẫn chung, danh sách sản phẩm tham khảo từ Kho,
          số liệu tính lãi/lỗ của sản phẩm đang gắn (nếu có) và bản tóm tắt kinh doanh 30 ngày gần nhất (tổng chi phí, doanh thu, lợi nhuận, biên lợi nhuận,
          tối đa 20 sản phẩm theo lợi nhuận và cảnh báo hiệu quả).
        </li>
        <li>
          <strong>Phân biệt thông tin tài khoản và nội dung bạn tự nhập:</strong> hệ thống <strong>không chủ động đính kèm</strong> thông tin hồ sơ tài khoản
          (email, họ tên, số điện thoại tài khoản, tên cửa hàng) vào yêu cầu gửi tới Gemini. Tuy nhiên, nếu bạn tự nhập thông tin cá nhân vào tên/mô tả sản phẩm,
          nội dung bán hàng hoặc khung chat thì nội dung đó vẫn có thể được gửi đi.
        </li>
        <li>
          <strong>Giới hạn che dữ liệu tự động:</strong> trước khi gửi câu hỏi và lịch sử trò chuyện trong Trợ lý AI, hệ thống tự động che các chuỗi có dạng email
          và số điện thoại Việt Nam thông thường. Cơ chế này có giới hạn (không che được họ tên, địa chỉ, số tài khoản, giấy tờ tùy thân hay số viết khác định dạng)
          và không áp dụng cho tên/mô tả sản phẩm, nội dung bán hàng hay số liệu kinh doanh 30 ngày.
        </li>
      </ul>
      <p>
        Vì vậy, bạn không nên nhập thông tin cá nhân hoặc thông tin nhạy cảm vào các trường sử dụng AI.
        Hệ thống không tự cam kết Google không lưu giữ dữ liệu hoặc không sử dụng dữ liệu để huấn luyện mô hình.
      </p>

      <h2 id="tuan-thu">5. Kiểm tra tuân thủ nội dung</h2>
      <ul>
        <li><strong>Phát hiện vi phạm:</strong> thực hiện hoàn toàn bằng bộ quy tắc nội bộ trên máy chủ của hệ thống và không gửi dữ liệu tới Google Gemini.</li>
        <li><strong>Gợi ý chỉnh sửa:</strong> chỉ gửi các phần có cảnh báo đủ điều kiện tới Google Gemini khi bạn chủ động bấm yêu cầu gợi ý sửa; câu sửa được kiểm tra lại bằng bộ quy tắc nội bộ trước khi hiển thị.</li>
        <li><strong>Quyết định cuối cùng:</strong> bạn tự xem xét, quyết định áp dụng gợi ý, lưu lại và xác nhận nội dung sẵn sàng. Kết quả kiểm tra chỉ mang tính tham khảo, không phải ý kiến pháp lý.</li>
      </ul>

      <h2 id="chatbot">6. Lịch sử trò chuyện với Trợ lý AI</h2>
      <ul>
        <li>Hệ thống lưu lịch sử hỏi đáp trong tài khoản để bạn xem lại và lấy tối đa 6 tin nhắn gần nhất làm ngữ cảnh khi trả lời câu hỏi mới.</li>
        <li>Khi bạn xóa một sản phẩm (chưa có chi phí, doanh thu hay nội dung), các tin nhắn từng gắn với sản phẩm đó vẫn được giữ lại nhưng bỏ liên kết sản phẩm.</li>
        <li>Bạn có thể dùng nút <strong>Xóa lịch sử</strong> trong khung Trợ lý AI để xóa toàn bộ tin nhắn đã lưu trên hệ thống và không khôi phục được qua ứng dụng. Dữ liệu thống kê vận hành chung không chứa nội dung tin nhắn nên vẫn được giữ lại.</li>
        <li>Việc xóa lịch sử trong ứng dụng <strong>chỉ xóa bản lưu trên máy chủ của hệ thống</strong>, không đồng nghĩa với việc xóa dữ liệu đã được gửi tới Google Gemini.</li>
      </ul>

      <h2 id="ben-thu-ba">7. Dịch vụ bên thứ ba</h2>
      <ul>
        <li><strong>Google Gemini:</strong> xử lý tạo nội dung, gợi ý chỉnh sửa và Trợ lý AI như mô tả tại mục 4.</li>
        <li><strong>Google Identity Services:</strong> chỉ tải khi tính năng đăng nhập bằng Google được bật; Google ghi nhận việc bạn sử dụng nút đăng nhập này.</li>
        <li><strong>Dịch vụ gửi email (Gmail SMTP):</strong> dùng để gửi liên kết đặt lại mật khẩu tới email của bạn khi tính năng quên mật khẩu được bật.</li>
        <li><strong>Google Fonts:</strong> trình duyệt tải phông chữ hiển thị từ máy chủ của Google nên Google nhận được địa chỉ IP của bạn khi mở trang.</li>
        <li><strong>Nguồn ảnh sản phẩm tham khảo:</strong> ảnh trong Kho sản phẩm mẫu và hình minh họa trên trang giới thiệu được tải trực tiếp từ máy chủ ảnh bên ngoài của nhà cung cấp dữ liệu mẫu.</li>
      </ul>
      <p>
        Vị trí đặt máy chủ và cơ sở dữ liệu phụ thuộc vào môi trường triển khai thực tế của từng đơn vị vận hành.
        Hệ thống không mặc định cam kết toàn bộ dữ liệu luôn được lưu trữ tại Việt Nam.
      </p>

      <h2 id="phien-dang-nhap">8. Lưu trữ trên trình duyệt và phiên đăng nhập</h2>
      <ul>
        <li>
          <strong>Phiên đăng nhập:</strong> bạn được giữ đăng nhập trong 30 phút kể từ lúc cấp mã phiên (JWT).
          Nếu bạn tiếp tục thao tác sau 15 phút đầu, hệ thống tự động gia hạn để bạn không bị ngắt giữa chừng; nếu ngừng thao tác
          quá 30 phút kể từ lần gia hạn gần nhất, bạn cần đăng nhập lại.
        </li>
        <li>
          <strong>Bộ nhớ trình duyệt:</strong> trình duyệt lưu tạm mã đăng nhập, thông tin cơ bản của tài khoản (mã, email, vai trò),
          lựa chọn giao diện sáng/tối, kiểu hiển thị danh sách sản phẩm và thông báo tạm nếu một sản phẩm bị chặn phân tích trong phiên hiện tại.
          Khi đăng xuất, mã đăng nhập và thông tin tài khoản được xóa khỏi trình duyệt.
        </li>
      </ul>

      <h2 id="luu-tru">9. Lưu trữ, khóa tài khoản và xóa dữ liệu</h2>
      <p>
        Hệ thống hiện <strong>chưa có cơ chế tự động xóa dữ liệu theo thời hạn cố định</strong> đối với nhật ký vận hành,
        lịch sử trò chuyện hay mã đặt lại mật khẩu đã hết hạn.
      </p>
      <ul>
        <li>
          <strong>Khóa tài khoản khác với xóa dữ liệu:</strong> quản trị viên có thể khóa tài khoản vi phạm, khiến tài khoản không thể đăng nhập
          và phiên đang dùng bị ngắt ngay. Tuy nhiên, dữ liệu của tài khoản vẫn còn trong hệ thống cho tới khi được xử lý thủ công.
        </li>
        <li>
          <strong>Chưa có tính năng tự xóa tài khoản:</strong> bạn chưa thể tự xóa tài khoản trực tiếp trên giao diện.
          Để yêu cầu khóa hoặc xóa dữ liệu tài khoản, vui lòng liên hệ email tại mục 11.
        </li>
        <li>
          <strong>Dữ liệu bạn tự xóa được:</strong> lịch sử trò chuyện, các khoản chi phí, doanh thu, liên kết nguồn hàng và sản phẩm
          chưa phát sinh chi phí, doanh thu hay nội dung (ảnh và kết quả phân tích của sản phẩm đó cũng bị xóa theo).
        </li>
        <li>
          <strong>Dữ liệu chỉ lưu trữ:</strong> nội dung bán hàng không xóa riêng lẻ mà chuyển sang trạng thái lưu trữ để giữ lịch sử kiểm tra.
          Danh mục nhà cung cấp là dữ liệu dùng chung và chỉ được ngừng sử dụng bởi quản trị viên.
        </li>
      </ul>

      <h2 id="bao-ve">10. Biện pháp bảo vệ</h2>
      <ul>
        <li>Mật khẩu được lưu dưới dạng mã băm; liên kết đặt lại mật khẩu chỉ lưu mã băm và dùng một lần.</li>
        <li>Mỗi yêu cầu đều được kiểm tra lại trạng thái tài khoản để việc khóa tài khoản có hiệu lực ngay lập tức.</li>
        <li>Giới hạn số lần thử: tối đa 5 lần đăng nhập hoặc đặt lại mật khẩu sai trong 15 phút và tối đa 5 câu hỏi Trợ lý AI mỗi phút cho mỗi người dùng.</li>
        <li>Tách biệt dữ liệu giữa các người bán; phân quyền riêng cho quản trị viên.</li>
        <li>Khóa kết nối tới dịch vụ AI chỉ được lưu ở máy chủ, không lộ ra trình duyệt.</li>
        <li>Khi triển khai sử dụng thực tế, hệ thống cần được vận hành qua kết nối bảo mật HTTPS.</li>
      </ul>

      <h2 id="quyen">11. Quyền của bạn và liên hệ</h2>
      <p>
        Trong phạm vi Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định số 356/2025/NĐ-CP (hiệu lực từ 01/01/2026),
        bạn có thể xem, chỉnh sửa thông tin tài khoản và dữ liệu kinh doanh, cũng như xóa lịch sử trò chuyện hoặc các mục dữ liệu được phép
        ngay trong ứng dụng. Nếu cần yêu cầu xóa tài khoản hoặc rút lại sự đồng ý xử lý dữ liệu, vui lòng liên hệ qua email bên dưới.
      </p>
      <p>
        Vì đây là sản phẩm đồ án tốt nghiệp, trang này được viết để bạn nắm rõ cách ứng dụng xử lý dữ liệu thực tế;
        chúng tôi không khẳng định hệ thống đã hoàn tất đánh giá tuân thủ pháp luật toàn diện như một dịch vụ thương mại.
      </p>
      <p>
        Liên hệ: {OPERATOR} — Email: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </LegalLayout>
  );
}
