# AI Dropship Assistant — Frontend

React 18 + Vite 5 + React Router 6, CSS thuần (không UI library, không Tailwind).

## Yêu cầu
- Node.js 20 trở lên
- Backend Spring Boot chạy ở `http://localhost:8080` (CORS đã mở cho `http://localhost:3000`)
- Muốn dùng chức năng AI: chạy AI Service thật hoặc WireMock ở cổng 8000 (xem README Backend)

## Chạy
```bash
cd frontend
cp .env.example .env        # Windows: copy .env.example .env
npm install
npm run dev                 # http://localhost:3000
```
`.env` chỉ có `VITE_API_BASE_URL=http://localhost:8080`. File `.env` không commit.

Build: `npm run build` → thư mục `dist/` (cũng không commit).

## Tài khoản để test
- Người kinh doanh: tự đăng ký ở `/register`.
- Quản trị viên: Frontend **không** có tài khoản/mật khẩu admin. Dùng tài khoản ADMIN đã tạo bằng SQL seed của Backend.
- Tài khoản bị khóa: dùng màn Admin › Người dùng để khóa một tài khoản người bán.

## Cấu trúc
```
src/
  api/          client.js (lớp gọi API chung) + 1 file/nhóm API
  auth/         AuthContext.jsx (đăng nhập, đăng xuất, xử lý 401/403)
  components/   khung trang, sidebar, form, modal, toast, trạng thái dùng chung
  hooks/        useAsync.js
  pages/        mỗi màn một file; pages/product/ là 5 tab chi tiết; pages/admin/ là 3 màn Admin
  utils/        format.js (tiền, ngày, %), labels.js (nhãn tiếng Việt + màu badge)
  styles/       tokens.css, base.css, components.css, then one file per area: shell, auth, dashboard, products, catalog
```
