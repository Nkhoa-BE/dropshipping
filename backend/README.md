# Backend – AI Dropship Assistant

REST API của hệ thống, viết bằng Java 17 và Spring Boot 4.1. Backend chịu trách nhiệm:

- Xác thực, phân quyền và tách dữ liệu giữa các tài khoản.
- Nghiệp vụ sản phẩm, nguồn hàng, nội dung, tuân thủ và tài chính.
- Lưu trữ trên MySQL. Đây là thành phần duy nhất truy cập cơ sở dữ liệu.
- Gọi AI Service, kiểm tra phản hồi trước khi lưu và ghi thống kê sử dụng.

Xem tổng quan hệ thống ở [README gốc](../README.md).

## Mục lục

- [Công nghệ](#công-nghệ)
- [Kiến trúc](#kiến-trúc)
- [Cấu trúc package](#cấu-trúc-package)
- [Module nghiệp vụ](#module-nghiệp-vụ)
- [Cơ sở dữ liệu](#cơ-sở-dữ-liệu)
- [Xác thực và bảo mật](#xác-thực-và-bảo-mật)
- [Tích hợp AI Service](#tích-hợp-ai-service)
- [Logic nghiệp vụ nổi bật](#logic-nghiệp-vụ-nổi-bật)
- [Tài liệu API](#tài-liệu-api)
- [Cấu hình môi trường](#cấu-hình-môi-trường)
- [Chạy Backend](#chạy-backend)
- [Kiểm thử](#kiểm-thử)

## Công nghệ

| Công nghệ | Vai trò |
|---|---|
| Java 17, Spring Boot 4.1.1 | Nền tảng ứng dụng |
| Spring Web MVC | REST API |
| Spring Security, OAuth2 Resource Server | Xác thực JWT, phân quyền theo vai trò |
| Spring Data JPA, Hibernate | Truy cập dữ liệu |
| MySQL 8, Connector/J | Cơ sở dữ liệu |
| Jakarta Bean Validation | Kiểm tra dữ liệu đầu vào |
| Spring RestClient | Gọi AI Service |
| Spring Mail | Gửi email đặt lại mật khẩu (tùy chọn) |
| Lombok | Giảm mã lặp |
| JUnit 5, Mockito, WireMock 3.13 | Kiểm thử |
| Maven Wrapper | Build, không cần cài Maven |

## Kiến trúc

Backend là một ứng dụng Spring Boot tổ chức theo kiến trúc phân lớp.

```mermaid
flowchart TB
    Client["Frontend"] -->|"HTTP, JSON"| Sec["Security Filter Chain<br/>CORS, JWT, vai trò"]
    Sec --> Ctrl["Controller<br/>DTO, Validation"]
    Ctrl --> Svc["Service<br/>nghiệp vụ, transaction, quyền sở hữu"]
    Svc --> Repo["Repository<br/>Spring Data JPA"]
    Repo --> DB[("MySQL")]
    Svc --> Gw["AiGateway<br/>kiểm tra phản hồi, ghi log"]
    Gw --> Cli["AiServiceClient<br/>RestClient, timeout"]
    Cli -->|"REST nội bộ"| AI["AI Service"]
    Sec -. "401, 403" .-> Err["ErrorResponse"]
    Ctrl -. "Exception" .-> Handler["GlobalExceptionHandler"]
    Handler -.-> Err
```

- Controller nhận và trả DTO; entity không đi ra ngoài API.
- Mọi lỗi có chung một định dạng `ErrorResponse`, gồm mã lỗi, thông báo và lỗi theo trường nếu có.
- Các thao tác gọi AI không mở transaction trong lúc chờ, để không giữ kết nối CSDL tới 60 giây.

## Cấu trúc package

```text
com.dropshipassistant.backend
├── config/       Cấu hình Security, Web MVC và nạp dữ liệu khởi tạo
├── security/     JWT, gia hạn token, giới hạn đăng nhập, trả lỗi 401 và 403
├── controller/   REST controller, chia theo module
├── dto/          Request, response; thư mục con ai/ là hợp đồng với AI Service
├── service/      Nghiệp vụ
├── client/       HTTP client gọi AI Service
├── repository/   Spring Data JPA repository
├── entity/       Entity JPA; enums/ chứa trạng thái và vai trò
├── exception/    BusinessException, ErrorCode, GlobalExceptionHandler
└── util/         Hàm dùng chung
```

## Module nghiệp vụ

| Module | Lớp chính | Trách nhiệm |
|---|---|---|
| Xác thực | `AuthService`, `PasswordResetService`, `GoogleAuthService` | Đăng ký, đăng nhập, đặt lại mật khẩu, đăng nhập Google |
| Thông tin cá nhân | `ProfileService` | Họ tên, số điện thoại, tên cửa hàng |
| Kho sản phẩm | `CatalogService`, `CatalogPricing` | Sản phẩm tham khảo, quy đổi giá, chọn vào danh sách |
| Sản phẩm | `ProductService`, `ProductImageService`, `ProductSummaryService` | CRUD, ảnh, dữ liệu tóm tắt cho danh sách |
| Nhà cung cấp | `SupplierService`, `AdminSupplierService` | Danh bạ dùng chung, quản trị danh bạ |
| Nguồn hàng | `ProductSupplierService` | Gắn nguồn, giá nguồn, áp dụng giá vốn |
| Phân tích | `ResearchService` | Gửi chấm điểm, lưu kết quả, tính thứ hạng |
| Nội dung | `ContentService` | Sinh, sửa và chuyển trạng thái nội dung |
| Tuân thủ | `ComplianceService`, `ComplianceSuggestionService` | Kiểm tra, lịch sử, gợi ý sửa |
| Tài chính | `FinanceService` | Chi phí, doanh thu, hiệu quả từng sản phẩm |
| Dashboard | `DashboardService` | Tổng hợp theo khoảng ngày, cảnh báo |
| Trợ lý AI | `ChatService`, `ChatRateLimiter` | Hội thoại, dữ liệu ngữ cảnh, giới hạn tần suất |
| Quản trị | `AdminUserService`, `AdminComplianceRuleService`, `AdminStatsService` | Tài khoản, quy tắc tuân thủ, thống kê AI |

## Cơ sở dữ liệu

```mermaid
erDiagram
    users ||--o{ products : "sở hữu"
    products ||--o{ product_suppliers : "có nguồn"
    suppliers ||--o{ product_suppliers : "cung cấp"
    products ||--o| product_analyses : "kết quả mới nhất"
    products ||--o| product_images : "ảnh tự thêm"
    products ||--o{ contents : "có"
    contents ||--o{ compliance_checks : "được kiểm tra"
    products ||--o{ costs : "chi phí"
    products ||--o{ revenues : "doanh thu"
    users ||--o{ chat_messages : "gửi, nhận"
    products |o--o{ chat_messages : "được hỏi về"
    users ||--o{ ai_usage_logs : "sử dụng AI"
    users ||--o{ password_reset_tokens : "yêu cầu"
```

Ngoài sơ đồ còn có `catalog_products` (Kho sản phẩm) và `compliance_rules` (bộ quy tắc). Hai bảng này không có khóa ngoại; sản phẩm chọn từ Kho được nhận biết qua `products.reference_id`.

- **Schema:** Hibernate tạo và cập nhật bảng theo entity (`ddl-auto=update`). Dự án chưa dùng công cụ migration như Flyway.
- **Dữ liệu khởi tạo:** khi bảng còn trống, Backend nạp Kho và quy tắc từ `src/main/resources/seed/`, tạo nhà cung cấp CJ Dropshipping và tài khoản quản trị viên.
- **Script SQL:** `scripts/` chứa script chuyển đổi cho CSDL phiên bản cũ và dữ liệu nhà cung cấp mẫu. CSDL tạo mới không cần chạy script chuyển đổi.

## Xác thực và bảo mật

```mermaid
sequenceDiagram
    participant F as Frontend
    participant B as Backend
    participant D as MySQL
    F->>B: POST /api/auth/login
    B->>D: Tìm tài khoản, so mật khẩu BCrypt
    B-->>F: JWT HS256, hạn 30 phút
    F->>B: Yêu cầu kèm Authorization Bearer
    B->>B: Kiểm tra chữ ký và thời hạn
    B->>D: Đọc trạng thái và vai trò hiện tại
    B-->>F: Dữ liệu, kèm X-New-Token nếu token đã quá 15 phút
```

- **Phiên đăng nhập:** stateless. Token chỉ chứa ID người dùng; vai trò và trạng thái được đọc lại từ CSDL ở mỗi yêu cầu, nên khóa tài khoản có hiệu lực ngay.
- **Phân quyền:** `/api/admin/**` chỉ dành cho `ADMIN`, các API kinh doanh chỉ dành cho `USER`. API xác thực và ảnh sản phẩm là công khai; đường dẫn ngoài danh sách bị từ chối.
- **Quyền sở hữu:** service truy vấn theo cả ID bản ghi và ID người dùng. Bản ghi của người khác trả 404 như không tồn tại.
- **Mật khẩu:** băm bằng BCrypt. Sai 5 lần trong 15 phút với cùng một email thì tạm chặn (429). Email không tồn tại nhận cùng thông báo và cùng cách đếm.
- **Đặt lại mật khẩu:** token ngẫu nhiên có hạn 15 phút, CSDL chỉ lưu SHA-256 của token.
- **CORS:** chỉ nhận origin khai báo trong `app.cors.allowed-origins`.

| Mã | Ý nghĩa |
|---|---|
| 400 | Dữ liệu không hợp lệ, trạng thái không cho phép |
| 401, 403 | Chưa đăng nhập hoặc phiên hết hạn; sai vai trò hoặc tài khoản bị khóa |
| 404, 409 | Không tìm thấy; xung đột dữ liệu |
| 422 | Sản phẩm thuộc nhóm cấm |
| 429 | Thử quá số lần cho phép |
| 502, 503 | AI Service trả lỗi; AI Service không phản hồi |

## Tích hợp AI Service

Service nghiệp vụ dựng request, `AiGateway` điều phối lượt gọi, `AiServiceClient` lo phần HTTP. Mọi yêu cầu kèm header `X-Internal-Api-Key`.

| Endpoint nội bộ | Dữ liệu gửi | Kết quả | Chờ tối đa |
|---|---|---|---|
| `/research/score` | Thông tin, giá bán, giá vốn, nguồn hàng | Điểm, giải thích, sản phẩm tương tự | 15 giây |
| `/content/generate` | Tên, danh mục, mô tả | Tiêu đề, mô tả, từ khóa, hashtag | 60 giây |
| `/compliance/check` | Nội dung và quy tắc đang bật | Trạng thái, cảnh báo kèm vị trí | 10 giây |
| `/compliance/suggest` | Như trên | Cảnh báo kèm câu sửa | 60 giây |
| `/chat` | Câu hỏi, 6 tin gần nhất, sản phẩm đang xem, số liệu 30 ngày | Câu trả lời, nguồn, sản phẩm gợi ý | 60 giây |

- **Phân chia trách nhiệm:** AI Service tính toán và gọi mô hình. Backend quyết định gửi dữ liệu gì, kiểm tra phản hồi và lưu kết quả.
- **Kiểm tra phản hồi:** sai cấu trúc hoặc vượt giới hạn thì trả 502 và không lưu.
- **Khi lỗi:** kết quả cũ được giữ nguyên. Ngoại lệ là sản phẩm thuộc nhóm cấm: Backend trả 422 và xóa kết quả phân tích cũ.
- **Thống kê:** mỗi lượt gọi ghi chức năng, kết quả, mã lỗi và thời gian vào `ai_usage_logs`, không ghi nội dung.

Thuật toán và bộ quy tắc được mô tả trong [README AI Service](../ai-service/README.md).

## Logic nghiệp vụ nổi bật

**Giá nguồn, giá vốn và chi phí** là ba khái niệm riêng:

| Khái niệm | Nơi lưu | Ý nghĩa |
|---|---|---|
| Giá nguồn | `product_suppliers.source_price` | Giá của một nhà cung cấp cho sản phẩm |
| Giá vốn | `products.cost` | Giá nguồn được chụp lại khi người bán bấm áp dụng, dùng để tham khảo và chấm điểm |
| Chi phí | `costs.amount` | Khoản tiền thực tế người bán ghi nhận |

Sửa giá nguồn không tự đổi giá vốn, và giá vốn không tự cộng vào chi phí.

**Tài chính**

```text
Lợi nhuận          = Tổng doanh thu − Tổng chi phí
Biên lợi nhuận (%) = Lợi nhuận / Tổng doanh thu × 100
```

Không có doanh thu thì biên lợi nhuận là `null`. Dashboard lọc theo ngày giao dịch, mặc định 30 ngày, và cảnh báo sản phẩm có chi phí nhưng chưa có doanh thu, đang lỗ hoặc có biên dưới 20%.

**Phân tích sản phẩm.** Mỗi sản phẩm chỉ giữ kết quả mới nhất (UPSERT). Đổi giá không tự chấm lại: Frontend báo kết quả đã cũ và người bán chủ động phân tích lại. Thứ hạng không lưu mà tính khi đọc, trong phạm vi sản phẩm đã phân tích của từng tài khoản.

**Trạng thái nội dung**

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Sinh nội dung
    DRAFT --> READY: Đánh dấu sẵn sàng
    DRAFT --> ARCHIVED: Lưu trữ
    READY --> ARCHIVED: Lưu trữ
    READY --> DRAFT: Sửa
    ARCHIVED --> DRAFT: Khôi phục hoặc sửa
```

`READY` là xác nhận của người bán, không phải kết quả phê duyệt; Backend không bắt buộc nội dung phải qua kiểm tra tuân thủ.

**Tuân thủ.** Backend gửi nội dung đã lưu cùng các quy tắc đang bật, nên thay đổi của quản trị viên có hiệu lực ở lần kiểm tra kế tiếp. Mỗi lần kiểm tra được lưu lịch sử. Gợi ý sửa không được lưu và không tự đổi nội dung: người bán áp dụng, lưu rồi kiểm tra lại.

**Chọn sản phẩm từ Kho.** Tạo sản phẩm và gắn nguồn CJ trong cùng một transaction. Ràng buộc duy nhất `(user_id, reference_id)` ngăn chọn trùng khi có yêu cầu đồng thời.

**Xóa sản phẩm.** Bị từ chối (409) nếu đã có chi phí, doanh thu hoặc nội dung.

**Cố vấn tài chính** được tính ở Frontend. Backend cung cấp số liệu tài chính theo kỳ và điểm phân tích.

## Tài liệu API

[API Contract](../docs/api-contract.md) là đặc tả đầy đủ về request, response và mã lỗi. Dự án không dùng Swagger/OpenAPI. Một số endpoint tiêu biểu:

| HTTP Method | Endpoint | Chức năng | Quyền truy cập |
|---|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Đăng ký, đăng nhập | Công khai |
| GET | `/api/auth/features` | Các tính năng tùy chọn đang bật | Công khai |
| GET, PUT | `/api/account/profile` | Thông tin cá nhân | Người bán |
| GET | `/api/catalog`, `/api/catalog/{id}` | Kho sản phẩm | Người bán |
| POST | `/api/catalog/{id}/adopt` | Chọn sản phẩm từ Kho | Người bán |
| GET, POST | `/api/products` | Danh sách, thêm sản phẩm | Người bán |
| GET, PUT, DELETE | `/api/products/{id}` | Xem, sửa, xóa sản phẩm | Người bán |
| GET, POST | `/api/products/{productId}/suppliers` | Nguồn hàng của sản phẩm | Người bán |
| POST | `/api/product-suppliers/{id}/apply-cost` | Áp dụng giá vốn | Người bán |
| POST | `/api/products/{id}/analyze` | Phân tích sản phẩm | Người bán |
| GET, POST | `/api/products/{productId}/contents` | Danh sách, sinh nội dung | Người bán |
| POST | `/api/contents/{id}/compliance-check` | Kiểm tra tuân thủ | Người bán |
| POST | `/api/contents/{id}/compliance-suggestions` | Gợi ý sửa | Người bán |
| GET, POST | `/api/products/{productId}/costs`, `/revenues` | Chi phí, doanh thu | Người bán |
| GET | `/api/dashboard/overview`, `/products`, `/alerts` | Số liệu Dashboard | Người bán |
| GET, POST, DELETE | `/api/chat/messages` | Trợ lý AI | Người bán |
| GET | `/api/admin/users`, `/api/admin/stats` | Tài khoản, thống kê AI | Quản trị viên |
| GET, POST | `/api/admin/suppliers`, `/api/admin/compliance-rules` | Nhà cung cấp, quy tắc | Quản trị viên |

## Cấu hình môi trường

Cấu hình nằm trong `src/main/resources/application.properties`. [`.env.example`](.env.example) chỉ là danh sách biến; Spring Boot không tự đọc file `.env`.

| Biến môi trường | Bắt buộc | Mục đích | Giá trị mẫu an toàn |
|---|:---:|---|---|
| `DB_USERNAME`, `DB_PASSWORD` | Có | Tài khoản MySQL | `dropship_user`, `thay_mat_khau` |
| `SPRING_DATASOURCE_URL` | Không | Địa chỉ CSDL khác mặc định | `jdbc:mysql://localhost:3306/dropship_assistant` |
| `JWT_SECRET` | Có | Khóa ký JWT, Base64 của ít nhất 32 byte | Tự sinh bằng lệnh bên dưới |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Có | Tài khoản quản trị viên tạo ở lần chạy đầu. Mật khẩu 8–64 ký tự, có chữ và số | `admin@example.com`, `thay_mat_khau_1` |
| `AI_SERVICE_API_KEY` | Có | Khóa nội bộ, phải trùng với AI Service | Tự sinh |
| `AI_SERVICE_BASE_URL` | Không | Địa chỉ AI Service | `http://localhost:8000` |
| `APP_CORS_ALLOWED_ORIGINS` | Không | Origin được phép, ngăn bằng dấu phẩy | `http://localhost:3000` |
| `APP_FRONTEND_URL` | Không | Địa chỉ Frontend trong email | `http://localhost:3000` |
| `PORT` | Không | Cổng Backend | `8080` |
| `SHOW_SQL` | Không | In câu SQL ra log | `false` |
| `FEATURE_PASSWORD_RESET` | Không | Bật đặt lại mật khẩu; cần biến Mail | `false` |
| `MAIL_USERNAME`, `MAIL_PASSWORD` | Khi bật đặt lại mật khẩu | Tài khoản Gmail SMTP | `user@example.com`, `mat_khau_ung_dung` |
| `FEATURE_GOOGLE_LOGIN` | Không | Bật đăng nhập Google | `false` |
| `GOOGLE_CLIENT_ID` | Khi bật Google | OAuth client ID | `ten-client.apps.googleusercontent.com` |
| `CATALOG_SYNC_ON_STARTUP`, `COMPLIANCE_SYNC_ON_STARTUP` | Không | Nạp lại dữ liệu khởi tạo vào CSDL cũ; bật một lần rồi tắt | `false` |

Đồng bộ quy tắc sẽ ghi đè nội dung quản trị viên đã sửa ở các quy tắc có sẵn.

```powershell
python -c "import secrets,base64;print(base64.b64encode(secrets.token_bytes(48)).decode())"
```

## Chạy Backend

Cần JDK 17 trở lên và MySQL 8. AI Service chỉ cần khi dùng chức năng AI.

1. Tạo CSDL trống:

   ```sql
   CREATE DATABASE dropship_assistant CHARACTER SET utf8mb4;
   ```

2. Khai báo các biến bắt buộc trong cửa sổ PowerShell, theo mẫu ở [README gốc](../README.md#4-backend).

3. Chạy từ thư mục `backend/`:

   ```powershell
   .\mvnw.cmd spring-boot:run
   ```

4. Kiểm tra, mong đợi mã 200 và JSON:

   ```powershell
   Invoke-RestMethod http://localhost:8080/api/auth/features
   ```

**IntelliJ IDEA:** mở `backend/pom.xml` như một project, chọn JDK 17 trở lên, thêm các biến vào *Run Configuration → Environment variables*, rồi chạy `BackendApplication`.

**Build file JAR:**

```powershell
.\mvnw.cmd -DskipTests package
java -jar target/backend-0.0.1-SNAPSHOT.jar
```

## Kiểm thử

| Loại | Phạm vi | Điều kiện |
|---|---|---|
| Unit test | Service, bộ giới hạn tần suất, nạp dữ liệu (JUnit, Mockito) | Không cần dịch vụ ngoài |
| Web test | Controller, phân quyền, định dạng lỗi | Không cần dịch vụ ngoài |
| Client test | `AiServiceClient` với WireMock | Không cần AI Service |
| Integration test | `BackendApplicationTests`, các lớp `*MySqlTest` | MySQL và đủ biến môi trường bắt buộc |
| API test | [Postman collection](postman/README.md) | Backend, MySQL và AI Service đang chạy |

Chạy các test không cần CSDL:

```powershell
.\mvnw.cmd test "-Dtest=!BackendApplicationTests,!*MySqlTest"
```

Chạy toàn bộ, với CSDL riêng cho kiểm thử:

```powershell
$env:SPRING_DATASOURCE_URL = "jdbc:mysql://localhost:3306/dropship_test"
.\mvnw.cmd test
```

> [!WARNING]
> Tạo trước CSDL `dropship_test` và kiểm tra `SPRING_DATASOURCE_URL` trước khi chạy toàn bộ test. Integration test khởi động ứng dụng thật nên có thể cập nhật schema, ghi và xóa dữ liệu. Postman collection cũng tạo tài khoản và sản phẩm. Không dùng CSDL đang có dữ liệu cần giữ.
