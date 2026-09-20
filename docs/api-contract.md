# API Contract V1.0 - AI Dropship Assistant

Hợp đồng API chính thức giữa Frontend (React), Backend (Spring Boot) và AI Service (Python/FastAPI). Mọi thay đổi endpoint hoặc cấu trúc dữ liệu phải cập nhật tài liệu này trước khi triển khai.

**Tổng: 35 Public API + 3 Internal API = 38 endpoint.**

---

## A. API Specification – Frontend ↔ Backend

*Quy ước: cột REQUEST CHÍNH thể hiện Request Body (JSON). Tham số trên URL (`{id}`, `{productId}`, `{contentId}`) là Path Parameter, không thuộc Request Body.*

| STT | MODULE | METHOD | ENDPOINT | REQUEST CHÍNH (Body) | RESPONSE CHÍNH | AUTH |
|--:|---|---|---|---|---|---|
| 1 | Account | POST | `/api/auth/register` | email, password | Thông tin đăng ký | Không |
| 2 | Account | POST | `/api/auth/login` | email, password | Token, thông tin người dùng | Không |
| 3 | Product | POST | `/api/products` | name, price, cost, description | Product | Có |
| 4 | Product | GET | `/api/products` | — | Danh sách Product | Có |
| 5 | Product | GET | `/api/products/{id}` | — | Chi tiết Product | Có |
| 6 | Product | PUT | `/api/products/{id}` | name, price, cost, description | Product | Có |
| 7 | Product | DELETE | `/api/products/{id}` | — | 204 No Content | Có |
| 8 | Supplier | POST | `/api/suppliers` | name, contactInfo | Supplier | Có |
| 9 | Supplier | GET | `/api/suppliers` | — | Danh sách Supplier | Có |
| 10 | Supplier | PUT | `/api/suppliers/{id}` | name, contactInfo | Supplier | Có |
| 11 | Supplier | DELETE | `/api/suppliers/{id}` | — | 204 No Content | Có |
| 12 | Product Source | POST | `/api/products/{productId}/suppliers` | supplierId, sourcePrice | ProductSupplier | Có |
| 13 | Product Source | GET | `/api/products/{productId}/suppliers` | — | Danh sách ProductSupplier | Có |
| 14 | Product Source | PUT | `/api/product-suppliers/{id}` | sourcePrice | ProductSupplier | Có |
| 15 | Product Source | DELETE | `/api/product-suppliers/{id}` | — | 204 No Content | Có |
| 16 | Product Research | POST | `/api/products/{id}/analyze` | — | ProductAnalysis | Có |
| 17 | Product Research | GET | `/api/products/{id}/analysis` | — | ProductAnalysis | Có |
| 18 | AI Content | POST | `/api/products/{id}/contents` | contentType (TBD) | Content | Có |
| 19 | AI Content | GET | `/api/products/{id}/contents` | — | Danh sách Content | Có |
| 20 | AI Content | PUT | `/api/contents/{id}` | title, description, keywords, hashtags | Content | Có |
| 21 | AI Content | POST | `/api/contents/{id}/save` | — | Content (status: saved) | Có |
| 22 | Compliance | POST | `/api/contents/{id}/compliance-check` | — | ComplianceCheck | Có |
| 23 | Compliance | GET | `/api/contents/{id}/compliance-checks` | — | Danh sách ComplianceCheck | Có |
| 24 | Finance | POST | `/api/products/{id}/costs` | amount, description, date | Cost | Có |
| 25 | Finance | GET | `/api/products/{id}/costs` | — | Danh sách Cost | Có |
| 26 | Finance | PUT | `/api/costs/{id}` | amount, description, date | Cost | Có |
| 27 | Finance | DELETE | `/api/costs/{id}` | — | 204 No Content | Có |
| 28 | Finance | POST | `/api/products/{id}/revenues` | amount, description, date | Revenue | Có |
| 29 | Finance | GET | `/api/products/{id}/revenues` | — | Danh sách Revenue | Có |
| 30 | Finance | PUT | `/api/revenues/{id}` | amount, description, date | Revenue | Có |
| 31 | Finance | DELETE | `/api/revenues/{id}` | — | 204 No Content | Có |
| 32 | Effectiveness | GET | `/api/products/{id}/effectiveness` | — | totalCost, totalRevenue, profit | Có |
| 33 | Dashboard | GET | `/api/dashboard/overview` | — | Tổng chi phí, doanh thu, lợi nhuận | Có |
| 34 | Dashboard | GET | `/api/dashboard/products` | — | Hiệu quả theo từng sản phẩm | Có |
| 35 | Dashboard | GET | `/api/dashboard/alerts` | — | Danh sách cảnh báo hiệu quả | Có |

---

## B. API Specification – Backend ↔ AI Service (Internal)

| STT | MODULE | METHOD | ENDPOINT | REQUEST | RESPONSE | MỤC ĐÍCH |
|--:|---|---|---|---|---|---|
| 1 | Product Research | POST | `/research/score` | Product + Source data | competitivenessScore, similarProducts, overallScore, rank | Embedding, Similarity, Ranking/Scoring |
| 2 | AI Content | POST | `/content/generate` | Product info, contentType | title, description, keywords, hashtags | Sinh nội dung bằng LLM |
| 3 | Compliance | POST | `/compliance/check` | Nội dung cần kiểm tra | status, warningDetails | Phát hiện và cảnh báo nguy cơ vi phạm |

---

## C. Request/Response JSON — Internal API

### C.1 Product Research — `POST /research/score`

**Request**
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

**Response**
```json
{
  "productId": 15,
  "competitivenessScore": 72.5,
  "similarProducts": [
    { "productId": 21, "similarityScore": 0.87 },
    { "productId": 8, "similarityScore": 0.81 }
  ],
  "overallScore": 78.4,
  "rank": 3
}
```

Công thức tính score: TBD.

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

Constraint: không trả field `legal` (true/false); kết quả chỉ mang tính hỗ trợ/cảnh báo, không phải kết luận pháp lý.

---

## D. Mapping API — Use Case

| Nhóm API | Use Case |
|---|---|
| Account | UC01–UC02 |
| Product | UC03–UC06 |
| Supplier / Product Source | UC07–UC10 |
| Product Research | UC11–UC12 |
| AI Content | UC13–UC15 |
| Compliance | UC16–UC17 |
| Finance | UC18–UC26 |
| Dashboard | UC27–UC29 |

---

## E. Quy ước chung

- Định dạng dữ liệu: JSON, naming convention: camelCase.
- Auth = Có: yêu cầu xác thực, giới hạn thao tác trên dữ liệu thuộc tài khoản đang đăng nhập.
- Path Parameter (`{id}`, `{productId}`, `{contentId}`) → `@PathVariable`; Request Body → `@RequestBody`.
- Luồng giao tiếp: Frontend → Backend → AI Service → External LLM API (khi cần).
- Tổng: 35 Public API + 3 Internal API = 38 endpoint.
