# API Contract V2.0 - AI Dropship Assistant

Hợp đồng API chính thức giữa Frontend (React), Backend (Spring Boot) và AI Service (Python/FastAPI). Mọi thay đổi endpoint hoặc cấu trúc dữ liệu phải cập nhật tài liệu này trước khi triển khai.

**Tổng: 36 Public API + 3 Internal API = 39 endpoint.**

---

## Thay đổi so với V1.0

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

*Quy ước: cột REQUEST CHÍNH thể hiện Request Body (JSON). Tham số trên URL (`{id}`, `{productId}`) là Path Parameter, không thuộc Request Body. Dòng có ghi (V2) là thay đổi so với V1.0.*

| STT | MODULE | METHOD | ENDPOINT | REQUEST CHÍNH (Body) | RESPONSE CHÍNH | AUTH |
|--:|---|---|---|---|---|---|
| 1 | Account | POST | `/api/auth/register` | email, password | 201, thông tin người dùng | Không |
| 2 | Account | POST | `/api/auth/login` | email, password | accessToken, tokenType, expiresIn, user | Không |
| 3 | Product | POST | `/api/products` | name, price, description (V2: bỏ cost) | 201, Product | Có |
| 4 | Product | GET | `/api/products` | — | Danh sách Product | Có |
| 5 | Product | GET | `/api/products/{id}` | — | Chi tiết Product | Có |
| 6 | Product | PUT | `/api/products/{id}` | name, price, description (V2: bỏ cost) | Product | Có |
| 7 | Product | DELETE | `/api/products/{id}` | — | 204; 409 nếu đã có Cost/Revenue/Content | Có |
| 8 | Supplier | POST | `/api/suppliers` | name, phone, email, link, address (V2) | 201, Supplier; 409 nếu trùng tên | Có |
| 9 | Supplier | GET | `/api/suppliers` | — | Danh sách Supplier | Có |
| 10 | Supplier | PUT | `/api/suppliers/{id}` | name, phone, email, link, address (V2) | Supplier; 409 nếu trùng tên | Có |
| 11 | Supplier | DELETE | `/api/suppliers/{id}` | — | 204 (xóa kèm liên kết ProductSupplier) | Có |
| 12 | Product Source | POST | `/api/products/{productId}/suppliers` | supplierId, sourcePrice | 201, ProductSupplier; 409 nếu đã liên kết | Có |
| 13 | Product Source | GET | `/api/products/{productId}/suppliers` | — | Danh sách ProductSupplier | Có |
| 14 | Product Source | PUT | `/api/product-suppliers/{id}` | sourcePrice | ProductSupplier | Có |
| 15 | Product Source | DELETE | `/api/product-suppliers/{id}` | — | 204 | Có |
| 16 | Product Source | POST | `/api/product-suppliers/{id}/apply-cost` (V2) | — | Product (cost = sourcePrice) | Có |
| 17 | Product Research | POST | `/api/products/{id}/analyze` | — | ProductAnalysis (kèm rank) | Có |
| 18 | Product Research | GET | `/api/products/{id}/analysis` | — | ProductAnalysis (kèm rank); 404 nếu chưa phân tích | Có |
| 19 | AI Content | POST | `/api/products/{id}/contents` | contentType (TBD) | 201, Content (status: DRAFT) | Có |
| 20 | AI Content | GET | `/api/products/{id}/contents` | — | Danh sách Content | Có |
| 21 | AI Content | PUT | `/api/contents/{id}` | title, description, keywords[], hashtags[] | Content (READY/ARCHIVED tự về DRAFT) | Có |
| 22 | AI Content | POST | `/api/contents/{id}/ready` (V2, thay `/save`) | — | Content (status: READY) | Có |
| 23 | AI Content | POST | `/api/contents/{id}/archive` (V2) | — | Content (status: ARCHIVED) | Có |
| 24 | AI Content | POST | `/api/contents/{id}/restore` (V2) | — | Content (status: DRAFT) | Có |
| 25 | Compliance | POST | `/api/contents/{id}/compliance-check` | — | 201, ComplianceCheck | Có |
| 26 | Compliance | GET | `/api/contents/{id}/compliance-checks` | — | Danh sách ComplianceCheck (mới nhất trước) | Có |
| 27 | Finance | POST | `/api/products/{id}/costs` | amount, description, date | 201, Cost | Có |
| 28 | Finance | GET | `/api/products/{id}/costs` | — | Danh sách Cost | Có |
| 29 | Finance | DELETE | `/api/costs/{id}` | — | 204 | Có |
| 30 | Finance | POST | `/api/products/{id}/revenues` | amount, description, date | 201, Revenue | Có |
| 31 | Finance | GET | `/api/products/{id}/revenues` | — | Danh sách Revenue | Có |
| 32 | Finance | DELETE | `/api/revenues/{id}` | — | 204 | Có |
| 33 | Effectiveness | GET | `/api/products/{id}/effectiveness` | — | totalCost, totalRevenue, profit | Có |
| 34 | Dashboard | GET | `/api/dashboard/overview` | — | Tổng chi phí, doanh thu, lợi nhuận | Có |
| 35 | Dashboard | GET | `/api/dashboard/products` | — | Hiệu quả theo từng sản phẩm | Có |
| 36 | Dashboard | GET | `/api/dashboard/alerts` | — | Danh sách cảnh báo hiệu quả | Có |

---

### A.1 Xác thực và Account

Hệ thống dùng JWT không trạng thái (stateless): đăng nhập trả về access token, Frontend gửi kèm token trong mọi API có AUTH = Có.

| MỤC | QUY ĐỊNH |
|---|---|
| Header | `Authorization: Bearer <accessToken>` |
| Thời hạn token | 24 giờ (`expiresIn` = 86400 giây) |
| Refresh token | Không dùng; hết hạn thì đăng nhập lại |
| Thiếu, sai hoặc hết hạn token | 401 UNAUTHORIZED |
| Email | Đúng định dạng email, tối đa 150 ký tự, không trùng (409 nếu trùng) |
| Mật khẩu | 8–64 ký tự, có ít nhất 1 chữ cái và 1 chữ số |
| Lưu mật khẩu | Chỉ lưu chuỗi BCrypt; không bao giờ trả mật khẩu hay hash trong response |
| Đăng nhập sai | 401 với cùng một thông báo cho cả trường hợp sai email và sai mật khẩu |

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
  "expiresIn": 86400,
  "user": {
    "id": 1,
    "email": "khoa@example.com"
  }
}
```

---

### A.2 Định dạng lỗi chung

Mọi lỗi của 36 Public API trả về cùng một cấu trúc. `fieldErrors` chỉ có khi lỗi kiểm tra dữ liệu đầu vào (400).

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
| 400 | `INVALID_STATE` | Chuyển trạng thái Content không hợp lệ |
| 401 | `UNAUTHORIZED` | Thiếu, sai hoặc hết hạn token; đăng nhập sai email hoặc mật khẩu |
| 404 | `NOT_FOUND` | Tài nguyên không tồn tại **hoặc thuộc tài khoản khác** |
| 409 | `CONFLICT` | Trùng email, trùng tên nhà cung cấp, trùng liên kết sản phẩm – nguồn, xóa sản phẩm đã có dữ liệu liên quan |
| 502 | `AI_SERVICE_ERROR` | AI Service trả dữ liệu sai hợp đồng hoặc báo lỗi |
| 503 | `AI_SERVICE_UNAVAILABLE` | Không kết nối được AI Service hoặc quá thời gian chờ |
| 500 | `INTERNAL_ERROR` | Lỗi không lường trước; không trả stack trace ra ngoài |

Truy cập tài nguyên của tài khoản khác trả 404 thay vì 403, để không tiết lộ việc `id` đó có tồn tại.

---

### A.3 Quy tắc nghiệp vụ

#### Sở hữu dữ liệu

Mọi API có AUTH = Có chỉ thao tác trên dữ liệu của tài khoản đang đăng nhập. Khi gắn nguồn cung (#12), sản phẩm và nhà cung cấp phải cùng thuộc tài khoản đó.

#### Xóa dữ liệu

| HÀNH ĐỘNG | KẾT QUẢ |
|---|---|
| Xóa Product có Cost, Revenue hoặc Content | 409, không xóa |
| Xóa Product không có các dữ liệu trên | 204; ProductSupplier và ProductAnalysis bị xóa theo |
| Xóa Supplier | 204; các liên kết ProductSupplier bị xóa theo, `Product.cost` đã chụp giữ nguyên |
| Content | Không có API xóa; người dùng lưu trữ bằng archive |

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
| SAFE | An toàn | Không phát hiện dấu hiệu rủi ro |
| WARNING | Cần xem lại | Có dấu hiệu người dùng nên xem lại |
| ERROR | Cảnh báo mức cao | Có dấu hiệu rủi ro cao |

- Chỉ lưu ComplianceCheck khi AI Service trả kết quả. AI Service lỗi thì trả 502/503 và không lưu gì.
- Kết quả chỉ mang tính hỗ trợ và cảnh báo, không phải kết luận pháp lý.

#### Thứ hạng `rank`

- Không lưu trong CSDL. Backend tính khi đọc, trong phạm vi các sản phẩm đã phân tích của tài khoản.
- `rank = 1 + số sản phẩm có overallScore lớn hơn`; bằng điểm thì cùng hạng (1, 1, 3).

#### Chi phí và doanh thu

- Chỉ thêm và xóa, không sửa. Nhập sai thì xóa rồi nhập lại.
- `amount` > 0, tối đa 2 chữ số lẻ; đơn vị VND.

---

## B. API Specification – Backend ↔ AI Service (Internal)

| STT | MODULE | METHOD | ENDPOINT | REQUEST | RESPONSE | MỤC ĐÍCH |
|--:|---|---|---|---|---|---|
| 1 | Product Research | POST | `/research/score` | Product + Source data | competitivenessScore, similarProducts, overallScore (V2: bỏ rank) | Embedding, Similarity, Scoring |
| 2 | AI Content | POST | `/content/generate` | Product info, contentType | title, description, keywords[], hashtags[] | Sinh nội dung bằng LLM |
| 3 | Compliance | POST | `/compliance/check` | Nội dung cần kiểm tra | status, warningDetails[] | Phát hiện và cảnh báo nguy cơ vi phạm |

---

## C. Request/Response JSON — Internal API

### C.1 Product Research — `POST /research/score`

**Request** (`cost` có thể là `null` khi sản phẩm chưa chọn nguồn)
```json
{
  "productId": 15,
  "name": "Tui deo cheo",
  "price": 350000,
  "cost": 180000,
  "description": "Tui deo cheo thoi trang",
  "sources": [
    { "supplierId": 2, "sourcePrice": 170000 },
    { "supplierId": 5, "sourcePrice": 180000 }
  ]
}
```

**Response** (V2: bỏ `rank`)
```json
{
  "productId": 15,
  "competitivenessScore": 72.5,
  "similarProducts": [
    { "productId": 21, "similarityScore": 0.87 },
    { "productId": 8, "similarityScore": 0.81 }
  ],
  "overallScore": 78.4
}
```

- `competitivenessScore`, `overallScore`: thang 0–100, tối đa 2 chữ số lẻ. Giá trị ngoài khoảng thì Backend trả 502.
- `similarProducts`: Backend lưu nguyên mảng vào cột JSON; không tìm thấy thì trả `[]`.
- Công thức tính score: TBD.

**Public #17, #18 trả về Frontend**
```json
{
  "productId": 15,
  "competitivenessScore": 72.5,
  "similarProducts": [
    { "productId": 21, "similarityScore": 0.87 }
  ],
  "overallScore": 78.4,
  "rank": 3,
  "analyzedAt": "2026-10-07T21:30:00"
}
```

### C.2 AI Content Assistant — `POST /content/generate`

**Request**
```json
{
  "productId": 15,
  "name": "Tui deo cheo",
  "description": "Tui deo cheo thoi trang",
  "contentType": "full"
}
```

`contentType`: TBD — chưa chốt việc cho phép người dùng lựa chọn loại nội dung cần sinh.

**Response**
```json
{
  "title": "Tui deo cheo thoi trang",
  "description": "Noi dung do AI tao...",
  "keywords": ["tui deo cheo", "tui thoi trang"],
  "hashtags": ["#tuideocheo", "#thoitrang"]
}
```

- Mỗi phần tử của `keywords`, `hashtags` không được chứa dấu phẩy (Backend lưu dạng chuỗi phân cách dấu phẩy).

### C.3 Compliance Checker — `POST /compliance/check`

**Request**
```json
{
  "contentId": 10,
  "title": "Tieu de san pham",
  "description": "Noi dung can kiem tra...",
  "keywords": ["keyword1", "keyword2"],
  "hashtags": ["#hashtag1"]
}
```

**Response**
```json
{
  "contentId": 10,
  "status": "WARNING",
  "warningDetails": [
    { "field": "description", "message": "Noi dung co dau hieu can xem xet", "ruleCode": "RULE_001" }
  ]
}
```

- `status` thuộc `SAFE`, `WARNING`, `ERROR`. SAFE thì `warningDetails` là `[]`.
- `field` thuộc `title`, `description`, `keywords`, `hashtags`.

Constraint: không trả field `legal` (true/false); kết quả chỉ mang tính hỗ trợ/cảnh báo, không phải kết luận pháp lý.

---

## D. Mapping API — Use Case

Mapping giữ nguyên theo V1.0. Ba endpoint mới và hai endpoint bị xóa cần nhóm đối chiếu lại với danh sách Use Case.

| NHÓM API | API (STT V2.0) | USE CASE |
|---|---|---|
| Account | #1–#2 | UC01–UC02 |
| Product | #3–#7 | UC03–UC06 |
| Supplier / Product Source | #8–#16 | UC07–UC10 (TBD: use case cho apply-cost) |
| Product Research | #17–#18 | UC11–UC12 |
| AI Content | #19–#24 | UC13–UC15 (TBD: use case cho archive, restore) |
| Compliance | #25–#26 | UC16–UC17 |
| Finance | #27–#33 | UC18–UC26 (TBD: use case sửa Cost/Revenue không còn) |
| Dashboard | #34–#36 | UC27–UC29 |

---

## E. Quy ước chung

- Định dạng dữ liệu: JSON, naming convention: camelCase.
- Thời gian: `LocalDateTime` dạng ISO-8601 `yyyy-MM-ddTHH:mm:ss`; ngày (`date` của Cost, Revenue) dạng `yyyy-MM-dd`.
- Tiền tệ: VND, số thập phân tối đa 2 chữ số lẻ.
- Auth = Có: gửi `Authorization: Bearer <accessToken>`; giới hạn thao tác trên dữ liệu thuộc tài khoản đang đăng nhập.
- Path Parameter (`{id}`, `{productId}`) → `@PathVariable`; Request Body → `@RequestBody`.
- Tạo mới thành công trả 201; xóa thành công trả 204; lỗi theo mục A.2.
- Luồng giao tiếp: Frontend → Backend → AI Service → External LLM API (khi cần). AI Service không lưu dữ liệu.
- Tổng: 36 Public API + 3 Internal API = 39 endpoint.
