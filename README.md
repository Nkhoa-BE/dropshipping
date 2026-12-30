# AI Dropship Assistant

Nền tảng hỗ trợ người bán Dropshipping cá nhân và cửa hàng nhỏ: phân tích sản phẩm, tạo nội dung bằng AI, kiểm tra tuân thủ và theo dõi lãi lỗ. Đồ án tốt nghiệp, Khoa Công nghệ Thông tin, Trường Đại học Văn Lang.

## Chức năng

| Chức năng | Mô tả | Cách xử lý |
|---|---|---|
| Kho sản phẩm | 132 sản phẩm tham khảo, 15 danh mục, có giá nguồn | Dữ liệu CJ Dropshipping lưu sẵn |
| Phân tích sản phẩm | Điểm 0–100, thứ hạng, giải thích, 5 sản phẩm tương tự | Mô hình embedding chạy tại máy chủ, điểm tính theo công thức |
| Tạo nội dung | Bản nháp tiêu đề, mô tả, từ khóa, hashtag tiếng Việt | Google Gemini |
| Kiểm tra tuân thủ | Chỉ ra đoạn có nguy cơ vi phạm và lý do | Bộ quy tắc; Gemini chỉ gợi ý câu sửa |
| Tài chính, Cố vấn | Chi phí, doanh thu, lợi nhuận; đề xuất việc nên làm | Quy tắc cố định, không dùng AI |
| Trợ lý AI | Hỏi đáp về cách dùng, điểm và lãi lỗ | Google Gemini |
| Quản trị | Tài khoản, nhà cung cấp, quy tắc tuân thủ, thống kê AI | – |

**Giới hạn:** hệ thống không tự đăng bán, không xử lý đơn hàng, thanh toán hay giao vận. Điểm phân tích, nội dung AI và kết quả tuân thủ chỉ để tham khảo.

## Kiến trúc

```
Frontend (React)  →  Backend (Spring Boot)  →  AI Service (FastAPI)  →  Google Gemini
     :3000                  :8080                     :8000
                              ↓
                         MySQL :3306
```

| Thư mục | Nội dung | Công nghệ |
|---|---|---|
| [`frontend/`](frontend/README.md) | Giao diện | React 18, Vite 5 |
| `backend/` | API, phân quyền, dữ liệu | Java 17, Spring Boot 4, MySQL 8 |
| [`ai-service/`](ai-service/README.md) | Chấm điểm, nội dung, tuân thủ, trợ lý | Python, FastAPI, sentence-transformers |
| `docs/` | Contract, kiến trúc, hướng dẫn deploy | – |

Frontend chỉ gọi Backend. AI Service không lưu dữ liệu và chỉ nhận yêu cầu có khóa nội bộ.

## Chạy trên máy

Cần có Java 17 trở lên, Node.js 20 trở lên, Python 3.13 trở lên và MySQL 8. Lệnh dưới đây viết cho PowerShell, chạy từ thư mục gốc của repo, mỗi phần một cửa sổ.

**1. MySQL:** tạo CSDL trống. Backend tự tạo bảng và nạp dữ liệu Kho, quy tắc ở lần chạy đầu.

```sql
CREATE DATABASE dropship_assistant CHARACTER SET utf8mb4;
```

**2. AI Service**

```powershell
cd ai-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python -m src.build_embeddings
python -m uvicorn src.api:app --port 8000
```

Điền `AI_SERVICE_API_KEY` và `GEMINI_API_KEY` trong `.env` trước khi chạy lệnh cuối. `build_embeddings` cần internet ở lần đầu để tải mô hình.

**3. Backend**

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

Khai báo biến môi trường trước, trong cấu hình chạy của IntelliJ hoặc trong cửa sổ PowerShell. Spring Boot không tự đọc file `.env`.

| Biến | Ghi chú |
|---|---|
| `DB_USERNAME`, `DB_PASSWORD` | Tài khoản MySQL |
| `JWT_SECRET` | Chuỗi Base64 của ít nhất 32 byte ngẫu nhiên |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Tài khoản Quản trị viên, được tạo ở lần chạy đầu |
| `AI_SERVICE_API_KEY` | Phải trùng với AI Service |

Danh sách đầy đủ: [`backend/.env.example`](backend/.env.example).

**4. Frontend**

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

Mở http://localhost:3000. Người bán tự đăng ký; Quản trị viên đăng nhập bằng `ADMIN_EMAIL`.

## Kiểm thử

| Phần | Lệnh | Ghi chú |
|---|---|---|
| Frontend | `npm test` | Trong `frontend/` |
| Backend | `.\mvnw.cmd test` | Trong `backend/`. Một số test cần MySQL; nên dùng CSDL riêng, không dùng CSDL đang có dữ liệu |
| AI Service | `python demo_smoke_test.py --skip-content` | AI Service phải đang chạy; bỏ tham số để thử cả Gemini |
| API | 400 ca Postman | [`backend/postman/README.md`](backend/postman/README.md) |

## Tài liệu

- [API Contract V2.16](docs/api-contract.md): 61 API công khai và 5 API nội bộ
- [Hướng dẫn deploy](docs/deploy.md)
- [Bảng test case](backend/postman/test-cases.md)

## Nhánh

`main` là bản chính thức. `khoa-frontend`, `khoa-backend` và `duy-ai-service` là nhánh phát triển của từng phần, gộp vào `main` sau khi kiểm thử. Thay đổi API phải cập nhật Contract trước.

Không commit `.env`, khóa API, mật khẩu hoặc bản sao CSDL.
