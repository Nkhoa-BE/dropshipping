# Frontend – AI Dropship Assistant

Ứng dụng web cho người bán và quản trị viên. Frontend hiển thị dữ liệu, hướng dẫn quy trình và kiểm tra dữ liệu nhập; quyền truy cập và nghiệp vụ do [Backend](../backend/README.md) quyết định. Frontend chỉ gọi Backend, không gọi trực tiếp AI Service hay Gemini.

Xem tổng quan hệ thống ở [README gốc](../README.md).

## Mục lục

- [Công nghệ](#công-nghệ)
- [Cài đặt và chạy](#cài-đặt-và-chạy)
- [Cấu hình môi trường](#cấu-hình-môi-trường)
- [Tổ chức mã nguồn](#tổ-chức-mã-nguồn)
- [Màn hình chính](#màn-hình-chính)
- [Luồng xử lý](#luồng-xử-lý)
- [Giao tiếp với Backend](#giao-tiếp-với-backend)
- [Kiểm thử](#kiểm-thử)
- [Lỗi thường gặp](#lỗi-thường-gặp)

## Công nghệ

| Thư viện | Phiên bản | Vai trò |
|---|---|---|
| React, React DOM | 18.3.1 | Giao diện |
| React Router | 6.28.0 | Điều hướng |
| Vite, `@vitejs/plugin-react` | 5.4.11, 4.3.4 | Dev server và build |

Mã viết bằng JavaScript (JSX) và CSS thuần. Dự án không dùng thư viện giao diện, thư viện quản lý trạng thái hay thư viện gọi HTTP; biểu đồ được vẽ bằng SVG.

## Cài đặt và chạy

Cần Node.js 20 trở lên và Backend đang chạy ở `http://localhost:8080`.

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

Mở http://localhost:3000.

| Lệnh | Tác dụng |
|---|---|
| `npm run dev` | Chạy môi trường phát triển |
| `npm run build` | Build ra thư mục `dist/` |
| `npm run preview` | Xem thử bản build, cùng cổng 3000 |
| `npm test` | Chạy unit test |

Dự án chưa cấu hình lint.

## Cấu hình môi trường

| Biến môi trường | Bắt buộc | Ý nghĩa | Giá trị ví dụ |
|---|---|---|---|
| `VITE_API_BASE_URL` | Khi triển khai | Địa chỉ Backend. Để trống thì dùng `http://localhost:8080` | `http://localhost:8080` |

Giá trị này được ghi vào mã lúc build, nên đổi địa chỉ thì phải build lại. Mọi biến `VITE_` đều đọc được từ trình duyệt; không đặt secret ở đây.

## Tổ chức mã nguồn

```text
frontend/
├── index.html
├── vite.config.js
└── src/
    ├── main.jsx        Khởi tạo router, thông báo và phiên đăng nhập
    ├── App.jsx         Khai báo route, chặn theo vai trò
    ├── api/            client.js và một file cho mỗi nhóm API
    ├── auth/           AuthContext: đăng nhập, đăng xuất, phiên
    ├── components/     Thành phần dùng chung: form, modal, bảng, biểu đồ, khung trang
    │   └── chat/       Trợ lý AI
    ├── hooks/          useAsync, useFeatures, useUnsavedGuard...
    ├── pages/          Trang công khai và trang người bán
    │   ├── admin/      Trang quản trị
    │   ├── legal/      Điều khoản, chính sách bảo mật
    │   ├── product/    Năm bước trong chi tiết sản phẩm
    │   └── tools/      Phân tích, nội dung và tuân thủ theo danh sách sản phẩm
    ├── styles/         tokens.css (màu, cỡ chữ) và CSS theo khu vực
    └── utils/          Hàm thuần: định dạng, lọc, quy tắc hiển thị, Cố vấn tài chính
```

Logic tách được khỏi giao diện đặt trong `utils/` để kiểm thử mà không cần trình duyệt.

## Màn hình chính

| Nhóm | Đường dẫn | Nội dung |
|---|---|---|
| Công khai | `/`, `/privacy`, `/terms` | Trang giới thiệu, chính sách bảo mật, điều khoản |
| Tài khoản | `/login`, `/register`, `/forgot-password`, `/reset-password` | Đăng nhập, đăng ký, đặt lại mật khẩu |
| Dashboard | `/dashboard` | Chỉ số, biểu đồ, cảnh báo, Cố vấn tài chính |
| Kho sản phẩm | `/catalog`, `/catalog/:id` | Tìm, lọc và chọn sản phẩm tham khảo |
| Sản phẩm | `/products` | Danh sách, tìm kiếm, bộ lọc, thêm sản phẩm |
| Chi tiết sản phẩm | `/products/:id/:tab` | `sources`, `research`, `content`, `compliance`, `finance` |
| Nhà cung cấp | `/suppliers`, `/suppliers/:id` | Danh bạ và hồ sơ, chỉ xem |
| Công cụ AI | `/tools/research`, `/tools/content`, `/tools/compliance` | Làm từng việc trên nhiều sản phẩm |
| Thông tin cá nhân | `/account` | Họ tên, số điện thoại, tên cửa hàng |
| Quản trị | `/admin`, `/admin/users`, `/admin/suppliers`, `/admin/rules`, `/admin/stats` | Tổng quan, tài khoản, nhà cung cấp, quy tắc, thống kê AI |

Trợ lý AI là khung nổi trong khu vực người bán, không có trang riêng.

Ở chi tiết sản phẩm, một bước mở khi các bước trước đã xong; riêng Tài chính luôn mở. Điều kiện nằm ở `utils/productSteps.js` và chỉ áp dụng trên giao diện.

## Luồng xử lý

- **Điều hướng:** `RequireRole` đưa người chưa đăng nhập về `/login` và người sai vai trò về trang chủ của vai trò đó. Mỗi trang được tải khi cần bằng `React.lazy`.
- **Trạng thái:** dùng state của React và Context cho phiên đăng nhập, thông báo, modal và trợ lý AI. Bộ lọc, từ khóa và trang của danh sách sản phẩm nằm trên URL.
- **Tải dữ liệu:** `useAsync` trả `data`, `loading`, `error`, `reload` và bỏ kết quả của lần gọi cũ khi có lần gọi mới.
- **Kiểm tra dữ liệu nhập:** form kiểm tra trước khi gửi. Lỗi theo trường từ Backend được hiện ngay dưới ô nhập.
- **Tiền tệ:** `MoneyInput` tách nghìn khi gõ, giữ dấu âm để báo lỗi thay vì tự đổi thành số dương. `utils/format.js` định dạng tiền, ngày và phần trăm theo kiểu Việt Nam.
- **Dữ liệu chưa lưu:** `useUnsavedGuard` cảnh báo khi rời trang.
- **Sáng và tối:** màu lấy từ biến CSS theo `data-theme`. Chưa chọn thì theo hệ điều hành; lựa chọn được lưu trong trình duyệt.
- **Responsive:** dùng media query và container query cho màn hình máy tính, máy tính bảng và điện thoại.

**Cố vấn tài chính** được tính tại Frontend trong `utils/advisor.js`, từ số liệu Dashboard và điểm phân tích do Backend trả về. Quy tắc cố định, không gọi AI.

## Giao tiếp với Backend

Mọi yêu cầu đi qua `src/api/client.js`. Trình duyệt gọi thẳng Backend, không qua proxy của Vite, nên Backend phải cho phép origin của Frontend (CORS).

```mermaid
sequenceDiagram
    participant P as Trang
    participant C as api/client.js
    participant B as Backend
    P->>C: Gọi hàm API
    C->>B: Yêu cầu kèm Authorization Bearer
    alt Thành công
        B-->>C: Dữ liệu, có thể kèm X-New-Token
        C->>C: Lưu token mới nếu có
        C-->>P: Dữ liệu
    else Lỗi
        B-->>C: Mã lỗi, thông báo, lỗi theo trường
        C-->>P: ApiError
    end
```

- **Phiên đăng nhập:** token và thông tin cơ bản của người dùng lưu trong `localStorage`. Backend gửi token mới qua header `X-New-Token` khi người dùng còn hoạt động.
- **Thời gian chờ:** mặc định 20 giây; phân tích, sinh nội dung, gợi ý sửa và trợ lý AI được đặt dài hơn.

| Phản hồi | Cách xử lý |
|---|---|
| 401 | Xóa phiên, về trang đăng nhập |
| 403 `ACCOUNT_LOCKED` | Đăng xuất và báo tài khoản bị khóa |
| 403 khác | Về trang chủ của vai trò |
| 400 có `fieldErrors` | Hiện lỗi dưới ô nhập tương ứng |
| 502, 503 từ chức năng AI | Báo dịch vụ AI gặp sự cố, cho thử lại |

Định dạng request, response và mã lỗi: [API Contract](../docs/api-contract.md).

## Kiểm thử

Unit test dùng `node --test` có sẵn trong Node.js, đặt cạnh file được kiểm thử với tên `*.test.js`. Test tập trung vào hàm thuần như định dạng tiền, lọc sản phẩm, điều kiện từng bước, Cố vấn tài chính và áp dụng gợi ý sửa. Test không cần Backend.

```powershell
npm test
node --test src/utils/advisor.test.js
```

Repository chưa có test render component hoặc test đầu cuối tự động.

## Lỗi thường gặp

| Hiện tượng | Nguyên nhân và cách xử lý |
|---|---|
| Báo không kết nối được máy chủ | Backend chưa chạy, sai `VITE_API_BASE_URL`, hoặc bị chặn CORS |
| Lỗi CORS trong Console | Origin của Frontend không nằm trong `app.cors.allowed-origins`. Mặc định Backend chỉ cho `http://localhost:3000`, nên mở bằng `127.0.0.1` cũng bị chặn |
| `Port 3000 is already in use` | Vite cố định cổng 3000 (`strictPort`). Tắt chương trình đang dùng cổng này |
| Đổi `.env` nhưng không có tác dụng | Khởi động lại `npm run dev`, hoặc build lại |
| Tải lại trang con bị 404 sau khi triển khai | Máy chủ web phải trả `index.html` cho đường dẫn không phải file; xem [hướng dẫn triển khai](../docs/deploy.md) |
| Chức năng AI báo lỗi | AI Service chưa chạy, khóa nội bộ hai bên khác nhau, hoặc Gemini hết hạn mức |
