# AI Dropship Assistant

**Xây dựng hệ thống hỗ trợ thông minh cho hoạt động Dropshipping**

![React](https://img.shields.io/badge/React-18-20232A?logo=react)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-4.1-6DB33F?logo=springboot&logoColor=white)
![Java](https://img.shields.io/badge/Java-17-ED8B00)
![FastAPI](https://img.shields.io/badge/FastAPI-0.162-009688?logo=fastapi&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)

Đồ án tốt nghiệp ngành Công nghệ thông tin, chuyên ngành Công nghệ phần mềm, Trường Đại học Văn Lang.

## Mục lục

- [Giới thiệu](#giới-thiệu)
- [Chức năng chính](#chức-năng-chính)
- [Quy trình nghiệp vụ](#quy-trình-nghiệp-vụ)
- [Kiến trúc hệ thống](#kiến-trúc-hệ-thống)
- [Công nghệ sử dụng](#công-nghệ-sử-dụng)
- [Các chức năng thông minh](#các-chức-năng-thông-minh)
- [Cấu trúc repository](#cấu-trúc-repository)
- [Cài đặt và chạy](#cài-đặt-và-chạy)
- [Kiểm thử](#kiểm-thử)
- [Phạm vi và giới hạn](#phạm-vi-và-giới-hạn)
- [Tài liệu](#tài-liệu)
- [Thông tin đồ án](#thông-tin-đồ-án)

## Giới thiệu

Người bán Dropshipping cá nhân thường phải chọn sản phẩm, so giá nguồn, viết nội dung, tự rà soát quy định quảng cáo và ghi lãi lỗ bằng nhiều công cụ rời rạc. AI Dropship Assistant gom các việc này vào một quy trình, để số liệu của bước trước được dùng lại ở bước sau.

- **Đối tượng:** người bán Dropshipping cá nhân, cửa hàng nhỏ và quản trị viên hệ thống.
- **Mục tiêu:** cung cấp thông tin để người bán tự quyết định nên bán gì, nội dung nào cần sửa và sản phẩm nào đang lãi hoặc lỗ.
- **Ngoài phạm vi:** hệ thống không tự đăng bán, đặt hàng, thanh toán hay giao vận, và không cam kết lợi nhuận.

## Chức năng chính

**Người bán**

| Nhóm | Mô tả |
|---|---|
| Tài khoản | Đăng ký, đăng nhập, cập nhật thông tin cá nhân. Quên mật khẩu và đăng nhập Google là tùy chọn, mặc định tắt |
| Dashboard | Doanh thu, chi phí, lợi nhuận, biên lợi nhuận theo khoảng ngày; biểu đồ, cảnh báo và Cố vấn tài chính |
| Kho sản phẩm | Xem, tìm, lọc sản phẩm tham khảo từ CJ Dropshipping và chọn vào danh sách của mình |
| Sản phẩm của tôi | Quản lý sản phẩm tự thêm hoặc chọn từ Kho |
| Nhà cung cấp, nguồn hàng | Xem danh bạ, gắn nhà cung cấp, so giá nguồn và chọn giá vốn |
| Phân tích sản phẩm | Điểm tham khảo, thứ hạng, lời giải thích và sản phẩm tương tự |
| Nội dung | Sinh bản nháp, chỉnh sửa, lưu trữ |
| Tuân thủ | Tìm đoạn có dấu hiệu vi phạm và nhận gợi ý sửa |
| Tài chính | Ghi chi phí, doanh thu và theo dõi hiệu quả từng sản phẩm |
| Trợ lý AI | Hỏi đáp về cách dùng, điểm phân tích và số liệu kinh doanh |

**Quản trị viên:** xem tổng quan, khóa hoặc mở khóa tài khoản, quản lý danh bạ nhà cung cấp, quản lý quy tắc tuân thủ và xem thống kê sử dụng AI. Quản trị viên không truy cập được các API kinh doanh của người bán.

## Quy trình nghiệp vụ

```mermaid
flowchart LR
    A["1. Nguồn hàng"] --> B["2. Phân tích sản phẩm"]
    B --> C["3. Tạo nội dung"]
    C --> D["4. Kiểm tra tuân thủ"]
    D --> E["5. Tài chính"]
    D -. "Sửa rồi kiểm tra lại" .-> C
    E -. "Chọn lại nguồn hoặc giá" .-> A
```

| Bước | Đầu vào | Đầu ra |
|---|---|---|
| 1. Nguồn hàng | Nhà cung cấp, giá nguồn | Giá vốn tham khảo của sản phẩm |
| 2. Phân tích sản phẩm | Tên, mô tả, giá bán, giá vốn | Điểm 0–100, thứ hạng, lời giải thích, sản phẩm tương tự |
| 3. Tạo nội dung | Tên, danh mục, mô tả | Bản nháp tiêu đề, mô tả, từ khóa, hashtag |
| 4. Kiểm tra tuân thủ | Nội dung đã lưu, bộ quy tắc | Cảnh báo kèm vị trí, gợi ý sửa |
| 5. Tài chính | Khoản chi phí, doanh thu | Lợi nhuận, biên lợi nhuận |

Trang chi tiết sản phẩm dẫn người bán qua các bước 1–4 theo thứ tự; bước Tài chính mở được bất cứ lúc nào. Đây là hướng dẫn ở giao diện, Backend không bắt buộc đi đủ các bước.

## Kiến trúc hệ thống

```mermaid
flowchart TB
    Seller["Người bán"] --> FE
    Admin["Quản trị viên"] --> FE
    FE["Frontend<br/>React, Vite"] -->|"REST, JSON, JWT"| BE["Backend<br/>Spring Boot"]
    BE -->|"JPA"| DB[("MySQL")]
    BE -->|"REST nội bộ, khóa dùng chung"| AI["AI Service<br/>FastAPI"]
    AI --> EMB["Mô hình embedding<br/>và dữ liệu tham chiếu"]
    AI -->|"HTTPS"| GEM["Google Gemini API"]
    BE -. "Tùy chọn" .-> SMTP["Gmail SMTP"]
    BE -. "Tùy chọn" .-> GG["Google Identity"]
    FE -. "Tùy chọn" .-> GG
```

- **Frontend** chỉ gọi Backend, không gọi trực tiếp AI Service hay Gemini.
- **Backend** giữ xác thực, phân quyền và nghiệp vụ. Đây là thành phần duy nhất truy cập MySQL.
- **AI Service** nhận yêu cầu từ Backend, xử lý rồi trả kết quả, không lưu dữ liệu người dùng. Đây là thành phần duy nhất gọi Gemini.

## Công nghệ sử dụng

| Thành phần | Công nghệ | Vai trò |
|---|---|---|
| Frontend | React 18.3, React Router 6.28, Vite 5.4, CSS thuần | Giao diện người bán và quản trị viên |
| Backend | Java 17, Spring Boot 4.1 (Web MVC, Security, Data JPA, Validation), Maven | REST API, nghiệp vụ, phân quyền |
| Cơ sở dữ liệu | MySQL 8 | Lưu tài khoản, sản phẩm, nội dung, tài chính |
| AI Service | Python 3.13, FastAPI 0.162, sentence-transformers 6.2, NumPy | Chấm điểm, tìm sản phẩm tương tự, áp quy tắc |
| Mô hình ngôn ngữ | Google Gemini qua `google-genai` | Sinh nội dung, gợi ý sửa, trợ lý |
| Kiểm thử | JUnit 5, Mockito, WireMock, `node --test`, Postman | Kiểm thử đơn vị, tích hợp và API |

## Các chức năng thông minh

Không phải chức năng nào cũng dùng AI tạo sinh:

| Chức năng | Tìm kiếm ngữ nghĩa | Công thức | Bộ quy tắc | Gemini |
|---|:---:|:---:|:---:|:---:|
| Phân tích sản phẩm | ✓ | ✓ | Chặn hàng cấm | |
| Tạo nội dung | | | Chặn hàng cấm, tự kiểm tra | ✓ |
| Kiểm tra tuân thủ | | | ✓ | |
| Gợi ý sửa | | | Kiểm tra lại câu sửa | ✓ |
| Trợ lý AI | ✓ | | | ✓ |
| Cố vấn tài chính | | ✓ | ✓ | |

**Phân tích sản phẩm.** Mô hình `paraphrase-multilingual-MiniLM-L12-v2` tìm 5 sản phẩm tham chiếu gần nhất, sau đó điểm được tính bằng công thức:

```text
Điểm = (0,10 × P + 0,45 × D + 0,45 × (1 − C)) × 100
```

`P` là thành phần lợi nhuận tính từ giá bán và giá vốn, `D` là tín hiệu nhu cầu suy từ tốc độ niêm yết của các sản phẩm tương tự, `C` là mức cạnh tranh suy từ độ giống trung bình. Cả ba nằm trong khoảng 0–1. Điểm dùng để so sánh các sản phẩm với nhau, không phải xác suất bán được hay dự báo doanh thu.

**Tạo nội dung.** Gemini viết bản nháp tiếng Việt; AI Service kiểm tra định dạng và quy tắc trước khi trả về. Người bán đọc và sửa trước khi dùng.

**Kiểm tra tuân thủ.** Bộ quy tắc phát hiện dấu hiệu vi phạm và chỉ ra vị trí. Gemini chỉ tham gia khi người bán yêu cầu gợi ý sửa, và người bán quyết định có áp dụng hay không. Kết quả không phải kết luận pháp lý.

**Trợ lý AI.** Trả lời dựa trên tài liệu của hệ thống, sản phẩm trong Kho và số liệu 30 ngày gần nhất của chính người hỏi.

**Cố vấn tài chính.** Xếp sản phẩm vào các nhóm Cắt lỗ sớm, Đàm phán lại nguồn hàng, Tối ưu nội dung, Đẩy mạnh hoặc Chưa đủ cơ sở. Căn cứ là lãi lỗ trong kỳ, ngưỡng biên lợi nhuận 20% và điểm phân tích so với trung vị các sản phẩm của người bán. Chức năng này không gọi Gemini.

## Cấu trúc repository

```text
dropshipping/
├── frontend/      Giao diện React
├── backend/       REST API Spring Boot, dữ liệu khởi tạo, bộ kiểm thử Postman
├── ai-service/    Dịch vụ FastAPI, dữ liệu tham chiếu, bộ quy tắc, script đánh giá
└── docs/          API Contract, hướng dẫn triển khai, ERD
```

Tài liệu từng phần: [Frontend](frontend/README.md) · [Backend](backend/README.md) · [AI Service](ai-service/README.md)

## Cài đặt và chạy

Các lệnh dưới đây dùng Windows PowerShell. Mỗi dịch vụ chạy trong một cửa sổ riêng, bắt đầu từ thư mục gốc của repository.

### 1. Yêu cầu

| Công cụ | Phiên bản |
|---|---|
| JDK | 17 trở lên |
| Node.js | 20 trở lên |
| Python | 3.13 |
| MySQL | 8 |
| Khóa Gemini API | Cần cho tạo nội dung, gợi ý sửa và trợ lý. Các chức năng khác vẫn chạy khi không có khóa |

Cần internet ở lần cài đầu để tải thư viện, Maven và mô hình embedding.

```powershell
git clone https://github.com/Nkhoa-BE/dropshipping.git
cd dropshipping
```

### 2. Tạo cơ sở dữ liệu

```sql
CREATE DATABASE dropship_assistant CHARACTER SET utf8mb4;
```

Không cần import file SQL. Ở lần chạy đầu, Backend tạo bảng, nạp Kho sản phẩm, bộ quy tắc, nhà cung cấp CJ Dropshipping và tài khoản quản trị viên.

### 3. AI Service

```powershell
cd ai-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Tạo một khóa nội bộ, rồi điền `AI_SERVICE_API_KEY` và `GEMINI_API_KEY` vào `ai-service/.env`:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Tạo file embedding và khởi động. File `embeddings.npz` không có trên Git nên bắt buộc chạy lệnh đầu tiên:

```powershell
python -m src.build_embeddings
python -m uvicorn src.api:app --port 8000
```

### 4. Backend

Spring Boot không tự đọc file `.env`. Khai báo biến ngay trong cửa sổ PowerShell sẽ chạy Backend, thay các giá trị mẫu bằng giá trị của bạn:

```powershell
cd backend
$env:DB_USERNAME = "ten_dang_nhap_mysql"
$env:DB_PASSWORD = "mat_khau_mysql"
$env:JWT_SECRET = python -c "import secrets,base64;print(base64.b64encode(secrets.token_bytes(48)).decode())"
$env:ADMIN_EMAIL = "admin@example.com"
$env:ADMIN_PASSWORD = "mat_khau_co_chu_va_so"
$env:AI_SERVICE_API_KEY = "trung_voi_khoa_trong_ai-service/.env"
.\mvnw.cmd spring-boot:run
```

Nên lưu lại `JWT_SECRET` để dùng cho lần sau; đổi khóa thì các phiên đăng nhập cũ hết hiệu lực. Danh sách biến đầy đủ và cách chạy bằng IntelliJ IDEA có trong [README Backend](backend/README.md#cấu-hình-môi-trường).

### 5. Frontend

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

### 6. Kiểm tra

| Dịch vụ | Địa chỉ | Kết quả mong đợi |
|---|---|---|
| Frontend | http://localhost:3000 | Trang giới thiệu |
| Backend | http://localhost:8080/api/auth/features | JSON, mã 200 |
| AI Service | http://localhost:8000/docs | Trang tài liệu API |

Người bán tự đăng ký tại `/register`. Quản trị viên đăng nhập bằng `ADMIN_EMAIL` và `ADMIN_PASSWORD` đã khai báo. Để chạy trên máy chủ, xem [hướng dẫn triển khai](docs/deploy.md).

## Kiểm thử

| Phần | Loại | Lệnh | Điều kiện |
|---|---|---|---|
| Frontend | Unit test | `npm test` trong `frontend/` | Đã chạy `npm ci` |
| Backend | Unit, web, tích hợp | `.\mvnw.cmd test` trong `backend/` | Một số test cần MySQL; xem [lưu ý](backend/README.md#kiểm-thử) |
| AI Service | Smoke test | `python demo_smoke_test.py --skip-content` trong `ai-service/` | AI Service đang chạy |
| API | Postman collection | Xem [hướng dẫn](backend/postman/README.md) | Cả hệ thống đang chạy, dùng CSDL riêng |

Không chạy kiểm thử trên cơ sở dữ liệu đang có dữ liệu cần giữ.

## Phạm vi và giới hạn

- Điểm phân tích chỉ để tham khảo và phụ thuộc vào thông tin người bán nhập. Bộ sản phẩm tham chiếu còn nhỏ, nhất là ngoài ngành trang sức.
- Kho sản phẩm là dữ liệu đã thu thập sẵn, không cập nhật giá theo thời gian thực.
- Bộ quy tắc tuân thủ so khớp từ khóa nên có thể báo nhầm hoặc bỏ sót khi ngữ cảnh phức tạp.
- Tạo nội dung, gợi ý sửa và trợ lý phụ thuộc vào Gemini, gồm cả hạn mức và tình trạng dịch vụ. Dữ liệu cần thiết được gửi tới Gemini, vì vậy không nên nhập thông tin nhạy cảm.
- Kết quả tài chính chỉ phản ánh các khoản người bán đã ghi. Giá vốn không tự cộng vào chi phí.
- Bộ đếm đăng nhập sai và giới hạn câu hỏi nằm trong bộ nhớ, nên hiện phù hợp với một bản Backend.

## Tài liệu

- [API Contract](docs/api-contract.md): đặc tả API công khai, API nội bộ và quy tắc nghiệp vụ
- [Hướng dẫn triển khai](docs/deploy.md)
- [Kiểm thử API bằng Postman](backend/postman/README.md)
- [Căn cứ công thức điểm](ai-service/docs/scoring_rationale.md)

## Thông tin đồ án

- **Trường:** Đại học Văn Lang
- **Ngành:** Công nghệ thông tin
- **Chuyên ngành:** Công nghệ phần mềm
- **Giảng viên hướng dẫn:** ThS. Nguyễn Văn Trung

| Sinh viên | MSSV | Phụ trách |
|---|---|---|
| Lương Nguyễn Nguyên Khoa | 2374802010234 | Hệ thống, Backend và Frontend |
| Tôn Thất Anh Duy | 2374802010082 | Dữ liệu và dịch vụ AI |
