# Hướng dẫn deploy

Thứ tự: MySQL 8 → AI Service → Backend → Frontend. Biến môi trường của từng phần nằm trong `.env.example` của phần đó.

## 1. MySQL 8
Tạo CSDL trống `dropship_assistant` (utf8mb4) và một tài khoản riêng có toàn quyền trên CSDL này. Backend tự tạo bảng, nạp Kho và quy tắc tuân thủ khi khởi động lần đầu. CSDL đã có dữ liệu thì sao lưu trước.

## 2. AI Service (Python)
```
cd ai-service
pip install -r requirements.txt
python -m src.build_embeddings      # bắt buộc, lần đầu cần internet để tải model
python -m uvicorn src.api:app --host 0.0.0.0 --port 8000
```
- Biến: `AI_SERVICE_API_KEY`, `GEMINI_API_KEY`.
- Thiếu `--host 0.0.0.0` thì Backend ở máy khác không gọi vào được.
- Nạp PyTorch và model embedding nên cần nhiều RAM; gói miễn phí nhỏ có thể không đủ.
- Kiểm tra: `python demo_smoke_test.py --url https://DIA_CHI_AI_SERVICE`.

## 3. Backend (Java 17 trở lên)
```
cd backend
./mvnw -DskipTests package
java -jar target/backend-0.0.1-SNAPSHOT.jar
```
- Biến: xem `backend/.env.example`.
- Chỉ chạy **một** bản: giới hạn đăng nhập sai và 5 câu chatbot/phút đếm trong bộ nhớ.
- Proxy phía trước phải chờ ít nhất 65 giây, vì sinh nội dung, gợi ý sửa và chatbot có thể mất tới 60 giây.
- Kiểm tra: `GET /api/auth/features` trả 200.

## 4. Frontend (Node 20 trở lên)
```
cd frontend
npm ci
npm run build                       # đặt VITE_API_BASE_URL TRƯỚC lệnh này; đổi URL thì build lại
```
Đưa thư mục `dist/` lên máy chủ web tĩnh. Mọi đường dẫn không phải file phải trả về `index.html`, nếu không thì tải lại trang `/products` sẽ ra 404. Ví dụ nginx: `try_files $uri /index.html;`.

Email liên hệ ở trang Điều khoản và Quyền riêng tư: đổi `CONTACT_EMAIL` trong `src/pages/legal/legalConfig.js` rồi build lại.

## 5. Kiểm tra sau khi deploy
1. Mở trang chủ, tải lại ở một trang con: không 404.
2. Đăng ký, đăng nhập: không lỗi CORS.
3. Chọn một sản phẩm trong Kho, phân tích AI, sinh nội dung, kiểm tra tuân thủ, hỏi chatbot.
4. Đăng nhập Admin, mở Thống kê: các lượt gọi AI vừa rồi được ghi thành công.
