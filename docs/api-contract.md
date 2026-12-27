# API Contract V2.16 - AI Dropship Assistant

Hợp đồng API chính thức giữa Frontend (React), Backend (Spring Boot) và AI Service (Python/FastAPI). Mọi thay đổi endpoint hoặc cấu trúc dữ liệu phải cập nhật tài liệu này trước khi triển khai.

**Tổng (V2.16): 61 Public API (48 người dùng/công khai + 13 Admin) + 5 Internal API = 66 endpoint.** V2.4 thêm #44–#48 (Account), V2.5 thêm #49–#51 (Kho sản phẩm), V2.6 bỏ #8, #10, #11 và thêm #52 (User), #53–#58 (Admin nhà cung cấp); V2.7 không đổi số endpoint; V2.8 bỏ #48; V2.9 thêm #59, #60 (thông tin cá nhân); V2.10, V2.11, V2.12 không đổi endpoint; V2.13 thêm #61 (Gợi ý sửa, User) và Internal `/compliance/suggest` (C.4); V2.14 không đổi số endpoint (#59, #60 chỉ còn User); V2.15 thêm #62–#64 (Chatbot, User) và Internal `/chat` (C.5); V2.16 thêm #65 (ảnh sản phẩm, công khai). Số thứ tự đã bỏ không dùng lại.

---

## Thay đổi V2.15 → V2.16 (27/12/2026)

V2.16 cho người bán **tự thêm ảnh** cho sản phẩm tự nhập, để danh sách và trang chi tiết hiện ảnh thật như sản phẩm chọn từ Kho CJ.

| # | MODULE | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Product | #3, #6 nhận thêm `image` (tùy chọn, data URL). Không gửi hoặc `null` = giữ nguyên, `""` = gỡ ảnh (A.4) | Client cũ không gửi `image` vẫn chạy và không làm mất ảnh |
| 2 | Product | #3–#6, #16, #51 trả thêm `imageUrl`: đường dẫn #65, `null` khi chưa có ảnh tự thêm | Ảnh Kho CJ không đổi: vẫn lấy từ #49, #50 theo `referenceId` |
| 3 | Product | Thêm **#65 `GET /api/product-images/{imageId}`**, công khai, trả file ảnh | Thẻ `<img>` không gửi được token; `imageId` là UUID ngẫu nhiên nên không đoán được |
| 4 | CSDL | Cột mới `products.image_id`; bảng mới `product_images` (A.4). Hibernate tự thêm khi khởi động | Tách bảng để #4 không đọc dữ liệu ảnh; lưu trong CSDL nên không mất khi máy chủ deploy khởi động lại |

---

## Thay đổi V2.14 → V2.15 (16/12/2026)

V2.15 thêm **chatbot hỏi đáp cho người bán**, theo đặc tả của AI Service (nhánh `duy-ai-service`, `ai-service/docs/proposal_chat.md`, commit `c49a45b`; chỗ đặc tả khác code thì theo code). Khoa chốt ngày 16/12/2026: chỉ User dùng; nút nổi ở mọi trang người bán; lịch sử lưu CSDL, mỗi người dùng một luồng hội thoại; giới hạn 5 câu hỏi/phút. Thêm 3 Public API (#62–#64), 1 Internal API (C.5) và bảng `chat_messages`.

| # | MODULE | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Chatbot, Internal | Thêm **C.5 `POST /chat`**: request `message` (bắt buộc, tối đa 1000 ký tự), `history[]` (`role` chữ thường `user`/`assistant`), `product`, `dashboard` (tùy chọn); response `answer`, `inScope`, `sources[]`, `suggestedProducts[]`. Lỗi: 401, 422 `INVALID_INPUT`, 503 `LLM_UNAVAILABLE`, 503 `CHAT_UNAVAILABLE`. AI Service không lưu hội thoại, che email và số điện thoại trong câu hỏi và lịch sử | Theo code AI Service `c49a45b` (`chat_service.py`, `config.py`) |
| 2 | Chatbot | Thêm **#62 `POST /api/chat/messages`** (User): body `{ message, productId? }`. Thứ tự: kiểm tra dữ liệu → giới hạn tần suất → kiểm tra `productId` → lấy 6 tin gần nhất làm `history` → gọi C.5 (chờ 60 giây) → thành công thì lưu tin người dùng và tin trả lời trong **một transaction** → 200 `{ userMessage, assistantMessage }`. AI Service lỗi thì **không lưu tin nào** | Câu hỏi không có trả lời thì không đưa vào lịch sử, tránh lượt hỏi "treo" trong `history` lần sau |
| 3 | Chatbot | Thêm **#63 `GET /api/chat/messages?limit=`** (mặc định 50, tối đa 100): N tin mới nhất, sắp **cũ trước** để giao diện hiển thị ngay; **#64 `DELETE /api/chat/messages`**: xóa hẳn toàn bộ lịch sử của người gọi, luôn 204 | Một luồng hội thoại cho mỗi người dùng nên không cần mã hội thoại |
| 4 | Chatbot | ChatMessage: `id`, `role` (`USER`/`ASSISTANT`), `content`, `productId`, `inScope`, `sources[]`, `suggestedProducts[]`, `createdAt`. Tin `USER`: `inScope = null`, `sources = []`, `suggestedProducts = []`. `suggestedProducts[]`: `referenceId`, `catalogId`, `name`, `overallScore`; Backend tra `referenceId` trong Kho để điền `catalogId`, không có thì `null` | Giao diện gắn liên kết sang Kho (#50) mà không phải tự tra; mảng rỗng thay cho `null` để giao diện khỏi kiểm null |
| 5 | Chatbot | Dữ liệu Backend gửi sang C.5: `product` (khi có `productId`) chỉ gồm `productId`, `name`, `category`, `description`, `price`, `cost`, `referenceId`, `overallScore` (lần phân tích mới nhất); **không** gửi `shippingFee`, `adCostPerOrder`, `otherCostPerOrder`, `platformFeePercent` vì hệ thống không có các trường này (What-if đã hoãn). `dashboard`: 30 ngày gần nhất gồm `overview` (#34), `products` (tối đa 20 phần tử đầu của #35 theo lợi nhuận), `alerts` (#36); JSON gọn tối đa **5000 ký tự**, vượt thì bớt `products` từ cuối, rồi `alerts` từ cuối. Không gửi email, `userId` hay dữ liệu tài khoản | AI Service giới hạn 6000 ký tự nhưng đo bằng `json.dumps` của Python (có khoảng trắng sau `:` và `,`), nên Backend chừa khoảng chênh |
| 6 | Chatbot, CSDL | Bảng mới **`chat_messages`** (A.13). Xóa sản phẩm (#7): chatbot **không chặn**; tin gắn sản phẩm đó giữ lại, `product_id = NULL` (A.3 "Xóa dữ liệu") | Lịch sử hội thoại không phải dữ liệu kinh doanh cần giữ sản phẩm |
| 7 | Chatbot, Lỗi | Giới hạn **5 câu hỏi/phút** mỗi người dùng (`app.chat.max-per-minute`, mặc định 5), cửa sổ trượt 60 giây, đếm trong bộ nhớ như giới hạn đăng nhập; đếm mọi câu đã qua bước kiểm tra dữ liệu, kể cả khi sau đó bị 404 hoặc AI Service lỗi. Vượt → 429 `TOO_MANY_ATTEMPTS`, `message` nêu số giây phải chờ | Chatbot dùng chung hạn mức Gemini 15 yêu cầu/phút với Content và Gợi ý sửa |
| 8 | Lỗi | #62: 400 `VALIDATION_ERROR` (`message` rỗng sau khi bỏ khoảng trắng hoặc dài hơn 1000 ký tự, `productId` sai kiểu); 404 (`productId` không tồn tại hoặc thuộc tài khoản khác); 429; 503 `AI_SERVICE_UNAVAILABLE` (AI Service tắt, quá 60 giây, `LLM_UNAVAILABLE`, `CHAT_UNAVAILABLE`); 502 `AI_SERVICE_ERROR` (AI Service trả 401, 422 `INVALID_INPUT` hoặc lỗi khác; response sai cấu trúc hoặc `answer` dài hơn 5000 ký tự, ghi log `AI_INVALID_RESPONSE`, không tự cắt). #63: 400 khi `limit` sai. Admin gọi #62–#64 → 403. Không thêm mã lỗi mới ở A.2 | Ánh xạ giống #19 (A.3, V2.4 dòng 8). AI Service trả 422 nghĩa là dữ liệu Backend gửi sai, không phải lỗi người dùng |
| 9 | Nhật ký dùng AI, Admin | Chức năng mới **`CHATBOT`** trong `ai_usage_logs`; #62 ghi cả khi thành công và khi lỗi, như #19 (chỉ khi đã gọi C.5: lỗi 400/404/429 không ghi). #43 `aiUsage` thành **5 chức năng**, `CHATBOT` ở cuối thứ tự cố định. Cột `feature` là `VARCHAR(30)` | Thống kê riêng lượt gọi Gemini của chatbot |
| 10 | Frontend | Nút nổi góc phải ở **mọi trang người bán** (không có ở trang Admin và trang đăng nhập); ở trang chi tiết sản phẩm gửi kèm `productId`. Mở khung chat thì gọi #63; #62 đặt thời gian chờ lớn hơn 60 giây, hiện "Đang trả lời" và khóa nút gửi khi chờ; `catalogId = null` thì không gắn liên kết; hỏi xác nhận trước khi gọi #64 (E) | Người bán hỏi được ở bất kỳ màn hình nào; hỏi về sản phẩm đang xem mà không phải chép thông tin |
| 11 | Dữ liệu gửi ra ngoài | Câu hỏi, lịch sử và số liệu kèm theo được gửi tới dịch vụ mô hình ngôn ngữ bên ngoài (Gemini). AI Service che email và số điện thoại trong câu hỏi và lịch sử; mô tả sản phẩm và số liệu không được che. Không gửi email, `userId` hay dữ liệu tài khoản (A.3) | Người dùng cần biết dữ liệu nào rời hệ thống |
| 12 | Hạn chế | (a) Không có phí vận chuyển, quảng cáo, phí sàn nên "lãi một đơn" = giá bán − giá vốn; câu trả lời phải nói rõ **chưa tính chi phí khác**; giá bán người dùng nêu trong câu hỏi được code tính sẵn (AI Service `28e43a6`), riêng dạng "giảm 10%" chưa được tính sẵn. (b) Danh mục CJ có chỗ gắn nhầm nên gợi ý theo ngành có thể lạc; điểm Kho chưa tính lợi nhuận. (c) Phần hướng dẫn cách dùng viết theo giao diện V2.15 (AI Service `28e43a6`); giao diện đổi thì phải sửa tài liệu của AI Service. (d) Đếm tần suất trong bộ nhớ: khởi động lại Backend thì mất đếm. (e) Bộ đo 44 câu do AI soạn, 32 câu đầu đã dùng để sửa thiết kế nên không phải kiểm tra độc lập | Ghi vào phần hạn chế của báo cáo |
| 13 | Triển khai | (1) AI Service: đã có `/chat` (commit `c49a45b`), cùng khóa `X-Internal-Api-Key`; chatbot nạp lỗi thì chỉ `/chat` trả 503 `CHAT_UNAVAILABLE`, các endpoint khác vẫn chạy; (commit `28e43a6`) **đã xong** tính lãi theo giá người dùng nêu trong câu hỏi (`chat_prices.py` nhận giá trong câu hỏi, code tính sẵn lãi lỗ, Gemini chỉ diễn giải; câu trả lời nêu các chi phí chưa tính) và đã cập nhật tài liệu cách dùng (`data/chat/su_dung_app.md`) theo giao diện V2.15 (gồm trang Kiểm tra tuân thủ đổi ngày 13/12 và nút chatbot); còn lại: dạng "giảm 10%" chưa được tính sẵn. (2) Backend: bảng `chat_messages`, #62–#64, giới hạn tần suất, thời gian chờ 60 giây cho C.5, chức năng `CHATBOT`; giá trị mới `CHATBOT` của `ai_usage_logs.feature` phải được `EnumCheckConstraintSync` cập nhật vào ràng buộc CHECK khi khởi động (Hibernate `ddl-auto=update` không tự sửa CHECK đã có). (3) Frontend: nút nổi và khung chat | Mỗi bước không làm hỏng bước trước; chưa làm Frontend thì #62–#64 vẫn kiểm thử được bằng Postman |
| 14 | Tài liệu | Thêm #62–#64 vào bảng Public API (A), A.13, C.5; sửa A.2 (403, 404, 429), A.3 (Xóa dữ liệu, Admin, Nhật ký dùng AI, thêm "Chatbot" và "Dữ liệu gửi ra ngoài"), #43 (A.9), B (bảng Internal API, thời gian chờ, khởi động), D (UC39), E; số tổng ở đầu tài liệu và mục E ghi "V2.15". Các bảng thay đổi của phiên bản cũ giữ nguyên làm lịch sử | Đồng bộ toàn tài liệu |

---

## Thay đổi V2.13 → V2.14 (07/12/2026)

V2.14 **bỏ quyền của quản trị viên trên thông tin cá nhân**: #59, #60 chỉ dành cho người bán. **Không đổi endpoint, request, response hay CSDL**; chỉ đổi phân quyền.

| # | MODULE | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Account, Phân quyền | #59 `GET /api/account/profile`, #60 `PUT /api/account/profile` có AUTH **User** (ROLE `USER`). Admin gọi → **403 `FORBIDDEN`** như các API kinh doanh khác. Thay thế V2.9 dòng 3: bỏ ngoại lệ "dùng cho cả User và Admin", nên Admin chỉ dùng `/api/admin/**` (A.3) | Quản trị viên không có nhu cầu quản lý thông tin cá nhân trong phạm vi hệ thống; tài khoản quản trị do hệ thống khởi tạo (A.1) |
| 2 | Tài liệu | Sửa quy ước cột AUTH và dòng #59, #60 của bảng Public API (A), A.1.7, A.2 (403 `FORBIDDEN`), A.3 (Admin), D (UC38 chỉ còn tác nhân User), E; số tổng ở đầu tài liệu và mục E ghi "V2.14" (vẫn 61 endpoint). Các bảng thay đổi của phiên bản cũ giữ nguyên làm lịch sử | Đồng bộ toàn tài liệu |

---

## Thay đổi V2.12 → V2.13 (05/12/2026)

V2.13 thêm chức năng **"Gợi ý sửa"** cho Kiểm tra tuân thủ, theo đặc tả của AI Service (nhánh `duy-ai-service`, `ai-service/docs/proposal_compliance_suggestion.md`, commit `5b9bb6c`, `7444373`). Khoa chọn **cách A** ngày 05/12/2026: endpoint riêng, chỉ gọi khi người dùng bấm "Gợi ý sửa". `/compliance/check` (C.3), #25, #26 **không đổi**. Thêm 1 Public API (#61) và 1 Internal API (C.4); không thêm bảng hay cột CSDL.

| # | MODULE | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Compliance, Internal | Thêm **C.4 `POST /compliance/suggest`**. Request giống hệt C.3. Response giống C.3, mỗi phần tử `warningDetails` có thêm khóa **`suggestion`** (luôn có mặt): `{ text, start, end }` khi sửa được, `null` khi không. Đoạn được thay: cả `title`; riêng câu chứa vi phạm trong `description`; cả phần tử `keywords`/`hashtags` (`text = ""` = xóa phần tử). `start`/`end` tính theo code point như C.3. `text` tối đa: `title` 255, một câu `description` 1000, một phần tử 100 ký tự. Nhiều cảnh báo cùng câu dùng chung một `suggestion`. Không có cảnh báo thì không gọi Gemini. Lỗi: 401, 422 `INVALID_INPUT` (như C.3), 503 `LLM_UNAVAILABLE` (không có `retryAfter`); sửa được một phần vẫn trả 200. Ngân sách 50 giây phía AI Service | Người bán thấy cảnh báo nhưng không biết sửa thế nào. AI Service kiểm lại từng câu sửa bằng chính bộ luật trong request nên câu sửa không vi phạm lại luật đó |
| 2 | Compliance | Thêm **#61 `POST /api/contents/{contentId}/compliance-suggestions`** (User, body rỗng): kiểm quyền sở hữu như #25; dựng request y như #25 từ nội dung **đã lưu** và các quy tắc đang bật; gọi C.4, chờ 60 giây; kiểm response (A.10); gắn `severity` như #25; trả 200 `contentId`, `status`, `warningDetails` (có `suggestion`) | Dùng lại code dựng request và kiểm response của #25 |
| 3 | Compliance | #61 **không lưu** ComplianceCheck, không đổi trạng thái Content; không có lịch sử gợi ý. "Áp dụng" chỉ sửa ô trên form; người dùng tự Lưu (#21) rồi chạy lại #25 để có kết quả kiểm tra chính thức | Gợi ý không phải một lượt kiểm tra; giữ #26 chỉ chứa kết quả kiểm tra |
| 4 | Nhật ký dùng AI, Admin | Chức năng mới **`COMPLIANCE_SUGGEST`** trong `ai_usage_logs`; #61 ghi cả khi thành công và khi lỗi, như #19. #43 `aiUsage` thành **4 chức năng**, thêm `COMPLIANCE_SUGGEST` vào cuối thứ tự cố định. Cột `feature` là `VARCHAR(30)` nên không đổi CSDL | Thống kê riêng lượt gọi Gemini của Gợi ý sửa (dùng chung hạn mức với Content) |
| 5 | Lỗi | #61: 404 (nội dung không tồn tại hoặc không thuộc người gọi); 503 `AI_SERVICE_UNAVAILABLE` (AI Service trả 503, quá 60 giây, không kết nối); 502 `AI_SERVICE_ERROR` (AI Service trả 401, 422 hoặc lỗi khác; response sai hợp đồng, ghi log `AI_INVALID_RESPONSE`). Không thêm mã lỗi mới ở A.2 | Theo bảng mã trả về / mã ghi log ở A.3 (V2.4 dòng 8) |
| 6 | Frontend | Ghi chú dưới #61: đổi `start`/`end` từ code point sang chỉ số UTF-16; thay từ vị trí lớn đến nhỏ, gộp theo (`field`, `itemIndex`, `start`, `end`); nút chỉ bật khi nội dung đã lưu; khóa nút và hiện tiến trình khi chờ (tới 60 giây); 503 báo "Thử lại sau khoảng 1 phút" | Tránh thay sai vị trí với chữ ngoài BMP (emoji), và tránh áp câu sửa lên văn bản khác văn bản đã kiểm tra |
| 7 | Hạn chế | Câu sửa chỉ được kiểm bằng bộ luật gửi kèm, nên vẫn có thể còn ý nhẹ hơn (ví dụ "chữa khỏi mất ngủ" thành "hỗ trợ giấc ngủ"); chỉ là gợi ý, không phải kết luận pháp lý. Gemini có thể bỏ bớt thông tin khi sửa tiêu đề; xóa một câu có thể để lại khoảng trắng thừa; câu sửa của `keywords`/`hashtags` có thể chứa dấu phẩy (AI Service không kiểm, #21 sẽ trả 400). Tốn hạn mức Gemini dùng chung với Content (gói miễn phí 15 yêu cầu/phút) | Ghi vào phần hạn chế của báo cáo |
| 8 | Triển khai | (1) AI Service: đã xong (commit `5b9bb6c`, `7444373`), cùng khóa `X-Internal-Api-Key`, không có công tắc; thiếu khóa Gemini thì C.4 trả 503, C.3 vẫn chạy. (2) Backend: thêm #61, `COMPLIANCE_SUGGEST`, thời gian chờ 60 giây cho C.4. (3) Frontend: nút "Gợi ý sửa" ở màn hình kiểm tra tuân thủ | Mỗi bước không làm hỏng bước trước; chưa làm #61 thì không ảnh hưởng #25 |
| 9 | Tài liệu | Thêm C.4, #61 (A.10); sửa bảng Public API (A), A.2, A.3 (Compliance, Admin, Nhật ký dùng AI), #43 (A.9), B (bảng Internal API, thời gian chờ), D, E; số tổng ở đầu tài liệu và mục E ghi "V2.13". Các bảng thay đổi của phiên bản cũ giữ nguyên làm lịch sử | Đồng bộ toàn tài liệu |

---

## Thay đổi V2.11 → V2.12 (02/12/2026)

V2.12 **mở rộng Kho sản phẩm** (A.12) từ 49 lên **132 sản phẩm**: đưa 83 trong 91 sản phẩm CJ của 10 ngành khác, trước đây chỉ dùng làm tham chiếu chấm điểm (C.1, V2.10 dòng 1), vào Kho. Kho gồm 132 trên 140 sản phẩm của bộ tham chiếu; 8 sản phẩm còn lại vẫn chỉ dùng chấm điểm (đính chính ở dòng 8). **Không đổi endpoint, request, response, cột CSDL hay trường API**; chỉ đổi dữ liệu file seed, tập giá trị hợp lệ của `category` và điều kiện của seeder.

| # | MODULE | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Catalog | Kho gồm **132 sản phẩm** của bộ tham chiếu C.1 (đính chính dòng 8): cả 49 trang sức (`products_clean.json`) và 83 trong 91 sản phẩm của 10 ngành (`products_cj_extra.json`). #49 trả `catalogSize` = 132 (số trong bảng, không phải số dòng sau lọc); `catalogRank` vẫn xếp trên toàn Kho, nên trang sức và hàng ngành khác xếp chung một bảng | Kho chỉ có trang sức trong khi bộ tham chiếu đã có 91 sản phẩm thật của 10 ngành; người bán có thêm lựa chọn ngoài trang sức |
| 2 | Catalog | `category` của Kho có **15 giá trị**: 5 tên trang sức cũ (`Nhẫn`, `Bông tai`, `Dây chuyền & mặt dây`, `Vòng tay`, `Bộ trang sức`) và 10 tên ngành, đúng chính tả trường `group` của `ai-service/data/sources/cj_selected_categories.json`: `Đồ gia dụng nhà bếp`, `Đồ gia đình`, `Mỹ phẩm và chăm sóc da`, `Thời trang nam`, `Thời trang nữ`, `Đồ chơi trẻ em`, `Thể thao và dã ngoại`, `Điện tử nhỏ`, `Văn phòng phẩm`, `Thú cưng`. Seeder từ chối cả file khi `category` không thuộc 15 tên (A.12). Không thêm cột hay trường API (không có trường "nhóm"). AI Service thêm 50 đường dẫn danh mục cấp 3 vào bảng đổi tên `catalog_categories_vi.json` (đổi về tên ngành) và mở `CATALOG_ALLOWED_CATEGORIES` lên 15 tên | Dùng lại tên ngành sẵn có trong file chọn danh mục; không cần đổi CSDL |
| 3 | Catalog | Điểm tính sẵn của 83 sản phẩm mới tính **cùng cách** với 49 sản phẩm cũ: đúng công thức C.1, gửi `referenceId` để loại chính nó khỏi tập so sánh, `cost` = `null` (`CATALOG_SCORE_USES_SOURCE_COST = False`). AI Service xuất lại cả file (commit `cbdf522`): khoảng `overallScore` của Kho đổi từ 14,14..45,67 (V2.10 dòng 4) thành **14,14..60,33** (trang sức 14,14..45,67, ngành khác 17,39..60,33); điểm của 49 sản phẩm trang sức **không đổi** so với seed `7ce0b97` | Điểm Kho phải khớp điểm #17 trả cho cùng sản phẩm khi chưa có giá vốn |
| 4 | Catalog | **Hạn chế:** mỗi ngành trong Kho chỉ có **6–10 sản phẩm**, vì mỗi danh mục cấp 3 của CJ lấy tối đa 2 sản phẩm, một số danh mục trả ít hơn, và 8 sản phẩm không vào Kho (dòng 8). Số sản phẩm theo danh mục trong file seed `cbdf522`: trang sức — Dây chuyền & mặt dây 14, Bông tai 12, Vòng tay 10, Nhẫn 7, Bộ trang sức 6; ngành khác — Thời trang nam 10, Điện tử nhỏ 10, Thú cưng 10, Đồ chơi trẻ em 9, Văn phòng phẩm 9, Đồ gia dụng nhà bếp 8, Mỹ phẩm và chăm sóc da 8, Thể thao và dã ngoại 7, Đồ gia đình 6, Thời trang nữ 6. Bộ tham chiếu của mỗi ngành nhỏ nên **điểm của sản phẩm ngoài trang sức chỉ mang tính minh họa**; ghi vào phần hạn chế của báo cáo | Dữ liệu ngành khác lấy để làm tham chiếu (V2.10 dòng 1), không đủ để đánh giá thị trường từng ngành |
| 5 | Supplier | `productCategories` của nhà cung cấp hệ thống "CJ Dropshipping" lấy từ các `category` DISTINCT của Kho (A.5, V2.7), nên với CSDL mới sẽ thành **15 tên**. `SupplierSeeder` của V2.7 chỉ ghi vào trường đang trống, nên CSDL đã có dữ liệu sẽ giữ 5 tên cũ. **Cách cập nhật (chốt F.11):** `SupplierSeeder` bổ sung danh mục khi đồng bộ Kho: chỉ chạy khi `app.catalog.sync-on-startup=true`, ngay sau khi `CatalogSeeder` đồng bộ xong (cùng lần khởi động); thêm vào `productCategories` của CJ các `category` DISTINCT của Kho mà danh sách hiện tại chưa có (so khớp không phân biệt hoa thường và dấu), giữ nguyên thứ tự cũ, tên mới thêm vào cuối theo thứ tự tên A–Z; không xóa, không sửa tên Admin đã nhập; nếu vượt giới hạn 20 phần tử thì thêm tới đủ 20 và log WARN các tên không thêm được; log INFO các tên đã thêm; chạy lại với cùng dữ liệu thì không đổi gì. Cờ tắt thì giữ hành vi V2.7 (chỉ ghi khi trường đang trống) | Mỗi máy trong nhóm tự cập nhật trong cùng lần đồng bộ Kho, không cần SQL tay; chỉ thêm, không ghi đè dữ liệu Admin đã nhập (A.5) |
| 6 | Triển khai | Thứ tự: (1) AI Service xuất file seed 132 sản phẩm (đã xuất ở commit `cbdf522`), kèm `nameVi`, `descriptionVi` (V2.11 dòng 4); (2) Backend nới điều kiện `category` lên 15 tên, chép file seed vào `src/main/resources/seed/`, đồng bộ bằng `CATALOG_SYNC_ON_STARTUP=true` (V2.10 dòng 7), kiểm tra log rồi tắt cờ; (3) Frontend sửa phần danh mục (bộ lọc, nhãn). Backend chép file khi chưa nới điều kiện thì seeder từ chối cả file, Kho giữ dữ liệu cũ. Gợi ý cho Frontend: bộ lọc có thể gom 5 danh mục trang sức dưới một mục "Trang sức" (gọi #49 không có `category` rồi lọc ở giao diện, hoặc gọi lần lượt từng tên); API không đổi | Mỗi bước không làm hỏng bước trước; đồng bộ theo `referenceId` nên 49 sản phẩm cũ giữ `id`, đường dẫn #50, #51 cũ vẫn đúng |
| 7 | Tài liệu | Sửa A.5 (thông tin tham khảo của CJ), A.12 (cột `category`, điều kiện seeder, file seed, phạm vi Kho), #49 (ví dụ và ghi chú `catalogSize`), C.1 (mục "Bộ dữ liệu tham chiếu"), F.8; thêm F.11; số tổng ở đầu tài liệu và mục E ghi "V2.12". Các bảng thay đổi của phiên bản cũ giữ nguyên làm lịch sử | Đồng bộ toàn tài liệu |
| 8 | Đính chính (03/12/2026) | **Kho 132 sản phẩm, không phải 140** (dòng 1, 3, 4, 6 và A.12, #49, C.1 đã sửa tại chỗ). AI Service xuất seed (nhánh `duy-ai-service`, commit `cbdf522`): 49 trang sức + 83 sản phẩm ngành khác, đủ 15 danh mục, mọi dòng có `nameVi`, `descriptionVi`. **8 sản phẩm không vào Kho** vì `pid` dạng UUID 36 ký tự (ví dụ `ECAC663E-87ED-4D84-B320-A8E7FD76AE41`): không vừa cột `reference_id VARCHAR(30)` và sai quy tắc chuỗi chữ số 19 ký tự của seeder; danh sách và lý do ở `ai-service/data/sources/catalog_excluded_pids.json` (xóa một dòng trong file đó thì sản phẩm vào Kho ở lần xuất sau). 8 sản phẩm này **vẫn nằm trong bộ tham chiếu 140** của Research: bộ tham chiếu, khoảng `D` 0..3,596 và `C` 0,305..0,863 **không đổi**. Vì vậy `similarProducts[].referenceId` (C.1, #17, #18) có thể là UUID 36 ký tự (đã có thể xảy ra từ V2.10, nay ghi rõ): Backend lưu nguyên trong cột JSON `similar_products` nên không ảnh hưởng; Frontend không tìm thấy `referenceId` trong Kho thì dùng ảnh minh họa. **Nhãn của `demand`:** AI Service (`cbdf522`, `data/explain/score_explain_vi.json`) đổi `scoreBreakdown[].label` của `demand` từ "độ phổ biến" thành **"nhu cầu thị trường"**, kéo theo câu tóm tắt đầu `explanations` khi phần này kéo điểm xuống nhiều nhất; đã sửa C.1 (bảng quy tắc `label`, ví dụ JSON `scoreBreakdown`, `explanations` ở C.1 và #17, #18). Backend không kiểm `label` nên không đổi code; kết quả chấm trước đó giữ nhãn cũ trong CSDL tới khi chấm lại. What-if và Model A (`DEMAND_SOURCE`) trong cùng commit **không đưa vào Contract**: nhóm đã hoãn What-if; `DEMAND_SOURCE` giữ `neighbors` (cách tính `D` ở C.1 không đổi) | Chưa có code nào làm theo con số 140 nên đính chính tại chỗ, không lên V2.13 |

---

## Thay đổi V2.10 → V2.11 (02/12/2026)

V2.11 cập nhật theo AI Service (nhánh `duy-ai-service`, commit `43cc053`, `ccf89e5`): **giải thích điểm Product Research**, bỏ 1 sản phẩm khỏi bộ tham chiếu, và **hiển thị tiếng Việt** cho Kho và sản phẩm tham chiếu. **Không đổi endpoint hay request**; chỉ thêm trường tùy chọn vào response C.1, #17, #18, #49, #50 và 4 cột CSDL cho phép `NULL`. Công thức điểm, trọng số và khoảng chuẩn hóa `D`, `C` giữ nguyên.

Nguyên tắc hiển thị (dòng 4–7): giao diện luôn ưu tiên tên hoặc mô tả tiếng Việt, không có thì dùng bản gốc tiếng Anh. Chấm điểm của AI Service và điểm Kho tính sẵn vẫn dùng bản gốc tiếng Anh.

| # | MODULE | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Product Research | Response `/research/score` (C.1) thêm 2 trường **tùy chọn** `scoreBreakdown` (đúng 3 phần tử `profit`, `demand`, `competition`; ba `points` cộng lại bằng `overallScore`) và `explanations` (4–6 câu tiếng Việt, câu đầu tóm tắt, câu gợi ý bắt đầu bằng "Gợi ý:"). Hai trường **luôn đi cùng nhau**: có cả hai hoặc không có cả hai. AI Service bật bằng công tắc `RESEARCH_INCLUDE_EXPLANATION`; tắt thì response vẫn đúng 4 khóa như cũ | Người dùng chỉ thấy một con số mà không biết vì sao. Câu ghép từ mẫu, **không gọi LLM**: không tốn hạn mức, cùng đầu vào luôn ra cùng câu, thêm khoảng 0,03 giây mỗi lần chấm |
| 2 | Product Research, Dữ liệu | Backend kiểm tra rồi lưu nguyên 2 trường vào `product_analyses`, **2 cột mới** `score_breakdown JSON NULL`, `explanations JSON NULL` (như `similarProducts`); không tính lại gì. Sai hợp đồng → 502 `AI_INVALID_RESPONSE`, không lưu. Response không có hai trường → lưu `NULL`, kể cả khi ghi đè kết quả cũ đã có. #17, #18 trả thêm 2 trường; kết quả chấm trước V2.11 trả `null`, Frontend ẩn phần giải thích | Giữ đúng lần chấm mới nhất (UPSERT); `ddl-auto=update` tự thêm cột, dòng cũ nhận `NULL` |
| 3 | Product Research | Bộ tham chiếu (C.1) từ 141 còn **140 sản phẩm** = 49 trang sức + **91** sản phẩm ngành khác. Loại thủ công 1 dụng cụ xay thuốc lá (`pid` `2406150919131616300`, ngày 30/11/2026, ghi trong `ai-service/data/sources/cj_excluded_pids.json`). Khoảng chuẩn hóa `D` 0..3,596 và `C` 0,305..0,863 **không đổi**; Kho và file seed Kho **không đổi** (cả 49 sản phẩm Kho vẫn giữ) | Tên tiếng Anh lọt bộ chặn sản phẩm cấm (bộ chặn chỉ có từ khóa tiếng Việt); lộ ra khi dịch tên sang tiếng Việt thì trúng `BANNED-TOBACCO-KEYWORD` |
| 4 | Catalog, Dữ liệu | Bảng `catalog_products` (A.12) thêm `name_vi VARCHAR(255) NULL`, `description_vi TEXT NULL`, do AI Service dịch bằng Gemini; `name`, `description` giữ bản gốc tiếng Anh để chấm điểm. File seed thêm khóa tùy chọn `nameVi`, `descriptionVi`; seeder cắt khoảng trắng hai đầu rồi từ chối cả file khi khóa có mặt nhưng rỗng (kể cả chỉ có khoảng trắng), `nameVi` dài quá 255 ký tự hoặc `descriptionVi` dài quá 5000 ký tự. Đồng bộ seed (V2.10 dòng 7) cập nhật cả hai cột: file thiếu khóa hoặc để `null` thì ghi `NULL`. #49, #50 trả thêm `nameVi`, `descriptionVi`; #49 tham số `q` tìm trong cả `name` và `name_vi`, `sort=name` sắp theo tên đang hiển thị `COALESCE(name_vi, name)` | Tên gốc tiếng Anh khó đọc với người bán Việt; điểm Kho vẫn tính bằng bản gốc nên không đổi. Giới hạn 5000 khớp `description` của Product (A.4) để #51 không lỗi; không thêm giới hạn cho `description` gốc |
| 5 | Catalog | #51: sản phẩm mới có `name` = `nameVi` nếu có, không có thì `name` gốc; `description` = `descriptionVi` nếu có, không có thì `description` gốc. Sau khi chọn, điểm #17 có thể lệch điểm Kho (A.12) | Người bán nhận sản phẩm tiếng Việt, không phải sửa tay qua #6 (sửa F.9) |
| 6 | Product Research | `similarProducts[]` (C.1) thêm trường **tùy chọn** `nameVi` (tên tiếng Việt của sản phẩm tham chiếu, lấy từ `product_names_vi.json` của AI Service; `null` nếu chưa có). Không có trường này thì không coi là sai hợp đồng; Backend không kiểm, lưu nguyên cùng `similarProducts` và trả ở #17, #18. Dùng chung công tắc với dòng 1 hay tách riêng do AI Service quyết | Hiển thị sản phẩm tương tự bằng tiếng Việt |
| 7 | Tài liệu | Sửa B (bảng Internal API), C.1 (response, ví dụ JSON, bảng Backend xử lý, bộ tham chiếu, hằng số chuẩn hóa), A.12, #49–#51, F.9 theo dòng 1–6; số tổng ở đầu tài liệu và mục E ghi "V2.11". Các bảng thay đổi của phiên bản cũ giữ nguyên làm lịch sử | Đồng bộ toàn tài liệu |

---

## Thay đổi V2.9 → V2.10 (28/11/2026)

V2.10 cập nhật **dữ liệu và cách tính điểm của Product Research** theo AI Service (nhánh `duy-ai-service`, commit `23cbbce`, `7ce0b97`), và thêm cách **đồng bộ file seed mới** (Kho, quy tắc tuân thủ) vào CSDL đã có dữ liệu. **Không đổi endpoint, request, response hay bảng CSDL**; công thức tổng, trọng số và cách tính `P` giữ nguyên.

| # | MODULE | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Product Research | Bộ tham chiếu (C.1) đổi từ 99 sản phẩm (49 CJ + 50 dữ liệu bổ sung) thành **141 sản phẩm CJ thật**: 49 trang sức (`products_clean.json`, lấy dữ liệu 22/10/2026) và **92 sản phẩm của 10 ngành khác** (`products_cj_extra.json`, 50 danh mục cấp 3 của CJ, mỗi danh mục tối đa 2 sản phẩm, lấy dữ liệu 27/11/2026). **Bỏ 50 sản phẩm ảo.** 92 sản phẩm mới chỉ dùng làm tham chiếu chấm điểm, **không vào Kho** (Kho vẫn 49 sản phẩm, A.12) | 50 sản phẩm cũ là dữ liệu nhóm tự đặt (`listedNum` không phải số liệu thị trường); điểm của ngành ngoài trang sức chỉ mang tính minh họa |
| 2 | Product Research | Định nghĩa mới của **`D`** (C.1): `log(1 + listedNum / số tháng tuổi)`; tuổi tính từ `createrTime` tới `fetchedAt` của chính sản phẩm tham chiếu (30,4375 ngày/tháng, tối thiểu 1 tháng); `D` của sản phẩm người dùng là trung bình giá trị này trên 5 sản phẩm tham chiếu giống nhất, rồi chuẩn hóa min-max. Mỗi sản phẩm tham chiếu bắt buộc có `listedNum` (số nguyên ≥ 0), `createrTime`, `fetchedAt`; thiếu hoặc sai thì AI Service không khởi động | `listedNum` cộng dồn theo thời gian nên hàng cũ luôn thắng hàng mới: trang sức tạo 09/2026 có `listedNum` 0..15, hàng tạo 2020–2025 tới 1379, min-max trên tổng đẩy `D` của trang sức về 0, dù tính theo tháng hai nhóm như nhau (trung vị 2,7 và 2,0 lượt/tháng). `log` nén vài sản phẩm cực phổ biến để chúng không ép phần còn lại về 0 |
| 3 | Product Research | Khoảng chuẩn hóa (C.1): `D` 0..15 (`listedNum`) → **0..3,596** (log tốc độ niêm yết); `C` 0,411..0,863 → **0,305..0,863**. Vẫn do AI Service tính từ bộ tham chiếu khi khởi động, không viết cứng | Tính lại trên bộ tham chiếu mới |
| 4 | Catalog | File seed `catalog_products.json` xuất lại (commit `7ce0b97`): vẫn 49 sản phẩm, cùng `referenceId`; **chỉ đổi `overallScore` (49/49 sản phẩm) và `competitivenessScore` (48/49)** do `D`, `C` mới. Khoảng `overallScore` của Kho đổi từ 7,80..67,20 thành 14,14..45,67 | Điểm Kho tính bằng đúng công thức C.1 (A.12) |
| 5 | Compliance | File seed `compliance_rules_seed.json` (commit `23cbbce`): vẫn 16 quy tắc; chỉ `BANNED-TOBACCO-KEYWORD` thêm 7 ngoại lệ: "gạt tàn thuốc lá", "hộp đựng thuốc lá", "bao đựng thuốc lá", "túi đựng thuốc lá", "hộp đựng xì gà", "dụng cụ cắt xì gà", "dao cắt xì gà". Dụng cụ chế biến hoặc hút thuốc (máy cuốn thuốc lá, tẩu, kẹp thuốc lá) cố ý vẫn bị chặn. Kiểm tra sản phẩm cấm (422 `PRODUCT_PROHIBITED` ở C.1, C.2) đọc file seed của chính AI Service nên có ngoại lệ ngay khi AI Service chạy bản mới; kiểm tra tuân thủ #25 (C.3) dùng quy tắc Backend gửi từ bảng `compliance_rules`, nên chỉ có ngoại lệ sau khi Backend nạp seed mới vào bảng | Phụ kiện đựng hoặc cắt hợp lệ bị chặn oan vì tên có chữ "thuốc lá", "xì gà" |
| 6 | Tài liệu | Sửa C.1 (định nghĩa `D`, `C`, hằng số chuẩn hóa, mục "Bộ dữ liệu tham chiếu"), A.12 (commit file seed), F.2 theo dòng 1–4. Các bảng thay đổi của phiên bản cũ giữ nguyên làm lịch sử | Đồng bộ toàn tài liệu |
| 7 | Catalog, Compliance | **Đồng bộ seed vào bảng đã có dữ liệu** bằng cờ riêng cho từng seeder, mặc định `false` (giữ hành vi cũ: chỉ nạp khi bảng trống): `app.catalog.sync-on-startup` (A.12) so theo `referenceId`, cập nhật và thêm, **không xóa** dòng không còn trong file; `app.compliance.sync-on-startup` (A.3) so theo `ruleCode`, ghi đè nội dung quy tắc seed **kể cả khi Admin đã sửa** (log WARN giá trị cũ), không đổi `active`, giữ quy tắc Admin tự tạo. Cả hai: kiểm tra cả file trước khi ghi, một transaction, chạy lại không đổi gì. Không đổi CSDL hay API | Seeder cũ bỏ qua khi bảng đã có dữ liệu nên điểm Kho mới (dòng 4) và ngoại lệ mới (dòng 5) không vào được CSDL đang dùng; ngoài ra kiểm tra ngày 28/11/2026 cho thấy `compliance_rules` chỉ có 5/16 quy tắc seed (bảng nạp từ bản seed cũ ngày 28/10/2026), 11 quy tắc `BANNED-*`, `COUNTERFEIT-*`, `HEALTH-CLAIM-*` chưa từng được nạp nên #25 chưa kiểm các nhóm này. Không xóa dòng Kho vì người bán có thể đã chọn; ghi đè quy tắc seed để bộ quy tắc khớp với file AI Service dùng cho 422 `PRODUCT_PROHIBITED` |

---

## Thay đổi V2.8 → V2.9 (23/11/2026)

V2.9 thêm chức năng **xem và cập nhật thông tin cá nhân** cho mọi tài khoản đăng nhập (người bán và quản trị viên), mỗi người chỉ thao tác trên tài khoản của chính mình.

| # | MODULE | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Account | API mới **#59** `GET /api/account/profile`, **#60** `PUT /api/account/profile` (mục A.1.7). Đánh số tiếp từ #59 vì #1–#58 đã dùng (kể cả số đã bỏ) | Người dùng xem, sửa họ tên, số điện thoại, tên cửa hàng của mình |
| 2 | Dữ liệu | Bảng `users` thêm 3 cột, đều `NULL` được: `full_name VARCHAR(100)`, `phone VARCHAR(20)`, `shop_name VARCHAR(100)`. `ddl-auto=update` tự thêm cột, dòng cũ nhận `NULL`; không cần script | Thông tin không bắt buộc, tài khoản cũ vẫn dùng bình thường |
| 3 | Phân quyền | #59, #60 có AUTH **User, Admin** (ROLE `USER` hoặc `ADMIN`): ngoại lệ duy nhất của quy tắc "Admin chỉ dùng `/api/admin/**`" (A.3). Tài khoản bị khóa → 403 `ACCOUNT_LOCKED` như mọi API | Quản trị viên cũng có thông tin cá nhân; cùng một API thay vì tách `/api/admin/profile` |
| 4 | Account | #60 **không** đổi được `email`, `role`, `status` (cũng như `id`, `createdAt`). Trường không thuộc request — kể cả các trường đó — **bị bỏ qua**, không báo 400 | Cùng cách #3/#6 bỏ qua `cost`, `referenceId` và #55/#56 bỏ qua trường đã bỏ: Frontend gửi lại nguyên response #59 vẫn lưu được; giá trị gửi kèm không có tác dụng nên không cần chặn |
| 5 | Admin | #37–#39 **không** trả 3 trường mới | A.3: Admin chỉ thấy email, vai trò, trạng thái, ngày tạo của người dùng |
| 6 | Tài liệu | Sửa số tổng còn sót ở A.2 ("55 Public API") và mục E ("Tổng (V2.6)") theo tổng V2.9 | Đồng bộ với đầu tài liệu |

---

## Thay đổi V2.7 → V2.8 (21/11/2026)

V2.8 **bỏ #48 "người bán tự xóa tài khoản" theo góp ý hội đồng giữa kỳ**. Giữ nguyên số thứ tự #48 (không dùng lại) để các API khác không đổi số. Không thêm quyền xóa tài khoản cho Quản trị viên; chức năng khóa/mở khóa tài khoản (#38, #39) giữ nguyên. Không đổi CSDL.

| # | MODULE | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Account | **Bỏ #48** `DELETE /api/account`: gọi bằng token người bán hợp lệ → **404 `NOT_FOUND`** ("Không tìm thấy đường dẫn"), không xóa hay ẩn danh hóa dữ liệu nào. Là 404 chứ không 405 vì `/api/account` không còn phương thức nào (khác #8, #10, #11: `/api/suppliers` vẫn còn `GET`) | Góp ý hội đồng giữa kỳ |
| 2 | Account, Admin | Giữ giá trị `UserStatus.DELETED` và các chỗ đang kiểm tra nó (token → 401, #37 không liệt kê, #38/#39 → 404, #43 không tính, #45/#46 bỏ qua): chỉ còn áp dụng cho dòng `users` đã ẩn danh hóa trước V2.8; không còn API nào tạo ra trạng thái này | Không đổi CSDL; bỏ giá trị enum sẽ làm Hibernate lỗi khi đọc dòng cũ có `status = 'DELETED'` |
| 3 | Lỗi | 429 `TOO_MANY_ATTEMPTS` bỏ trường hợp "nhập sai mật khẩu khi xóa tài khoản"; 404 `NOT_FOUND` thêm #48 đã bỏ | Theo dòng 1 |

---

## Thay đổi V2.6 → V2.7 (15/11/2026)

V2.7 **rút gọn hồ sơ nhà cung cấp theo phạm vi đồ án** (danh sách trường của V2.6 chỉ là tham khảo, nhiều trường không có chức năng nào dùng) **và gộp số điện thoại**; dọn các bản "CJ Dropshipping" trùng, bổ sung thông tin tham khảo cho CJ. Không thêm, bớt endpoint.

| # | MODULE | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Supplier | **Bỏ hẳn** 12 trường: `englishName`, `shortName`, `taxCode`, `legalRepName`, `legalRepTitle`, `businessLicenseUrl`, `paymentTerms`, `creditLimit`, `invoiceEmail`, `taxNote`, `certifications`, `afterSalesPolicy`; bỏ `UNIQUE(tax_code)` | Rút gọn hồ sơ nhà cung cấp theo phạm vi đồ án: các trường pháp lý/tài chính chi tiết không có chức năng nào dùng, chỉ thêm ô nhập và quy tắc phải bảo trì |
| 2 | Supplier | **Gộp** `landline` vào `phone`: một "Số điện thoại" duy nhất (≤ 20 ký tự, cùng quy tắc cũ của `phone`). Quy tắc "ít nhất một thông tin liên hệ" chỉ còn `phone`, `email`, `link` (`address` không còn tính) | Gộp số điện thoại: giao diện chỉ cần một số để gọi; địa chỉ không phải kênh liên lạc ngay |
| 3 | Supplier, Admin | SupplierSummary bỏ `shortName`, `taxCode`; SupplierDetail còn 21 trường (A.5). #53 `q` **chỉ tìm theo tên** | Theo dòng 1 |
| 4 | Lỗi | Bỏ 409 trùng mã số thuế ở #55, #56; 409 chỉ còn trùng tên nhà cung cấp (cả khi hai request tạo cùng lúc) | Không còn `taxCode` |
| 5 | Supplier, Catalog | `SupplierSeeder` (chạy **sau** `CatalogSeeder`): CJ chưa có thì tạo; CJ đã có mà `productCategories` trống thì bổ sung thông tin tham khảo **chỉ vào trường đang trống** — `link` = `https://cjdropshipping.com`, `productCategories` = các `category` DISTINCT của `catalog_products`, `paymentMethods` = `[BANK_TRANSFER]`, `supplyCapacity` = "Nền tảng dropshipping, giao hàng trực tiếp đến khách (thông tin tham khảo)". **Không** tự đặt `leadTimeDays`, `moq`, ngân hàng, người liên hệ | CJ là nguồn của cả Kho nên cần hồ sơ tối thiểu để người bán xem (#52); danh mục lấy từ dữ liệu thật của Kho; thông tin không có nguồn xác thực để Admin nhập |
| 6 | Dữ liệu | Script `backend/scripts/v27_supplier_cleanup.sql` (dừng Backend, sau script V2.6, chạy lại an toàn, sao lưu `suppliers_backup_v26`): gộp các bản CJ chỉ khác khoảng trắng đầu/cuối hoặc NBSP (giữ `MIN(id)`, chuyển liên kết nguồn hàng, chuẩn hóa tên), chuyển `landline` sang `phone` khi `phone` trống, xóa `UNIQUE(tax_code)` và 13 cột đã bỏ | Collation `utf8mb4_0900_ai_ci` là NO PAD nên "CJ Dropshipping " (dấu cách cuối) không bị `UNIQUE(name)` chặn; `ddl-auto=update` không xóa cột |

---

## Thay đổi V2.5 → V2.6 (theo góp ý GVHD, 15/11/2026)

V2.6 chuyển **quản lý nhà cung cấp sang Quản trị viên**: nhà cung cấp là dữ liệu dùng chung toàn hệ thống (một pháp nhân – một dòng), Admin tạo, sửa, ngừng sử dụng; người bán chỉ xem và chọn khi gắn nguồn hàng. Thông tin nhà cung cấp mở rộng theo hồ sơ doanh nghiệp Việt Nam (pháp lý, liên hệ, thanh toán, năng lực cung ứng). Đóng một phần F.7.

| # | MODULE | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Supplier | Nhà cung cấp **dùng chung**, do ADMIN quản lý; bảng `suppliers` **bỏ** `user_id` (khóa ngoại, `UNIQUE(user_id, name)`), thêm `UNIQUE(name)` | Góp ý GVHD: nhà cung cấp là đối tác thật, cần một nguồn thông tin thống nhất do quản trị viên kiểm soát thay vì mỗi người bán tự nhập một bản |
| 2 | Supplier | Mở rộng hồ sơ: định danh & pháp lý (`englishName`, `shortName`, `taxCode`, `registeredAddress`, `legalRepName`, `legalRepTitle`, `businessLicenseUrl`), liên hệ (`contactName`, `contactTitle`, `landline`), tài chính & thanh toán (`bankAccountNumber`, `bankAccountName`, `bankName`, `bankBranch`, `paymentMethods[]`, `paymentTerms`, `creditLimit`, `invoiceEmail`, `taxNote`), năng lực cung ứng (`productCategories[]`, `supplyCapacity`, `leadTimeDays`, `moq`, `certifications[]`, `afterSalesPolicy`), hệ thống (`active`). Giữ cột cũ `phone` (di động), `email`, `link` (website), `address` (văn phòng/kho). *(V2.7 dòng 1–2: rút gọn, gộp `landline` vào `phone`)* | Đủ thông tin để đánh giá và giao dịch với nhà cung cấp trong nước; giữ tên cột cũ để không phải chép dữ liệu V2.5 |
| 3 | Supplier | `taxCode` duy nhất khi có giá trị (`UNIQUE(tax_code)`, nhiều `null` được), định dạng `^\d{10}(-\d{3})?$`. *(Bỏ ở V2.7 dòng 1)* | Mã số thuế định danh pháp nhân; dạng `-xxx` là chi nhánh |
| 4 | Supplier | Không xóa cứng: `active = false` là "ngừng sử dụng" (#57), kích hoạt lại bằng #58. Liên kết nguồn hàng cũ tới nhà cung cấp đã ngừng **vẫn giữ** | Xóa cứng sẽ cascade xóa nguồn hàng và lịch sử giá của người bán |
| 5 | Supplier | **Bỏ** #8 `POST`, #10 `PUT`, #11 `DELETE /api/suppliers` phía User (gọi → 405 `METHOD_NOT_ALLOWED`). **Giữ** đường dẫn #9 `GET /api/suppliers` nhưng chỉ trả nhà cung cấp `active`, dạng SupplierSummary, `productCount` = số sản phẩm **của người gọi** đang gắn | Người bán không còn quyền ghi; Frontend không đổi đường dẫn danh sách |
| 6 | Supplier | API mới **#52** `GET /api/suppliers/{id}` (User): SupplierDetail của nhà cung cấp `active`, hoặc đã ngừng nhưng người gọi còn sản phẩm gắn; còn lại 404 | Người bán xem hồ sơ đầy đủ trước khi chọn, và vẫn mở được nhà cung cấp cũ từ nguồn hàng đang có |
| 7 | Admin | API mới **#53** `GET /api/admin/suppliers` (query `active`, `q`), **#54** `GET /api/admin/suppliers/{id}`, **#55** `POST`, **#56** `PUT /api/admin/suppliers/{id}`, **#57** `PATCH …/{id}/deactivate`, **#58** `PATCH …/{id}/activate`. Response kèm `linkedProductCount` (chỉ là con số) | Admin quản lý danh mục nhà cung cấp; không lộ dữ liệu kinh doanh của người bán (A.3 Admin) |
| 8 | Supplier, Catalog | "CJ Dropshipping" là **nhà cung cấp hệ thống**: `SupplierSeeder` tạo khi khởi động nếu chưa có; #57 → 400 `INVALID_STATE`; #56 không đổi được tên (400 `INVALID_STATE`). #51 gắn nguồn vào CJ **dùng chung** (tìm theo tên), không tạo theo người dùng nữa (thay V2.5 dòng 9) | #51 luôn có nhà cung cấp để gắn; nhận diện theo tên nên tên phải cố định |
| 9 | Product Source | #12: nhà cung cấp phải tồn tại (404) và đang dùng (400 `INVALID_STATE` "Nhà cung cấp đã ngừng sử dụng"); **bỏ** kiểm tra sở hữu nhà cung cấp, **giữ** kiểm tra sở hữu sản phẩm. #13–#16 vẫn chạy với liên kết tới nhà cung cấp đã ngừng. Response Product Source thêm `supplier.active` | Không cho gắn mới vào nhà cung cấp đã ngừng nhưng không làm kẹt dữ liệu cũ; giao diện đánh dấu nguồn "đã ngừng" |
| 10 | Account | #48 xóa tài khoản **không** xóa nhà cung cấp nào; chỉ xóa liên kết nguồn hàng của sản phẩm thuộc tài khoản | Nhà cung cấp là dữ liệu hệ thống, người bán khác đang dùng |
| 11 | Lỗi | 409 `CONFLICT` thêm: trùng tên nhà cung cấp **toàn hệ thống** (collation `utf8mb4_0900_ai_ci` không phân biệt hoa thường **và dấu**: "Xưởng A" trùng "Xuong A"), trùng mã số thuế. 400 `INVALID_STATE` thêm: #12 nhà cung cấp đã ngừng; #57 CJ; #56 đổi tên CJ | Thông báo lỗi nói rõ lý do, đặc biệt trường hợp trùng do khác dấu dễ gây khó hiểu |
| 12 | Dữ liệu | Script `backend/scripts/v26_supplier_migration.sql` chạy **khi dừng Backend** trước lần khởi động V2.6 đầu tiên: sao lưu, gộp nhà cung cấp trùng tên (giữ `MIN(id)`), chuyển liên kết nguồn hàng, bỏ `user_id`, thêm `UNIQUE(name)`, `UNIQUE(tax_code)`, `active` mặc định 1; chạy lại an toàn | `ddl-auto=update` không xóa cột/ràng buộc cũ; nhiều người bán cùng có "CJ Dropshipping" làm `UNIQUE(name)` không thêm được |

---

## Thay đổi V2.4 → V2.5 (Khoa duyệt 10/11/2026)

V2.5 thêm luồng chính **Kho sản phẩm tham khảo (Catalog)**: người dùng duyệt 49 sản phẩm CJ có điểm AI tính sẵn để trả lời "Trong các sản phẩm có sẵn, món nào nên bán?", chọn món muốn bán, rồi đi tiếp luồng cũ (Nguồn hàng → Phân tích → Nội dung → Tuân thủ → Tài chính). Luồng tự nhập sản phẩm giữ nguyên. Admin giữ nguyên #37–#43.

| # | MODULE | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Catalog | Bảng mới `catalog_products` (bảng thứ **13**, sau `password_reset_tokens` của V2.4 dòng 19): chỉ đọc, nạp từ `seed/catalog_products.json` khi bảng trống; không khóa ngoại tới `users` | Dữ liệu hệ thống dùng chung, giống `compliance_rules` |
| 2 | Catalog | Chỉ gồm **49 sản phẩm CJ thật**; 50 sản phẩm tổng hợp không hiện trong kho, chỉ dùng làm tham chiếu ở AI Service | Không giới thiệu dữ liệu tự đặt như hàng thật |
| 3 | Catalog | API mới **#49** `GET /api/catalog`, **#50** `GET /api/catalog/{id}`, **#51** `POST /api/catalog/{id}/adopt` (User; body tùy chọn `{ "price" }`, không gửi thì dùng giá gợi ý CJ). Đánh số tiếp từ #49 vì #44–#48 đã dùng ở V2.4 dòng 18–21 | Không trùng số API đã có; người dùng tự chốt giá bán trước khi lưu (F.10) |
| 4 | Product | `products` thêm `reference_id VARCHAR(30) NULL`, `UNIQUE(user_id, reference_id)`; Product response (#3–#6, #16) thêm `referenceId` (`null` với sản phẩm tự nhập); #6 không nhận và không đổi `referenceId` | Biết sản phẩm nào lấy từ kho; mỗi người chỉ chọn một món kho một lần |
| 5 | Catalog | Giá VND = giá USD × tỷ giá cố định của F.3 (26.050 VND/USD, Vietcombank, 22/10/2026), làm tròn `HALF_UP` đến 1.000 ₫; cấu hình `app.catalog.usd-vnd-rate`, `app.catalog.rate-date` | F.3 đã chốt ở V2.3; dùng đúng tỷ giá AI Service đang dùng |
| 6 | Product Research | C.1 request thêm `referenceId` (tùy chọn); AI Service loại sản phẩm tham chiếu cùng `referenceId` khỏi tập so sánh | Sản phẩm lấy từ kho không tự so với chính nó |
| 7 | Use Case | Thêm UC35 "Duyệt kho sản phẩm" (#49, #50), UC36 "Chọn sản phẩm để bán" (#51) | Mục D |
| 8 | Account | Đăng nhập Google (#47) **hoãn**: code giữ nguyên, cờ `app.features.google-login=false` | Theo phạm vi V2.5 |
| 9 | Catalog, Product Source | #51 tự gắn nguồn: tạo hoặc dùng lại nhà cung cấp "CJ Dropshipping" **của chính người dùng**, tạo Product Source với `sourcePrice` = `sourceCost`; **không** tự chọn giá vốn (#16). Tất cả trong một giao dịch. *(V2.6 dòng 8: thay bằng CJ dùng chung)* | Sản phẩm từ kho có sẵn nguồn CJ để so giá; quyết định giá vốn vẫn do người dùng |
| 10 | AI Content, Lỗi | Mã lỗi mới **422 `PRODUCT_PROHIBITED`**: AI Service (commit `24c93bd`) từ chối sinh nội dung khi tên, danh mục hoặc mô tả sản phẩm trúng luật ERROR nhóm `BANNED-*`/`COUNTERFEIT-*`. Backend trả 422 kèm message của AI Service, ghi `ai_usage_logs` (`success=false`, `error_code=PRODUCT_PROHIBITED`); các 422 khác của AI Service giữ nguyên → 502 | Người dùng biết đúng lý do thay vì "Dịch vụ AI gặp sự cố"; chặn nói tránh để lọt kiểm tra tuân thủ |
| 11 | Catalog | (a) `catalog_products` thêm `image_url VARCHAR(1000) NULL` (ảnh chính CJ, chỉ nhận `https://`); #49, #50 trả thêm `imageUrl` (`null` → giao diện dùng ảnh minh họa theo danh mục). (b) **Bỏ** điều kiện seeder "đa số `referenceId` kết thúc bằng `00`" | (a) Kho có ảnh thật như sàn sỉ. (b) Kiểm tra trên dữ liệu thật: CJ trả `pid` dạng chuỗi JSON, 48/49 pid thật kết thúc bằng `00` (cả file thô 48/66), nên đuôi `00` là định dạng của CJ, không phải dấu hiệu bị làm tròn; giữ điều kiện này sẽ từ chối file đúng |
| 12 | Product Research, Lỗi | `PRODUCT_PROHIBITED` áp dụng cả **C.1** `/research/score` (dùng chung bộ luật với C.2). #17 nhận 422 `PRODUCT_PROHIBITED` thì: lời gọi AI đã xong (ngoài transaction) và `ai_usage_logs` đã ghi `error_code=PRODUCT_PROHIBITED`; Backend mở transaction riêng **xóa `product_analyses` của sản phẩm đó**, rồi trả 422 kèm `message` của AI Service. Sau đó #18 trả 404 như chưa phân tích; `rank`, `analyzedCount` của các sản phẩm khác tính lại khi đọc | Một sản phẩm bị xác định là hàng cấm thì không được có điểm và không đứng trong bảng xếp hạng; chỉ xóa bảng giữ kết quả mới nhất, lượt bị chặn vẫn lưu ở `ai_usage_logs` |

---

## Thay đổi V2.3 → V2.4

V2.4 bổ sung xác thực và thời gian chờ cho Internal API theo thống nhất giữa Khoa và Duy. Dòng 18–21 thêm 5 endpoint Account (#44–#48).

| # | PHẠM VI | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Internal API | Mọi request Backend → AI Service gửi header `X-Internal-Api-Key`; khóa lưu trong biến môi trường ở cả hai bên. Thiếu/sai khóa → AI Service trả 401; Backend trả 502 `AI_SERVICE_ERROR` và ghi `error_code = AI_UNAUTHORIZED` | AI Service gọi Gemini bằng khóa của dự án; chặn bên ngoài tiêu hao hạn mức. Mã lỗi riêng giúp phân biệt cấu hình sai khóa với lỗi AI |
| 2 | Internal API | Thời gian chờ cấu hình riêng theo endpoint: `/content/generate` 60 giây, `/research/score` 15 giây, `/compliance/check` 10 giây | Content gọi Gemini, có thể thử lại tối đa 3 lần; hai endpoint còn lại xử lý nhanh |
| 3 | Nhật ký dùng AI | Liệt kê giá trị `error_code` trong `ai_usage_logs` | Thống nhất cách ghi lỗi để thống kê và tìm nguyên nhân |
| 4 | Product Research | Ghi rõ nguồn gốc các hằng số chuẩn hóa (0..15; 0,384..0,863) và yêu cầu tính lại khi bộ tham chiếu thay đổi | Hằng số phụ thuộc dữ liệu CJ hiện tại |
| 5 | Frontend | Request #19 đặt thời gian chờ lớn hơn 60 giây và hiển thị trạng thái đang tạo nội dung | Tránh trình duyệt cắt request trước Backend |
| 6 | Compliance | Bổ sung mục A.10: JSON response của #25, #26 | Bảng mục A chỉ ghi chung "ComplianceCheck"; cần cấu trúc cụ thể để Frontend hiển thị cảnh báo |
| 7 | AI Content | Bổ sung mục A.11: JSON request/response của #19–#24, quy tắc kiểm tra nội dung dùng chung cho #21 và phản hồi `/content/generate`; phản hồi sai quy tắc ghi `error_code = AI_INVALID_RESPONSE` | Contract chưa có giới hạn dữ liệu cho Content; nội dung AI tạo phải sửa và lưu lại được qua #21 |
| 8 | Nhật ký dùng AI | Thêm `error_code = AI_INVALID_RESPONSE` (AI trả 200 nhưng dữ liệu sai hợp đồng) cho cả 3 Internal API; bảng ở A.3 tách mã trả về và mã ghi log | Phân biệt lỗi dữ liệu trả về với lỗi HTTP để AI Service biết cần sửa ở đâu |
| 9 | Product Research | C.1 bổ sung quy tắc kiểm tra phản hồi, làm tròn điểm `HALF_UP` 2 chữ số khi lưu, UPSERT nguyên tử; #17 luôn trả 200 | Sai số số thực của Python không phải lỗi hợp đồng; tránh lỗi trùng khóa khi phân tích đồng thời |
| 10 | Admin | A.9 bổ sung #37 (gồm cả Admin, lọc `status`, thứ tự sắp xếp), #38–#39 (lặp lại trả 200, khóa Admin → 400 `INVALID_STATE`, 404) và hiệu lực khóa ngay từ request kế tiếp | Contract chỉ ghi "400 nếu là Admin", chưa có các trường hợp biên |
| 11 | Admin | A.9 bổ sung #40–#42: `exceptions` rỗng lưu `null` và trả `[]`, `fields: []` → 400, `active` bắt buộc ở #42, đổi `ruleCode` → 400, thứ tự sắp xếp, 404/409 | Dữ liệu quy tắc nhất quán giữa API, seeder và CSDL |
| 12 | Admin | #43 bổ sung `successRate`, `avgDurationMs` (0 lượt gọi → `null`), quy tắc khoảng ngày `from`/`to` (độc lập, trọn ngày, giờ Asia/Ho_Chi_Minh), phạm vi lọc, `users.total` gồm Admin, `aiUsage` luôn đủ 3 chức năng | Contract chỉ có ví dụ, chưa có các trường hợp biên; tỷ lệ thành công và thời gian phản hồi giúp Admin theo dõi chất lượng AI Service |
| 13 | Product Research, Nhật ký dùng AI | C.1: bộ tham chiếu 99 sản phẩm (49 CJ + 50 bổ sung, 10 nhóm hàng), khoảng chuẩn hóa C đổi 0,384..0,863 → 0,411..0,863. A.3: AI Service trả 503 (nhà cung cấp mô hình không phản hồi) → Backend trả 503 `AI_SERVICE_UNAVAILABLE`, log cùng mã | Mở rộng bộ tham chiếu ngoài nhóm trang sức; Gemini không phản hồi là lỗi tạm thời, người dùng có thể thử lại |
| 14 | Product, Supplier, Compliance | #4, #5 thêm `overallScore`, `rank`, `analyzedCount`, `sourceCount`, `latestContentStatus`; #9 thêm `productCount`; `warningDetails[].severity` do Backend gắn cho cảnh báo RULE lúc kiểm tra | Giao diện danh sách và chi tiết cần dữ liệu tóm tắt mà không phải gọi từng API; lịch sử kiểm tra giữ đúng mức độ tại thời điểm đó |
| 15 | Compliance | `warningDetails[].severity` của cảnh báo LLM = `WARNING` (Backend gắn); cảnh báo LLM được có `matched`/`start`/`end` khi AI Service tìm thấy nguyên văn câu trích, không thấy thì bỏ cảnh báo | Giao diện tô màu được đoạn văn bị cảnh báo; chặn LLM bịa đoạn văn không có thật |
| 16 | Product, Content | #4, #5 thêm `readyContentId`: id bản nội dung SẴN SÀNG mới nhất theo `updatedAt` (lúc đánh dấu sẵn sàng), trùng thì `id` lớn hơn; `null` khi chưa có bản sẵn sàng. `latestContentStatus` giữ nguyên nghĩa (bản mới tạo nhất). Không thêm API xóa nội dung: bản không dùng thì Lưu trữ (#23) | Tạo bản nháp mới không làm sản phẩm mất bản đã sẵn sàng; giao diện cần biết bản nào đang dùng để đăng. Không xóa để giữ lịch sử kiểm tra tuân thủ của từng phiên bản |
| 17 | Product Research | Đính chính C.1: AI Service trả **5** phần tử `similarProducts`, chính là 5 sản phẩm tham chiếu dùng tính D và C (trước đây ghi "tối đa 3"). Không đổi cấu trúc | Ghi đúng theo `research_scorer.py` (`RESEARCH_NEIGHBOR_COUNT = 5`); Frontend hiển thị đủ 5 |
| 18 | Account | Thêm #44 `GET /api/auth/features` (cờ bật/tắt chức năng). #2 giới hạn đăng nhập: sai quá 5 lần trong 15 phút theo email → 429 `TOO_MANY_ATTEMPTS` (mã lỗi mới); đăng nhập đúng thì xóa đếm | Chống dò mật khẩu; Frontend ẩn nút của chức năng đang tắt |
| 19 | Account | Thêm #45 `POST /api/auth/forgot-password`, #46 `POST /api/auth/reset-password`: token 32 byte ngẫu nhiên, CSDL chỉ lưu SHA-256, hết hạn 15 phút, dùng 1 lần, yêu cầu mới vô hiệu link cũ; #45 luôn trả cùng thông báo; bật bằng `app.features.password-reset` | Người dùng tự lấy lại mật khẩu; không cho dò email đã đăng ký |
| 20 | Account, Admin | Thêm #48 `DELETE /api/account`: xóa tài khoản bằng ẩn danh hóa (xóa dữ liệu kinh doanh, email → `deleted-<id>@local`, mật khẩu ngẫu nhiên, `status` = `DELETED`), nhập lại mật khẩu để xác nhận. `UserStatus` thêm `DELETED`: token còn hạn → 401; #37 không liệt kê, #38/#39 → 404; #43 `users.total` không tính | Quyền xóa dữ liệu (Nghị định 13/2023); giữ `ai_usage_logs` để thống kê #43 vẫn đúng |
| 21 | Account | Thêm #47 `POST /api/auth/google`: Backend xác minh ID token Google (chữ ký JWKS, `iss`, `aud` = Client ID, còn hạn, `email_verified` = true); email đã có tài khoản → đăng nhập vào tài khoản đó, chưa có → tạo `USER` với mật khẩu ngẫu nhiên; bật bằng `app.features.google-login` + `app.google.client-id` | Đăng nhập nhanh; chỉ gộp khi Google đã xác minh email để không bị chiếm tài khoản |

## Thay đổi V2.2 → V2.3

V2.3 đóng các vấn đề mở F.1, F.2, F.3, F.5 theo quyết định của Duy (AI Service) và đồng bộ căn cứ pháp lý với báo cáo. Không thêm, bớt endpoint.

| # | PHẠM VI | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Product Research | Chốt định nghĩa `P`, `D`, `C` và cách chuẩn hóa cho sản phẩm người dùng (C.1): `P` là biên lợi nhuận thô giới hạn [0, 1], không chuẩn hóa; `D`, `C` chuẩn hóa theo min/max cố định của bộ tham chiếu và cắt về [0, 1] | Đóng F.1, F.2. Sản phẩm người dùng không được ghép vào bộ tham chiếu |
| 2 | Product Research | Chốt tỷ giá quy đổi USD/VND cho bộ dữ liệu tham chiếu | Đóng F.3 |
| 3 | AI Content | `contentType` = `generate` (mặc định). `rewrite` chưa triển khai, chuyển thành vấn đề mở F.5 | Đóng phần `generate` của F.5; không thêm endpoint khi chức năng chưa làm |
| 4 | Admin | Sửa `legalReference` trong ví dụ quy tắc (A.9) theo đúng điều khoản | Đồng bộ với mục 2.3.2 của báo cáo |

## Thay đổi V2.1 → V2.2

V2.2 chốt Internal API với AI Service (bản thảo của Duy) và các thay đổi Backend đi kèm.

| # | PHẠM VI | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Compliance | `ruleType` thêm `REGEX`; với `REGEX` mỗi phần tử `keywords[]` là một mẫu regex (≤ 200 ký tự, cú pháp chung Java/Python) | Số điện thoại, đường dẫn không biểu diễn được bằng từ khóa |
| 2 | Compliance | Quy tắc thêm `fields[]` (tùy chọn, null = cả 4 trường), `exceptions[]` (tùy chọn), `legalReference` (chỉ lưu ở Backend) | Giới hạn phạm vi áp dụng, giảm báo nhầm, lưu căn cứ pháp lý tách khỏi thông báo hiển thị |
| 3 | Compliance | `warningDetails` thêm `itemIndex`, `matched`, `start`, `end` (tùy chọn) | Giao diện tô đúng đoạn bị cảnh báo |
| 4 | Compliance | Nhãn hiển thị `SAFE` đổi thành "Chưa phát hiện dấu hiệu rủi ro" | Tránh hiểu nhầm là nội dung đã hợp lệ |
| 5 | Compliance | Khớp theo văn bản chuẩn hóa NFC + chữ thường, không bỏ dấu; phạm vi MVP: Shopee | Thống nhất cách nhập từ khóa có dấu |
| 6 | Compliance | `ruleCode` cho phép dấu gạch ngang (`^[A-Z0-9_-]{1,50}$`) | Khớp mã quy tắc trong bộ luật của AI Service (ví dụ `CONTACT-INFO-PHONE`) |
| 7 | Compliance | Bộ quy tắc ban đầu nạp bằng seeder khi khởi động (chỉ khi bảng trống) từ file JSON cùng định dạng request #41 | API Admin làm sau demo giữa kỳ nhưng demo cần có quy tắc |
| 8 | Product | Thêm `category` (tùy chọn, ≤ 100 ký tự); gửi kèm sang `/research/score` và `/content/generate` | AI tạo nội dung và so khớp tốt hơn khi biết danh mục |
| 9 | AI Content | `/content/generate` trả thêm `missingInfo[]` (tùy chọn); Backend chỉ trả ở #19, không lưu | Gợi ý thông tin người bán cần bổ sung |
| 10 | Product Research | `similarProducts[]` dùng `referenceId` (chuỗi, `pid` CJ) và `name` thay cho `productId` | `pid` 19 chữ số vượt giới hạn số nguyên an toàn của JavaScript; tránh nhầm với id sản phẩm của người dùng |

## Thay đổi V2.0 → V2.1

V2.1 bổ sung vai trò Admin theo quyết định của nhóm. Hệ thống có 2 tác nhân: **User** (người kinh doanh Dropshipping) và **Admin** (quản trị viên). Admin chỉ dùng chức năng quản trị, không dùng chức năng kinh doanh.

| # | PHẠM VI | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Account | User có `role` (`USER`/`ADMIN`) và `status` (`ACTIVE`/`LOCKED`); login trả thêm `role` | Phân quyền RBAC, khóa tài khoản |
| 2 | Account | Tài khoản bị khóa bị chặn ngay ở mọi request, kể cả khi token còn hạn | Backend kiểm tra trạng thái trong CSDL ở mỗi request |
| 3 | Admin | Thêm 7 API `/api/admin/**` (#37–#43) | Quản lý người dùng, quy tắc Compliance, thống kê |
| 4 | Compliance | Quy tắc lưu ở MySQL (bảng `compliance_rules`), Backend gửi kèm trong request `/compliance/check` | AI Service không lưu dữ liệu |
| 5 | Compliance | `warningDetails` thêm `source` (`RULE`/`LLM`) | Phân biệt cảnh báo từ quy tắc và từ LLM |
| 6 | Thống kê | Thêm bảng `ai_usage_logs` ghi mọi lần gọi AI Service, kể cả lỗi | `product_analyses` chỉ giữ kết quả mới nhất nên không đếm được lượt dùng |
| 7 | Lỗi | Thêm `403 FORBIDDEN` và `403 ACCOUNT_LOCKED` | Sai vai trò; tài khoản bị khóa |
| 8 | Account | Token 30 phút, tự gia hạn qua header `X-New-Token` khi đã dùng quá 15 phút (thay cho 24 giờ) | Đáp ứng NFR "timeout sau 30 phút không hoạt động" |
| 9 | Compliance | `ComplianceRule` có `ruleType`, giá trị ban đầu `KEYWORD` | Kiến trúc Rule-based mở rộng được; so khớp từ khóa là bản cài đặt đầu tiên |
| 10 | Account | Mật khẩu chỉ gồm ký tự ASCII in được, không khoảng trắng | BCrypt giới hạn 72 byte; chữ có dấu chiếm tới 3 byte, 64 ký tự có dấu có thể vượt giới hạn |
| 11 | Lỗi | Thêm `405 METHOD_NOT_ALLOWED` | Tránh trả 500 khi gọi sai phương thức |
| 12 | Tài liệu | Bổ sung JSON mẫu và quy tắc validation cho Product (A.4), Supplier (A.5), Product Source (A.6), Finance (A.7); Admin chuyển sang A.8 | Endpoint và trường dữ liệu không đổi so với bảng mục A |
| 13 | Finance | Chốt công thức: lợi nhuận = tổng Revenue − tổng Cost; không trừ `Product.cost`; không thêm `quantity` vào Revenue | Tránh tính chi phí hai lần; giữ phạm vi, Revenue ghi nhận theo tổng tiền |
| 14 | Use Case | Giữ ID UC01–UC29; loại bỏ UC20, UC24; đổi tên UC15; thêm UC30 (chọn giá vốn) và UC31–UC34 (Admin); cập nhật mục D | Đồng bộ với Functional Requirements F01–F33 |
| 15 | Dashboard | Bổ sung query `from`, `to` (mặc định 30 ngày), `sort` cho #35; định nghĩa 3 loại cảnh báo LOSS, NO_REVENUE, LOW_MARGIN (ngưỡng 20%); JSON mẫu ở A.8, Admin chuyển sang A.9 | Chốt phạm vi Dashboard trước khi triển khai |

## Thay đổi V1.0 → V2.0

V2.0 đồng bộ hợp đồng với các quyết định đã chốt khi xây dựng tầng dữ liệu (9 entity).

| # | PHẠM VI | THAY ĐỔI | LÝ DO |
|--:|---|---|---|
| 1 | Supplier (#8, #10) | `contactInfo` → `phone`, `email`, `link`, `address`; tên nhà cung cấp không trùng trong cùng tài khoản | Entity Supplier đã tách cột liên hệ |
| 2 | Finance | Xóa `PUT /api/costs/{id}` và `PUT /api/revenues/{id}` | Bản ghi tài chính chỉ thêm/xóa, không sửa (`@Immutable`) |
| 3 | Product (#3, #6) | Bỏ `cost` khỏi Request Body | `cost` là giá chụp từ `sourcePrice`, chỉ được gán qua API apply-cost |
| 4 | Product Source | Thêm `POST /api/product-suppliers/{id}/apply-cost` | Chọn nguồn cung làm giá vốn cho sản phẩm |
| 5 | AI Content | `POST /api/contents/{id}/save` → `POST /api/contents/{id}/ready` | Enum không có `SAVED`; trạng thái đích là `READY` |
| 6 | AI Content | Thêm `POST /api/contents/{id}/archive` và `POST /api/contents/{id}/restore` | Hiện thực luồng `→ ARCHIVED` và `ARCHIVED → DRAFT` |
| 7 | AI Content | `keywords`, `hashtags` là mảng chuỗi trong JSON | Khớp response của AI Service; Backend tự chuyển sang chuỗi khi lưu |
| 8 | Product Research | Internal `/research/score` bỏ `rank`; Public #17, #18 trả `rank` do Backend tính | Không lưu `rank` trong CSDL, tính khi đọc theo `overallScore` |
| 9 | Compliance | `warningDetails` là mảng đối tượng, lưu cột `JSON`; `ERROR` = cảnh báo mức cao | Giữ cấu trúc cảnh báo theo từng trường |
| 10 | Chung | Thêm đặc tả xác thực JWT, định dạng lỗi chung và quy tắc nghiệp vụ | V1.0 chưa quy định |

Tổng số Public API: 35 − 2 (PUT Finance) + 3 (apply-cost, archive, restore) = 36. Số thứ tự thay đổi so với V1.0; khi tham chiếu trong báo cáo, dùng số thứ tự của V2.0.

---

## A. API Specification – Frontend ↔ Backend

*Quy ước: cột REQUEST CHÍNH thể hiện Request Body (JSON). Tham số trên URL (`{id}`, `{productId}`) là Path Parameter, không thuộc Request Body. Dòng có ghi (V2) là thay đổi so với V1.0. Cột AUTH: **Không** = công khai; **User** = cần token của tài khoản `ROLE_USER`; **Admin** = cần token của tài khoản `ROLE_ADMIN`.*

| STT | MODULE | METHOD | ENDPOINT | REQUEST CHÍNH (Body) | RESPONSE CHÍNH | AUTH |
|--:|---|---|---|---|---|---|
| 1 | Account | POST | `/api/auth/register` | email, password | 201, thông tin người dùng | Không |
| 2 | Account | POST | `/api/auth/login` | email, password | accessToken, tokenType, expiresIn, user (kèm role) | Không |
| 3 | Product | POST | `/api/products` | name, price, description, category (V2.2), image (V2.16, tùy chọn) | 201, Product | User |
| 4 | Product | GET | `/api/products` | — | Danh sách Product | User |
| 5 | Product | GET | `/api/products/{id}` | — | Chi tiết Product | User |
| 6 | Product | PUT | `/api/products/{id}` | name, price, description, category (V2.2), image (V2.16, tùy chọn) | Product | User |
| 7 | Product | DELETE | `/api/products/{id}` | — | 204; 409 nếu đã có Cost/Revenue/Content | User |
| 8 | Supplier | ~~POST~~ | ~~`/api/suppliers`~~ | **Bỏ ở V2.6** (dòng 5): gọi → 405 `METHOD_NOT_ALLOWED`; Admin tạo bằng #55 | — | — |
| 9 | Supplier | GET | `/api/suppliers` | — | Danh sách SupplierSummary **đang dùng** kèm `productCount` của người gọi (V2.6; V2.7 rút gọn trường, A.5) | User |
| 10 | Supplier | ~~PUT~~ | ~~`/api/suppliers/{id}`~~ | **Bỏ ở V2.6**: gọi → 405; Admin sửa bằng #56 | — | — |
| 11 | Supplier | ~~DELETE~~ | ~~`/api/suppliers/{id}`~~ | **Bỏ ở V2.6**: gọi → 405; Admin ngừng sử dụng bằng #57 | — | — |
| 12 | Product Source | POST | `/api/products/{productId}/suppliers` | supplierId, sourcePrice | 201, ProductSupplier; 409 nếu đã liên kết; 400 `INVALID_STATE` nếu nhà cung cấp đã ngừng (V2.6) | User |
| 13 | Product Source | GET | `/api/products/{productId}/suppliers` | — | Danh sách ProductSupplier | User |
| 14 | Product Source | PUT | `/api/product-suppliers/{id}` | sourcePrice | ProductSupplier | User |
| 15 | Product Source | DELETE | `/api/product-suppliers/{id}` | — | 204 | User |
| 16 | Product Source | POST | `/api/product-suppliers/{id}/apply-cost` (V2) | — | Product (cost = sourcePrice) | User |
| 17 | Product Research | POST | `/api/products/{id}/analyze` | — | ProductAnalysis (kèm rank) | User |
| 18 | Product Research | GET | `/api/products/{id}/analysis` | — | ProductAnalysis (kèm rank); 404 nếu chưa phân tích | User |
| 19 | AI Content | POST | `/api/products/{id}/contents` | contentType (V2.3: `generate`) | 201, Content (status: DRAFT) kèm missingInfo[] (V2.2) | User |
| 20 | AI Content | GET | `/api/products/{id}/contents` | — | Danh sách Content | User |
| 21 | AI Content | PUT | `/api/contents/{id}` | title, description, keywords[], hashtags[] | Content (READY/ARCHIVED tự về DRAFT) | User |
| 22 | AI Content | POST | `/api/contents/{id}/ready` (V2, thay `/save`) | — | Content (status: READY) | User |
| 23 | AI Content | POST | `/api/contents/{id}/archive` (V2) | — | Content (status: ARCHIVED) | User |
| 24 | AI Content | POST | `/api/contents/{id}/restore` (V2) | — | Content (status: DRAFT) | User |
| 25 | Compliance | POST | `/api/contents/{id}/compliance-check` | — | 201, ComplianceCheck | User |
| 26 | Compliance | GET | `/api/contents/{id}/compliance-checks` | — | Danh sách ComplianceCheck (mới nhất trước) | User |
| 27 | Finance | POST | `/api/products/{id}/costs` | amount, description, date | 201, Cost | User |
| 28 | Finance | GET | `/api/products/{id}/costs` | — | Danh sách Cost | User |
| 29 | Finance | DELETE | `/api/costs/{id}` | — | 204 | User |
| 30 | Finance | POST | `/api/products/{id}/revenues` | amount, description, date | 201, Revenue | User |
| 31 | Finance | GET | `/api/products/{id}/revenues` | — | Danh sách Revenue | User |
| 32 | Finance | DELETE | `/api/revenues/{id}` | — | 204 | User |
| 33 | Effectiveness | GET | `/api/products/{id}/effectiveness` | — | totalCost, totalRevenue, profit | User |
| 34 | Dashboard | GET | `/api/dashboard/overview` | — (query: `from`, `to`) | Tổng chi phí, doanh thu, lợi nhuận | User |
| 35 | Dashboard | GET | `/api/dashboard/products` | — (query: `from`, `to`, `sort`) | Hiệu quả theo từng sản phẩm | User |
| 36 | Dashboard | GET | `/api/dashboard/alerts` | — (query: `from`, `to`) | Danh sách cảnh báo hiệu quả | User |
| 37 | Admin | GET | `/api/admin/users` | — (query: `status`, tùy chọn) | Danh sách người dùng | Admin |
| 38 | Admin | PATCH | `/api/admin/users/{id}/lock` | — | User (status: LOCKED); 400 nếu là Admin | Admin |
| 39 | Admin | PATCH | `/api/admin/users/{id}/unlock` | — | User (status: ACTIVE) | Admin |
| 40 | Admin | GET | `/api/admin/compliance-rules` | — (query: `active`, tùy chọn) | Danh sách ComplianceRule | Admin |
| 41 | Admin | POST | `/api/admin/compliance-rules` | ruleCode, name, ruleType, keywords[], fields[], exceptions[], severity, message, legalReference | 201, ComplianceRule; 409 nếu trùng ruleCode | Admin |
| 42 | Admin | PUT | `/api/admin/compliance-rules/{id}` | name, ruleType, keywords[], fields[], exceptions[], severity, message, legalReference, active | ComplianceRule | Admin |
| 43 | Admin | GET | `/api/admin/stats` | — (query: `from`, `to`, tùy chọn) | Thống kê hệ thống | Admin |
| 44 | Account | GET | `/api/auth/features` | — | passwordReset, googleLogin, googleClientId (V2.4 dòng 18) | Không |
| 45 | Account | POST | `/api/auth/forgot-password` | email | 200, message (luôn cùng thông báo) (dòng 19) | Không |
| 46 | Account | POST | `/api/auth/reset-password` | token, newPassword | 200, message; 400 `INVALID_STATE` nếu link sai/hết hạn/đã dùng (dòng 19) | Không |
| 47 | Account | POST | `/api/auth/google` | idToken | Như #2 (dòng 21) | Không |
| 48 | Account | ~~DELETE~~ | ~~`/api/account`~~ | **Đã bỏ theo góp ý hội đồng giữa kỳ** (V2.8 dòng 1): gọi → 404 `NOT_FOUND`, không xóa dữ liệu | — | — |
| 49 | Catalog | GET | `/api/catalog` | — (query: `category`, `sort`, `q`, tùy chọn) | Danh sách sản phẩm kho kèm điểm, hạng, `adoptedProductId` (V2.5) | User |
| 50 | Catalog | GET | `/api/catalog/{id}` | — | Chi tiết sản phẩm kho, thêm `description` (V2.5) | User |
| 51 | Catalog | POST | `/api/catalog/{id}/adopt` | — | 201, Product (có `referenceId`); 409 nếu đã chọn (V2.5) | User |
| 52 | Supplier | GET | `/api/suppliers/{id}` | — | SupplierDetail (V2.7, 21 trường) kèm `productCount`; 404 nếu không tồn tại hoặc đã ngừng mà người gọi không gắn (V2.6) | User |
| 53 | Admin | GET | `/api/admin/suppliers` | — (query: `active`, `q` theo **tên**, tùy chọn) | Danh sách SupplierSummary kèm `linkedProductCount` (V2.6; V2.7 `q` không tìm theo mã số thuế) | Admin |
| 54 | Admin | GET | `/api/admin/suppliers/{id}` | — | SupplierDetail kèm `linkedProductCount` (V2.6, V2.7) | Admin |
| 55 | Admin | POST | `/api/admin/suppliers` | SupplierRequest (A.5, V2.7: 17 trường) | 201, SupplierDetail; 409 trùng tên (V2.7) | Admin |
| 56 | Admin | PUT | `/api/admin/suppliers/{id}` | SupplierRequest (A.5, V2.7) | SupplierDetail; 409 trùng tên; 400 nếu đổi tên CJ (V2.6, V2.7) | Admin |
| 57 | Admin | PATCH | `/api/admin/suppliers/{id}/deactivate` | — | SupplierDetail (`active: false`); 400 `INVALID_STATE` với CJ Dropshipping (V2.6, V2.7) | Admin |
| 58 | Admin | PATCH | `/api/admin/suppliers/{id}/activate` | — | SupplierDetail (`active: true`) (V2.6, V2.7) | Admin |
| 59 | Account | GET | `/api/account/profile` | — | Profile: email, fullName, phone, shopName, role, createdAt (V2.9); Admin gọi → 403 (V2.14) | User |
| 60 | Account | PUT | `/api/account/profile` | fullName, phone, shopName | Profile (V2.9); 400 sai độ dài/định dạng; không đổi email, role, status; Admin gọi → 403 (V2.14) | User |
| 61 | Compliance | POST | `/api/contents/{contentId}/compliance-suggestions` | — | 200, `contentId`, `status`, `warningDetails` kèm `suggestion` (V2.13); không lưu ComplianceCheck | User |
| 62 | Chatbot | POST | `/api/chat/messages` | message, productId (tùy chọn) | 200, `userMessage`, `assistantMessage` (ChatMessage, A.13); 429 quá 5 câu/phút (V2.15) | User |
| 63 | Chatbot | GET | `/api/chat/messages` | — (query: `limit`, tùy chọn) | Danh sách ChatMessage, cũ trước (V2.15) | User |
| 64 | Chatbot | DELETE | `/api/chat/messages` | — | 204, xóa toàn bộ lịch sử của người gọi (V2.15) | User |
| 65 | Product | GET | `/api/product-images/{imageId}` | — | 200, file ảnh JPG/PNG/WebP; 404 (V2.16) | Không |

---

### A.1 Xác thực và Account

Hệ thống dùng JWT không trạng thái (stateless): đăng nhập trả về access token, Frontend gửi kèm token trong mọi API có AUTH = Có.

| MỤC | QUY ĐỊNH |
|---|---|
| Header | `Authorization: Bearer <accessToken>` |
| Thời hạn token | 30 phút (`expiresIn` = 1800 giây) |
| Tự gia hạn | Request **hợp lệ** (token còn hạn, tài khoản ACTIVE, đúng vai trò) dùng token đã cấp quá 15 phút → response kèm header `X-New-Token` chứa token mới 30 phút. Frontend thay token cũ bằng token này |
| Token hết hạn | Không gia hạn; trả 401, người dùng đăng nhập lại. Không thao tác quá 30 phút thì phiên kết thúc |
| CORS | Backend khai báo `Access-Control-Expose-Headers: X-New-Token` để Frontend đọc được header |
| Refresh token | Không dùng |
| Thiếu, sai hoặc hết hạn token | 401 UNAUTHORIZED |
| Email | Đúng định dạng email, tối đa 150 ký tự, không trùng (409 nếu trùng) |
| Mật khẩu | 8–64 ký tự, có ít nhất 1 chữ cái và 1 chữ số; chỉ gồm ký tự ASCII in được (`!`–`~`), không dấu, không khoảng trắng. Regex: `^(?=.*[A-Za-z])(?=.*\d)[\x21-\x7E]{8,64}$` |
| Lưu mật khẩu | Chỉ lưu chuỗi BCrypt; không bao giờ trả mật khẩu hay hash trong response |
| Đăng nhập sai | 401 với cùng một thông báo cho cả trường hợp sai email và sai mật khẩu |
| Vai trò | `USER` hoặc `ADMIN`. `/api/auth/register` luôn tạo `USER` |
| Tài khoản Admin | Không đăng ký qua API; tạo sẵn khi ứng dụng khởi động từ biến môi trường `ADMIN_EMAIL`, `ADMIN_PASSWORD` nếu chưa tồn tại |
| Tài khoản bị khóa | Đăng nhập đúng mật khẩu → 403 `ACCOUNT_LOCKED`. Token còn hạn → mọi request bị chặn 403 `ACCOUNT_LOCKED` |
| Giới hạn đăng nhập (V2.4 dòng 18) | Sai email hoặc mật khẩu quá 5 lần trong 15 phút (đếm theo email, kể cả email chưa đăng ký) → 429 `TOO_MANY_ATTEMPTS`, message nêu số phút phải chờ; kiểm tra trước khi so mật khẩu. Đăng nhập đúng hoặc đặt lại mật khẩu thành công thì xóa đếm. Lưu trong bộ nhớ Backend (khởi động lại thì xóa). Cấu hình `app.security.login.max-failures`, `app.security.login.window-minutes` |
| Tài khoản đã xóa (V2.4 dòng 20; V2.8 dòng 2: chỉ còn áp dụng cho dữ liệu cũ, không còn API tạo trạng thái này) | `status` = `DELETED`: không đăng nhập được (email đã đổi), token còn hạn → 401, không hiện ở #37, #38/#39 → 404, không tính vào #43 `users.total` (`users.newInPeriod` vẫn tính vì là số lượt đăng ký) |
| Kiểm tra mỗi request | Backend đọc `role` và `status` từ CSDL theo `sub` (userId) của token, không tin giá trị trong token |

#### A.1.1 `POST /api/auth/register`

**Request**
```json
{
  "email": "khoa@example.com",
  "password": "MatKhau123"
}
```

**Response 201**
```json
{
  "id": 1,
  "email": "khoa@example.com",
  "createdAt": "2026-10-07T21:30:00"
}
```

#### A.1.2 `POST /api/auth/login`

**Request**
```json
{
  "email": "khoa@example.com",
  "password": "MatKhau123"
}
```

**Response 200**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
  "tokenType": "Bearer",
  "expiresIn": 1800,
  "user": {
    "id": 1,
    "email": "khoa@example.com",
    "role": "USER"
  }
}
```

#### A.1.3 Cờ chức năng — #44 `GET /api/auth/features` (V2.4 dòng 18)

**Response 200**
```json
{ "passwordReset": true, "googleLogin": true, "googleClientId": "1234-abc.apps.googleusercontent.com" }
```
`googleClientId` là `null` khi `googleLogin` = `false`. `googleLogin` chỉ `true` khi cờ bật **và** đã cấu hình Client ID. Frontend ẩn liên kết "Quên mật khẩu" và nút Google theo cờ.

#### A.1.4 Quên mật khẩu — #45, #46 (V2.4 dòng 19)

`POST /api/auth/forgot-password` — Request `{ "email": "khoa@example.com" }` → **Response 200** (luôn như sau, dù email có tồn tại hay không):
```json
{ "message": "Nếu email đã đăng ký, hệ thống đã gửi liên kết đặt lại mật khẩu. Vui lòng kiểm tra hộp thư (kể cả thư rác)." }
```
- Email tồn tại và chưa xóa: vô hiệu mọi link cũ chưa dùng, tạo token 32 byte ngẫu nhiên (Base64 URL), lưu SHA-256 của token, gửi thư chứa `{app.frontend-url}/reset-password?token=<token>`. Lỗi gửi thư chỉ ghi log, response vẫn 200.
- Giới hạn: tối đa 5 yêu cầu/15 phút cho mỗi email → 429 `TOO_MANY_ATTEMPTS`.

`POST /api/auth/reset-password` — Request `{ "token": "…", "newPassword": "MatKhauMoi1" }` → **Response 200** `{ "message": "Đã đặt lại mật khẩu. Vui lòng đăng nhập bằng mật khẩu mới." }`
- `newPassword` cùng quy tắc mật khẩu ở A.1 (400 `VALIDATION_ERROR`, `fieldErrors[].field` = `newPassword`).
- Token không tồn tại, đã dùng, quá 15 phút, hoặc tài khoản đã xóa → 400 `INVALID_STATE` "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn".
- Không tự đăng nhập; tài khoản đang khóa vẫn đổi được mật khẩu nhưng đăng nhập vẫn 403.

Chức năng tắt (`app.features.password-reset=false`) → #45, #46 trả 404 `NOT_FOUND`.

#### A.1.5 Đăng nhập Google — #47 (V2.4 dòng 21)

Request `{ "idToken": "<credential từ Google Identity Services>" }` → **Response 200** như #2.
- Backend xác minh: chữ ký theo JWKS `https://www.googleapis.com/oauth2/v3/certs`; `iss` ∈ {`accounts.google.com`, `https://accounts.google.com`}; `aud` chứa `app.google.client-id`; còn hạn; `email_verified` = `true`. Sai bất kỳ điều kiện → 401 `UNAUTHORIZED`.
- Email (chuẩn hóa chữ thường) đã có tài khoản → đăng nhập vào tài khoản đó; đang khóa → 403 `ACCOUNT_LOCKED`. Chưa có → tạo `USER`, `ACTIVE`, mật khẩu là chuỗi ngẫu nhiên không ai biết (muốn đăng nhập bằng mật khẩu thì dùng #45).
- Không lưu thông tin nào khác từ Google (tên, ảnh). Chức năng tắt hoặc thiếu Client ID → 404.

#### A.1.6 ~~Xóa tài khoản — #48 (V2.4 dòng 20)~~ — Đã bỏ theo góp ý hội đồng giữa kỳ (V2.8)

> **V2.8 dòng 1:** #48 đã bỏ. `DELETE /api/account` → 404 `NOT_FOUND`, không xóa hay ẩn danh hóa dữ liệu. Nội dung dưới đây chỉ giữ để tra cứu lịch sử (V2.4–V2.7).

`DELETE /api/account` — Request `{ "password": "MatKhau123" }` → **Response 204**.
- Chỉ `USER` (Admin gọi → 403 theo phân quyền). Sai mật khẩu → 400 `VALIDATION_ERROR` "Mật khẩu không đúng" (không dùng 401 để Frontend không đăng xuất); sai quá 5 lần/15 phút → 429.
- Trong một giao dịch: xóa lịch sử kiểm tra tuân thủ, nội dung, chi phí, doanh thu, kết quả phân tích, liên kết nguồn (của sản phẩm thuộc tài khoản), sản phẩm, token đặt lại mật khẩu của tài khoản (V2.6 dòng 10: **không** xóa nhà cung cấp — dữ liệu dùng chung); sau đó ẩn danh hóa dòng `users`: `email` = `deleted-<id>@local`, `password_hash` = BCrypt của chuỗi ngẫu nhiên, `status` = `DELETED`. Giữ `ai_usage_logs`.
- Email gốc được giải phóng: đăng ký lại bằng email đó tạo tài khoản mới, không có dữ liệu cũ.

#### A.1.7 Thông tin cá nhân — #59, #60 (V2.9, sửa V2.14)

Tài khoản được xác định bằng `sub` (userId) của token; không có tham số `{id}`, nên không thể xem hay sửa thông tin của tài khoản khác. AUTH: **User** (V2.14; Admin gọi → 403 `FORBIDDEN`).

**Dữ liệu** — 3 cột thêm vào bảng `users`:

| TRƯỜNG (JSON) | CỘT | KIỂU | QUY TẮC |
|---|---|---|---|
| `fullName` | `full_name` | VARCHAR(100) NULL | Họ tên. Tùy chọn; bỏ khoảng trắng hai đầu; rỗng hoặc chỉ khoảng trắng → `null`; tối đa 100 ký tự (tính sau khi bỏ khoảng trắng) |
| `phone` | `phone` | VARCHAR(20) NULL | Số điện thoại. Tùy chọn; bỏ khoảng trắng hai đầu; rỗng → `null`; chỉ gồm chữ số, có thể bắt đầu bằng **một** dấu `+`; 8–19 chữ số (tổng tối đa 20 ký tự). Regex: `^\+?[0-9]{8,19}$`. Không nhận khoảng trắng, dấu chấm, gạch ngang hay ngoặc giữa các số |
| `shopName` | `shop_name` | VARCHAR(100) NULL | Tên cửa hàng. Quy tắc như `fullName` |

**#59 `GET /api/account/profile`** → **Response 200** (Profile):
```json
{
  "email": "khoa@example.com",
  "fullName": "Nguyễn Văn Khoa",
  "phone": "0912345678",
  "shopName": "Khoa Jewelry",
  "role": "USER",
  "createdAt": "2026-10-07T21:30:00"
}
```
- Trường chưa nhập trả `null` (luôn có đủ 6 key). Không trả `id`, `status`, mật khẩu hay hash.

**#60 `PUT /api/account/profile`**

**Request**
```json
{
  "fullName": "Nguyễn Văn Khoa",
  "phone": "+84912345678",
  "shopName": "Khoa Jewelry"
}
```
**Response 200**: Profile như #59, với giá trị đã chuẩn hóa (bỏ khoảng trắng, rỗng → `null`).

- PUT **thay thế toàn bộ** 3 trường (như #6, #56): trường không gửi → `null`; body `{}` xóa cả 3 trường.
- **Không** đổi được `email`, `role`, `status`, `id`, `createdAt`. Trường không thuộc request (kể cả các trường này) **bị bỏ qua, không báo 400**, cùng cách #3/#6 bỏ qua `cost`/`referenceId` — Frontend có thể gửi lại nguyên response #59.
- Không đổi email nên không ảnh hưởng đăng nhập; không cấp token mới.

| TRƯỜNG HỢP | KẾT QUẢ |
|---|---|
| Hợp lệ | 200, Profile mới |
| `fullName` hoặc `shopName` dài hơn 100 ký tự | 400 `VALIDATION_ERROR`, `fieldErrors[].field` = `fullName` / `shopName` |
| `phone` sai định dạng (có chữ, khoảng trắng hoặc dấu `-` giữa số, `+` không ở đầu, ít hơn 8 hoặc nhiều hơn 19 chữ số) | 400 `VALIDATION_ERROR`, `fieldErrors[].field` = `phone` |
| Thiếu body hoặc JSON sai cú pháp | 400 `VALIDATION_ERROR` "Dữ liệu gửi lên không đúng định dạng JSON", không có `fieldErrors` |
| Gửi kèm `email`, `role`, `status`, … | Bỏ qua; 200, các giá trị đó không đổi |
| Thiếu, sai hoặc hết hạn token (#59, #60) | 401 `UNAUTHORIZED` |
| Tài khoản bị khóa (#59, #60) | 403 `ACCOUNT_LOCKED` (A.1) |
| (V2.14) Token Admin (#59, #60) | 403 `FORBIDDEN` (A.3); không đọc, không sửa dữ liệu |
| Phương thức khác trên `/api/account/profile` (ví dụ `DELETE`) | 405 `METHOD_NOT_ALLOWED`. `DELETE /api/account` (#48 đã bỏ) vẫn 404 |

---

### A.2 Định dạng lỗi chung

Mọi lỗi của 60 Public API trả về cùng một cấu trúc. `fieldErrors` chỉ có khi lỗi kiểm tra dữ liệu đầu vào (400).

```json
{
  "status": 400,
  "error": "VALIDATION_ERROR",
  "message": "Dữ liệu không hợp lệ",
  "path": "/api/products",
  "timestamp": "2026-10-07T21:30:00",
  "fieldErrors": [
    { "field": "price", "message": "Giá bán phải lớn hơn 0" }
  ]
}
```

| HTTP | ERROR | KHI NÀO |
|--:|---|---|
| 400 | `VALIDATION_ERROR` | Thiếu trường bắt buộc, sai định dạng, giá trị ngoài khoảng cho phép |
| 400 | `INVALID_STATE` | Chuyển trạng thái Content không hợp lệ; link đặt lại mật khẩu sai/hết hạn/đã dùng (#46); (V2.6) #12 gắn nhà cung cấp đã ngừng ("Nhà cung cấp đã ngừng sử dụng"), #57 ngừng sử dụng CJ Dropshipping, #56 đổi tên CJ Dropshipping |
| 401 | `UNAUTHORIZED` | Thiếu, sai hoặc hết hạn token; đăng nhập sai email hoặc mật khẩu |
| 403 | `FORBIDDEN` | Gọi API không đúng vai trò (User gọi `/api/admin/**`; Admin gọi API kinh doanh hoặc, từ V2.14, #59, #60; từ V2.15, #62–#64) |
| 403 | `ACCOUNT_LOCKED` | Tài khoản đang bị khóa |
| 405 | `METHOD_NOT_ALLOWED` | Gọi sai phương thức HTTP cho endpoint; (V2.6) gồm `POST /api/suppliers`, `PUT`/`DELETE /api/suppliers/{id}` (#8, #10, #11 đã bỏ) |
| 404 | `NOT_FOUND` | Tài nguyên không tồn tại **hoặc thuộc tài khoản khác**; (V2.6) #52 nhà cung cấp đã ngừng mà người gọi không còn sản phẩm gắn; (V2.8) `DELETE /api/account` (#48 đã bỏ); (V2.15) #62 `productId` không tồn tại hoặc thuộc tài khoản khác |
| 409 | `CONFLICT` | Trùng email, trùng liên kết sản phẩm – nguồn, xóa sản phẩm đã có dữ liệu liên quan; đã chọn sản phẩm kho (#51); (V2.6) #55/#56 trùng tên nhà cung cấp trong **toàn hệ thống** — so sánh không phân biệt hoa thường **và dấu** ("Xưởng A" trùng "Xuong A"); V2.7 bỏ 409 trùng mã số thuế (không còn `taxCode`) |
| 422 | `PRODUCT_PROHIBITED` | (V2.5 dòng 10, 12) #17, #19: sản phẩm thuộc nhóm cấm đăng bán, AI Service từ chối chấm điểm hoặc sinh nội dung; `message` nêu luật và cụm từ trúng. Riêng #17: kết quả phân tích cũ bị xóa |
| 429 | `TOO_MANY_ATTEMPTS` | (V2.4 dòng 18) Thử quá số lần cho phép: đăng nhập sai, yêu cầu quên mật khẩu, ~~nhập sai mật khẩu khi xóa tài khoản~~ (bỏ ở V2.8); (V2.15) gửi câu hỏi chatbot quá 5 lần/phút (#62) |
| 502 | `AI_SERVICE_ERROR` | AI Service trả dữ liệu sai hợp đồng hoặc báo lỗi |
| 503 | `AI_SERVICE_UNAVAILABLE` | Không kết nối được AI Service hoặc quá thời gian chờ |
| 500 | `INTERNAL_ERROR` | Lỗi không lường trước; không trả stack trace ra ngoài |

Truy cập tài nguyên của tài khoản khác trả 404 thay vì 403, để không tiết lộ việc `id` đó có tồn tại. 403 chỉ dùng cho sai vai trò và tài khoản bị khóa.

---

### A.3 Quy tắc nghiệp vụ

#### Sở hữu dữ liệu

Mọi API có AUTH = Có chỉ thao tác trên dữ liệu của tài khoản đang đăng nhập. Khi gắn nguồn cung (#12), sản phẩm phải thuộc tài khoản đó. (V2.6) Nhà cung cấp là dữ liệu **dùng chung** do Admin quản lý, không thuộc người bán nào: #12 chỉ yêu cầu nhà cung cấp tồn tại và đang dùng; liên kết nguồn hàng (ProductSupplier) vẫn là dữ liệu riêng của người bán.

#### Xóa dữ liệu

| HÀNH ĐỘNG | KẾT QUẢ |
|---|---|
| Xóa Product có Cost, Revenue hoặc Content | 409, không xóa |
| Xóa Product không có các dữ liệu trên | 204; ProductSupplier, ProductAnalysis và (V2.16) ảnh tự thêm bị xóa theo |
| Supplier (V2.6) | Không có API xóa. Admin ngừng sử dụng (#57): không gắn mới được (#12 → 400), liên kết cũ giữ nguyên và vẫn sửa giá/gỡ/áp giá vốn được, `Product.cost` đã chụp giữ nguyên |
| Content | Không có API xóa; người dùng lưu trữ bằng archive |
| (V2.15) Xóa Product có tin chatbot gắn kèm | Chatbot **không chặn** việc xóa; các tin gắn sản phẩm đó giữ lại, `product_id` đặt `NULL` trong cùng transaction xóa |
| (V2.15) Lịch sử chatbot | #64 xóa hẳn toàn bộ tin của người gọi, không khôi phục được; `ai_usage_logs` không chứa nội dung tin nên giữ nguyên |

#### Giá vốn `Product.cost`

- `cost` là giá chụp từ `sourcePrice` tại thời điểm người dùng gọi `apply-cost` (#16); `null` khi chưa chọn nguồn.
- Sửa `sourcePrice` (#14) **không** tự cập nhật `cost`; muốn cập nhật thì gọi lại `apply-cost`.

#### Trạng thái Content

| TỪ | HÀNH ĐỘNG | SANG | GHI CHÚ |
|---|---|---|---|
| (mới) | Sinh nội dung (#19) | DRAFT | Mặc định |
| DRAFT | Ready (#22) | READY | Được phép kể cả khi lần kiểm tra gần nhất là WARNING hoặc ERROR, hoặc chưa kiểm tra |
| DRAFT, READY | Archive (#23) | ARCHIVED | |
| ARCHIVED | Restore (#24) | DRAFT | |
| READY, ARCHIVED | Sửa (#21) | DRAFT | Nội dung đã đổi nên người dùng phải xác nhận lại |
| DRAFT | Sửa (#21) | DRAFT | |

Chuyển trạng thái không có trong bảng (ví dụ Ready khi đang READY hoặc ARCHIVED) trả 400 `INVALID_STATE`. READY nghĩa là người dùng xác nhận nội dung đã hoàn thiện, không phải nội dung đã được phê duyệt về mặt pháp lý.

#### Compliance

| STATUS | HIỂN THỊ TRÊN GIAO DIỆN | Ý NGHĨA |
|---|---|---|
| SAFE | Chưa phát hiện dấu hiệu rủi ro | Không phát hiện dấu hiệu rủi ro theo bộ quy tắc và LLM; không có nghĩa nội dung đã hợp lệ |
| WARNING | Cần xem lại | Có dấu hiệu người dùng nên xem lại |
| ERROR | Cảnh báo mức cao | Có dấu hiệu rủi ro cao |

- Chỉ lưu ComplianceCheck khi AI Service trả kết quả. AI Service lỗi thì trả 502/503 và không lưu gì.
- Kết quả chỉ mang tính hỗ trợ và cảnh báo, không phải kết luận pháp lý.
- (V2.13) Gợi ý sửa (#61) không phải một lượt kiểm tra: không lưu ComplianceCheck, không đổi trạng thái Content. Câu sửa chỉ là gợi ý; người dùng tự áp dụng, lưu (#21) rồi kiểm tra lại (#25).

#### Thứ hạng `rank`

- Không lưu trong CSDL. Backend tính khi đọc, trong phạm vi các sản phẩm đã phân tích của tài khoản.
- `rank = 1 + số sản phẩm có overallScore lớn hơn`; bằng điểm thì cùng hạng (1, 1, 3).

#### Chi phí và doanh thu

- Chỉ thêm và xóa, không sửa. Nhập sai thì xóa rồi nhập lại.
- `amount` > 0, tối đa 2 chữ số lẻ; đơn vị VND.

#### Admin

- **Quy tắc nghiệp vụ:** Admin chỉ dùng API `/api/admin/**`; không gọi được các API kinh doanh (#3–#36, #49–#52, #61; V2.8 bỏ #48), (V2.14) thông tin cá nhân (#59, #60) và (V2.15) chatbot (#62–#64) (403). Phân quyền cài đặt theo từng nhóm đường dẫn. Ngược lại User gọi `/api/admin/**` (kể cả #53–#58) → 403.
- (V2.6) Admin quản lý nhà cung cấp dùng chung (#53–#58, mục A.5): không xóa, chỉ ngừng sử dụng/kích hoạt lại; chỉ thấy `linkedProductCount` (tổng số liên kết nguồn hàng), không thấy người bán nào gắn, giá nguồn bao nhiêu.
- Admin chỉ thấy thông tin tài khoản (email, vai trò, trạng thái, ngày tạo) và số liệu tổng hợp; **không xem được** sản phẩm, nội dung, chi phí, doanh thu của người dùng.
- Không khóa được tài khoản Admin.
- Quy tắc Compliance **không xóa**, chỉ tắt (`active = false`): giữ được audit, và không thể tạo lại một `ruleCode` cũ với ý nghĩa khác làm sai lệch lịch sử kiểm tra.
- Compliance theo kiến trúc Rule-based System. `ruleType` xác định cách so khớp: `KEYWORD` (so khớp cụm từ) hoặc `REGEX` (mỗi phần tử `keywords[]` là một mẫu regex). Khớp trên văn bản chuẩn hóa NFC và chữ thường, **không bỏ dấu**; từ khóa nhập có dấu (ví dụ "chữa khỏi").
- Giới hạn: tối đa 50 phần tử `keywords[]`; mỗi từ khóa ≤ 100 ký tự, mỗi mẫu regex ≤ 200 ký tự. Khi lưu, Backend chuẩn hóa NFC, bỏ khoảng trắng hai đầu và kiểm tra mẫu regex biên dịch được; sai → 400.
- `fields[]` (tùy chọn): thuộc `title`, `description`, `keywords`, `hashtags`; `null` = áp dụng cả 4 trường. `exceptions[]` (tùy chọn): cụm từ ngoại lệ, tối đa 50, mỗi cụm ≤ 100 ký tự.
- `legalReference` (tùy chọn, ≤ 500 ký tự): căn cứ pháp lý hoặc chính sách sàn của quy tắc; chỉ lưu ở Backend, không gửi sang AI Service, không hiển thị cho người dùng.
- `ruleCode`: chữ in hoa, số, dấu gạch dưới hoặc gạch ngang, `^[A-Z0-9_-]{1,50}$` (ví dụ `CONTACT-INFO-PHONE`), không đổi sau khi tạo.
- Bộ quy tắc ban đầu do nhóm soạn (có căn cứ pháp lý) được nạp bằng seeder (`ComplianceRuleSeeder`) khi ứng dụng khởi động, khi bảng `compliance_rules` đang trống; file JSON (`ai-service/rules/seed/compliance_rules_seed.json`, Backend chép vào `src/main/resources/seed/`) có cùng định dạng request #41 và được kiểm tra bằng đúng quy tắc của #41.
- (V2.10 dòng 7) **Đồng bộ seed vào bảng đã có dữ liệu** khi bật cờ `app.compliance.sync-on-startup=true` (biến môi trường `COMPLIANCE_SYNC_ON_STARTUP`; mặc định `false` = bỏ qua như trước). So khớp theo `ruleCode`:
  - Quy tắc có trong file và trong bảng: ghi đè 8 trường nội dung (`name`, `ruleType`, `keywords`, `fields`, `exceptions`, `severity`, `message`, `legalReference`) nếu khác. **Quy tắc seed mà Admin đã sửa qua #42 cũng bị ghi đè**; trước khi ghi, Backend log WARN từng trường cũ → mới để khôi phục được. Admin muốn tùy biến lâu dài thì tạo quy tắc mã riêng (#41) và tắt quy tắc seed.
  - `active` không có trong file nên **không bị đổi**: quy tắc Admin đã tắt vẫn tắt.
  - Quy tắc chỉ có trong file: thêm, `active = true`. Quy tắc chỉ có trong bảng (Admin tự tạo): giữ nguyên, không sửa, không xóa.
  - Cột JSON so theo danh sách giá trị, không so chuỗi; chạy lại với cùng file thì không đổi dòng nào.
  - File sai thì dừng khởi động, không nạp hay sửa dòng nào; mọi thao tác ghi nằm trong một transaction. Log tổng kết số quy tắc thêm, cập nhật, bỏ qua (không đổi, tự tạo).
  - Bật cờ một lần sau khi chép file seed mới, khởi động, kiểm tra log rồi tắt cờ.
- Phạm vi MVP: bộ quy tắc tham chiếu pháp luật Việt Nam được lựa chọn và chính sách đăng bán của Shopee; không có tham số sàn.

#### Chatbot (V2.15)

- Chỉ User dùng (#62–#64); Admin gọi → 403 `FORBIDDEN`. Mỗi người dùng có **một luồng hội thoại**, lưu ở bảng `chat_messages` (A.13); không có mã hội thoại.
- **Giới hạn tần suất:** tối đa 5 câu hỏi trong 60 giây gần nhất cho mỗi người dùng (cửa sổ trượt), cấu hình `app.chat.max-per-minute` (mặc định 5). Đếm mọi lần gọi #62 đã qua bước kiểm tra dữ liệu, **kể cả** khi sau đó bị 404 hoặc AI Service lỗi; lỗi 400 không đếm. Vượt → 429 `TOO_MANY_ATTEMPTS`, `message` nêu số giây phải chờ (làm tròn lên). Lưu trong bộ nhớ Backend như giới hạn đăng nhập: khởi động lại thì mất đếm.
- Câu hỏi không có câu trả lời (AI Service lỗi) **không được lưu**, nên không xuất hiện trong lịch sử và không gửi lại trong `history`.

#### Dữ liệu gửi ra ngoài (V2.15)

- #62 gửi tới AI Service rồi tới dịch vụ mô hình ngôn ngữ bên ngoài (Gemini): câu hỏi, 6 tin gần nhất của lịch sử, thông tin sản phẩm đang xem (tên, danh mục, mô tả, giá bán, giá vốn, `referenceId`, điểm AI) và số liệu kinh doanh 30 ngày (#34–#36).
- AI Service **che email và số điện thoại** trong câu hỏi và lịch sử trước khi gửi (thay bằng `[email]`, `[số điện thoại]`); mô tả sản phẩm và số liệu không được che. CSDL vẫn lưu nguyên văn câu hỏi.
- Không gửi email, `userId` hay dữ liệu tài khoản trong `product`, `dashboard`.
- Gói miễn phí của nhà cung cấp mô hình có thể dùng dữ liệu gửi lên để cải thiện dịch vụ; khi thử nghiệm và demo nên dùng số liệu mẫu. Giao diện nhắc người dùng không nhập thông tin cá nhân vào khung chat.

#### Nhật ký dùng AI

- Mỗi lần Backend gọi một Internal API ghi một dòng `ai_usage_logs`: người dùng, chức năng (`PRODUCT_RESEARCH`, `CONTENT_GENERATION`, `COMPLIANCE_CHECK`, (V2.13) `COMPLIANCE_SUGGEST` cho #61, (V2.15) `CHATBOT` cho #62), thành công hay lỗi, mã lỗi, thời gian xử lý.
- Ghi cả khi AI Service lỗi (502/503). Bản ghi không sửa, không xóa.
- `error_code` (V2.4, cập nhật dòng 8): `null` khi thành công. Mã trả cho người dùng và mã ghi log là hai cột riêng; mã ghi log chi tiết hơn để tìm nguyên nhân, người dùng chỉ thấy 502 hoặc 503:

| TRƯỜNG HỢP | MÃ TRẢ VỀ (HTTP, `error`) | MÃ GHI LOG (`error_code`) |
|---|---|---|
| Thành công | 200/201 | `null` |
| AI Service trả 401: thiếu hoặc sai `X-Internal-Api-Key` | 502 `AI_SERVICE_ERROR` | `AI_UNAUTHORIZED` |
| AI Service trả 503: nhà cung cấp mô hình (Gemini) không phản hồi (V2.4 dòng 13); (V2.15) C.5 chatbot không nạp được (`CHAT_UNAVAILABLE`) | 503 `AI_SERVICE_UNAVAILABLE` | `AI_SERVICE_UNAVAILABLE` |
| AI Service trả 422 với `error` = `PRODUCT_PROHIBITED` (C.1 và C.2, V2.5 dòng 10, 12; C.3, C.4 không có) | 422 `PRODUCT_PROHIBITED`, `message` lấy nguyên từ AI Service | `PRODUCT_PROHIBITED` |
| AI Service trả lỗi HTTP khác (4xx/5xx trừ 401, 503; gồm 422 quy tắc không hợp lệ ở C.3, C.4, (V2.15) 422 `INVALID_INPUT` ở C.5 và 422 có `error` khác) | 502 `AI_SERVICE_ERROR` | `AI_SERVICE_ERROR` |
| AI Service trả 200 nhưng dữ liệu sai hợp đồng: body rỗng, JSON không đọc được, hoặc không qua bước kiểm tra của Backend (C.1 điểm ngoài 0–100; C.3 cấu trúc cảnh báo sai; C.2 nội dung sai quy tắc A.11; C.4 `suggestion` sai theo bảng ở #61; (V2.15) C.5 response sai theo A.13, kể cả `answer` dài hơn 5000 ký tự) | 502 `AI_SERVICE_ERROR` | `AI_INVALID_RESPONSE` |
| Không kết nối được hoặc quá thời gian chờ (mục B) | 503 `AI_SERVICE_UNAVAILABLE` | `AI_SERVICE_UNAVAILABLE` |
| Lỗi không lường trước khi Backend xử lý phản hồi (lỗi lập trình phía Backend) | 502 `AI_SERVICE_ERROR` | `AI_SERVICE_ERROR` |

- AI Service chỉ trả 503 khi nhà cung cấp mô hình không phản hồi, và (V2.15) riêng C.5 khi chatbot không nạp được lúc khởi động (`CHAT_UNAVAILABLE`); lỗi khác của AI Service không dùng 503.
- Áp dụng cho cả 5 Internal API (V2.13 thêm C.4, V2.15 thêm C.5). `AI_INVALID_RESPONSE` cho biết lỗi nằm ở dữ liệu AI Service trả về, phân biệt với AI Service báo lỗi HTTP.

---

### A.4 Request/Response JSON — Product

#### `POST /api/products`, `PUT /api/products/{id}`

**Request**
```json
{
  "name": "Túi đeo chéo",
  "price": 350000,
  "description": "Túi đeo chéo thời trang",
  "category": "Túi xách"
}
```

| TRƯỜNG | QUY TẮC |
|---|---|
| `name` | Bắt buộc, tối đa 255 ký tự; bỏ khoảng trắng hai đầu |
| `price` | Bắt buộc, > 0, tối đa 13 chữ số phần nguyên và 2 chữ số lẻ |
| `description` | Không bắt buộc, tối đa 5000 ký tự; chuỗi rỗng lưu `null` |
| `category` | Không bắt buộc, tối đa 100 ký tự; chuỗi rỗng lưu `null` (V2.2) |
| `image` | (V2.16) Không bắt buộc. Không gửi hoặc `null`: giữ ảnh đang có. `""`: gỡ ảnh. Ảnh mới: `data:image/(jpeg\|png\|webp);base64,…`, tối đa **1 MB** dữ liệu. Loại ảnh xác định theo nội dung file, không theo loại khai báo; sai loại, hỏng hoặc quá lớn → 400 `VALIDATION_ERROR`, sản phẩm không đổi |
| `cost` | Không nhận từ client; gửi kèm sẽ bị bỏ qua. Chỉ gán qua apply-cost (#16) |

PUT thay thế toàn bộ `name`, `price`, `description`, `category` (riêng `image` không gửi thì giữ nguyên). `referenceId` (V2.5) không có trong request; gửi kèm bị bỏ qua, nên #6 không đổi được nguồn gốc sản phẩm.

**Response (#3, #5, #6)**
```json
{
  "id": 15,
  "name": "Túi đeo chéo",
  "price": 350000.00,
  "cost": null,
  "description": "Túi đeo chéo thời trang",
  "category": "Túi xách",
  "referenceId": null,
  "imageUrl": "/api/product-images/1b0c6f0e-6a53-4f0e-9a53-0d6b2f7c9a11",
  "createdAt": "2026-10-10T09:00:00",
  "updatedAt": "2026-10-10T09:00:00"
}
```

- `cost` là `null` cho đến khi gọi apply-cost.
- `referenceId` (V2.5): `pid` CJ của sản phẩm kho nếu sản phẩm được tạo bằng #51; `null` nếu người dùng tự nhập (#3). Có ở #3–#6, #16 và từng phần tử #4.
- `imageUrl` (V2.16): đường dẫn **tương đối** của #65, Frontend ghép với địa chỉ Backend; `null` khi người bán chưa tự thêm ảnh. Có ở #3–#6, #16, #51. Giao diện ưu tiên `imageUrl`, rồi ảnh Kho theo `referenceId`, cuối cùng là hình minh họa theo danh mục.
- #4 trả mảng các đối tượng trên, sắp xếp `createdAt` giảm dần, cùng thời điểm thì `id` giảm dần; chưa phân trang.
- **#4 và #5 (V2.4, dòng 14 và 16)** trả thêm 6 trường tóm tắt cho giao diện danh sách và đầu trang chi tiết; #3, #6 và #16 giữ nguyên cấu trúc trên:

| TRƯỜNG | Ý NGHĨA |
|---|---|
| `overallScore` | Điểm tổng của lần phân tích mới nhất (#17); `null` khi chưa phân tích |
| `rank` | Thứ hạng theo mục A.3; `null` khi chưa phân tích |
| `analyzedCount` | Số sản phẩm đã phân tích của tài khoản, là mẫu số của "Hạng 1/4"; `null` khi sản phẩm này chưa phân tích. Frontend không phải tải #4 chỉ để đếm |
| `sourceCount` | Số nguồn hàng đang gắn (#13); `0` khi chưa có |
| `latestContentStatus` | Trạng thái của nội dung **mới nhất** (`createdAt` giảm dần, trùng thì `id` giảm dần): `DRAFT`, `READY`, `ARCHIVED`; `null` khi chưa có nội dung |
| `readyContentId` | (V2.4, dòng 16) id bản nội dung SẴN SÀNG mới nhất theo `updatedAt` (lúc đánh dấu sẵn sàng; sửa bản sẵn sàng thì nó về NHÁP), trùng thì `id` lớn hơn; `null` khi chưa có bản sẵn sàng. Độc lập với `latestContentStatus`: tạo bản nháp mới không làm mất bản sẵn sàng |

#4 tính các trường này bằng truy vấn gộp theo tài khoản (không gọi từng sản phẩm).

Không có API xóa nội dung (V2.4, dòng 16): bản không dùng thì Lưu trữ (#23), khôi phục được (#24); lịch sử kiểm tra tuân thủ (#26) của từng phiên bản vì vậy luôn còn.
- #7 bị chặn: 409, thông báo chỉ nêu loại dữ liệu thực sự tồn tại, ví dụ `"Sản phẩm đã có chi phí và nội dung, không thể xóa"`.

#### #65 `GET /api/product-images/{imageId}` (V2.16)

- Không cần đăng nhập. 200 trả nội dung ảnh với đúng `Content-Type`; không tồn tại → 404 `NOT_FOUND`.
- Thay ảnh thì `imageId` đổi, nên response cho lưu đệm 1 năm (`Cache-Control: max-age=31536000, public, immutable`).
- Bảng `product_images`: `id VARCHAR(36)` (UUID, khóa chính), `product_id BIGINT NOT NULL UNIQUE` (khóa ngoại `ON DELETE CASCADE`), `content_type VARCHAR(20)`, `data MEDIUMBLOB`. Mỗi sản phẩm một ảnh. `products.image_id VARCHAR(36) NULL` giữ id ảnh hiện tại.
- Frontend thu nhỏ ảnh còn cạnh dài tối đa 800 px (JPEG) trước khi gửi; file gốc tối đa 15 MB. Sản phẩm chọn từ Kho không hiện ô chọn ảnh vì đã có ảnh CJ.
- Ảnh không gửi sang AI Service.

---

### A.5 Request/Response JSON — Supplier (V2.6, rút gọn ở V2.7)

Nhà cung cấp là dữ liệu **dùng chung toàn hệ thống** do Admin quản lý (#53–#58); User chỉ xem (#9, #52) và chọn khi gắn nguồn hàng (#12). #8, #10, #11 đã bỏ (→ 405). V2.7 rút gọn hồ sơ theo phạm vi đồ án và gộp số điện thoại (bảng thay đổi V2.6 → V2.7).

**Dữ liệu** — bảng `suppliers` (không có `user_id`):

| NHÓM | TRƯỜNG (JSON) | CỘT | KIỂU | QUY TẮC |
|---|---|---|---|---|
| Định danh | `name` | `name` | VARCHAR(255) NOT NULL, **UNIQUE** | Bắt buộc; tên đầy đủ. Trùng → 409 (không phân biệt hoa thường **và dấu**, xem dưới) |
| | `registeredAddress` | `registered_address` | VARCHAR(500) | Địa chỉ đăng ký kinh doanh |
| | `address` | `address` | VARCHAR(500) | Văn phòng/kho thực tế |
| Liên hệ | `contactName`, `contactTitle` | `contact_name`, `contact_title` | VARCHAR(150), VARCHAR(100) | Người phụ trách, chức danh |
| | `phone` | `phone` | VARCHAR(20) | **Số điện thoại** duy nhất (di động hoặc số bàn; V2.7 gộp `landline`); chữ số, `+`, `-`, `()`, khoảng trắng; 8–20 ký tự |
| | `email` | `email` | VARCHAR(150) | Đúng định dạng; lưu chữ thường |
| | `link` | `link` | VARCHAR(1000) | Website; `http(s)://…` |
| Ngân hàng & thanh toán | `bankAccountNumber` | `bank_account_number` | VARCHAR(30) | Chỉ chữ số, 1–30 |
| | `bankAccountName`, `bankName`, `bankBranch` | `bank_account_name`, `bank_name`, `bank_branch` | VARCHAR(255), (150), (150) | |
| | `paymentMethods` | `payment_methods` | JSON | Mảng enum `BANK_TRANSFER`, `CASH`, `LC`, `COD`; giá trị khác → 400; bỏ trùng |
| Năng lực cung ứng | `productCategories` | `product_categories` | JSON | Mảng chuỗi, ≤ 20 phần tử, mỗi phần tử không rỗng, ≤ 100 ký tự; bỏ trùng |
| | `supplyCapacity` | `supply_capacity` | VARCHAR(500) | |
| | `leadTimeDays`, `moq` | `lead_time_days`, `moq` | INT | ≥ 0 |
| Hệ thống | `active` | `active` | BIT NOT NULL DEFAULT 1 | Chỉ đổi qua #57/#58 |
| | `createdAt`, `updatedAt` | `created_at`, `updated_at` | DATETIME | |

- **Đã bỏ ở V2.7** (không còn trong request/response/CSDL): `englishName`, `shortName`, `taxCode`, `legalRepName`, `legalRepTitle`, `businessLicenseUrl`, `paymentTerms`, `creditLimit`, `invoiceEmail`, `taxNote`, `certifications`, `afterSalesPolicy`, `landline`. Request gửi kèm các key này bị **bỏ qua** (không 400), để Frontend chưa cập nhật vẫn lưu được.
- **So sánh tên:** cột dùng collation mặc định `utf8mb4_0900_ai_ci`, không phân biệt hoa thường **và dấu**, nên "Xưởng A", "XƯỞNG A", "Xuong A" là cùng một tên → 409 "Tên nhà cung cấp đã tồn tại (so sánh không phân biệt hoa thường và dấu, ví dụ "Xưởng A" trùng "Xuong A")". Hai request tạo cùng lúc vượt qua bước kiểm tra vẫn bị `UNIQUE(name)` chặn → cùng 409.
- **Nhà cung cấp hệ thống "CJ Dropshipping"** — chỉ có **một** bản ghi:
  - `SupplierSeeder` chạy khi khởi động, **sau** `CatalogSeeder`. CJ chưa có → tạo. CJ đã có mà `productCategories` trống → bổ sung thông tin tham khảo **chỉ vào trường đang trống** (không ghi đè dữ liệu Admin đã nhập). CJ đã có `productCategories` → không đụng.
  - Thông tin tham khảo: `link` = `https://cjdropshipping.com`; `productCategories` = các `category` DISTINCT của `catalog_products` (dữ liệu thật của Kho; V2.12 dòng 5: 15 danh mục F.8, CSDL đã có dữ liệu được bổ sung khi đồng bộ Kho, xem dòng dưới); `paymentMethods` = `["BANK_TRANSFER"]`; `supplyCapacity` = "Nền tảng dropshipping, giao hàng trực tiếp đến khách (thông tin tham khảo)". **Không** tự đặt `leadTimeDays`, `moq`, ngân hàng, người liên hệ — Admin nhập từ nguồn có thật.
  - (V2.12 dòng 5, F.11) **Bổ sung danh mục khi đồng bộ Kho:** chỉ chạy khi `app.catalog.sync-on-startup=true`, ngay sau khi `CatalogSeeder` đồng bộ xong (cùng lần khởi động); thêm vào `productCategories` của CJ các `category` DISTINCT của Kho mà danh sách hiện tại chưa có (so khớp không phân biệt hoa thường và dấu), giữ nguyên thứ tự cũ, tên mới thêm vào cuối theo thứ tự tên A–Z; không xóa, không sửa tên Admin đã nhập; nếu vượt giới hạn 20 phần tử thì thêm tới đủ 20 và log WARN các tên không thêm được; log INFO các tên đã thêm; chạy lại với cùng dữ liệu thì không đổi gì. Cờ tắt thì giữ hành vi V2.7 (chỉ ghi khi trường đang trống). Các trường khác của CJ không đổi.
  - #51 gắn nguồn vào CJ. Không ngừng sử dụng được (#57 → 400 `INVALID_STATE`), không đổi tên được (#56 → 400 `INVALID_STATE`); các trường khác Admin sửa bình thường.

#### SupplierRequest — `POST /api/admin/suppliers` (#55), `PUT /api/admin/suppliers/{id}` (#56)

```json
{
  "name": "Xưởng Bạc Hà Nội",
  "registeredAddress": "25 Hàng Bạc, Hoàn Kiếm, Hà Nội",
  "address": "Kho 2, KCN Thạch Thất, Hà Nội",
  "contactName": "Lê Văn Cường",
  "contactTitle": "Quản lý bán sỉ",
  "phone": "0912345678",
  "email": "sale@bachn.vn",
  "link": "https://bachn.vn",
  "bankAccountNumber": "1903456789012",
  "bankAccountName": "XUONG BAC HA NOI",
  "bankName": "Techcombank",
  "bankBranch": "CN Hoàn Kiếm",
  "paymentMethods": ["BANK_TRANSFER", "CASH"],
  "productCategories": ["Nhẫn", "Vòng tay"],
  "supplyCapacity": "2.000 sản phẩm/tháng",
  "leadTimeDays": 2,
  "moq": 20
}
```

- Chỉ `name` bắt buộc, cộng ràng buộc chung: có ít nhất 1 trong **`phone`, `email`, `link`** (V2.7: `address` không còn tính) — thiếu → 400, lỗi gắn với trường `contactProvided` "Cần nhập ít nhất một thông tin liên hệ: số điện thoại, email hoặc website".
- Chuỗi rỗng hoặc chỉ khoảng trắng được lưu `null`; bỏ khoảng trắng hai đầu. Mảng rỗng hoặc không gửi lưu `null` và trả `[]`.
- Sai quy tắc → 400 `VALIDATION_ERROR` kèm `fieldErrors[].field` là tên trường (riêng `paymentMethods` có giá trị lạ → 400 "Dữ liệu gửi lên không đúng định dạng JSON", không có `fieldErrors`). Không có `active` trong request (gửi kèm bị bỏ qua).
- #56 là PUT thay thế toàn bộ các trường trên (trường không gửi thành `null`); không tồn tại → 404; trùng tên với nhà cung cấp **khác** → 409; trùng với chính nó thì cho qua.

#### SupplierSummary — phần tử của #9 (User) và #53 (Admin)

```json
{
  "id": 27,
  "name": "Xưởng Bạc Hà Nội",
  "address": "Kho 2, KCN Thạch Thất, Hà Nội",
  "phone": "0912345678",
  "email": "sale@bachn.vn",
  "link": "https://bachn.vn",
  "productCategories": ["Nhẫn", "Vòng tay"],
  "leadTimeDays": 2,
  "moq": 20,
  "active": true,
  "productCount": 1
}
```

- **#9 (User):** chỉ nhà cung cấp `active = true`, sắp xếp `name` A–Z (cùng tên thì `id` tăng dần). `productCount` = số sản phẩm **của người gọi** đang gắn nhà cung cấp đó (`0` khi chưa gắn). Không có `linkedProductCount`.
- **#53 (Admin):** query `active` (`true`/`false`, tùy chọn; giá trị khác → 400), `q` (tùy chọn, tìm chuỗi con trong **`name`**, không phân biệt hoa thường/dấu; `%`, `_` được tìm theo nghĩa đen). Sắp xếp mới nhất trước (`createdAt` giảm dần, trùng thì `id` giảm dần). Thay `productCount` bằng `linkedProductCount` = tổng số liên kết nguồn hàng của **mọi** người bán (chỉ là con số).

#### SupplierDetail — #52 (User), #54–#58 (Admin)

```json
{
  "id": 27,
  "name": "Xưởng Bạc Hà Nội",
  "registeredAddress": "25 Hàng Bạc, Hoàn Kiếm, Hà Nội",
  "address": "Kho 2, KCN Thạch Thất, Hà Nội",
  "contactName": "Lê Văn Cường",
  "contactTitle": "Quản lý bán sỉ",
  "phone": "0912345678",
  "email": "sale@bachn.vn",
  "link": "https://bachn.vn",
  "bankAccountNumber": "1903456789012",
  "bankAccountName": "XUONG BAC HA NOI",
  "bankName": "Techcombank",
  "bankBranch": "CN Hoàn Kiếm",
  "paymentMethods": ["BANK_TRANSFER", "CASH"],
  "productCategories": ["Nhẫn", "Vòng tay"],
  "supplyCapacity": "2.000 sản phẩm/tháng",
  "leadTimeDays": 2,
  "moq": 20,
  "active": true,
  "createdAt": "2026-11-15T20:22:15",
  "updatedAt": "2026-11-15T20:22:18",
  "linkedProductCount": 1
}
```

- Hai mảng `paymentMethods`, `productCategories` luôn là mảng (`[]` khi không có); trường văn bản không có giá trị là `null`.
- **#52 (User):** trả `productCount` (số sản phẩm của người gọi gắn nhà cung cấp này) thay cho `linkedProductCount`. Nhà cung cấp `active` → luôn xem được; đã ngừng → chỉ xem được khi người gọi còn ít nhất 1 sản phẩm gắn (để mở từ nguồn hàng cũ); còn lại và không tồn tại → 404 "Không tìm thấy nhà cung cấp".
- **#54–#58 (Admin):** kèm `linkedProductCount`. #55 → 201.

#### #57 `PATCH /api/admin/suppliers/{id}/deactivate`, #58 `PATCH …/activate`

Không có body. **Response 200**: SupplierDetail với `active` mới.

| TRƯỜNG HỢP | KẾT QUẢ |
|---|---|
| Ngừng nhà cung cấp đang dùng / kích hoạt nhà cung cấp đã ngừng | 200, đổi `active` |
| Ngừng nhà cung cấp đã ngừng / kích hoạt nhà cung cấp đang dùng | 200, giữ nguyên (idempotent như #38/#39) |
| #57 với "CJ Dropshipping" | 400 `INVALID_STATE` "Không thể ngừng sử dụng nhà cung cấp hệ thống CJ Dropshipping" |
| Không tồn tại | 404 "Không tìm thấy nhà cung cấp" |

Ngừng sử dụng chỉ ảnh hưởng thao tác **gắn mới** (#12 → 400). Liên kết nguồn hàng cũ giữ nguyên: #13 vẫn liệt kê (kèm `supplier.active = false`), #14, #15, #16 vẫn chạy; #9 không còn liệt kê nhà cung cấp đó.

---

### A.6 Request/Response JSON — Product Source

#### `POST /api/products/{productId}/suppliers`

**Request**
```json
{
  "supplierId": 4,
  "sourcePrice": 180000
}
```

| TRƯỜNG | QUY TẮC |
|---|---|
| `supplierId` | Bắt buộc; (V2.6) nhà cung cấp dùng chung phải tồn tại (không thì 404 "Không tìm thấy nhà cung cấp") và đang dùng (đã ngừng → 400 `INVALID_STATE` "Nhà cung cấp đã ngừng sử dụng"). Không còn kiểm tra sở hữu nhà cung cấp; sản phẩm `{productId}` vẫn phải thuộc tài khoản (không thì 404, kiểm tra trước nhà cung cấp) |
| `sourcePrice` | Bắt buộc, > 0, tối đa 13 chữ số phần nguyên và 2 chữ số lẻ |
| Cặp sản phẩm – nhà cung cấp | Mỗi cặp chỉ liên kết một lần; trùng → 409 |

#### `PUT /api/product-suppliers/{id}`

**Request**
```json
{ "sourcePrice": 175000 }
```

Chỉ sửa được `sourcePrice`; muốn đổi nhà cung cấp thì xóa liên kết rồi tạo mới. Sửa giá **không** tự cập nhật `Product.cost`.

**Response (#12, #13, #14)**
```json
{
  "id": 7,
  "productId": 15,
  "supplier": { "id": 4, "name": "Xưởng trang sức Nghĩa Ô", "active": true },
  "sourcePrice": 180000.00,
  "createdAt": "2026-10-11T09:00:00",
  "updatedAt": "2026-10-11T09:00:00"
}
```

- (V2.6) `supplier.active`: `false` khi Admin đã ngừng sử dụng nhà cung cấp; giao diện hiển thị nhãn "Đã ngừng" và không gợi ý gắn thêm. Chi tiết nhà cung cấp mở bằng #52.
- #13 trả mảng, sắp xếp `createdAt` giảm dần, cùng thời điểm thì `id` giảm dần.
- #13–#16 **không** kiểm tra `active`: liên kết cũ tới nhà cung cấp đã ngừng vẫn liệt kê, sửa giá, gỡ, áp giá vốn được.
- #15 xóa liên kết; `Product.cost` đã chụp giữ nguyên.

#### `POST /api/product-suppliers/{id}/apply-cost`

Không có body. Gán `Product.cost = sourcePrice` của liên kết tại thời điểm gọi. Response là Product theo mục A.4.

---

### A.7 Request/Response JSON — Finance

#### `POST /api/products/{id}/costs`, `POST /api/products/{id}/revenues`

**Request**
```json
{
  "amount": 50000,
  "description": "Quảng cáo Facebook tuần 1",
  "date": "2026-10-11"
}
```

| TRƯỜNG | QUY TẮC |
|---|---|
| `amount` | Bắt buộc, > 0, tối đa 13 chữ số phần nguyên và 2 chữ số lẻ |
| `description` | Bắt buộc, tối đa 255 ký tự |
| `date` | Bắt buộc, dạng `yyyy-MM-dd`, không được ở tương lai |

**Response (#27, #28, #30, #31)**
```json
{
  "id": 12,
  "productId": 15,
  "amount": 50000.00,
  "description": "Quảng cáo Facebook tuần 1",
  "date": "2026-10-11",
  "createdAt": "2026-10-11T21:30:00"
}
```

- #28, #31 trả mảng, sắp xếp `date` giảm dần, cùng ngày thì `id` giảm dần.
- #29, #32: 204; khoản thuộc tài khoản khác hoặc không tồn tại → 404.

#### `GET /api/products/{id}/effectiveness`

```json
{
  "productId": 15,
  "totalCost": 230000.00,
  "totalRevenue": 900000.00,
  "profit": 670000.00
}
```

- `totalCost` = tổng `amount` các khoản Cost; `totalRevenue` = tổng `amount` các khoản Revenue; chưa có khoản nào thì bằng 0.
- `profit` = `totalRevenue` − `totalCost`, có thể âm.
- `Product.cost` (giá vốn đơn vị) **không** được cộng vào `totalCost`; chi phí nhập hàng thực tế được người dùng ghi thành các khoản Cost. Nếu cộng thêm sẽ tính chi phí hai lần.
- Revenue không có số lượng bán; mỗi khoản Revenue/Cost là một số tiền đã ghi nhận. Lợi nhuận là lợi nhuận theo các khoản đã ghi nhận, đầy đủ đến đâu phụ thuộc người dùng nhập đủ chi phí đến đâu.
- Biên lợi nhuận (dùng ở Dashboard) = `profit` / `totalRevenue` × 100%, chỉ tính khi `totalRevenue` > 0.

---

### A.8 Request/Response JSON — Dashboard

Cả 3 API nhận query `from`, `to` dạng `yyyy-MM-dd` (không bắt buộc). Mặc định `to` = hôm nay, `from` = `to` − 29 ngày (30 ngày gần nhất). `from` sau `to` → 400. Chi phí và doanh thu được lọc theo `date` của từng khoản.

Công thức theo mục A.7: `profit` = `totalRevenue` − `totalCost`; `profitMargin` = `profit` / `totalRevenue` × 100, làm tròn 2 chữ số, `null` khi `totalRevenue` = 0.

#### `GET /api/dashboard/overview`

```json
{
  "from": "2026-09-16",
  "to": "2026-10-15",
  "productCount": 5,
  "totalCost": 1230000.00,
  "totalRevenue": 3400000.00,
  "profit": 2170000.00,
  "profitMargin": 63.82
}
```

`productCount` là tổng số sản phẩm hiện có của tài khoản, không phụ thuộc khoảng thời gian.

#### `GET /api/dashboard/products?sort=profit`

```json
{
  "from": "2026-09-16",
  "to": "2026-10-15",
  "items": [
    {
      "productId": 15,
      "name": "Túi đeo chéo",
      "totalCost": 230000.00,
      "totalRevenue": 900000.00,
      "profit": 670000.00,
      "profitMargin": 74.44
    }
  ]
}
```

- Gồm mọi sản phẩm của tài khoản, kể cả sản phẩm chưa có khoản nào trong khoảng thời gian (các giá trị bằng 0, `profitMargin` = `null`).
- `sort`: `profit` (mặc định, lợi nhuận giảm dần, bằng nhau thì theo tên) hoặc `name` (theo tên A–Z). Giá trị khác → 400.

#### `GET /api/dashboard/alerts`

```json
{
  "from": "2026-09-16",
  "to": "2026-10-15",
  "items": [
    {
      "productId": 18,
      "productName": "Nhẫn đầu lâu",
      "type": "LOSS",
      "message": "Sản phẩm đang lỗ: chi phí lớn hơn doanh thu",
      "totalCost": 500000.00,
      "totalRevenue": 300000.00,
      "profit": -200000.00,
      "profitMargin": -66.67
    }
  ]
}
```

| `type` | Điều kiện | Thông báo |
|---|---|---|
| `LOSS` | Có doanh thu và lợi nhuận < 0 | Sản phẩm đang lỗ |
| `NO_REVENUE` | Có chi phí nhưng doanh thu = 0 | Đã phát sinh chi phí nhưng chưa có doanh thu |
| `LOW_MARGIN` | Có doanh thu, lợi nhuận ≥ 0 và biên lợi nhuận < ngưỡng (mặc định 20%, cấu hình `app.dashboard.low-margin-threshold`) | Biên lợi nhuận thấp |

- Mỗi sản phẩm có tối đa 1 cảnh báo; sản phẩm không có khoản nào không bị cảnh báo.
- Sắp xếp theo `type` (LOSS → NO_REVENUE → LOW_MARGIN), cùng loại thì lợi nhuận tăng dần.
- Cảnh báo chỉ mang tính hỗ trợ quyết định.

---

### A.9 Request/Response JSON — Admin

**Nhà cung cấp (#53–#58, V2.6):** request/response và các trường hợp lỗi ở mục **A.5** (dùng chung SupplierRequest, SupplierSummary, SupplierDetail với phía User). Tóm tắt:

| API | KẾT QUẢ | LỖI |
|---|---|---|
| #53 `GET /api/admin/suppliers?active=&q=` | 200, mảng SupplierSummary kèm `linkedProductCount`; `q` tìm theo tên (V2.7) | 400 nếu `active` không phải `true`/`false` |
| #54 `GET /api/admin/suppliers/{id}` | 200, SupplierDetail kèm `linkedProductCount` | 404 |
| #55 `POST /api/admin/suppliers` | 201, SupplierDetail (`active: true`) | 400 `VALIDATION_ERROR`; 409 trùng tên |
| #56 `PUT /api/admin/suppliers/{id}` | 200, SupplierDetail (không đổi `active`) | 400; 400 `INVALID_STATE` đổi tên CJ; 404; 409 trùng tên |
| #57 `PATCH /api/admin/suppliers/{id}/deactivate` | 200, `active: false` (gọi lặp lại vẫn 200) | 400 `INVALID_STATE` với CJ Dropshipping; 404 |
| #58 `PATCH /api/admin/suppliers/{id}/activate` | 200, `active: true` (gọi lặp lại vẫn 200) | 404 |

User gọi bất kỳ API nào ở trên → 403 `FORBIDDEN`.

#### `GET /api/admin/users`

```json
[
  {
    "id": 1,
    "email": "khoa@example.com",
    "role": "USER",
    "status": "ACTIVE",
    "createdAt": "2026-10-07T21:30:00"
  }
]
```

- #37: gồm cả tài khoản Admin (phân biệt bằng `role`). Query `status` (tùy chọn): `ACTIVE`, `LOCKED`; giá trị khác → 400. Sắp xếp mới nhất trước (`createdAt` giảm dần, trùng thì `id` giảm dần).

#### `PATCH /api/admin/users/{id}/lock`, `PATCH /api/admin/users/{id}/unlock` (#38, #39)

Không có request body. **Response 200**: cùng cấu trúc một phần tử của #37, với `status` mới.

| TRƯỜNG HỢP | KẾT QUẢ |
|---|---|
| Khóa tài khoản đang `LOCKED`, mở khóa tài khoản đang `ACTIVE` | 200, giữ nguyên trạng thái. PATCH đặt trạng thái về một giá trị đích nên gọi lặp lại cho cùng kết quả (idempotent); khác Content, nơi mỗi hành động là một bước chuyển có điều kiện |
| Khóa tài khoản có `role = ADMIN` (kể cả Admin tự khóa mình) | 400 `INVALID_STATE` "Không thể khóa tài khoản Admin". Không dùng 403 vì người gọi có quyền, chỉ tài khoản đích không hợp lệ; nhờ vậy hệ thống không bao giờ mất hết tài khoản Admin |
| Người dùng không tồn tại | 404 "Không tìm thấy người dùng" |

- **Hiệu lực khi khóa:** có hiệu lực ngay từ request kế tiếp, kể cả khi token của người dùng còn hạn: mọi request trả 403 `ACCOUNT_LOCKED`; đăng nhập lại cũng trả 403 `ACCOUNT_LOCKED`. Backend đọc `role` và `status` từ CSDL ở mỗi request thay vì tin vào token. Mở khóa thì token còn hạn dùng lại được ngay.

#### `POST /api/admin/compliance-rules`

**Request**
```json
{
  "ruleCode": "RULE_001",
  "name": "Cam kết công dụng chữa bệnh",
  "ruleType": "KEYWORD",
  "keywords": ["chữa khỏi", "điều trị dứt điểm", "thay thế thuốc"],
  "fields": null,
  "exceptions": [],
  "severity": "ERROR",
  "message": "Nội dung có dấu hiệu quảng cáo công dụng chữa bệnh",
  "legalReference": "Luật Quảng cáo số 16/2012/QH13, Điều 8 khoản 9"
}
```

**Response 201**
```json
{
  "id": 1,
  "ruleCode": "RULE_001",
  "name": "Cam kết công dụng chữa bệnh",
  "ruleType": "KEYWORD",
  "keywords": ["chữa khỏi", "điều trị dứt điểm", "thay thế thuốc"],
  "fields": null,
  "exceptions": [],
  "severity": "ERROR",
  "message": "Nội dung có dấu hiệu quảng cáo công dụng chữa bệnh",
  "legalReference": "Luật Quảng cáo số 16/2012/QH13, Điều 8 khoản 9",
  "active": true,
  "createdAt": "2026-10-07T21:30:00",
  "updatedAt": "2026-10-07T21:30:00"
}
```

`severity` thuộc `WARNING`, `ERROR`. `ruleType` thuộc `KEYWORD`, `REGEX`. Quy tắc validation theo mục A.3 (Admin).

**Bổ sung #40–#42 (V2.4, dòng 11)**

| NỘI DUNG | QUY TẮC |
|---|---|
| Response quy tắc (#40–#42) | Cấu trúc như Response 201 ở trên, có cả `legalReference`. `exceptions` luôn là mảng (`[]` khi không có); `fields` giữ `null` khi áp dụng cả 4 trường |
| Lưu `exceptions` | Rỗng hoặc không gửi → luôn lưu `null` (áp cho #41, #42 và seeder), để hai quy tắc giống nhau không bị lưu khác nhau (`null` và `[]`) |
| `fields` | `null` hoặc không gửi = cả 4 trường; `[]` → 400 (một quy tắc không áp dụng cho trường nào là vô nghĩa) |
| #40 | Query `active` (tùy chọn): `true`, `false`; giá trị khác → 400. Sắp xếp mới nhất trước (`createdAt` giảm dần, trùng thì `id` giảm dần) |
| #41 | 201. Trùng `ruleCode` → 409 (kể cả hai request tạo cùng lúc, nhờ khóa duy nhất trong CSDL) |
| #42 | PUT thay thế toàn bộ: các trường như #41 (trừ `ruleCode`) cùng `active` **bắt buộc** (thiếu → 400). `ruleCode` tùy chọn: gửi khác mã hiện tại → 400 "ruleCode không được thay đổi"; trùng mã hiện tại thì cho qua (để Frontend gửi lại nguyên response). Không tồn tại → 404 "Không tìm thấy quy tắc" |
| Tắt quy tắc | `active = false` chỉ ảnh hưởng các lần kiểm tra sau. Lịch sử kiểm tra cũ vẫn đọc được vì `warningDetails` đã lưu `ruleCode` tại thời điểm kiểm tra |


#### `GET /api/admin/stats?from=2026-10-01&to=2026-10-31`

```json
{
  "from": "2026-10-01",
  "to": "2026-10-31",
  "users": { "total": 25, "active": 24, "locked": 1, "newInPeriod": 6 },
  "aiUsage": [
    { "feature": "PRODUCT_RESEARCH", "total": 120, "success": 115, "failed": 5, "successRate": 95.83, "avgDurationMs": 1840 },
    { "feature": "CONTENT_GENERATION", "total": 80, "success": 78, "failed": 2, "successRate": 97.50, "avgDurationMs": 12650 },
    { "feature": "COMPLIANCE_CHECK", "total": 0, "success": 0, "failed": 0, "successRate": null, "avgDurationMs": null },
    { "feature": "COMPLIANCE_SUGGEST", "total": 0, "success": 0, "failed": 0, "successRate": null, "avgDurationMs": null },
    { "feature": "CHATBOT", "total": 42, "success": 40, "failed": 2, "successRate": 95.24, "avgDurationMs": 2310 }
  ]
}
```

Không truyền `from`, `to` thì thống kê toàn bộ thời gian. `users.total`, `active`, `locked` là số hiện tại, không phụ thuộc khoảng thời gian.

**Bổ sung #43 (V2.4, dòng 12)**

| NỘI DUNG | QUY TẮC |
|---|---|
| Khoảng ngày | `from`, `to` (định dạng `yyyy-MM-dd`) đều tùy chọn và độc lập: chỉ `from` → từ `from` đến hiện tại; chỉ `to` → từ đầu đến hết ngày `to`; không truyền cả hai → toàn bộ thời gian (**không** mặc định 30 ngày như Dashboard, vì Admin cần thấy tổng quan). Tham số không truyền trả `null` trong response |
| Phạm vi lọc | `from`/`to` lọc `aiUsage` và `users.newInPeriod` (theo ngày tạo tài khoản). `users.total`, `active`, `locked` luôn là số hiện tại vì trạng thái khóa không lưu lịch sử |
| Mốc thời gian | `to` tính trọn ngày: lọc `created_at < (to + 1 ngày) 00:00`, `created_at >= from 00:00`. Ngày tính theo giờ Asia/Ho_Chi_Minh (thời điểm lưu theo giờ địa phương của Backend) |
| `users.total` | Gồm cả tài khoản Admin, khớp với danh sách #37 |
| `aiUsage` | Luôn đủ 5 chức năng theo thứ tự cố định `PRODUCT_RESEARCH`, `CONTENT_GENERATION`, `COMPLIANCE_CHECK`, `COMPLIANCE_SUGGEST` (V2.13), `CHATBOT` (V2.15); chức năng chưa có lượt gọi trả `0`. `successRate` = `success / total × 100`, làm tròn `HALF_UP` 2 chữ số; `avgDurationMs` = trung bình `duration_ms`, làm tròn về số nguyên. Chức năng 0 lượt gọi → cả hai trả `null` (không trả `0`, vì `0` bị hiểu là "thành công 0%"), cùng cách với biên lợi nhuận khi doanh thu bằng 0 |
| Lỗi | `from` sau `to` → 400 `VALIDATION_ERROR`; ngày sai định dạng → 400 |

---

### A.10 Request/Response JSON — Compliance

#### `POST /api/contents/{id}/compliance-check`

Không có request body. Backend lấy nội dung hiện tại của Content và các quy tắc đang bật, gọi `POST /compliance/check` (mục C.3) rồi lưu kết quả.

**Response 201**
```json
{
  "id": 3,
  "contentId": 10,
  "status": "ERROR",
  "warningDetails": [
    { "field": "description", "itemIndex": null, "message": "Nội dung không được chứa số điện thoại.", "ruleCode": "CONTACT-INFO-REGEX", "source": "RULE", "matched": "0912 345 678", "start": 12, "end": 24 }
  ],
  "checkedAt": "2026-10-29T22:30:00"
}
```

- `warningDetails`: giữ nguyên mảng AI Service trả về (ý nghĩa từng trường xem mục C.3); `SAFE` thì là `[]`.
- Không trả nhãn hiển thị; Frontend đổi `status` sang nhãn theo bảng Compliance ở mục A.3.
- Lỗi: Content không tồn tại hoặc không thuộc người dùng → 404; AI Service lỗi → 502/503 và không lưu ComplianceCheck.

#### `GET /api/contents/{id}/compliance-checks`

**Response 200**: mảng các đối tượng cùng cấu trúc như trên, mới nhất trước (`checkedAt` giảm dần, trùng thời điểm thì `id` giảm dần). Chưa kiểm tra lần nào → `[]`. #61 (Gợi ý sửa) không thêm phần tử vào danh sách này.

#### #61 `POST /api/contents/{contentId}/compliance-suggestions` (V2.13)

Gợi ý câu sửa cho các cảnh báo tuân thủ của một nội dung. Không có request body. Chỉ gọi khi người dùng bấm "Gợi ý sửa".

Backend xử lý:
1. Kiểm quyền sở hữu **như #25**: Content không tồn tại hoặc không thuộc người gọi → 404, không gọi AI Service. Không giới hạn theo trạng thái Content (giống #25).
2. Dựng request **y như #25**: `title`, `description`, `keywords`, `hashtags` **đã lưu** của Content và các quy tắc đang bật; gọi `POST /compliance/suggest` (C.4), thời gian chờ **60 giây**.
3. Kiểm response (bảng dưới). Gắn `severity` cho từng cảnh báo **như #25** (C.3: cảnh báo `RULE` theo `severity` của quy tắc tại thời điểm gọi, cảnh báo `LLM` = `WARNING`).
4. **Không lưu** ComplianceCheck, không đổi trạng thái Content, không ghi gì vào CSDL ngoài `ai_usage_logs`.
5. Ghi `ai_usage_logs` với chức năng `COMPLIANCE_SUGGEST`, cả khi thành công và khi lỗi, như #19 (A.3, Nhật ký dùng AI).

**Response 200**: `contentId`, `status`, `warningDetails` lấy nguyên từ AI Service (thêm `severity` như #25); mỗi cảnh báo có `suggestion` (C.4). Không có `id`, `checkedAt` vì không lưu. Rút gọn từ ví dụ 1 của C.4:
```json
{
  "contentId": 10,
  "status": "ERROR",
  "warningDetails": [
    { "field": "title", "itemIndex": null, "message": "Tiêu đề không được chứa từ khuyến mãi hoặc quảng cáo (giảm giá, bán chạy, miễn phí vận chuyển...). Hãy bỏ các từ này khỏi tiêu đề.", "ruleCode": "TITLE-PROMO-WORD-KEYWORD-ERROR", "source": "RULE", "matched": "giảm giá", "start": 9, "end": 17, "severity": "ERROR",
      "suggestion": { "text": "Nhẫn bạc thời trang", "start": 0, "end": 17 } },
    { "field": "description", "itemIndex": null, "message": "Nội dung không được chứa số điện thoại, tài khoản mạng xã hội hay đường link dẫn khách ra ngoài sàn.", "ruleCode": "CONTACT-INFO-REGEX", "source": "RULE", "matched": "https://", "start": 75, "end": 83, "severity": "ERROR",
      "suggestion": { "text": "", "start": 62, "end": 101 } },
    { "field": "keywords", "itemIndex": 1, "message": "Không được dùng từ khóa fake hay nhái, và không được rao bán hàng nhái, hàng giả, hàng mô phỏng thương hiệu. Hãy bỏ cụm này và chỉ đăng sản phẩm không mạo danh thương hiệu.", "ruleCode": "COUNTERFEIT-KEYWORD-ERROR", "source": "RULE", "matched": "fake", "start": 5, "end": 9, "severity": "ERROR",
      "suggestion": { "text": "nhẫn", "start": 0, "end": 9 } }
  ]
}
```

Không có cảnh báo: `{ "contentId": 11, "status": "SAFE", "warningDetails": [] }`.

**Response sai hợp đồng** (→ 502 `AI_SERVICE_ERROR`, ghi log `AI_INVALID_RESPONSE`, không trả câu sửa nào). Ngoài các điều kiện kiểm cấu trúc C.3 như #25, mỗi phần tử `warningDetails` sai khi:

| ĐIỀU KIỆN SAI | GHI CHÚ |
|---|---|
| Thiếu khóa `suggestion` | `null` hợp lệ; thiếu khóa thì không |
| `suggestion` không phải `null` cũng không phải object | |
| `text` không phải chuỗi | |
| `start` hoặc `end` không phải số nguyên, `start < 0`, hoặc `start > end` | |
| `end` vượt độ dài của văn bản đã gửi trong trường đó (`keywords`/`hashtags`: phần tử `itemIndex`) | Độ dài tính theo **code point** (Java: `codePointCount`, không dùng `length()`) |
| `text` rỗng khi `field = title` | |
| `text` dài hơn giới hạn: `title` 255, `description` 1000, `keywords`/`hashtags` 100 (code point) | Giới hạn của C.4. Backend không kiểm tỷ lệ "2 lần đoạn gốc", không kiểm câu sửa còn vi phạm hay chồng nhau |

**Lỗi**

| HTTP | `error` | KHI NÀO | MÃ GHI LOG |
|--:|---|---|---|
| 404 | `NOT_FOUND` | Content không tồn tại hoặc không thuộc người gọi | Không ghi (không gọi AI Service) |
| 503 | `AI_SERVICE_UNAVAILABLE` | AI Service trả 503 (`LLM_UNAVAILABLE`); quá 60 giây; không kết nối được | `AI_SERVICE_UNAVAILABLE` |
| 502 | `AI_SERVICE_ERROR` | AI Service trả 401 | `AI_UNAUTHORIZED` |
| 502 | `AI_SERVICE_ERROR` | AI Service trả 422 (quy tắc không hợp lệ: lỗi phía hệ thống, giống #25) hoặc lỗi HTTP khác | `AI_SERVICE_ERROR` |
| 502 | `AI_SERVICE_ERROR` | Response sai hợp đồng (bảng trên) | `AI_INVALID_RESPONSE` |

**Ghi chú cho Frontend**
- `start`/`end` là **code point**. JavaScript đếm chuỗi theo UTF-16 nên phải đổi trước khi thay chữ, ví dụ `const cps = Array.from(text); const next = cps.slice(0, start).join("") + suggestion.text + cps.slice(end).join("");`. Dùng thẳng `text.slice(start, end)` sẽ lệch khi có emoji hay chữ ngoài BMP.
- Áp nhiều câu sửa trong một trường (hoặc một phần tử) thì thay **từ vị trí lớn đến nhỏ** để vị trí không lệch. Nhiều cảnh báo dùng chung một câu sửa: gộp theo (`field`, `itemIndex`, `start`, `end`) để mỗi câu chỉ thay một lần.
- `keywords`/`hashtags` có `text = ""` thì xóa hẳn phần tử khỏi danh sách (không để chuỗi rỗng, vì #21 từ chối phần tử rỗng). Xóa phần tử làm `itemIndex` của các phần tử sau lệch đi, nên xử lý xóa sau cùng hoặc theo `itemIndex` giảm dần.
- Nút "Gợi ý sửa" chỉ bật khi nội dung **đã lưu** (form không có thay đổi chưa lưu), vì Backend gợi ý trên bản đã lưu; vị trí sẽ sai nếu áp lên văn bản đang sửa dở.
- "Áp dụng" chỉ sửa ô trên form. Người dùng xem, tự quyết rồi **Lưu (#21)**, sau đó chạy lại **#25** để có kết quả kiểm tra chính thức. Ghi rõ đây là gợi ý, không tự ghi đè.
- Hiển thị danh sách cảnh báo theo response của #61 (bộ luật tại thời điểm gọi), không ghép với lần kiểm tra đã lưu (#26). Cảnh báo có `suggestion = null` thì ghi "Chưa có gợi ý".
- Trong lúc chờ (có thể tới 60 giây): khóa nút và hiện tiến trình; thời gian chờ của request đặt lớn hơn 60 giây (mục E). 503 thì báo "Thử lại sau khoảng 1 phút".
- Sau khi áp dụng, #21 vẫn có thể trả 400: câu sửa của `keywords`/`hashtags` chứa dấu phẩy (AI Service không kiểm), hoặc `description` sau khi thay vượt 5000 ký tự (A.11). Báo lỗi theo `fieldErrors` để người dùng sửa tay.

---

### A.11 Request/Response JSON — AI Content

#### Content (response chung của #19–#24)
```json
{
  "id": 10,
  "productId": 15,
  "title": "Nhẫn bạc thời trang",
  "description": "Nhẫn làm từ bạc. Bộ sản phẩm gồm một chiếc nhẫn.",
  "keywords": ["nhẫn bạc", "nhẫn thời trang"],
  "hashtags": ["#nhẫnbạc", "#nhẫnthờitrang"],
  "status": "DRAFT",
  "createdAt": "2026-11-01T21:30:00",
  "updatedAt": "2026-11-01T21:30:00"
}
```

- `keywords`, `hashtags`: luôn là mảng; chưa có thì `[]`.
- Không kèm kết quả kiểm tra tuân thủ; Frontend lấy từ #26 để giữ #19–#24 tách khỏi #25–#26.

#### Quy tắc nội dung (dùng chung cho request #21 và phản hồi `/content/generate`)

| TRƯỜNG | QUY TẮC |
|---|---|
| `title` | Bắt buộc, không rỗng, tối đa 255 ký tự; bỏ khoảng trắng hai đầu |
| `description` | Bắt buộc, không rỗng, tối đa 5000 ký tự; bỏ khoảng trắng hai đầu |
| `keywords`, `hashtags` | Tùy chọn (không gửi = `[]`); tối đa 30 phần tử; mỗi phần tử sau khi bỏ khoảng trắng hai đầu không rỗng, tối đa 100 ký tự, không chứa dấu phẩy. Không bắt buộc hashtag bắt đầu bằng `#`; giữ nguyên dữ liệu đã nhập |

- Request #21 sai quy tắc → 400 `VALIDATION_ERROR`.
- Phản hồi `/content/generate` sai quy tắc → 502 `AI_SERVICE_ERROR`, không lưu Content, ghi `ai_usage_logs` với `success = false`, `error_code = AI_INVALID_RESPONSE`. Backend không tự cắt ngắn hay sửa dữ liệu AI trả về. Dùng một bộ quy tắc để nội dung AI tạo luôn sửa và lưu lại được qua #21.

#### `POST /api/products/{id}/contents` (#19)

**Request** (body không bắt buộc)
```json
{ "contentType": "generate" }
```

- `contentType`: không gửi = `generate`. Hiện chỉ có `generate`; giá trị khác → 400 `VALIDATION_ERROR`. Danh sách giá trị có thể mở rộng theo C.2 (chờ chốt ở mục F.5) mà không đổi cấu trúc request.

**Response 201**: Content (status `DRAFT`) kèm `missingInfo[]` lấy từ AI Service (không có thì `[]`); `missingInfo` không lưu và chỉ có ở #19.

- Lỗi: Product không tồn tại hoặc không thuộc người dùng → 404; AI Service lỗi → 502/503, không lưu Content.

#### `GET /api/products/{id}/contents` (#20)

**Response 200**: mảng Content, mới nhất trước (`createdAt` giảm dần, trùng thì `id` giảm dần). Product không thuộc người dùng → 404.

#### `PUT /api/contents/{id}` (#21)

**Request**
```json
{
  "title": "Nhẫn bạc thời trang",
  "description": "Nhẫn làm từ bạc 925.",
  "keywords": ["nhẫn bạc"],
  "hashtags": ["#nhẫnbạc"]
}
```

**Response 200**: Content. Trạng thái chuyển theo bảng Trạng thái Content ở mục A.3 (READY, ARCHIVED → DRAFT).

#### `POST /api/contents/{id}/ready`, `/archive`, `/restore` (#22–#24)

Không có request body. **Response 200**: Content với trạng thái mới. Chuyển trạng thái không có trong bảng ở mục A.3 → 400 `INVALID_STATE`.

### A.12 Request/Response JSON — Kho sản phẩm (Catalog, V2.5)

**Phạm vi Kho (V2.12 dòng 1, 8):** Kho gồm 132 trên 140 sản phẩm của bộ tham chiếu C.1: 49 trang sức và 83 sản phẩm của 10 ngành. 8 sản phẩm có `pid` dạng UUID không vào Kho (`ai-service/data/sources/catalog_excluded_pids.json`) nhưng vẫn dùng chấm điểm. Mỗi ngành chỉ có 6–10 sản phẩm (V2.12 dòng 4), nên điểm của sản phẩm ngoài trang sức chỉ mang tính minh họa.

**Dữ liệu** — bảng `catalog_products` (chỉ đọc):

| CỘT | KIỂU | GHI CHÚ |
|---|---|---|
| `id` | BIGINT PK | |
| `reference_id` | VARCHAR(30) UNIQUE NOT NULL | `pid` CJ dạng chuỗi (19 chữ số) |
| `name` | VARCHAR(255) NOT NULL | Tên gốc tiếng Anh (`productNameEn`), giữ nguyên để chấm điểm (F.9) |
| `description` | TEXT | `description_clean`, bản gốc tiếng Anh, giữ nguyên để chấm điểm |
| `name_vi` | VARCHAR(255) NULL | (V2.11 dòng 4) Tên tiếng Việt do AI Service dịch bằng Gemini, chỉ để hiển thị; `null` nếu chưa có |
| `description_vi` | TEXT NULL | (V2.11 dòng 4) Mô tả tiếng Việt do AI Service dịch bằng Gemini, chỉ để hiển thị, tối đa 5000 ký tự (seeder kiểm); `null` nếu chưa có |
| `category` | VARCHAR(100) NOT NULL | Một trong 15 tên (F.8, V2.12 dòng 2): 5 tên trang sức `Nhẫn`, `Bông tai`, `Dây chuyền & mặt dây`, `Vòng tay`, `Bộ trang sức`; 10 tên ngành `Đồ gia dụng nhà bếp`, `Đồ gia đình`, `Mỹ phẩm và chăm sóc da`, `Thời trang nam`, `Thời trang nữ`, `Đồ chơi trẻ em`, `Thể thao và dã ngoại`, `Điện tử nhỏ`, `Văn phòng phẩm`, `Thú cưng` (đúng chính tả trường `group` của `cj_selected_categories.json`). Duy chuyển từ đường dẫn danh mục CJ lúc xuất file seed |
| `source_cost_usd` | DECIMAL(10,2) NOT NULL | `avg_cost` |
| `suggested_price_usd` | DECIMAL(10,2) NOT NULL | `avg_suggested_price` (giá bán gợi ý của CJ) |
| `listed_num` | INT NOT NULL | `listedNum` tại thời điểm thu thập (hạn chế ở F.2) |
| `overall_score` | DECIMAL(5,2) NOT NULL | Điểm tính sẵn bằng đúng công thức C.1, đã loại chính nó khỏi tập so sánh |
| `competitiveness_score` | DECIMAL(5,2) NOT NULL | Như trên |
| `image_url` | VARCHAR(1000) NULL | (V2.5 dòng 11) Ảnh chính của sản phẩm trên CJ, chỉ nhận `https://`; `null` → ảnh minh họa |
| `created_at` | DATETIME NOT NULL | |

Seeder (`CatalogSeeder`) nạp cả file khi bảng trống, hoặc đồng bộ khi bật cờ (V2.10 dòng 7, xem dưới), và **từ chối cả file** (không nạp hay sửa dòng nào, log lỗi nêu rõ dòng và lý do) khi:
- `referenceId` rỗng, trùng, hoặc không phải chuỗi chữ số;
- `imageUrl` có giá trị nhưng không bắt đầu bằng `https://` hoặc dài quá 1000 ký tự (V2.5 dòng 11; để trống thì hợp lệ);
- `category` không thuộc 15 tên ở trên (V2.12 dòng 2; trước V2.12 là 5 tên trang sức);
- điểm ngoài 0–100; giá USD ≤ 0, hoặc giá sau quy đổi bằng 0 ₫;
- (V2.11 dòng 4) `nameVi`, `descriptionVi` được cắt khoảng trắng hai đầu trước khi kiểm; từ chối khi khóa có mặt nhưng rỗng (kể cả chuỗi chỉ có khoảng trắng), `nameVi` dài quá 255 ký tự, hoặc `descriptionVi` dài quá 5000 ký tự (khớp giới hạn `description` của Product ở A.4, để #51 không lỗi). Hai khóa đều tùy chọn: thiếu khóa hoặc `null` thì hợp lệ (cột nhận `NULL`). Không thêm giới hạn độ dài cho `description` gốc.

Không có API thêm/sửa/xóa kho. File seed là `ai-service/data/seed/catalog_products.json` do AI Service xuất (commit `13b7f20`, 49 sản phẩm, có `imageUrl`; V2.10 dòng 4: xuất lại ở commit `7ce0b97`, cùng 49 sản phẩm, chỉ đổi `overallScore`, `competitivenessScore`), Backend chép vào `src/main/resources/seed/`. V2.11 (dòng 3) không đổi file seed. **V2.12 (dòng 1, 3, 8):** AI Service xuất lại file ở commit `cbdf522` với 132 sản phẩm (thêm 83 sản phẩm của 10 ngành; mọi dòng có `nameVi`, `descriptionVi`); điểm tính sẵn của sản phẩm mới tính cùng cách (công thức C.1, loại chính nó, `cost` = `null`). Khoảng `overallScore` của Kho: 14,14..60,33; điểm 49 sản phẩm trang sức không đổi so với `7ce0b97`.

**Tên, mô tả tiếng Việt (V2.11 dòng 4):** `name`, `description` giữ bản gốc tiếng Anh để chấm điểm (điểm Kho tính sẵn dùng bản gốc); `name_vi`, `description_vi` chỉ để hiển thị và để #51 tạo sản phẩm bằng tiếng Việt. Thứ tự triển khai: Backend thêm 2 cột và đọc 2 khóa xong thì AI Service bật `CATALOG_INCLUDE_NAME_VI` và xuất lại file seed (có `nameVi`); Backend chép file, nạp bằng cờ đồng bộ (dưới). `descriptionVi` chỉ có sau khi AI Service dịch mô tả; trước đó cột `description_vi` là `NULL`.

**Thứ tự triển khai V2.12 (dòng 6):** AI Service xuất file seed 132 sản phẩm (commit `cbdf522`) (kèm `nameVi`, `descriptionVi`) → Backend nới điều kiện `category` lên 15 tên, chép file seed, đồng bộ bằng `CATALOG_SYNC_ON_STARTUP=true` (dưới) → Frontend sửa phần danh mục. Chép file trước khi nới điều kiện thì seeder từ chối cả file, Kho giữ dữ liệu cũ. Gợi ý cho Frontend: có thể gom 5 danh mục trang sức dưới một mục "Trang sức" ở bộ lọc; API không đổi.

**Đồng bộ file seed mới vào bảng đã có dữ liệu (V2.10 dòng 7)** — thay cách cũ "`DELETE FROM catalog_products;` rồi khởi động lại" (cách cũ làm đổi `id` nên đường dẫn #50, #51 cũ không còn đúng):
- Bật cờ `app.catalog.sync-on-startup=true` (biến môi trường `CATALOG_SYNC_ON_STARTUP`; mặc định `false` = bảng có dữ liệu thì bỏ qua như trước), khởi động Backend, kiểm tra log rồi tắt cờ.
- So khớp theo `referenceId`: có trong file và trong bảng → cập nhật các trường dữ liệu (`name`, `description`, `category`, `source_cost_usd`, `suggested_price_usd`, `listed_num`, `overall_score`, `competitiveness_score`, `image_url`; V2.11 thêm `name_vi`, `description_vi`: file thiếu khóa hoặc `null` thì ghi `NULL`) nếu khác; giữ `id`, `reference_id`, `created_at`. Chỉ có trong file → thêm. **Chỉ có trong bảng → giữ nguyên, không xóa** (người bán có thể đã chọn), log WARN liệt kê `referenceId`.
- **Không đụng `products` của người bán**: sản phẩm chọn từ kho (#51) đã chép dữ liệu riêng lúc chọn; chỉ điểm và hạng hiển thị ở #49, #50 đổi theo kho.
- File sai thì không đổi dòng nào và Backend vẫn khởi động (kho giữ dữ liệu cũ); mọi thao tác ghi nằm trong một transaction, lỗi CSDL thì hoàn tác toàn bộ. Chạy lại với cùng file thì không đổi dòng nào. Log tổng kết số sản phẩm thêm, cập nhật, bỏ qua và số sản phẩm đổi theo từng trường.

**Quy đổi giá:** `suggestedPrice` = `suggested_price_usd` × `app.catalog.usd-vnd-rate`, `sourceCost` = `source_cost_usd` × tỷ giá; làm tròn `HALF_UP` đến 1.000 ₫. Tỷ giá theo F.3 (26.050, Vietcombank, 22/10/2026). Response kèm `rateDate` để giao diện ghi chú.

#### #49 `GET /api/catalog`

Query (đều tùy chọn): `category` (khớp chính xác), `q` (tìm trong `name` và (V2.11) `name_vi`, không phân biệt hoa thường/dấu theo collation `utf8mb4_0900_ai_ci`), `sort` = `score` (mặc định, điểm giảm dần) | `price` (giá gợi ý tăng dần) | `name` (A–Z; V2.11 dòng 4: theo tên đang hiển thị `COALESCE(name_vi, name)`, không phân biệt hoa thường/dấu theo cùng collation). Giá trị `sort` khác → 400 `VALIDATION_ERROR`. Trùng giá trị sắp xếp thì `id` tăng dần.

**Response 200**
```json
{
  "catalogSize": 132,
  "usdVndRate": 26050,
  "rateDate": "2026-10-22",
  "items": [
    {
      "id": 3,
      "referenceId": "<pid CJ 19 chữ số, lấy từ file seed Duy xuất lại>",
      "name": "Personalized Valentine's Day Ring With Birthday Stone Inscriptions In December",
      "nameVi": "Nhẫn Valentine thiết kế riêng khắc chữ đính đá tháng 12",
      "descriptionVi": null,
      "category": "Nhẫn",
      "imageUrl": "https://oss-cf.cjdropshipping.com/product/2026/09/16/07/....jpg",
      "suggestedPrice": 2250000,
      "sourceCost": 156000,
      "listedNum": 2,
      "overallScore": 61.25,
      "competitivenessScore": 70.10,
      "catalogRank": 4,
      "adoptedProductId": null
    }
  ]
}
```
- `catalogRank` = 1 + số sản phẩm **trong toàn kho** có `overallScore` lớn hơn (bằng điểm thì cùng hạng: 1, 1, 3), tính khi đọc; không đổi theo bộ lọc. `catalogSize` = tổng số sản phẩm kho (132 từ V2.12; trước đó 49), không phải số dòng sau lọc.
- `adoptedProductId` = `id` sản phẩm **của người đang đăng nhập** có cùng `referenceId`; `null` nếu chưa chọn. Tính bằng một truy vấn gộp theo tài khoản; không lộ sản phẩm của người khác.
- `nameVi`, `descriptionVi` (V2.11 dòng 4): từ `name_vi`, `description_vi`; `null` nếu chưa có. Frontend hiện bản tiếng Việt, không có thì hiện `name`, `description` gốc tiếng Anh.

#### #50 `GET /api/catalog/{id}`

**Response 200**: các trường như một phần tử #49 (kể cả `imageUrl`, (V2.11) `nameVi`, `descriptionVi`), thêm `description`, `usdVndRate`, `rateDate`. Không tồn tại → 404.

#### #51 `POST /api/catalog/{id}/adopt`

**Request** (body tùy chọn, F.10)
```json
{ "price": 450000 }
```
- `price`: cùng quy tắc với #3 (> 0, tối đa 13 chữ số phần nguyên và 2 chữ số lẻ). Không gửi body, hoặc `price` = `null` → dùng `suggestedPrice` (giá gợi ý CJ đã quy đổi). Frontend mở hộp xác nhận, điền sẵn giá gợi ý CJ, hiện giá nguồn và biên lợi nhuận tạm tính để người dùng chỉnh trước khi lưu.

Xử lý trong **một giao dịch**:
1. Tạo Product cho người đang đăng nhập: `name`, `description`, `category` lấy từ kho; `price` như trên; `cost` = `null`; `referenceId` gắn kèm. (V2.11 dòng 5) `name` = `name_vi` nếu có, không có thì `name` gốc; `description` = `description_vi` nếu có, không có thì `description` gốc.
2. (V2.6 dòng 8) Dùng nhà cung cấp hệ thống **"CJ Dropshipping"** dùng chung (tìm theo tên; `SupplierSeeder` đã tạo khi khởi động). Mọi người bán chọn từ kho đều gắn vào **cùng một** nhà cung cấp này. Nếu thiếu (ví dụ bảng bị xóa tay khi Backend đang chạy) thì tạo lại với `link` = `https://cjdropshipping.com`, không gắn với người dùng nào. (V2.7) Thông tin tham khảo của CJ (danh mục, phương thức thanh toán, năng lực) do `SupplierSeeder` điền khi khởi động, xem A.5.
3. Tạo Product Source (sản phẩm vừa tạo – nhà cung cấp CJ) với `sourcePrice` = `sourceCost`.
4. **Không** gọi apply-cost: `cost` vẫn `null`, người dùng tự bấm "Áp dụng làm giá vốn" (#16).

Lỗi ở bất kỳ bước nào thì không lưu gì.

**Response 201**: Product (A.4), `referenceId` khác `null`, `cost` = `null`.

| TRƯỜNG HỢP | KẾT QUẢ |
|---|---|
| Sản phẩm kho không tồn tại | 404 `NOT_FOUND` |
| `price` sai quy tắc | 400 `VALIDATION_ERROR`, `fieldErrors[].field` = `price` |
| Người dùng đã có sản phẩm cùng `referenceId` | 409 `CONFLICT` "Sản phẩm này đã có trong danh sách của bạn" (kiểm tra trước, và bắt lỗi UNIQUE khi hai request cùng lúc) |
| Đã chọn rồi xóa sản phẩm đó (#7) | Chọn lại được (bản ghi cũ đã xóa) |
| Admin gọi #49–#51 | 403 `FORBIDDEN` (Admin không dùng API kinh doanh) |

Sau khi chọn, sản phẩm đi luồng bình thường; gọi #17 sẽ gửi kèm `referenceId` (C.1), nên điểm có thể khác điểm tính sẵn trong kho khi người dùng đổi giá bán hoặc chọn giá vốn. (V2.11 dòng 5) Điểm còn có thể lệch vì điểm Kho tính bằng tên, mô tả tiếng Anh gốc, còn #17 gửi tên, mô tả của sản phẩm (tiếng Việt nếu Kho có bản dịch); AI Service chỉ nối thêm từ tiếng Anh vào phía câu hỏi theo bảng dịch Việt–Anh, nên kết quả so khớp không trùng hẳn.

---

### A.13 Request/Response JSON — Chatbot (V2.15)

Trợ lý hỏi đáp cho người bán: cách dùng ứng dụng, điểm AI, lãi lỗ và hòa vốn, kiến thức dropshipping, hàng cấm, sản phẩm trong Kho, sản phẩm đang xem và số liệu kinh doanh của chính người hỏi. Câu trả lời do AI Service tạo (C.5); Backend lưu lịch sử.

#### ChatMessage (phần tử của #62, #63)

```json
{
  "id": 102,
  "role": "ASSISTANT",
  "content": "Với giá bán 300.000 đ và giá vốn 150.000 đ, mỗi đơn bạn lãi 150.000 đ (biên lợi nhuận 50,0%). Con số này chưa tính phí vận chuyển, quảng cáo và phí sàn.",
  "productId": 15,
  "inScope": true,
  "sources": ["Tài chính: lãi, lỗ, hòa vốn: Lãi một đơn hàng"],
  "suggestedProducts": [],
  "createdAt": "2026-12-16T09:30:04"
}
```

| TRƯỜNG | KIỂU | QUY TẮC |
|---|---|---|
| `id` | number | Tăng dần theo thứ tự lưu; trong một lượt hỏi, tin `USER` luôn có `id` nhỏ hơn tin `ASSISTANT` |
| `role` | string | `USER` (câu hỏi) hoặc `ASSISTANT` (câu trả lời) |
| `content` | string | `USER`: câu hỏi đã bỏ khoảng trắng hai đầu, nguyên văn (không che email, số điện thoại). `ASSISTANT`: `answer` của C.5, tối đa 5000 ký tự |
| `productId` | number \| null | Sản phẩm gửi kèm câu hỏi (cùng giá trị ở cả hai tin của một lượt); `null` nếu không gắn hoặc sản phẩm đã bị xóa (#7) |
| `inScope` | boolean \| null | `ASSISTANT`: `false` nghĩa là câu hỏi ngoài phạm vi và `content` là lời từ chối, giao diện vẫn hiển thị như câu trả lời thường. `USER`: luôn `null` |
| `sources` | string[] | `ASSISTANT`: tiêu đề các đoạn tài liệu đã dùng (có thể rỗng). `USER`: luôn `[]` |
| `suggestedProducts` | object[] | `ASSISTANT`: sản phẩm Kho được nhắc tới (có thể rỗng). `USER`: luôn `[]` |
| `createdAt` | string | `USER`: lúc Backend nhận câu hỏi; `ASSISTANT`: lúc nhận câu trả lời từ AI Service |

**Phần tử `suggestedProducts[]`**

```json
{ "referenceId": "1729371042873456640", "catalogId": 12, "name": "Nhẫn bạc đính đá zircon", "overallScore": 60.33 }
```

| TRƯỜNG | QUY TẮC |
|---|---|
| `referenceId` | `pid` CJ dạng chuỗi, lấy từ C.5 |
| `catalogId` | `id` của `catalog_products` có cùng `reference_id`, Backend tra **lúc lưu** tin trả lời; không có trong Kho → `null` (giao diện không gắn liên kết). Có giá trị thì giao diện liên kết sang trang chi tiết Kho (#50) |
| `name` | Tên AI Service trả (tên tiếng Việt nếu có) |
| `overallScore` | Điểm AI tính sẵn của sản phẩm Kho (0–100) |

#### #62 `POST /api/chat/messages`

```json
{ "message": "Sản phẩm này mỗi đơn tôi lời bao nhiêu?", "productId": 15 }
```

| TRƯỜNG | QUY TẮC |
|---|---|
| `message` | Bắt buộc, chuỗi. Bỏ khoảng trắng hai đầu rồi kiểm: 1..1000 ký tự. Rỗng hoặc dài hơn → 400 `VALIDATION_ERROR` |
| `productId` | Tùy chọn, số nguyên dương hoặc `null`. Sai kiểu → 400. Không tồn tại hoặc không thuộc người gọi → 404 `NOT_FOUND` (như A.3 "Sở hữu dữ liệu") |

**Response 200**

```json
{
  "userMessage": {
    "id": 101, "role": "USER", "content": "Sản phẩm này mỗi đơn tôi lời bao nhiêu?", "productId": 15,
    "inScope": null, "sources": [], "suggestedProducts": [], "createdAt": "2026-12-16T09:30:00"
  },
  "assistantMessage": {
    "id": 102, "role": "ASSISTANT",
    "content": "Với giá bán 300.000 đ và giá vốn 150.000 đ, mỗi đơn bạn lãi 150.000 đ (biên lợi nhuận 50,0%). Con số này chưa tính phí vận chuyển, quảng cáo và phí sàn.",
    "productId": 15, "inScope": true, "sources": ["Tài chính: lãi, lỗ, hòa vốn: Lãi một đơn hàng"],
    "suggestedProducts": [], "createdAt": "2026-12-16T09:30:04"
  }
}
```

**Thứ tự xử lý**

1. Kiểm tra dữ liệu (`message`, kiểu của `productId`) → 400.
2. Giới hạn tần suất (A.3 "Chatbot") → 429. Từ bước này lượt gọi được đếm.
3. Kiểm tra `productId` (nếu có) → 404.
4. Lấy **6 tin gần nhất** của người gọi, tức các tin có trước câu hỏi hiện tại (câu hỏi hiện tại chưa được lưu), sắp theo thời gian **tăng dần**, đổi `role` sang chữ thường (`USER` → `user`, `ASSISTANT` → `assistant`), `content` giữ nguyên văn. Lấy theo người dùng, không lọc theo sản phẩm.
5. Dựng `product` và `dashboard` (bên dưới) rồi gọi C.5, chờ tối đa 60 giây (mục B).
6. Kiểm tra response C.5 (bên dưới). Đạt thì lưu tin `USER` và tin `ASSISTANT` trong **một transaction** → 200. Lỗi ở bước 5 hoặc 6 thì **không lưu tin nào**.

**Dữ liệu gửi sang C.5**

- `product`: chỉ gửi khi có `productId`, ngược lại gửi `null`. Gồm đúng các trường hệ thống có: `productId`, `name`, `category`, `description`, `price`, `cost` (`null` khi chưa áp giá vốn, #16), `referenceId`, `overallScore` (điểm tổng của lần phân tích mới nhất #17, `null` nếu chưa phân tích; khi đó AI Service tự chấm để trả lời, không lưu). **Không gửi** `shippingFee`, `adCostPerOrder`, `otherCostPerOrder`, `platformFeePercent` vì hệ thống không có các trường này (What-if đã hoãn); AI Service coi chúng bằng 0.
- `dashboard`: luôn gửi, tính cho 30 ngày gần nhất theo mặc định của A.8 (`to` = hôm nay, `from` = `to` − 29 ngày):

```json
{
  "from": "2026-11-17",
  "to": "2026-12-16",
  "overview": { "productCount": 5, "totalCost": 1230000.00, "totalRevenue": 3400000.00, "profit": 2170000.00, "profitMargin": 63.82 },
  "products": [
    { "productId": 15, "name": "Túi đeo chéo", "totalCost": 230000.00, "totalRevenue": 900000.00, "profit": 670000.00, "profitMargin": 74.44 }
  ],
  "alerts": [
    { "productId": 18, "productName": "Nhẫn đầu lâu", "type": "LOSS", "message": "Sản phẩm đang lỗ: chi phí lớn hơn doanh thu", "totalCost": 500000.00, "totalRevenue": 300000.00, "profit": -200000.00, "profitMargin": -66.67 }
  ]
}
```

| KHÓA | NGUỒN |
|---|---|
| `from`, `to`, `overview` | #34 (`overview` gồm `productCount`, `totalCost`, `totalRevenue`, `profit`, `profitMargin`) |
| `products` | `items` của #35 với `sort=profit`, lấy **tối đa 20** phần tử đầu (lợi nhuận cao nhất) |
| `alerts` | `items` của #36 |

- **Giới hạn độ dài:** JSON gọn (không khoảng trắng) của `dashboard` tối đa **5000 ký tự**. Vượt thì bỏ dần phần tử **cuối** của `products`; hết `products` mà vẫn vượt thì bỏ dần phần tử cuối của `alerts`. `from`, `to`, `overview` luôn giữ. Lý do: AI Service giới hạn 6000 ký tự nhưng đo bằng `json.dumps` của Python (có khoảng trắng sau `:` và `,`), vượt thì trả 422 chứ không tự cắt.
- Không gửi email, `userId` hay dữ liệu tài khoản.

**Kiểm tra response C.5** (sai bất kỳ điều nào → 502 `AI_SERVICE_ERROR`, ghi log `AI_INVALID_RESPONSE`; Backend không tự sửa hay cắt)

| KHÓA | ĐIỀU KIỆN |
|---|---|
| `answer` | Chuỗi, không rỗng sau khi bỏ khoảng trắng, tối đa **5000 ký tự** |
| `inScope` | Boolean |
| `sources` | Mảng (có thể rỗng), mỗi phần tử là chuỗi không rỗng |
| `suggestedProducts` | Mảng (có thể rỗng); mỗi phần tử có `referenceId` (chuỗi không rỗng), `name` (chuỗi không rỗng), `overallScore` (số 0–100) |

#### #63 `GET /api/chat/messages?limit=50`

Trả mảng ChatMessage: **N tin mới nhất** của người gọi (N = `limit`), sắp theo `id` **tăng dần** (cũ trước) để giao diện hiển thị ngay. Chưa có tin nào → `[]`.

| THAM SỐ | QUY TẮC |
|---|---|
| `limit` | Tùy chọn, số nguyên 1..100, mặc định 50. Ngoài khoảng hoặc không phải số nguyên → 400 `VALIDATION_ERROR` |

#### #64 `DELETE /api/chat/messages`

Xóa hẳn toàn bộ tin của người gọi; luôn 204, kể cả khi không có tin nào. Không ảnh hưởng `ai_usage_logs` và giới hạn tần suất.

#### Bảng `chat_messages`

| CỘT | KIỂU | GHI CHÚ |
|---|---|---|
| `id` | BIGINT PK | Tự tăng |
| `user_id` | BIGINT NOT NULL | FK `users(id)` |
| `role` | VARCHAR(20) NOT NULL | `USER`, `ASSISTANT` |
| `content` | TEXT NOT NULL | |
| `product_id` | BIGINT NULL | FK `products(id)`; xóa sản phẩm (#7) thì đặt `NULL` (A.3 "Xóa dữ liệu") |
| `in_scope` | BOOLEAN NULL | `NULL` với tin `USER` |
| `sources` | JSON NULL | Mảng chuỗi; tin `USER` có thể để `NULL`, response vẫn trả `[]` |
| `suggested_products` | JSON NULL | Mảng `{ referenceId, catalogId, name, overallScore }`; tin `USER` có thể để `NULL`, response vẫn trả `[]` |
| `created_at` | DATETIME NOT NULL | |

Chỉ mục `(user_id, id)` cho #62 (6 tin gần nhất), #63 và #64.

#### Lỗi

| HTTP | `error` | API | KHI NÀO |
|--:|---|---|---|
| 400 | `VALIDATION_ERROR` | #62, #63 | #62: `message` thiếu, rỗng sau khi bỏ khoảng trắng hoặc dài hơn 1000 ký tự; `productId` sai kiểu. #63: `limit` ngoài 1..100 hoặc không phải số nguyên |
| 401 | `UNAUTHORIZED` | #62–#64 | Thiếu, sai hoặc hết hạn token |
| 403 | `FORBIDDEN` | #62–#64 | Admin gọi |
| 404 | `NOT_FOUND` | #62 | `productId` không tồn tại hoặc thuộc tài khoản khác |
| 429 | `TOO_MANY_ATTEMPTS` | #62 | Quá 5 câu hỏi trong 60 giây; `message` nêu số giây phải chờ |
| 502 | `AI_SERVICE_ERROR` | #62 | AI Service trả 401 (log `AI_UNAUTHORIZED`), 422 `INVALID_INPUT` hoặc lỗi HTTP khác (log `AI_SERVICE_ERROR`; 422 nghĩa là dữ liệu Backend gửi sai); response sai cấu trúc hoặc `answer` dài hơn 5000 ký tự (log `AI_INVALID_RESPONSE`) |
| 503 | `AI_SERVICE_UNAVAILABLE` | #62 | AI Service tắt, không kết nối được, quá 60 giây, hoặc trả 503 (`LLM_UNAVAILABLE`, `CHAT_UNAVAILABLE`) |

- #62 ghi `ai_usage_logs` với `feature = CHATBOT` cả khi thành công và khi lỗi 502/503, như #19 (A.3). Lỗi 400, 403, 404, 429 xảy ra trước khi gọi AI Service nên không ghi.
- Không có 422 `PRODUCT_PROHIBITED`: sản phẩm thuộc nhóm cấm chỉ được AI Service nêu trong câu trả lời.

**Ghi chú Frontend**

- Nút nổi góc phải ở **mọi trang người bán** (không có ở trang Admin, đăng nhập, đăng ký); ở trang chi tiết sản phẩm gửi kèm `productId` của sản phẩm đang xem.
- Mở khung chat thì gọi #63 (`limit` mặc định). Gửi #62 với thời gian chờ lớn hơn 60 giây, hiện "Đang trả lời" và khóa nút gửi khi chờ (E).
- Lỗi thì câu hỏi không được lưu: giữ nguyên chữ trong ô nhập để người dùng gửi lại. 429 hiện `message` của Backend; 503 báo "Thử lại sau khoảng 1 phút".
- `suggestedProducts` có `catalogId` thì gắn liên kết sang trang Kho; `catalogId = null` thì chỉ hiện tên.
- Hỏi xác nhận trước khi gọi #64.

---

## B. API Specification – Backend ↔ AI Service (Internal)

| STT | MODULE | METHOD | ENDPOINT | REQUEST | RESPONSE | MỤC ĐÍCH |
|--:|---|---|---|---|---|---|
| 1 | Product Research | POST | `/research/score` | Product (kèm category) + Source data | competitivenessScore, similarProducts[], overallScore; scoreBreakdown[], explanations[] (tùy chọn, V2.11) | Embedding, Similarity, Scoring |
| 2 | AI Content | POST | `/content/generate` | Product info (kèm category), contentType | title, description, keywords[], hashtags[], missingInfo[] (tùy chọn) | Sinh nội dung bằng LLM |
| 3 | Compliance | POST | `/compliance/check` | Nội dung + rules[] | status, warningDetails[] | Phát hiện và cảnh báo nguy cơ vi phạm |
| 4 | Compliance | POST | `/compliance/suggest` (V2.13) | Giống `/compliance/check` | Giống `/compliance/check`, mỗi cảnh báo thêm `suggestion` | Gợi ý câu sửa bằng LLM, kiểm lại bằng bộ luật (C.4) |
| 5 | Chatbot | POST | `/chat` (V2.15) | message, history[], product, dashboard | answer, inScope, sources[], suggestedProducts[] | Trả lời câu hỏi của người bán bằng LLM, dựa trên tài liệu, Kho và số liệu Backend gửi (C.5) |

Lỗi chung: AI Service trả 4xx/5xx hoặc JSON sai hợp đồng → Backend trả 502 `AI_SERVICE_ERROR`; không kết nối được hoặc quá thời gian chờ → 503 `AI_SERVICE_UNAVAILABLE` (mục A.2). Mã ghi vào `ai_usage_logs` theo mục A.3 (Nhật ký dùng AI).

**Kết nối và xác thực (V2.4)**

| MỤC | QUY ĐỊNH |
|---|---|
| Địa chỉ | Backend cấu hình `ai-service.base-url` (mặc định `http://localhost:8000`, cổng mặc định của uvicorn) |
| Header xác thực | `X-Internal-Api-Key: <khóa dùng chung>`; khóa lấy từ biến môi trường ở cả Backend và AI Service, không đưa vào git |
| Thiếu hoặc sai khóa | AI Service trả 401; Backend trả 502 `AI_SERVICE_ERROR`, ghi `error_code = AI_UNAUTHORIZED` |
| Thời gian chờ | `/content/generate`: 60 giây; `/research/score`: 15 giây; `/compliance/check`: 10 giây; (V2.13) `/compliance/suggest`: 60 giây; (V2.15) `/chat`: 60 giây. Cấu hình riêng từng endpoint ở Backend; quá thời gian → 503 |
| Khởi động AI Service | Nạp model embedding một lần khi khởi động, để request `/research/score` đầu tiên không vượt thời gian chờ. (V2.15) Chatbot nạp lỗi thì chỉ `/chat` trả 503 `CHAT_UNAVAILABLE`, các endpoint khác vẫn chạy |

---

## C. Request/Response JSON — Internal API

### C.1 Product Research — `POST /research/score`

**Request** (`cost` có thể là `null` khi sản phẩm chưa chọn nguồn; `category` có thể là `null`)
```json
{
  "productId": 15,
  "name": "Nhẫn bạc đính đá",
  "category": "Nhẫn",
  "price": 350000,
  "cost": 180000,
  "description": "Nhẫn bạc thời trang",
  "sources": [
    { "supplierId": 2, "sourcePrice": 170000 },
    { "supplierId": 5, "sourcePrice": 180000 }
  ],
  "referenceId": null
}
```
- `referenceId` (V2.5, tùy chọn): `pid` CJ khi sản phẩm được tạo từ kho (#51); `null` hoặc không gửi với sản phẩm tự nhập. Khác `null` thì AI Service loại sản phẩm tham chiếu có cùng `pid` khỏi tập so sánh (cả `similarProducts` và cách tính D, C). `referenceId` không có trong bộ tham chiếu thì bỏ qua, không báo lỗi.

**Response** (V2.11: ví dụ khi AI Service bật giải thích điểm; tắt thì không có `scoreBreakdown`, `explanations`)
```json
{
  "productId": 15,
  "competitivenessScore": 36.72,
  "similarProducts": [
    { "referenceId": "<pid CJ 19 chữ số>", "name": "Personalized Birthstone Ring", "nameVi": "Nhẫn đá sinh nhật cá nhân hóa", "similarityScore": 0.87 }
  ],
  "overallScore": 34.65,
  "scoreBreakdown": [
    { "component": "profit", "label": "lợi nhuận", "score": 0.486, "weight": 0.1, "points": 4.86, "maxPoints": 10.0, "level": "Trung bình" },
    { "component": "demand", "label": "nhu cầu thị trường", "score": 0.295, "weight": 0.45, "points": 13.27, "maxPoints": 45.0, "level": "Thấp" },
    { "component": "competition", "label": "mức cạnh tranh", "score": 0.367, "weight": 0.45, "points": 16.52, "maxPoints": 45.0, "level": "Trung bình" }
  ],
  "explanations": [
    "Điểm 34,65/100. Phần kéo điểm xuống nhiều nhất là nhu cầu thị trường (được 13,27/45 điểm).",
    "Biên lợi nhuận ở mức trung bình: lãi 48,6% trên giá bán.",
    "Các sản phẩm tương tự trên CJ được người bán đưa lên cửa hàng chậm: trung vị khoảng 2,7 lượt mỗi tháng.",
    "Có một số sản phẩm khá giống trong bộ tham chiếu CJ (độ giống trung bình 0,66 trên thang 0 đến 1).",
    "Gợi ý: có thể kiểm tra thêm nhu cầu thực tế trên các sàn trước khi nhập hàng, hoặc cân nhắc nhóm hàng được quan tâm nhiều hơn."
  ]
}
```

- `competitivenessScore`, `overallScore`: thang 0–100, tối đa 2 chữ số lẻ; ngoài khoảng → Backend trả 502. AI Service **không trả `rank`**; Backend tính theo mục A.3.
- `similarProducts[]` (V2.4, đính chính dòng 17: AI Service trả 5 phần tử, cũng là 5 sản phẩm tham chiếu dùng tính D và C; Backend chấp nhận tối đa 10): `referenceId` là chuỗi (`pid` của sản phẩm trong bộ dữ liệu tham chiếu CJ; thường 19 chữ số, nhưng (V2.12 đính chính dòng 8) 8 sản phẩm có `pid` dạng UUID 36 ký tự, không có trong Kho: Frontend không tìm thấy trong Kho thì dùng ảnh minh họa); `name` là tên tiếng Anh (`productNameEn`); `similarityScore` thang 0–1. Không tìm thấy → `[]`. Backend lưu nguyên mảng vào cột JSON.
  - `nameVi` (V2.11 dòng 6, **tùy chọn**): tên tiếng Việt của sản phẩm tham chiếu, lấy từ `product_names_vi.json` của AI Service (Gemini dịch, chỉ để hiển thị); `null` nếu chưa có. Không có trường này thì không coi là sai hợp đồng; Backend không kiểm, lưu nguyên cùng mảng. Bật cùng công tắc với `scoreBreakdown`, `explanations` hay tách riêng do AI Service quyết.
- `scoreBreakdown`, `explanations` (V2.11 dòng 1, **tùy chọn**): phần chia nhỏ điểm và câu giải thích tiếng Việt. **Luôn đi cùng nhau**: có cả hai hoặc không có cả hai. AI Service bật bằng công tắc `RESEARCH_INCLUDE_EXPLANATION`; tắt thì response đúng 4 khóa như trên.

  | TRƯỜNG | QUY TẮC |
  |---|---|
  | `scoreBreakdown` | Đúng 3 phần tử theo thứ tự `profit`, `demand`, `competition` |
  | `component` | Một trong `profit`, `demand`, `competition` |
  | `label` | Tên tiếng Việt để hiển thị ("lợi nhuận", "nhu cầu thị trường", "mức cạnh tranh") |
  | `score` | 0..1, 3 chữ số lẻ: giá trị dùng để tính điểm. Với `competition` là 1 − `C` (càng cao càng ít cạnh tranh), khớp `competitivenessScore / 100` |
  | `weight` | Trọng số trong công thức (0,1; 0,45; 0,45); ba trọng số cộng lại bằng 1 |
  | `points` | 0..`maxPoints`, 2 chữ số lẻ. **Ba `points` cộng lại bằng `overallScore`** |
  | `maxPoints` | `weight` × 100 (10, 45, 45) |
  | `level` | `Thấp` \| `Trung bình` \| `Cao` của chính đại lượng ghi ở `label` (ngưỡng 0,33 và 0,66). **Với `competition`, `Cao` là bất lợi** (nhiều hàng giống) |
  | `explanations` | 4–6 câu tiếng Việt, câu đầu là câu tóm tắt; câu gợi ý bắt đầu bằng "Gợi ý:". Ghép từ mẫu, **không gọi LLM**: cùng đầu vào luôn ra cùng câu |

  Phần giải thích chỉ để tham khảo, dựa trên bộ tham chiếu 140 sản phẩm CJ, không phải doanh số thật.
- Công thức khởi tạo (V2.3): `overallScore = (0,10·P + 0,45·D + 0,45·(1 − C)) × 100`, làm tròn 2 chữ số lẻ. Trọng số là giá trị khởi tạo, chưa kiểm chứng thực nghiệm, chốt ở tuần 12.
- `P` (biên lợi nhuận): `(price − cost) / price` của chính sản phẩm, giới hạn về [0, 1] (lỗ thì 0). `cost = null` hoặc `price ≤ 0` thì `P = 0`. **Không** chuẩn hóa theo bộ tham chiếu.
- `D` (tín hiệu mức độ phổ biến, V2.10 dòng 2): **tốc độ được niêm yết**, không phải tổng `listedNum`. Với mỗi sản phẩm tham chiếu: `d = log(1 + listedNum / số tháng tuổi)`, số tháng tuổi = (`fetchedAt` − `createrTime`) / 30,4375 ngày, tối thiểu 1 tháng (`log` là logarit tự nhiên). `D` của sản phẩm người dùng = trung bình `d` của 5 sản phẩm tham chiếu giống nhất, chuẩn hóa min-max theo khoảng cố định **0..3,596**, cắt về [0, 1]. Lý do: `listedNum` cộng dồn theo thời gian nên so trực tiếp thì hàng cũ luôn thắng hàng mới (trang sức tạo 09/2026 có 0..15, hàng tạo 2020–2025 tới 1379; theo tháng hai nhóm như nhau, trung vị 2,7 và 2,0 lượt/tháng).
- `C` (mức độ cạnh tranh): độ tương đồng trung bình với 5 sản phẩm tham chiếu gần nhất, chuẩn hóa min-max theo khoảng cố định **0,305..0,863** (V2.10 dòng 3), cắt về [0, 1].
- Hằng số chuẩn hóa (V2.10 dòng 3): khoảng 0..3,596 của `d` và 0,305..0,863 của độ tương đồng trung bình (với mỗi sản phẩm tham chiếu: trung bình độ giống với 5 sản phẩm giống nhất khác nó) là min và max của từng đại lượng trên **140 sản phẩm** của bộ tham chiếu (V2.11 dòng 3), làm tròn 3 chữ số; AI Service tính khi khởi động (in ra log), không viết cứng. Khi bộ tham chiếu thay đổi, AI Service phải tính lại và thông báo để cập nhật Contract, báo cáo và file seed Kho (A.12). V2.11 bỏ 1 sản phẩm, hai khoảng không đổi.
- `competitivenessScore = (1 − C) × 100`: càng cao thì càng ít sản phẩm tương tự trong bộ tham chiếu.
- Sản phẩm người dùng **không** được ghép vào bộ tham chiếu; chấm điểm sản phẩm này không làm thay đổi điểm của sản phẩm khác.

**Public #17, #18 trả về Frontend**
```json
{
  "productId": 15,
  "competitivenessScore": 36.72,
  "similarProducts": [
    { "referenceId": "<pid CJ 19 chữ số>", "name": "Personalized Birthstone Ring", "nameVi": "Nhẫn đá sinh nhật cá nhân hóa", "similarityScore": 0.87 }
  ],
  "overallScore": 34.65,
  "rank": 3,
  "analyzedAt": "2026-12-02T21:30:00",
  "scoreBreakdown": [
    { "component": "profit", "label": "lợi nhuận", "score": 0.486, "weight": 0.1, "points": 4.86, "maxPoints": 10.0, "level": "Trung bình" },
    { "component": "demand", "label": "nhu cầu thị trường", "score": 0.295, "weight": 0.45, "points": 13.27, "maxPoints": 45.0, "level": "Thấp" },
    { "component": "competition", "label": "mức cạnh tranh", "score": 0.367, "weight": 0.45, "points": 16.52, "maxPoints": 45.0, "level": "Trung bình" }
  ],
  "explanations": [
    "Điểm 34,65/100. Phần kéo điểm xuống nhiều nhất là nhu cầu thị trường (được 13,27/45 điểm).",
    "Biên lợi nhuận ở mức trung bình: lãi 48,6% trên giá bán.",
    "Các sản phẩm tương tự trên CJ được người bán đưa lên cửa hàng chậm: trung vị khoảng 2,7 lượt mỗi tháng.",
    "Có một số sản phẩm khá giống trong bộ tham chiếu CJ (độ giống trung bình 0,66 trên thang 0 đến 1).",
    "Gợi ý: có thể kiểm tra thêm nhu cầu thực tế trên các sàn trước khi nhập hàng, hoặc cân nhắc nhóm hàng được quan tâm nhiều hơn."
  ]
}
```
- (V2.11) `scoreBreakdown`, `explanations` luôn có mặt trong response #17, #18: là `null` (cả hai) khi kết quả chấm trước V2.11 hoặc AI Service đang tắt giải thích. Frontend ẩn phần giải thích khi `null`; khi có thì hiện thanh ngang 3 phần theo `points` và đoạn giải thích. Nên tô màu theo `points / maxPoints` thay vì theo chữ `level` (với `competition`, `level` = `Cao` là bất lợi).
- (V2.11 dòng 6) Sản phẩm tương tự: Frontend hiện `nameVi`, không có (thiếu, `null` hoặc rỗng) thì hiện `name`.

**Backend xử lý phản hồi `/research/score` và #17, #18 (V2.4, dòng 9)**

| NỘI DUNG | QUY TẮC |
|---|---|
| Sai hợp đồng → 502, log `AI_INVALID_RESPONSE`, không lưu | `productId` khác sản phẩm gửi đi; `competitivenessScore` hoặc `overallScore` thiếu, `null` hoặc ngoài 0–100; `similarProducts` là `null` hoặc quá 10 phần tử; phần tử có `referenceId` hoặc `name` rỗng, `similarityScore` thiếu hoặc ngoài 0–1, hoặc `referenceId` trùng trong cùng mảng |
| (V2.11 dòng 2) Sai hợp đồng phần giải thích → 502, log `AI_INVALID_RESPONSE`, không lưu | Chỉ có một trong hai trường `scoreBreakdown`, `explanations`; `scoreBreakdown` không đủ 3 phần tử, sai thứ tự hoặc sai `component` (phải là `profit`, `demand`, `competition`); `points` ngoài 0..`maxPoints`; tổng 3 `points` lệch `overallScore` quá 0,05; `explanations` không phải mảng chuỗi khác rỗng, hoặc ngoài 4–6 phần tử |
| (V2.11 dòng 6) `similarProducts[].nameVi` | Không kiểm (thiếu, `null`, rỗng hay sai kiểu đều không phải sai hợp đồng); lưu nguyên cùng mảng `similarProducts` |
| Làm tròn điểm | Điểm có hơn 2 chữ số lẻ (ví dụ `46.199999999999996` do sai số số thực) **không** bị coi là sai hợp đồng. Backend kiểm tra khoảng 0–100 trên giá trị gốc, rồi làm tròn `HALF_UP` về 2 chữ số khi lưu cho khớp cột `decimal(5,2)`. `similarProducts` lưu nguyên |
| `sources[]` | Lấy từ các nguồn hàng (Product Source) của sản phẩm; chưa có nguồn → `[]` |
| Lưu kết quả | Mỗi sản phẩm chỉ giữ kết quả mới nhất. Lưu bằng một câu `INSERT … ON DUPLICATE KEY UPDATE` theo khóa duy nhất `product_id`, nên hai lượt phân tích cùng lúc không lỗi trùng khóa; lượt ghi sau thắng. `analyzedAt` là thời điểm Backend lưu. Gọi AI nằm ngoài transaction; chỉ mở transaction khi lưu |
| (V2.11 dòng 2) Lưu `scoreBreakdown`, `explanations` | Bảng `product_analyses` thêm 2 cột `score_breakdown JSON NULL`, `explanations JSON NULL` (giống cách lưu `similarProducts`); lưu nguyên mảng, không tính lại gì. Response không có hai trường thì lưu `NULL`, **kể cả khi ghi đè kết quả cũ đã có hai trường**, để UPSERT luôn ghi đúng lần chấm mới nhất |
| #17 | Luôn trả **200** (kể cả lần phân tích đầu tiên) vì thao tác là UPSERT. Product không tồn tại hoặc không thuộc người dùng → 404; AI Service lỗi → 502/503, giữ nguyên kết quả cũ (nếu có). AI Service trả 422 `PRODUCT_PROHIBITED` (V2.5 dòng 12) → **xóa kết quả cũ** trong transaction riêng, trả 422 kèm `message` của AI Service |
| #18 | 200; chưa phân tích, hoặc kết quả đã bị xóa vì sản phẩm thuộc nhóm cấm → 404. `rank` tính khi đọc theo mục A.3 |
| #17, #18: `scoreBreakdown`, `explanations` (V2.11 dòng 2) | Trả nguyên giá trị đã lưu; cột `NULL` (kết quả chấm trước V2.11, hoặc AI Service tắt giải thích) → trả `null` |

**Sản phẩm thuộc nhóm cấm** (V2.5 dòng 12): trước khi chấm điểm, AI Service so `name`, `category`, `description` với cùng bộ luật ERROR `BANNED-*`/`COUNTERFEIT-*` như C.2; trúng thì trả **422** `{ "error": "PRODUCT_PROHIBITED", "message": "...", "ruleCode": "..." }` và không chấm điểm.

**Bộ dữ liệu tham chiếu (V2.10 dòng 1, V2.11 dòng 3): 140 sản phẩm CJ thật**
- 49 sản phẩm trang sức (nhóm Jewelry & Watches, `products_clean.json`, lấy dữ liệu 22/10/2026). (V2.12, đính chính dòng 8) Kho (A.12) gồm 132 trên 140 sản phẩm của bộ tham chiếu: cả 49 trang sức và 83 trong 91 sản phẩm ngành khác.
- 91 sản phẩm của 10 ngành khác (`products_cj_extra.json`, lấy dữ liệu 27/11/2026): đồ gia dụng nhà bếp, đồ gia đình, mỹ phẩm và chăm sóc da, thời trang nam, thời trang nữ, đồ chơi trẻ em, thể thao và dã ngoại, điện tử nhỏ, văn phòng phẩm, thú cưng. Mỗi ngành 5 danh mục cấp 3 của CJ (50 danh mục), mỗi danh mục tối đa 2 sản phẩm theo thứ tự mặc định của CJ (không sắp theo `listedNum`); một số danh mục CJ trả ít hơn nên mỗi ngành có 6–10 sản phẩm. (V2.12 dòng 1, 2, 8) 83 sản phẩm cũng vào Kho, `category` là tên ngành (trường `group` của `cj_selected_categories.json`); 8 sản phẩm có `pid` dạng UUID 36 ký tự không vào Kho (`catalog_excluded_pids.json`) nhưng vẫn dùng chấm điểm; điểm của các ngành này chỉ mang tính minh họa (V2.12 dòng 4). `similarProducts[]` vì vậy có thể chứa sản phẩm ngoài trang sức; cấu trúc không đổi.
- 50 sản phẩm bổ sung do nhóm tự đặt của V2.4 dòng 13 **đã bỏ**.
- Thu thập từ API của CJ Dropshipping; ghi ngày lấy dữ liệu trong báo cáo. Đã lọc bỏ `productType = SUPPLIER_PRODUCT`, sản phẩm cấm và mã trùng.
- (V2.11 dòng 3) Mã loại thủ công ghi kèm lý do trong `ai-service/data/sources/cj_excluded_pids.json`; script lấy dữ liệu bỏ qua các mã này. Ngày 30/11/2026 loại 1 dụng cụ xay thuốc lá (ngành đồ gia dụng nhà bếp, `pid` `2406150919131616300`): tên tiếng Anh lọt bộ chặn, tên tiếng Việt trúng `BANNED-TOBACCO-KEYWORD`.
- (V2.11) Tên tiếng Việt của sản phẩm tham chiếu (`product_names_vi.json`, Gemini dịch) chỉ để hiển thị (`similarProducts[].nameVi`, `catalog_products.name_vi`); embedding và chấm điểm vẫn dùng tên tiếng Anh gốc.
- Mỗi sản phẩm có `listedNum` (số nguyên ≥ 0), `createrTime` (ngày CJ tạo sản phẩm; tên trường do CJ đặt) và `fetchedAt` (thời điểm nhóm lấy dữ liệu) để tính `d`; thiếu hoặc sai thì AI Service không khởi động và nêu `pid` lỗi.
- Giá CJ tính bằng USD; AI Service quy đổi sang VND bằng tỷ giá cố định 26.050 VND/USD (nguồn: Vietcombank, ngày áp dụng 22/10/2026), cấu hình ở AI Service.
- Giá của một sản phẩm tham chiếu là trung bình giá các biến thể (không còn dạng khoảng giá).
- `listedNum` lấy từ endpoint chi tiết `/product/query`, phụ thuộc thời điểm lấy dữ liệu (đã tính vào `d` qua `fetchedAt`).

### C.2 AI Content Assistant — `POST /content/generate`

**Request**
```json
{
  "productId": 15,
  "name": "Nhẫn bạc đính đá",
  "category": "Nhẫn",
  "description": "Nhẫn bạc thời trang",
  "contentType": "generate"
}
```

**Response**
```json
{
  "title": "Nhẫn bạc thời trang",
  "description": "Nhẫn làm từ bạc. Bộ sản phẩm gồm một chiếc nhẫn.",
  "keywords": ["nhẫn bạc", "nhẫn thời trang"],
  "hashtags": ["#nhẫnbạc", "#nhẫnthờitrang"],
  "missingInfo": ["kích thước", "xuất xứ", "chính sách bảo hành"]
}
```

- `category` (tùy chọn): danh mục do người dùng nhập ở Product; có thể `null`.
- `hashtags` do AI Service tạo từ `keywords`.
- Mỗi phần tử của `keywords`, `hashtags` không được chứa dấu phẩy (Backend lưu dạng chuỗi phân cách dấu phẩy).
- `missingInfo[]` (tùy chọn): thông tin người bán cần tự bổ sung. Backend chỉ trả trong response của #19, không lưu.
- `contentType` (V2.3): `generate` (mặc định), sinh mới tiêu đề, mô tả, từ khóa từ dữ liệu sản phẩm. Giá trị khác → 400. `rewrite` chưa triển khai (mục F.5).
- **Sản phẩm thuộc nhóm cấm** (V2.5 dòng 10): trước khi gọi Gemini, AI Service so `name`, `category`, `description` với các luật ERROR có mã bắt đầu `BANNED-` hoặc `COUNTERFEIT-`; trúng thì trả **422** và không sinh nội dung:
  ```json
  { "error": "PRODUCT_PROHIBITED", "message": "Sản phẩm thuộc nhóm cấm đăng bán (ruleCode BANNED-DRUG-KEYWORD): cụm \"ma túy\" trong name.", "ruleCode": "BANNED-DRUG-KEYWORD" }
  ```
  Backend phân biệt bằng trường `error` (A.3).

### C.3 Compliance Checker — `POST /compliance/check`

**Request**
```json
{
  "contentId": 10,
  "title": "Nhẫn bạc, liên hệ zalo",
  "description": "Gọi hotline 0912 345 678 để được tư vấn.",
  "keywords": ["nhẫn bạc", "nhẫn thời trang"],
  "hashtags": ["#nhẫnbạc"],
  "rules": [
    {
      "ruleCode": "CONTACT-INFO-KEYWORD",
      "ruleType": "KEYWORD",
      "keywords": ["hotline", "zalo", "facebook"],
      "severity": "ERROR",
      "message": "Nội dung không được chứa thông tin liên hệ hay đường dẫn đưa khách ra ngoài sàn.",
      "fields": ["description"],
      "exceptions": []
    },
    {
      "ruleCode": "CONTACT-INFO-PHONE",
      "ruleType": "REGEX",
      "keywords": ["(?<!\\d)(?:\\+84|0)[\\s.\\-]?\\d(?:[\\s.\\-]?\\d){8}(?!\\d)"],
      "severity": "ERROR",
      "message": "Nội dung không được chứa số điện thoại.",
      "fields": null,
      "exceptions": []
    }
  ]
}
```

- `rules`: chỉ gồm các quy tắc đang bật; AI Service dùng để so khớp, không tự lưu quy tắc. `legalReference` không gửi sang AI Service.
- `ruleType` thuộc `KEYWORD`, `REGEX`. Với `REGEX`, mỗi phần tử `keywords[]` là một mẫu regex (≤ 200 ký tự, chỉ dùng cú pháp chung của Java và Python).
- `fields` (tùy chọn): thuộc `title`, `description`, `keywords`, `hashtags`; `null` hoặc không gửi = cả 4 trường.
- `exceptions` (tùy chọn): đoạn khớp nằm trong một cụm ngoại lệ thì bỏ qua (ví dụ luật "số 1" có ngoại lệ "size số 1").
- Khớp theo văn bản chuẩn hóa NFC và chữ thường, **không bỏ dấu**. Phạm vi MVP: Shopee, không có tham số sàn.
- AI Service phải giới hạn thời gian chạy regex (giới hạn độ dài mẫu và độ dài đầu vào, hoặc dùng thư viện có timeout).

**Response**
```json
{
  "contentId": 10,
  "status": "ERROR",
  "warningDetails": [
    { "field": "description", "itemIndex": null, "message": "Nội dung không được chứa thông tin liên hệ hay đường dẫn đưa khách ra ngoài sàn.", "ruleCode": "CONTACT-INFO-KEYWORD", "source": "RULE", "matched": "hotline", "start": 4, "end": 11 },
    { "field": "description", "itemIndex": null, "message": "Nội dung không được chứa số điện thoại.", "ruleCode": "CONTACT-INFO-PHONE", "source": "RULE", "matched": "0912 345 678", "start": 12, "end": 24 }
  ]
}
```

- `status` thuộc `SAFE`, `WARNING`, `ERROR`; `status` tổng = mức cao nhất trong các cảnh báo (có ERROR → `ERROR`; chỉ WARNING → `WARNING`; không có → `SAFE`, `warningDetails` = `[]`). Nhãn hiển thị theo mục A.3.
- `field` thuộc `title`, `description`, `keywords`, `hashtags`. `itemIndex`: chỉ số phần tử trong `keywords[]`/`hashtags[]` (0-based); `null` với `title`, `description`.
- `source`: `RULE` (kèm `ruleCode`) hoặc `LLM` (`ruleCode` = `null`).
- `severity` (V2.4, dòng 14; AI Service **không** gửi): Backend gắn cho cảnh báo `RULE` theo `severity` của quy tắc có `ruleCode` đó **tại thời điểm kiểm tra** (#25), lưu luôn trong `warningDetails`; không tra lại khi đọc lịch sử, nên Admin sửa mức độ quy tắc sau đó không làm đổi lịch sử. Cảnh báo `LLM`: Backend gắn `severity` = `WARNING` (LLM không quyết định mức độ; cảnh báo LLM không bao giờ làm `status` thành `ERROR`). `status` tổng giữ nguyên do AI Service trả.
- `matched`, `start`, `end` (tùy chọn): vị trí tính trên **văn bản gốc Backend gửi** (với `keywords`/`hashtags` là phần tử thứ `itemIndex`), 0-based, `end` không bao gồm, đơn vị là ký tự Unicode (code point). `source = LLM` (V2.4, dòng 15): LLM trả câu trích nguyên văn; **AI Service** tìm câu đó trong văn bản gốc rồi tự tính `start`/`end` và điền `matched` (LLM không tự đếm vị trí). Không tìm thấy nguyên văn thì bỏ cảnh báo đó. Ba trường cùng có giá trị hoặc cùng `null`; khi phần LLM chưa triển khai, cả ba là `null`.
- Quy tắc không hợp lệ (regex không biên dịch được, quá giới hạn): AI Service trả `422` kèm `ruleCode` lỗi; Backend coi là 502 `AI_SERVICE_ERROR`, không lưu ComplianceCheck. Backend đã kiểm tra khi lưu quy tắc nên trường hợp này không xảy ra trong vận hành bình thường; không bỏ qua quy tắc lỗi vì có thể dẫn tới kết quả `SAFE` sai.
- Không trả field `legal` (true/false); kết quả chỉ mang tính hỗ trợ/cảnh báo, không phải kết luận pháp lý.

### C.4 Gợi ý sửa Compliance — `POST /compliance/suggest` (V2.13)

AI Service kiểm tra nội dung **giống hệt** `/compliance/check` (cùng code, cùng bộ luật trong request), quy mỗi cảnh báo về một mục cần sửa, gửi mọi mục cho Gemini trong một lần gọi, rồi **kiểm lại từng câu sửa bằng chính bộ luật trong request**. Câu sửa còn vi phạm, rỗng ở `title`, dài bất thường, mất dấu tiếng Việt (`title`, `description`), hashtag không bắt đầu bằng `#` hoặc có khoảng trắng, hoặc trùng một phần tử khác trong danh sách thì bị loại và gửi lại thêm một vòng (tối đa 2 vòng). Backend chỉ gọi endpoint này khi người dùng bấm "Gợi ý sửa" (#61); `/compliance/check` không gọi Gemini và không đổi.

**Request**: giống hệt C.3 (`contentId`, `title`, `description`, `keywords`, `hashtags`, `rules`), cùng quy tắc. Không gửi danh sách cảnh báo: AI Service tự tính lại nên vị trí luôn khớp văn bản đang gửi. Vì vậy `warningDetails` tính theo bộ luật **tại thời điểm gọi** và có thể khác lần kiểm tra đã lưu (#26) nếu Admin đã đổi luật.

**Response 200**: giống C.3 (`contentId`, `status`, `warningDetails`, cùng ý nghĩa và cùng quy tắc). **Mọi phần tử `warningDetails` có thêm khóa `suggestion`** (khóa luôn có mặt): một đối tượng khi sửa được, `null` khi không sửa được.

```json
"suggestion": { "text": "Nhắn tin qua Shopee Chat để được hỗ trợ đặt hàng!", "start": 24, "end": 61 }
```

| TRƯỜNG | Ý NGHĨA |
|---|---|
| `text` | Đoạn thay thế. Chuỗi rỗng `""` nghĩa là **nên xóa** đoạn đó; không bao giờ rỗng ở `title` |
| `start`, `end` | Đoạn cần thay trong **văn bản gốc của trường đó** (với `keywords`/`hashtags` là phần tử thứ `itemIndex`). 0-based, `end` không bao gồm, đơn vị code point: cùng quy ước với `start`/`end` của cảnh báo (C.3) |

**Thay đoạn nào** (khác với đoạn khớp `matched`):

| TRƯỜNG | ĐOẠN ĐƯỢC THAY (`start`..`end`) |
|---|---|
| `title` | Cả tiêu đề |
| `description` | Riêng câu chứa đoạn vi phạm (đã bỏ khoảng trắng hai đầu câu). Câu kết thúc ở `.`, `!`, `?` đứng trước khoảng trắng hoặc cuối văn bản, hoặc ở xuống dòng. Dấu chấm giữa link (`shop.vn`) hay số (`0912.345.678`) không tính là hết câu |
| `keywords`, `hashtags` | Cả phần tử. `text = ""` nghĩa là nên xóa phần tử này |

Không thay đúng đoạn khớp vì bỏ riêng "0912 345 678" sẽ để lại câu cụt ("Gọi hotline để đặt hàng!"); không viết lại cả trường để giữ nguyên các câu không lỗi.

**Độ dài tối đa của `text`** (code point; `COMPLIANCE_SUGGESTION_MAX_CHARS` trong `ai-service/src/config.py`):

| `title` | `description` (một câu) | `keywords`, `hashtags` (một phần tử) |
|---|---|---|
| 255 | 1000 | 100 |

- Ngoài ra AI Service tự loại câu sửa dài hơn 2 lần đoạn gốc (đoạn gốc ngắn hơn 40 ký tự thì tính như 40). Câu sửa vượt giới hạn bị loại, không bị cắt. Backend chỉ kiểm giới hạn của bảng trên (#61).
- **Nhiều cảnh báo cùng một câu dùng chung một `suggestion`** (cùng `text`, `start`, `end`). Các đoạn cần thay trong cùng một trường (hoặc phần tử) không chồng nhau: AI Service đã gộp các câu chồng nhau.
- `suggestion = null` khi sau 2 vòng câu sửa vẫn không đạt, hoặc Gemini bỏ sót mục đó. Khóa vẫn có mặt (giống quy ước "cùng `null`" của `matched`/`start`/`end` ở C.3).
- Không có cảnh báo nào: trả như C.3 (`status = SAFE`, `warningDetails = []`), **không gọi Gemini**.

**Ví dụ 1 — có cảnh báo và có câu sửa.** Câu sửa là nguyên văn Gemini trả trong lượt đo ngày 05/12/2026 (`gemini-3.5-flash-lite`); vị trí do code AI Service tính; số điện thoại và link là giả.

Request:
```json
{
  "contentId": 10,
  "title": "Nhẫn bạc giảm giá",
  "description": "Nhẫn bạc 925 sáng bóng. Gọi hotline 0912 345 678 để đặt hàng! Xem thêm tại https://shop.vn/nhan ngay.\nHàng có sẵn.",
  "keywords": ["nhẫn bạc", "hàng fake"],
  "hashtags": ["#nhanbac"],
  "rules": [
    { "ruleCode": "CONTACT-INFO-KEYWORD", "ruleType": "KEYWORD", "keywords": ["hotline", "zalo"], "severity": "ERROR", "message": "Nội dung không được chứa số điện thoại, tài khoản mạng xã hội hay đường link dẫn khách ra ngoài sàn.", "fields": ["description"], "exceptions": [] },
    { "ruleCode": "CONTACT-INFO-REGEX", "ruleType": "REGEX", "keywords": ["https?://", "(?<!\\d)(?:\\+84|0)[\\s.\\-]?\\d(?:[\\s.\\-]?\\d){8}(?!\\d)"], "severity": "ERROR", "message": "Nội dung không được chứa số điện thoại, tài khoản mạng xã hội hay đường link dẫn khách ra ngoài sàn.", "fields": ["description"], "exceptions": [] },
    { "ruleCode": "TITLE-PROMO-WORD-KEYWORD-ERROR", "ruleType": "KEYWORD", "keywords": ["giảm giá", "bán chạy"], "severity": "ERROR", "message": "Tiêu đề không được chứa từ khuyến mãi hoặc quảng cáo (giảm giá, bán chạy, miễn phí vận chuyển...). Hãy bỏ các từ này khỏi tiêu đề.", "fields": ["title"], "exceptions": [] },
    { "ruleCode": "COUNTERFEIT-KEYWORD-ERROR", "ruleType": "KEYWORD", "keywords": ["fake", "hàng giả"], "severity": "ERROR", "message": "Không được dùng từ khóa fake hay nhái, và không được rao bán hàng nhái, hàng giả, hàng mô phỏng thương hiệu. Hãy bỏ cụm này và chỉ đăng sản phẩm không mạo danh thương hiệu.", "fields": ["title", "description", "keywords", "hashtags"], "exceptions": [] }
  ]
}
```

Response 200:
```json
{
  "contentId": 10,
  "status": "ERROR",
  "warningDetails": [
    { "field": "title", "itemIndex": null, "message": "Tiêu đề không được chứa từ khuyến mãi hoặc quảng cáo (giảm giá, bán chạy, miễn phí vận chuyển...). Hãy bỏ các từ này khỏi tiêu đề.", "ruleCode": "TITLE-PROMO-WORD-KEYWORD-ERROR", "source": "RULE", "matched": "giảm giá", "start": 9, "end": 17,
      "suggestion": { "text": "Nhẫn bạc thời trang", "start": 0, "end": 17 } },
    { "field": "description", "itemIndex": null, "message": "Nội dung không được chứa số điện thoại, tài khoản mạng xã hội hay đường link dẫn khách ra ngoài sàn.", "ruleCode": "CONTACT-INFO-KEYWORD", "source": "RULE", "matched": "hotline", "start": 28, "end": 35,
      "suggestion": { "text": "Nhắn tin qua Shopee Chat để được hỗ trợ đặt hàng!", "start": 24, "end": 61 } },
    { "field": "description", "itemIndex": null, "message": "Nội dung không được chứa số điện thoại, tài khoản mạng xã hội hay đường link dẫn khách ra ngoài sàn.", "ruleCode": "CONTACT-INFO-REGEX", "source": "RULE", "matched": "0912 345 678", "start": 36, "end": 48,
      "suggestion": { "text": "Nhắn tin qua Shopee Chat để được hỗ trợ đặt hàng!", "start": 24, "end": 61 } },
    { "field": "description", "itemIndex": null, "message": "Nội dung không được chứa số điện thoại, tài khoản mạng xã hội hay đường link dẫn khách ra ngoài sàn.", "ruleCode": "CONTACT-INFO-REGEX", "source": "RULE", "matched": "https://", "start": 75, "end": 83,
      "suggestion": { "text": "", "start": 62, "end": 101 } },
    { "field": "keywords", "itemIndex": 1, "message": "Không được dùng từ khóa fake hay nhái, và không được rao bán hàng nhái, hàng giả, hàng mô phỏng thương hiệu. Hãy bỏ cụm này và chỉ đăng sản phẩm không mạo danh thương hiệu.", "ruleCode": "COUNTERFEIT-KEYWORD-ERROR", "source": "RULE", "matched": "fake", "start": 5, "end": 9,
      "suggestion": { "text": "nhẫn", "start": 0, "end": 9 } }
  ]
}
```

- Cảnh báo 2 và 3 cùng câu "Gọi hotline 0912 345 678 để đặt hàng!" (vị trí 24..61) nên dùng chung một câu sửa.
- Cảnh báo 4 có `text = ""`: nên xóa câu "Xem thêm tại https://shop.vn/nhan ngay." (vị trí 62..101).
- Áp cả 4 câu sửa thì mô tả thành "Nhẫn bạc 925 sáng bóng. Nhắn tin qua Shopee Chat để được hỗ trợ đặt hàng! \nHàng có sẵn." và kiểm tra lại cho kết quả `SAFE`.

Cảnh báo không sửa được vẫn có khóa `suggestion` với giá trị `null` (chỉ minh họa định dạng; vị trí lấy từ mẫu `mo-ta-dai` trong `ai-service/data/eval/compliance_suggest_cases.json`):
```json
{ "field": "description", "itemIndex": null, "message": "Nội dung có dấu hiệu quảng cáo công dụng chữa bệnh hoặc thay thế thuốc. Hãy bỏ cụm này và chỉ mô tả đặc điểm có thật của sản phẩm.", "ruleCode": "HEALTH-CLAIM-KEYWORD", "source": "RULE", "matched": "chữa khỏi", "start": 91, "end": 100, "suggestion": null }
```

**Ví dụ 2 — không có cảnh báo.** Request như trên nhưng nội dung không vi phạm (ví dụ `"title": "Nhẫn bạc 925"`, `"description": "Nhẫn bạc sáng bóng."`). Response 200, không gọi Gemini nên trả ngay:
```json
{ "contentId": 11, "status": "SAFE", "warningDetails": [] }
```

**Lỗi** (khuôn lỗi của AI Service: `{ "error", "message", "ruleCode" }`):

| HTTP | `error` | KHI NÀO |
|--:|---|---|
| 401 | `UNAUTHORIZED` | Thiếu hoặc sai `X-Internal-Api-Key` |
| 422 | `INVALID_INPUT` | Request hoặc quy tắc không hợp lệ: **giống hệt `/compliance/check`**, kèm `ruleCode` của quy tắc lỗi |
| 503 | `LLM_UNAVAILABLE` | Gemini lỗi (hết hạn mức 429, quá tải 503, quá thời gian, thiếu khóa, trả sai cấu trúc) **và chưa có câu sửa nào** |

- Gemini lỗi thì trả 503, không trả 502 (cùng mã với `/content/generate`, vì thử lại sau là có ích). **Không có `retryAfter`**: Gemini không cho biết thời gian chờ ổn định; hạn mức gói miễn phí tính theo phút (15 yêu cầu/phút, dùng chung với Content).
- **Sửa được một phần thì trả 200**: ví dụ vòng 1 sửa được 3/4 mục, vòng 2 Gemini lỗi thì ba mục có `suggestion`, mục còn lại `null`. Chỉ trả 503 khi lần gọi cuối lỗi và chưa có câu sửa nào.
- Gemini trả đủ nhưng không câu nào đạt sau 2 vòng: trả 200, mọi `suggestion = null`; không phải lỗi hệ thống.
- AI Service không có công tắc cho endpoint này. Máy chạy thiếu khóa Gemini thì `/compliance/suggest` trả 503, `/compliance/check` vẫn chạy bình thường.

**Thời gian:** mọi lần gọi Gemini của một lượt nằm trong ngân sách **50 giây** phía AI Service (`COMPLIANCE_FIX_BUDGET_SECONDS`), gồm cả chuyển model dự phòng và vòng gửi lại; mỗi lần gọi tối đa 20 giây, còn dưới 8 giây thì không bắt đầu lần gọi mới; phần kiểm tra bằng luật mất dưới 1 giây. **Backend chờ 60 giây** (mục B), giống `/content/generate`, dư khoảng 9 giây cho mạng. Đo ngày 05/12/2026 (3 nội dung mẫu × 2 lần mỗi model): model chính `gemini-4-hydrogen` trung vị 10,3 giây, chậm nhất 29,2 giây; model dự phòng `gemini-3.5-flash-lite` trung vị 3,4 giây, chậm nhất 7,4 giây. (V2.15, AI Service `28e43a6`) `GEMINI_FALLBACK_MODEL` ghi được nhiều model ngăn bằng dấu phẩy, thử lần lượt khi model trước lỗi (429, 503, 504, không có model); cấu hình demo (`.env.example`, AI Service `4328762`) có model chính `gemini-3.5-flash-lite` và chuỗi dự phòng **3 model** theo thứ tự `gemini-3.1-flash-lite` → `gemini-4-helium` → `gemini-4-hydrogen`. Mọi lần chuyển model vẫn nằm trong ngân sách 50 giây; request, response không đổi.

**Hạn chế:** kiểm lại chỉ dựa trên bộ luật gửi kèm, nên câu sửa qua được bộ luật vẫn có thể còn ý nhẹ hơn (đo thật: "giúp chữa khỏi mất ngủ" được sửa thành "hỗ trợ giấc ngủ"); đây chỉ là gợi ý, không phải kết luận pháp lý. Gemini có thể bỏ bớt thông tin khi sửa tiêu đề ("Nhẫn bạc tốt nhất giảm giá" thành "Nhẫn bạc"). Câu sửa xóa một câu có thể để lại khoảng trắng thừa. AI Service không kiểm dấu phẩy trong câu sửa của `keywords`/`hashtags`, trong khi #21 từ chối phần tử có dấu phẩy (A.11).

### C.5 Chatbot — `POST /chat` (V2.15)

AI Service gửi **toàn bộ** các đoạn tài liệu (`data/chat/*.md`, mỗi mục `## ` là một đoạn) cho Gemini, không lọc theo câu hỏi. Chỉ sản phẩm Kho được chọn theo câu hỏi: tối đa **3** sản phẩm có tên gần nhất theo độ giống embedding (tên và danh mục, độ giống từ 0,5; câu hỏi được ghép với câu hỏi trước đó của người dùng để hiểu câu hỏi nối tiếp), cộng **5** sản phẩm điểm cao nhất của danh mục được nhắc trong câu hỏi (không nhắc danh mục nào thì lấy trong toàn Kho). AI Service tự tính số liệu (lãi một đơn, giá hòa vốn, điểm AI), rồi gọi Gemini **một lần** để diễn giải. AI Service **không lưu hội thoại**: Backend gửi lại các tin gần nhất trong `history`. Backend gọi từ #62 (A.13).

**Request**

```json
{
  "message": "Sản phẩm này mỗi đơn tôi lời bao nhiêu?",
  "history": [
    { "role": "user", "content": "Nhẫn bạc có dễ bán không?" },
    { "role": "assistant", "content": "Nhẫn bạc là ngành có nhiều người bán ..." }
  ],
  "product": {
    "productId": 15, "name": "Nhẫn bạc đính đá", "category": "Nhẫn", "description": "Nhẫn bạc 925 đính đá zircon",
    "price": 300000.00, "cost": 150000.00, "referenceId": null, "overallScore": 31.10
  },
  "dashboard": { "from": "2026-11-17", "to": "2026-12-16", "overview": { "productCount": 5, "totalCost": 1230000.00, "totalRevenue": 3400000.00, "profit": 2170000.00, "profitMargin": 63.82 }, "products": [], "alerts": [] }
}
```

| TRƯỜNG | QUY TẮC (theo code `c49a45b`) |
|---|---|
| `message` | Bắt buộc, chuỗi không rỗng sau khi bỏ khoảng trắng, tối đa **1000 ký tự** (đếm trước khi bỏ khoảng trắng). Sai → 422 |
| `history` | Tùy chọn, mảng `{ "role": "user" \| "assistant", "content": chuỗi }`, **`role` viết thường**, sai → 422. Backend gửi 6 tin gần nhất trước câu hỏi hiện tại, cũ trước. AI Service chỉ giữ **6 phần tử cuối** (6 tin, không phải 6 cặp) và cắt mỗi `content` còn tối đa 1000 ký tự, không báo lỗi |
| `product` | Tùy chọn, đối tượng hoặc `null` (kiểu khác → 422). Mọi trường con tùy chọn. Backend gửi `productId`, `name`, `category`, `description`, `price`, `cost`, `referenceId`, `overallScore` (A.13). Thiếu `price` hoặc `cost` thì câu trả lời nói chưa tính được lãi; thiếu `overallScore` thì AI Service tự chấm như C.1 (không lưu). `shippingFee`, `adCostPerOrder`, `otherCostPerOrder`, `platformFeePercent` không gửi thì coi là 0 |
| `dashboard` | Tùy chọn, đối tượng hoặc `null` (kiểu khác → 422), dạng tự do. Độ dài đo bằng `json.dumps(..., ensure_ascii=False)` của Python, tối đa **6000 ký tự**; vượt → 422, không tự cắt (Backend tự giới hạn 5000 ký tự JSON gọn, A.13) |

**Response 200**

```json
{
  "answer": "Với giá bán 300.000 đ và giá vốn 150.000 đ, mỗi đơn bạn lãi 150.000 đ (biên lợi nhuận 50,0%). Con số này chưa tính phí vận chuyển, quảng cáo và phí sàn.",
  "inScope": true,
  "sources": ["Tài chính: lãi, lỗ, hòa vốn: Lãi một đơn hàng"],
  "suggestedProducts": [{ "referenceId": "1729371042873456640", "name": "Nhẫn bạc đính đá zircon", "overallScore": 60.33 }]
}
```

| KHÓA | Ý NGHĨA |
|---|---|
| `answer` | Câu trả lời tiếng Việt; khi `inScope = false` là lời từ chối |
| `inScope` | `false` nếu câu hỏi ngoài việc bán hàng hay cách dùng ứng dụng, hoặc nhờ bán hàng cấm, hàng giả, lách kiểm duyệt |
| `sources` | Tiêu đề các đoạn tài liệu đã dùng. AI Service chỉ trả đoạn thực sự đã gửi cho Gemini, không tin mã do model tự đặt |
| `suggestedProducts` | Sản phẩm Kho được nhắc tới, chỉ gồm sản phẩm đã có trong dữ liệu gửi Gemini: `referenceId` (`pid` CJ, chuỗi), `name` (tên tiếng Việt nếu có), `overallScore` (điểm Kho tính sẵn) |

Backend kiểm tra response theo A.13; sai → 502, log `AI_INVALID_RESPONSE`.

**Lỗi** (khuôn lỗi của AI Service: `{ "error", "message", "ruleCode" }`, `ruleCode` luôn `null`):

| HTTP | `error` | KHI NÀO |
|--:|---|---|
| 401 | `UNAUTHORIZED` | Thiếu hoặc sai `X-Internal-Api-Key` |
| 422 | `INVALID_INPUT` | Request sai theo bảng trên; cả body không đọc được hoặc không phải JSON (AI Service không trả 400) |
| 503 | `LLM_UNAVAILABLE` | Gemini lỗi (hết hạn mức, quá tải, quá thời gian, thiếu khóa) hoặc trả JSON sai cấu trúc yêu cầu |
| 503 | `CHAT_UNAVAILABLE` | Chatbot không nạp được lúc khởi động (thiếu tài liệu, dữ liệu hỏng); các endpoint khác vẫn chạy |

- Không có 422 `PRODUCT_PROHIBITED`: sản phẩm thuộc nhóm cấm chỉ được nêu trong dữ liệu gửi Gemini để câu trả lời nói rõ.
- Backend ánh xạ theo A.3 (Nhật ký dùng AI): 401, 422 → 502 `AI_SERVICE_ERROR`; 503 → 503 `AI_SERVICE_UNAVAILABLE`.

**Thời gian:** mọi lần gọi Gemini của một câu hỏi nằm trong ngân sách **40 giây** phía AI Service (`CHAT_BUDGET_SECONDS`), gồm cả chuyển lần lượt sang các model dự phòng (cấu hình demo: chuỗi 3 model, xem C.4); mỗi lần gọi tối đa 20 giây, còn dưới 8 giây thì không bắt đầu lần gọi mới. Tìm tài liệu và tự chấm điểm sản phẩm chạy trước, ngoài ngân sách này. **Backend chờ 60 giây** (mục B). Số đo ngày 11/12/2026 (44 câu): trung vị 1,6 giây, lâu nhất 8,9 giây.

**Đo lại ngày 17/12/2026** (AI Service `28e43a6`, đo với chuỗi dự phòng 2 model `gemini-3.1-flash-lite`, `gemini-4-hydrogen`, trước khi thêm `gemini-4-helium`; `data/eval/results/chat_eval.json`, lượt 11/12 giữ ở `chat_eval_2026-12-11.json`), cùng 44 câu do AI soạn: 42/44 câu trả lời được, 2 câu lỗi dịch vụ (mọi model Gemini đều lỗi); từ chối đúng 6/6 câu ngoài phạm vi; đúng đoạn tài liệu 28/28; 0 câu trả lời có số không nằm trong dữ liệu gửi đi (lúc đo ghi 1 câu; ngày 20/12/2026 bộ đo chuẩn hóa cách viết số, 56,60 = 56,6, rồi chấm lại trên câu trả lời đã lưu, không gọi lại Gemini, commit `6a10034`); trung vị 1,7 giây, lâu nhất 23,7 giây. Riêng 12 câu độc lập (không dùng để sửa thiết kế): 11/12 trả lời được, từ chối đúng 2/2, đúng đoạn tài liệu 9/9.

**Dữ liệu cá nhân:** trước khi gửi Gemini, AI Service thay email bằng `[email]` và số điện thoại Việt Nam bằng `[số điện thoại]` trong `message` và `history` (`CHAT_REDACT_PATTERNS`). `product`, `dashboard` không được che, nên Backend không gửi dữ liệu tài khoản (A.3 "Dữ liệu gửi ra ngoài").

**Hạn mức:** dùng chung hạn mức Gemini (gói miễn phí 15 yêu cầu/phút) với `/content/generate` và `/compliance/suggest`; vì vậy #62 giới hạn 5 câu/phút mỗi người dùng (A.3 "Chatbot").

**Hạn chế:** không có phí vận chuyển, quảng cáo, phí sàn nên "lãi một đơn" = giá bán − giá vốn; câu trả lời phải nói rõ **chưa tính chi phí khác**. Giá bán người dùng nêu trong câu hỏi ("250k", "1tr2", "giảm 50k") được `chat_prices.py` nhận ra và code tính sẵn lãi lỗ, Gemini chỉ diễn giải; câu trả lời nêu các chi phí chưa tính (commit `28e43a6`). Dạng phần trăm như "giảm 10%" **chưa** được tính sẵn. Danh mục CJ có chỗ gắn nhầm nên gợi ý theo ngành có thể lạc; điểm Kho chưa tính lợi nhuận. Tài liệu cách dùng (`data/chat/su_dung_app.md`) đã cập nhật theo giao diện V2.15 (gồm trang Kiểm tra tuân thủ đổi ngày 13/12 và nút chatbot; commit `28e43a6`); giao diện đổi thì phải sửa tài liệu này.

---

## D. Mapping API — Use Case

Giữ nguyên ID Use Case từ UC01–UC29; Use Case mới đánh số từ UC30. UC20 (Cập nhật chi phí) và UC24 (Cập nhật doanh thu) bị loại bỏ ở V2.1 vì khoản tài chính chỉ thêm/xóa. UC15 đổi tên thành "Quản lý trạng thái nội dung".

| NHÓM API | API (STT V2.1) | USE CASE |
|---|---|---|
| Account | #1–#2, #44–#47 (V2.4; #48 bỏ ở V2.8) | UC01–UC02; #44–#47 là chức năng bổ sung (quên mật khẩu, đăng nhập Google) chưa có Use Case riêng, cần bổ sung vào mục D của báo cáo |
| Account – Thông tin cá nhân (V2.9) | #59–#60 | UC38 "Quản lý thông tin cá nhân" (đề xuất, tác nhân User, V2.14 bỏ Admin; cần bổ sung vào báo cáo) |
| Product | #3–#7 | UC03–UC06 |
| Supplier / Product Source | #9, #12–#15, #52 (V2.6; #8, #10, #11 đã bỏ) | UC07–UC10 (V2.6: UC07–UC08 phía người bán chỉ còn xem/chọn nhà cung cấp; cần sửa đặc tả UC trong báo cáo) |
| Chọn giá vốn | #16 | UC30 |
| Product Research | #17–#18 | UC11–UC12 |
| AI Content | #19–#24 | UC13–UC15 |
| Compliance | #25–#26, #61 (V2.13) | UC16–UC17; #61 (Gợi ý sửa) là chức năng bổ sung chưa có Use Case riêng, cần bổ sung vào mục D của báo cáo |
| Finance | #27–#33 | UC18–UC26 (trừ UC20, UC24 – loại bỏ) |
| Dashboard | #34–#36 | UC27–UC29 |
| Admin | #37–#43 | UC31–UC34 |
| Admin – Nhà cung cấp (V2.6) | #53–#58 | UC37 "Quản lý nhà cung cấp" (đề xuất, cần bổ sung vào báo cáo) |
| Catalog (V2.5) | #49–#50 / #51 | UC35 Duyệt kho sản phẩm / UC36 Chọn sản phẩm để bán |
| Chatbot (V2.15) | #62–#64 | UC39 "Hỏi đáp với trợ lý AI" (đề xuất, tác nhân User; cần bổ sung vào báo cáo) |

---

## E. Quy ước chung

- Định dạng dữ liệu: JSON, naming convention: camelCase.
- Thời gian: `LocalDateTime` dạng ISO-8601 `yyyy-MM-ddTHH:mm:ss`; ngày (`date` của Cost, Revenue) dạng `yyyy-MM-dd`.
- Tiền tệ: VND, số thập phân tối đa 2 chữ số lẻ.
- Auth = User/Admin: gửi `Authorization: Bearer <accessToken>`; User chỉ thao tác trên dữ liệu của chính mình; Admin chỉ dùng `/api/admin/**` (V2.14: không còn ngoại lệ #59, #60).
- Path Parameter (`{id}`, `{productId}`) → `@PathVariable`; Request Body → `@RequestBody`.
- Tạo mới thành công trả 201; xóa thành công trả 204; lỗi theo mục A.2.
- Luồng giao tiếp: Frontend → Backend → AI Service → External LLM API (khi cần). AI Service không lưu dữ liệu; (V2.15) lịch sử chatbot do Backend lưu.
- Thời gian chờ ở Frontend (V2.4): request sinh nội dung (#19) đặt thời gian chờ lớn hơn 60 giây và hiển thị trạng thái "Đang tạo nội dung"; (V2.13) Gợi ý sửa (#61) cũng đặt lớn hơn 60 giây và hiển thị tiến trình; (V2.15) câu hỏi chatbot (#62) đặt lớn hơn 60 giây và hiển thị "Đang trả lời"; các API khác dùng mặc định.
- (V2.15) Chatbot: nút nổi góc phải ở mọi trang người bán; ở trang chi tiết sản phẩm gửi kèm `productId` (A.13).
- Tổng (V2.16): 61 Public API (48 người dùng/công khai + 13 Admin) + 5 Internal API = 66 endpoint; số thứ tự #8, #10, #11, #48 đã bỏ, không dùng lại.

---

## F. Vấn đề còn mở

| # | VẤN ĐỀ | CẦN AI CHỐT |
|--:|---|---|
| 1 | ~~Định nghĩa `P`, `D`, `C` và cách chuẩn hóa cho sản phẩm đơn lẻ~~ | **Đã chốt V2.3** (C.1) |
| 2 | ~~Quy tắc thay thế `listedNum` cho sản phẩm người dùng~~: V2.3 dùng trung bình `listedNum` của 5 sản phẩm tham chiếu giống nhất; **V2.10** đổi thành trung bình `log(1 + listedNum / số tháng tuổi)` để hàng cũ không luôn thắng hàng mới (C.1). Hạn chế còn lại: `listedNum` không ổn định theo endpoint (khác nhau ở 41/49 sản phẩm giữa `/product/query` và `/product/list`); hai lô dữ liệu lấy vào hai ngày khác nhau (22/10 và 27/11/2026); ghi vào phần hạn chế của báo cáo | **Đã chốt V2.3, sửa V2.10** (C.1) |
| 3 | ~~Tỷ giá USD/VND cố định~~ | **Đã chốt V2.3**: 26.050 VND/USD, Vietcombank, 22/10/2026 |
| 4 | Ý nghĩa `listingCount`, `sourceFrom` (0, 1, 18, 19) trong dữ liệu CJ: chưa xác minh, chưa dùng trong tính điểm | Duy |
| 5 | `contentType = rewrite`: người dùng nhập yêu cầu, AI viết lại và trả bản đề xuất; Backend chỉ ghi đè khi người dùng xác nhận (qua #21). Cần chốt endpoint công khai (đề xuất `POST /api/contents/{id}/rewrite`, sẽ làm thay đổi tổng số API) và các trường `currentContent`, `instruction` của request nội bộ | Duy, Khoa |
| 6 | Cập nhật Use Case Diagram và Chương 3 theo tác nhân Admin | Nhóm |
| 7 | Bổ sung nguồn dữ liệu trong nước / tác nhân Nhà cung cấp. **V2.6 đã làm phần quản lý:** theo góp ý GVHD, nhà cung cấp do Admin quản lý, hồ sơ doanh nghiệp đầy đủ. Còn mở: nhà cung cấp có tài khoản riêng (tác nhân thứ 3), nguồn dữ liệu sản phẩm trong nước cho kho | Nhóm |
| 8 | ~~(V2.5) Tên danh mục trong kho~~ | **Đã chốt V2.5**: 5 tên tiếng Việt (Nhẫn, Bông tai, Dây chuyền & mặt dây, Vòng tay, Bộ trang sức); Duy chuyển lúc xuất seed và thống nhất dấu phân cách ở nguồn; seeder từ chối tên khác. **Sửa V2.12** (dòng 2): 15 tên = 5 tên trang sức và 10 tên ngành (Đồ gia dụng nhà bếp, Đồ gia đình, Mỹ phẩm và chăm sóc da, Thời trang nam, Thời trang nữ, Đồ chơi trẻ em, Thể thao và dã ngoại, Điện tử nhỏ, Văn phòng phẩm, Thú cưng), đúng chính tả trường `group` của `cj_selected_categories.json`; seeder từ chối tên ngoài 15 tên. Gom 5 tên trang sức thành "Trang sức" là việc hiển thị của Frontend |
| 9 | ~~(V2.5) Ngôn ngữ tên, mô tả kho~~ | **Đã chốt V2.5**: giữ tiếng Anh gốc CJ, giao diện ghi "tên gốc từ CJ"; người dùng sửa qua #6 sau khi chọn. **Sửa V2.11** (dòng 4, 5): `name`, `description` vẫn là bản gốc tiếng Anh (dùng chấm điểm); thêm `name_vi`, `description_vi` do AI Service dịch. Giao diện ưu tiên bản tiếng Việt, không có thì dùng bản gốc; #51 tạo sản phẩm bằng bản tiếng Việt nếu có |
| 10 | ~~(V2.5) Giá gợi ý CJ cao bất thường~~ (ví dụ 86,38 USD so với giá nguồn 5,99 USD) | **Đã chốt V2.5**: #51 nhận `price` tùy chọn; Frontend bắt người dùng xác nhận giá bán (điền sẵn giá gợi ý CJ, hiện giá nguồn và biên tạm tính) |
| 11 | ~~(V2.12 dòng 5) `productCategories` của nhà cung cấp "CJ Dropshipping" trong CSDL đã có dữ liệu vẫn là 5 tên trang sức sau khi Kho lên 15 danh mục, vì `SupplierSeeder` chỉ ghi vào trường đang trống~~. Các cách đã xét: (a) Admin sửa tay qua #56; (b) SQL làm rỗng `product_categories` rồi khởi động lại; (c) `SupplierSeeder` bổ sung khi đồng bộ Kho | **Đã chốt V2.12: cách (c)** (A.5): chỉ chạy khi `app.catalog.sync-on-startup=true`, ngay sau khi `CatalogSeeder` đồng bộ xong (cùng lần khởi động); thêm vào `productCategories` của CJ các `category` DISTINCT của Kho mà danh sách hiện tại chưa có (so khớp không phân biệt hoa thường và dấu), giữ nguyên thứ tự cũ, tên mới thêm vào cuối theo thứ tự tên A–Z; không xóa, không sửa tên Admin đã nhập; nếu vượt giới hạn 20 phần tử thì thêm tới đủ 20 và log WARN các tên không thêm được; log INFO các tên đã thêm; chạy lại với cùng dữ liệu thì không đổi gì. Cờ tắt thì giữ hành vi V2.7 (chỉ ghi khi trường đang trống) |
