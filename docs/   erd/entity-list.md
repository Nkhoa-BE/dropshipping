| # | ENTITY | PRIMARY KEY | FOREIGN KEY | THUỘC TÍNH KHÁC | MÔ TẢ |
| -: | ------ | ----------- | ----------- | --------------- | ----- |
| 1 | **User** | `id` | — | `email`, `passwordHash`, `role`, `status`, `createdAt`, `updatedAt` | Lưu thông tin tài khoản người dùng. `role`: USER/ADMIN; `status`: ACTIVE/LOCKED. |
| 2 | **Product** | `id` | `userId → User.id` | `name`, `price`, `cost`, `description`, `createdAt`, `updatedAt` | Lưu thông tin sản phẩm thuộc sở hữu của người dùng. `cost` là giá vốn chụp từ giá nguồn khi người dùng chọn nhà cung cấp. |
| 3 | **Supplier** | `id` | `userId → User.id` | `name`, `phone`, `email`, `link`, `address`, `createdAt`, `updatedAt` | Lưu thông tin nhà cung cấp do người dùng quản lý. Tên không trùng trong cùng tài khoản. |
| 4 | **ProductSupplier** | `id` | `productId → Product.id`  `supplierId → Supplier.id` | `sourcePrice`, `createdAt`, `updatedAt` | Entity trung gian liên kết Product và Supplier; lưu giá của sản phẩm tại từng nguồn cung. Mỗi cặp sản phẩm – nhà cung cấp chỉ liên kết một lần. |
| 5 | **ProductAnalysis** | `id` | `productId → Product.id` **(UNIQUE)** | `competitivenessScore`, `similarProducts`, `overallScore`, `analyzedAt` | Lưu **kết quả phân tích mới nhất** của sản phẩm. Phân tích lại sẽ cập nhật kết quả hiện tại. Thứ hạng được tính khi đọc, không lưu. |
| 6 | **Content** | `id` | `productId → Product.id` | `title`, `description`, `keywords`, `hashtags`, `status`, `createdAt`, `updatedAt` | Lưu nội dung sản phẩm được AI Content Assistant tạo và người dùng chỉnh sửa/lưu. `status`: DRAFT/READY/ARCHIVED. |
| 7 | **ComplianceCheck** | `id` | `contentId → Content.id` | `status`, `warningDetails`, `checkedAt` | Lưu kết quả từng lần kiểm tra nội dung bằng Compliance Checker. `status`: SAFE/WARNING/ERROR. |
| 8 | **Cost** | `id` | `productId → Product.id` | `amount`, `description`, `date`, `createdAt` | Lưu các khoản chi phí phát sinh liên quan đến sản phẩm. Chỉ thêm/xóa, không sửa. |
| 9 | **Revenue** | `id` | `productId → Product.id` | `amount`, `description`, `date`, `createdAt` | Lưu các khoản doanh thu liên quan đến sản phẩm. Chỉ thêm/xóa, không sửa. |
| 10 | **ComplianceRule** | `id` | — | `ruleCode`, `name`, `ruleType`, `keywords`, `severity`, `message`, `active`, `createdAt`, `updatedAt` | Lưu bộ quy tắc kiểm tra nội dung do Admin quản lý. Không xóa, chỉ tắt (`active = false`). |
| 11 | **AiUsageLog** | `id` | `userId → User.id` | `feature`, `success`, `errorCode`, `durationMs`, `createdAt` | Ghi nhận mỗi lần Backend gọi AI Service, kể cả khi lỗi; phục vụ thống kê của Admin. Chỉ ghi thêm. |
