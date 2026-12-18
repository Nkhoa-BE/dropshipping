# Bảng test case kiểm thử tích hợp – AI Dropship Assistant

- Phạm vi: 60 Public API theo API Contract V2.15 (V2.9 thêm #59, #60 thông tin cá nhân, nhóm "Thông tin cá nhân"; V2.13 thêm #61; V2.15 thêm #62–#64 chatbot, nhóm "Chatbot") cùng các API đã bỏ #8, #10, #11, #48; 5 Internal API được kiểm gián tiếp qua #17, #19, #25, #61, #62.
- Lượt chạy trước khi có V2.9 không có kết quả cho nhóm "Thông tin cá nhân", trước V2.15 không có kết quả cho nhóm "Chatbot" (hiện là "chưa chạy").
- Công cụ: Postman collection `dropship-assistant.postman_collection.json`, chạy bằng Postman CLI hoặc newman.
- Lượt 1: kết quả lấy từ main.json (15:41:46 17/12/2026); ai-off.json (21:45:00 16/12/2026); wiremock.json (21:47:31 16/12/2026).
- "Không đạt" kèm mô tả assertion sai; test case không có trong file kết quả của lượt đó để trống (chưa chạy).

## Tổng hợp

| Nhóm chức năng | Số test case | Đạt | Không đạt | Chưa chạy |
|---|--:|--:|--:|--:|
| Xác thực | 22 | 22 | 0 | 0 |
| Kho sản phẩm | 24 | 24 | 0 | 0 |
| Sản phẩm | 29 | 29 | 0 | 0 |
| Nhà cung cấp | 14 | 14 | 0 | 0 |
| Nguồn hàng | 33 | 33 | 0 | 0 |
| Phân tích AI | 23 | 23 | 0 | 0 |
| Nội dung AI | 41 | 41 | 0 | 0 |
| Tuân thủ | 19 | 19 | 0 | 0 |
| Tài chính | 46 | 46 | 0 | 0 |
| Báo cáo | 17 | 17 | 0 | 0 |
| Quản trị | 89 | 89 | 0 | 0 |
| Thông tin cá nhân | 17 | 17 | 0 | 0 |
| Chatbot | 26 | 26 | 0 | 0 |
| **Tổng** | **400** | **400** | **0** | **0** |

- Lượt 1: đã chạy 400/400, đạt 400, không đạt 0 (tỷ lệ đạt 100.00%).

## Lỗi phát hiện và đã sửa

| Mã TC | API | Mô tả | Kết quả | Nguyên nhân | Cách sửa |
|---|---|---|---|---|---|
| TC-ADM-04 | #37 GET /api/admin/users | status=DELETED (không thuộc ACTIVE/LOCKED) → 400 | Đạt: HTTP 400 VALIDATION_ERROR | #37 nhận ?status bằng enum UserStatus; bộ chuyển enum của Spring chấp nhận mọi hằng, kể cả DELETED, nên trả 200 [] thay vì 400 (Contract A.9 chỉ cho ACTIVE, LOCKED). | AdminUserController#findAll nhận String và đọc bằng QueryParams.optionalUserStatusFilter: chỉ ACTIVE/LOCKED (chữ hoa), giá trị khác → 400 VALIDATION_ERROR; rỗng/không truyền → không lọc. Test: AdminQueryParamWebTest. |
| TC-ADM-28 | #40 GET /api/admin/compliance-rules | active=yes (không phải true/false) → 400 | Đạt: HTTP 400 VALIDATION_ERROR | #40 nhận ?active bằng Boolean; bộ chuyển Boolean của Spring chấp nhận yes/no/on/off/1/0 (không phân biệt hoa thường), nên ?active=yes trả 200 thay vì 400 (Contract A.9 chỉ cho true, false). | AdminComplianceRuleController#findAll nhận String và đọc bằng QueryParams.optionalBoolean: chỉ true/false (chữ thường), giá trị khác → 400 VALIDATION_ERROR; rỗng/không truyền → không lọc. Test: AdminQueryParamWebTest. |
| TC-ADM-55 | #53 GET /api/admin/suppliers | active=yes (không phải true/false) → 400 | Đạt: HTTP 400 VALIDATION_ERROR | #53 cùng nguyên nhân với #40: ?active kiểu Boolean nên ?active=yes trả 200 thay vì 400 (Contract A.5 chỉ cho true, false). | AdminSupplierController#findAll nhận String và đọc bằng QueryParams.optionalBoolean; ?active= (rỗng, Frontend dùng cho "Tất cả") vẫn là không lọc. Test: AdminQueryParamWebTest. |

## Xác thực

| Mã TC | Nhóm chức năng | API | Mô tả | Dữ liệu vào | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|---|---|---|
| TC-AUTH-01 | Xác thực | #1 POST /api/auth/register | Đăng ký email mới → 201 | email ngẫu nhiên, password MatKhau123 | 201; id, email, createdAt; không trả password/hash | HTTP 201 | Đạt |
| TC-AUTH-02 | Xác thực | #1 POST /api/auth/register | Email sai định dạng → 400 | email = khong-phai-email | 400 VALIDATION_ERROR, fieldErrors.email | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-AUTH-03 | Xác thực | #1 POST /api/auth/register | Mật khẩu không có chữ số → 400 | password = abcdefgh | 400 VALIDATION_ERROR, fieldErrors.password | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-AUTH-04 | Xác thực | #1 POST /api/auth/register | Mật khẩu có chữ có dấu → 400 | password = Matkhẩu123 | 400 VALIDATION_ERROR, fieldErrors.password | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-AUTH-05 | Xác thực | #1 POST /api/auth/register | Email đã đăng ký → 409 | email của người bán A | 409 CONFLICT | HTTP 409 CONFLICT | Đạt |
| TC-AUTH-06 | Xác thực | #2 POST /api/auth/login | Đăng nhập đúng → 200, lưu token | email/mật khẩu người bán A | 200; tokenType Bearer, expiresIn 1800, user.role USER | HTTP 200 | Đạt |
| TC-AUTH-07 | Xác thực | #2 POST /api/auth/login | Sai mật khẩu → 401 | email B, mật khẩu sai | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-AUTH-08 | Xác thực | #2 POST /api/auth/login | Email chưa đăng ký → 401, cùng thông báo với sai mật khẩu | email ngẫu nhiên chưa đăng ký | 401 UNAUTHORIZED, message giống ca sai mật khẩu | HTTP 401 UNAUTHORIZED | Đạt |
| TC-AUTH-09 | Xác thực | #2 POST /api/auth/login | Thiếu mật khẩu → 400 | không có password | 400 VALIDATION_ERROR, fieldErrors.password | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-AUTH-10 | Xác thực | #2 POST /api/auth/login | Sai quá 5 lần trong 15 phút → 429 | email ngẫu nhiên, đã sai 5 lần trước đó (pre-request) | 429 TOO_MANY_ATTEMPTS, message nêu số phút chờ | HTTP 429 TOO_MANY_ATTEMPTS | Đạt |
| TC-AUTH-11 | Xác thực | #4 GET /api/products (A.1 xác thực) | Token sai chữ ký → 401 | Authorization: Bearer <token giả> | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-AUTH-12 | Xác thực | #44 GET /api/auth/features | Đọc cờ chức năng → 200 | Không cần token | 200; passwordReset, googleLogin kiểu boolean; googleClientId null khi googleLogin = false | HTTP 200 | Đạt |
| TC-AUTH-13 | Xác thực | #45 POST /api/auth/forgot-password | Gửi yêu cầu với email chưa đăng ký → 200, thông báo chung | email ngẫu nhiên chưa đăng ký (không gửi thư thật) | Chức năng bật: 200 + đúng thông báo chung A.1.4; tắt: 404 NOT_FOUND | HTTP 200 | Đạt |
| TC-AUTH-14 | Xác thực | #45 POST /api/auth/forgot-password | Email sai định dạng → 400 | email = abc | 400 VALIDATION_ERROR, fieldErrors.email | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-AUTH-15 | Xác thực | #45 POST /api/auth/forgot-password | Quá 5 yêu cầu/15 phút cho một email → 429 | email ngẫu nhiên, đã gửi 5 yêu cầu trước đó | Chức năng bật: 429 TOO_MANY_ATTEMPTS; tắt: 404 | HTTP 429 TOO_MANY_ATTEMPTS | Đạt |
| TC-AUTH-16 | Xác thực | #46 POST /api/auth/reset-password | Token đặt lại không tồn tại → 400 INVALID_STATE | token ngẫu nhiên, newPassword hợp lệ | Chức năng bật: 400 INVALID_STATE "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn"; tắt: 404 | HTTP 400 INVALID_STATE | Đạt |
| TC-AUTH-17 | Xác thực | #46 POST /api/auth/reset-password | Mật khẩu mới yếu → 400 | newPassword = 123 | 400 VALIDATION_ERROR, fieldErrors.newPassword | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-AUTH-18 | Xác thực | #47 POST /api/auth/google | ID token Google giả | idToken = id-token-gia | Chức năng tắt: 404 NOT_FOUND; bật: 401 UNAUTHORIZED | HTTP 404 NOT_FOUND | Đạt |
| TC-AUTH-19 | Xác thực | #47 POST /api/auth/google | Thiếu idToken → 400 | body {} | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-AUTH-20 | Xác thực | #48 DELETE /api/account (đã bỏ) | Người bán gọi API đã bỏ → 404, không xóa dữ liệu | Token A, mật khẩu đúng | 404 NOT_FOUND "Không tìm thấy đường dẫn"; tài khoản A vẫn dùng được | HTTP 404 NOT_FOUND | Đạt |
| TC-AUTH-21 | Xác thực | #48 DELETE /api/account (đã bỏ) | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-AUTH-22 | Xác thực | #48 DELETE /api/account (đã bỏ) | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |

## Kho sản phẩm

| Mã TC | Nhóm chức năng | API | Mô tả | Dữ liệu vào | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|---|---|---|
| TC-CAT-01 | Kho sản phẩm | #49 GET /api/catalog | Danh sách kho mặc định → 200, sắp xếp theo điểm | Không query | 200; catalogSize = số phần tử (V2.12: 132 sau khi đồng bộ seed), mọi category thuộc 15 danh mục F.8, usdVndRate 26050, rateDate 2026-10-22; overallScore giảm dần; catalogRank đúng | HTTP 200 | Đạt |
| TC-CAT-02 | Kho sản phẩm | #49 GET /api/catalog | sort=price → giá gợi ý tăng dần | sort=price | 200; suggestedPrice tăng dần | HTTP 200 | Đạt |
| TC-CAT-03 | Kho sản phẩm | #49 GET /api/catalog | Lọc category=Nhẫn → chỉ Nhẫn, catalogSize vẫn là tổng kho | category=Nhẫn | 200; mọi phần tử category = Nhẫn; catalogSize ≥ số phần tử | HTTP 200 | Đạt |
| TC-CAT-23 | Kho sản phẩm | #49 GET /api/catalog | Lọc category=Thú cưng (ngành mới V2.12) → chỉ Thú cưng, catalogSize vẫn là tổng kho | category=Thú cưng | 200; có ít nhất 1 phần tử; mọi phần tử category = Thú cưng; catalogSize = tổng kho ở TC-CAT-01 (không đổi theo bộ lọc) | HTTP 200 | Đạt |
| TC-CAT-20 | Kho sản phẩm | #49 GET /api/catalog | q tiếng Việt tìm theo nameVi (Kho chưa có tên Việt thì tìm theo tên gốc) (V2.11) | q = nameVi của một sản phẩm kho; Kho chưa có nameVi (seed trước V2.11) thì q = name gốc | 200; kết quả có đúng sản phẩm đó; mọi phần tử có khóa nameVi, descriptionVi | HTTP 200 | Đạt |
| TC-CAT-21 | Kho sản phẩm | #49 GET /api/catalog | sort=name → A–Z theo tên đang hiển thị (nameVi, không có thì name), trùng tên thì id tăng dần (V2.11) | sort=name | 200; thứ tự theo COALESCE(nameVi, name), không phân biệt hoa thường/dấu; catalogSize = số phần tử | HTTP 200 | Đạt |
| TC-CAT-04 | Kho sản phẩm | #49 GET /api/catalog | sort không hợp lệ → 400 | sort=abc | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-CAT-05 | Kho sản phẩm | #49 GET /api/catalog | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-CAT-06 | Kho sản phẩm | #49 GET /api/catalog | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-CAT-07 | Kho sản phẩm | #50 GET /api/catalog/{id} | Chi tiết sản phẩm kho → 200 | id sản phẩm kho chưa chọn | 200; có description, usdVndRate, rateDate, referenceId là chuỗi | HTTP 200 | Đạt |
| TC-CAT-08 | Kho sản phẩm | #50 GET /api/catalog/{id} | Sản phẩm kho không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-CAT-09 | Kho sản phẩm | #50 GET /api/catalog/{id} | id không phải số → 400 | id = abc | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-CAT-10 | Kho sản phẩm | #50 GET /api/catalog/{id} | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-CAT-11 | Kho sản phẩm | #50 GET /api/catalog/{id} | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-CAT-12 | Kho sản phẩm | #51 POST /api/catalog/{id}/adopt | Chọn sản phẩm kho không gửi giá → 201, giá = giá gợi ý, tự gắn nguồn CJ | Không body | 201; referenceId khác null, cost null, price = suggestedPrice; có 1 nguồn CJ Dropshipping với sourcePrice = sourceCost | HTTP 201 | Đạt |
| TC-CAT-13 | Kho sản phẩm | #51 POST /api/catalog/{id}/adopt | Chọn lại sản phẩm đã chọn → 409 | id đã chọn ở ca trước | 409 CONFLICT "Sản phẩm này đã có trong danh sách của bạn" | HTTP 409 CONFLICT | Đạt |
| TC-CAT-14 | Kho sản phẩm | #51 POST /api/catalog/{id}/adopt | Chọn với giá tự đặt → 201, price theo người dùng | price = 450000 | 201; price = 450000 | HTTP 201 | Đạt |
| TC-CAT-15 | Kho sản phẩm | #51 POST /api/catalog/{id}/adopt | Giá âm → 400 | price = -1 | 400 VALIDATION_ERROR, fieldErrors.price | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-CAT-16 | Kho sản phẩm | #51 POST /api/catalog/{id}/adopt | Sản phẩm kho không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-CAT-17 | Kho sản phẩm | #51 POST /api/catalog/{id}/adopt | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-CAT-18 | Kho sản phẩm | #51 POST /api/catalog/{id}/adopt | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-CAT-19 | Kho sản phẩm | #49 GET /api/catalog | adoptedProductId chỉ thấy của chính mình (A thấy, B không) | Token B, sau khi A chọn sản phẩm kho | 200; với B adoptedProductId của món A vừa chọn = null; với A = id sản phẩm A | HTTP 200 | Đạt |
| TC-CAT-22 | Kho sản phẩm | #51 POST /api/catalog/{id}/adopt | Chọn sản phẩm kho → tên, mô tả là bản tiếng Việt nếu có, không có thì bản gốc (V2.11) | Một sản phẩm kho A chưa chọn (ưu tiên món có nameVi), không body | 201; name = nameVi ?? name, description = descriptionVi ?? description của #50; referenceId = pid kho | HTTP 201 | Đạt |
| TC-CAT-24 | Kho sản phẩm | #51 POST /api/catalog/{id}/adopt | Chọn sản phẩm ngành mới (V2.12) → tên, mô tả tiếng Việt, category là tên ngành | Một sản phẩm kho A chưa chọn thuộc 10 ngành mới (ưu tiên Thú cưng), không body | 201; name = nameVi, description = descriptionVi của #50 (khác rỗng); category = tên ngành; referenceId = pid kho | HTTP 201 | Đạt |

## Sản phẩm

| Mã TC | Nhóm chức năng | API | Mô tả | Dữ liệu vào | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|---|---|---|
| TC-PRD-01 | Sản phẩm | #3 POST /api/products | Tạo sản phẩm → 201, bỏ qua cost/referenceId từ client | name có khoảng trắng hai đầu, category rỗng, gửi kèm cost và referenceId | 201; name đã bỏ khoảng trắng; category = null; cost = null; referenceId = null | HTTP 201 | Đạt |
| TC-PRD-02 | Sản phẩm | #3 POST /api/products | Thiếu tên → 400 | không có name | 400 VALIDATION_ERROR, fieldErrors.name | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-PRD-03 | Sản phẩm | #3 POST /api/products | Giá bằng 0 → 400 | price = 0 | 400 VALIDATION_ERROR, fieldErrors.price | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-PRD-04 | Sản phẩm | #3 POST /api/products | Giá 3 chữ số lẻ → 400 | price = 1.234 | 400 VALIDATION_ERROR, fieldErrors.price | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-PRD-05 | Sản phẩm | #3 POST /api/products | JSON sai cú pháp → 400 | body JSON hỏng | 400 VALIDATION_ERROR "Dữ liệu gửi lên không đúng định dạng JSON" | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-PRD-06 | Sản phẩm | #3 POST /api/products | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-PRD-07 | Sản phẩm | #3 POST /api/products | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-PRD-08 | Sản phẩm | #4 GET /api/products | Danh sách sản phẩm của A → 200, mới nhất trước, có trường tóm tắt | Token A | 200; chứa P1; createdAt giảm dần; có overallScore, rank, analyzedCount, sourceCount, latestContentStatus, readyContentId | HTTP 200 | Đạt |
| TC-PRD-09 | Sản phẩm | #4 GET /api/products | IDOR: danh sách của B không chứa sản phẩm của A | Token B | 200; không có P1 của A | HTTP 200 | Đạt |
| TC-PRD-10 | Sản phẩm | #4 GET /api/products | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-PRD-11 | Sản phẩm | #4 GET /api/products | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-PRD-12 | Sản phẩm | #5 GET /api/products/{id} | Chi tiết P1 → 200, sourceCount = 1 | id P1 | 200; id, name, price; sourceCount = 1 (nguồn gắn ở bước chuẩn bị); chưa phân tích: overallScore = null | HTTP 200 | Đạt |
| TC-PRD-13 | Sản phẩm | #5 GET /api/products/{id} | Sản phẩm không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-PRD-14 | Sản phẩm | #5 GET /api/products/{id} | IDOR: người bán B truy cập sản phẩm của A → 404 | Token B, id sản phẩm của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-PRD-15 | Sản phẩm | #5 GET /api/products/{id} | id không phải số → 400 | id = abc | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-PRD-16 | Sản phẩm | #5 GET /api/products/{id} | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-PRD-17 | Sản phẩm | #5 GET /api/products/{id} | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-PRD-18 | Sản phẩm | #6 PUT /api/products/{id} | Sửa sản phẩm → 200, thay toàn bộ trường | name, price mới, không gửi description, gửi kèm referenceId | 200; giá trị mới; description = null; referenceId vẫn null | HTTP 200 | Đạt |
| TC-PRD-19 | Sản phẩm | #6 PUT /api/products/{id} | Tên dài 256 ký tự → 400 | name 256 ký tự | 400 VALIDATION_ERROR, fieldErrors.name | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-PRD-20 | Sản phẩm | #6 PUT /api/products/{id} | Sản phẩm không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-PRD-21 | Sản phẩm | #6 PUT /api/products/{id} | IDOR: người bán B truy cập sản phẩm của A → 404 | Token B, id sản phẩm của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-PRD-22 | Sản phẩm | #6 PUT /api/products/{id} | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-PRD-23 | Sản phẩm | #6 PUT /api/products/{id} | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-PRD-24 | Sản phẩm | #7 DELETE /api/products/{id} | IDOR: người bán B truy cập sản phẩm của A → 404 | Token B, id sản phẩm của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-PRD-25 | Sản phẩm | #7 DELETE /api/products/{id} | Xóa sản phẩm chưa có dữ liệu liên quan → 204 | id sản phẩm tạo ở #3 | 204; GET lại → 404 | HTTP 204 | Đạt |
| TC-PRD-26 | Sản phẩm | #7 DELETE /api/products/{id} | Xóa sản phẩm đã có chi phí → 409 | Sản phẩm có 1 khoản chi phí (tạo ở pre-request) | 409 CONFLICT, message chỉ nêu "chi phí" | HTTP 409 CONFLICT | Đạt |
| TC-PRD-27 | Sản phẩm | #7 DELETE /api/products/{id} | Sản phẩm không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-PRD-28 | Sản phẩm | #7 DELETE /api/products/{id} | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-PRD-29 | Sản phẩm | #7 DELETE /api/products/{id} | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |

## Nhà cung cấp

| Mã TC | Nhóm chức năng | API | Mô tả | Dữ liệu vào | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|---|---|---|
| TC-SUP-01 | Nhà cung cấp | #9 GET /api/suppliers | Danh sách nhà cung cấp đang dùng → 200 | Token A | 200; có NCC test đang dùng và CJ; không có NCC đã ngừng; mọi phần tử active = true; có productCount, không có linkedProductCount | HTTP 200 | Đạt |
| TC-SUP-02 | Nhà cung cấp | #9 GET /api/suppliers | productCount tính theo người gọi: B chưa gắn CJ → 0 | Token B | 200; productCount của CJ = 0 | HTTP 200 | Đạt |
| TC-SUP-03 | Nhà cung cấp | #9 GET /api/suppliers | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-SUP-04 | Nhà cung cấp | #9 GET /api/suppliers | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-SUP-05 | Nhà cung cấp | #52 GET /api/suppliers/{id} | Hồ sơ NCC đang dùng → 200, đủ trường SupplierDetail | id NCC test đang dùng | 200; 21 trường A.5 + productCount; mảng luôn là mảng; không có linkedProductCount | HTTP 200 | Đạt |
| TC-SUP-06 | Nhà cung cấp | #52 GET /api/suppliers/{id} | NCC đã ngừng nhưng A còn sản phẩm gắn → 200 | id NCC đã ngừng, P1 của A đang gắn | 200; active = false; productCount = 1 | HTTP 200 | Đạt |
| TC-SUP-07 | Nhà cung cấp | #52 GET /api/suppliers/{id} | NCC đã ngừng, B không gắn sản phẩm nào → 404 | Token B, id NCC đã ngừng | 404 NOT_FOUND "Không tìm thấy nhà cung cấp" | HTTP 404 NOT_FOUND | Đạt |
| TC-SUP-08 | Nhà cung cấp | #52 GET /api/suppliers/{id} | Nhà cung cấp không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-SUP-09 | Nhà cung cấp | #52 GET /api/suppliers/{id} | id không phải số → 400 | id = abc | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-SUP-10 | Nhà cung cấp | #52 GET /api/suppliers/{id} | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-SUP-11 | Nhà cung cấp | #52 GET /api/suppliers/{id} | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-SUP-12 | Nhà cung cấp | #8 POST /api/suppliers (đã bỏ) | Người bán tạo nhà cung cấp → 405 | Token A | 405 METHOD_NOT_ALLOWED | HTTP 405 METHOD_NOT_ALLOWED | Đạt |
| TC-SUP-13 | Nhà cung cấp | #10 PUT /api/suppliers/{id} (đã bỏ) | Người bán sửa nhà cung cấp → 405 | Token A | 405 METHOD_NOT_ALLOWED | HTTP 405 METHOD_NOT_ALLOWED | Đạt |
| TC-SUP-14 | Nhà cung cấp | #11 DELETE /api/suppliers/{id} (đã bỏ) | Người bán xóa nhà cung cấp → 405 | Token A | 405 METHOD_NOT_ALLOWED | HTTP 405 METHOD_NOT_ALLOWED | Đạt |

## Nguồn hàng

| Mã TC | Nhóm chức năng | API | Mô tả | Dữ liệu vào | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|---|---|---|
| TC-SRC-01 | Nguồn hàng | #12 POST /api/products/{productId}/suppliers | Gắn NCC đang dùng → 201 | supplierId NCC đang dùng, sourcePrice 180000 | 201; productId, supplier {id, name, active: true}, sourcePrice 180000 | HTTP 201 | Đạt |
| TC-SRC-02 | Nguồn hàng | #12 POST /api/products/{productId}/suppliers | Gắn trùng cặp sản phẩm – NCC → 409 | Cùng supplierId lần 2 | 409 CONFLICT | HTTP 409 CONFLICT | Đạt |
| TC-SRC-03 | Nguồn hàng | #12 POST /api/products/{productId}/suppliers | Gắn NCC đã ngừng → 400 INVALID_STATE | supplierId NCC đã ngừng | 400 INVALID_STATE "Nhà cung cấp đã ngừng sử dụng" | HTTP 400 INVALID_STATE | Đạt |
| TC-SRC-04 | Nguồn hàng | #12 POST /api/products/{productId}/suppliers | NCC không tồn tại → 404 | supplierId = 999999999 | 404 NOT_FOUND "Không tìm thấy nhà cung cấp" | HTTP 404 NOT_FOUND | Đạt |
| TC-SRC-05 | Nguồn hàng | #12 POST /api/products/{productId}/suppliers | Giá nguồn âm → 400 | sourcePrice = -5 | 400 VALIDATION_ERROR, fieldErrors.sourcePrice | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-SRC-06 | Nguồn hàng | #12 POST /api/products/{productId}/suppliers | Thiếu supplierId → 400 | không có supplierId | 400 VALIDATION_ERROR, fieldErrors.supplierId | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-SRC-07 | Nguồn hàng | #12 POST /api/products/{productId}/suppliers | IDOR: người bán B truy cập sản phẩm của A → 404 | Token B, id sản phẩm của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-SRC-08 | Nguồn hàng | #12 POST /api/products/{productId}/suppliers | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-SRC-09 | Nguồn hàng | #12 POST /api/products/{productId}/suppliers | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-SRC-10 | Nguồn hàng | #13 GET /api/products/{productId}/suppliers | Danh sách nguồn của P1 → 200, gồm nguồn tới NCC đã ngừng | id P1 | 200; 2 nguồn, mới nhất trước; nguồn tới NCC đã ngừng có supplier.active = false | HTTP 200 | Đạt |
| TC-SRC-11 | Nguồn hàng | #13 GET /api/products/{productId}/suppliers | IDOR: người bán B truy cập nguồn hàng của sản phẩm của A → 404 | Token B, id nguồn hàng của sản phẩm của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-SRC-12 | Nguồn hàng | #13 GET /api/products/{productId}/suppliers | Sản phẩm không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-SRC-13 | Nguồn hàng | #13 GET /api/products/{productId}/suppliers | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-SRC-14 | Nguồn hàng | #13 GET /api/products/{productId}/suppliers | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-SRC-15 | Nguồn hàng | #14 PUT /api/product-suppliers/{id} | Sửa giá nguồn → 200 | sourcePrice = 175000 | 200; sourcePrice = 175000 | HTTP 200 | Đạt |
| TC-SRC-16 | Nguồn hàng | #14 PUT /api/product-suppliers/{id} | Sửa giá nguồn tới NCC đã ngừng vẫn được → 200 | liên kết tới NCC đã ngừng, sourcePrice 165000 | 200; sourcePrice = 165000, supplier.active = false | HTTP 200 | Đạt |
| TC-SRC-17 | Nguồn hàng | #14 PUT /api/product-suppliers/{id} | Giá nguồn bằng 0 → 400 | sourcePrice = 0 | 400 VALIDATION_ERROR, fieldErrors.sourcePrice | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-SRC-18 | Nguồn hàng | #14 PUT /api/product-suppliers/{id} | IDOR: người bán B truy cập liên kết nguồn của A → 404 | Token B, id liên kết nguồn của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-SRC-19 | Nguồn hàng | #14 PUT /api/product-suppliers/{id} | Liên kết nguồn không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-SRC-20 | Nguồn hàng | #14 PUT /api/product-suppliers/{id} | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-SRC-21 | Nguồn hàng | #14 PUT /api/product-suppliers/{id} | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-SRC-22 | Nguồn hàng | #16 POST /api/product-suppliers/{id}/apply-cost | Áp giá nguồn làm giá vốn → 200, cost = sourcePrice | liên kết sourcePrice 175000 | 200; Product với cost = 175000 | HTTP 200 | Đạt |
| TC-SRC-23 | Nguồn hàng | #14 PUT /api/product-suppliers/{id} | Sửa giá nguồn không tự đổi giá vốn | Pre-request: sửa sourcePrice 175000 → 170000; rồi GET #5 | 200; cost vẫn = 175000 | HTTP 200 | Đạt |
| TC-SRC-24 | Nguồn hàng | #16 POST /api/product-suppliers/{id}/apply-cost | Áp giá vốn từ nguồn tới NCC đã ngừng vẫn được → 200 | liên kết tới NCC đã ngừng (165000) | 200; cost = 165000 | HTTP 200 | Đạt |
| TC-SRC-25 | Nguồn hàng | #16 POST /api/product-suppliers/{id}/apply-cost | IDOR: người bán B truy cập liên kết nguồn của A → 404 | Token B, id liên kết nguồn của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-SRC-26 | Nguồn hàng | #16 POST /api/product-suppliers/{id}/apply-cost | Liên kết nguồn không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-SRC-27 | Nguồn hàng | #16 POST /api/product-suppliers/{id}/apply-cost | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-SRC-28 | Nguồn hàng | #16 POST /api/product-suppliers/{id}/apply-cost | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-SRC-29 | Nguồn hàng | #15 DELETE /api/product-suppliers/{id} | IDOR: người bán B truy cập liên kết nguồn của A → 404 | Token B, id liên kết nguồn của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-SRC-30 | Nguồn hàng | #15 DELETE /api/product-suppliers/{id} | Gỡ nguồn → 204, giá vốn đã chụp giữ nguyên | liên kết tới NCC đã ngừng | 204; P1 còn 1 nguồn; cost vẫn = 165000 | HTTP 204 | Đạt |
| TC-SRC-31 | Nguồn hàng | #15 DELETE /api/product-suppliers/{id} | Gỡ lại liên kết đã gỡ → 404 | id vừa gỡ | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-SRC-32 | Nguồn hàng | #15 DELETE /api/product-suppliers/{id} | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-SRC-33 | Nguồn hàng | #15 DELETE /api/product-suppliers/{id} | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |

## Phân tích AI

| Mã TC | Nhóm chức năng | API | Mô tả | Dữ liệu vào | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|---|---|---|
| TC-RES-01 | Phân tích AI | #17 POST /api/products/{id}/analyze | Phân tích P1 → 200, ghi ai_usage_logs thành công | id P1 (có 1 nguồn, cost 165000) | 200; điểm trong 0–100; similarProducts là mảng ≤ 10; rank ≥ 1; analyzedAt; #43 PRODUCT_RESEARCH +1 thành công | HTTP 200 | Đạt |
| TC-RES-02 | Phân tích AI | #17 POST /api/products/{id}/analyze | Phân tích lại → vẫn 200 (UPSERT) | id P1 lần 2 | 200 (không phải 201) | HTTP 200 | Đạt |
| TC-RES-16 | Phân tích AI | #17 POST /api/products/{id}/analyze | Phân tích: luôn có scoreBreakdown, explanations; AI bật giải thích thì đúng dạng (V2.11) | id P1; AI Service thật, RESEARCH_INCLUDE_EXPLANATION bật hoặc tắt | 200; có 2 khóa scoreBreakdown, explanations. AI tắt giải thích: cả hai null. AI bật: 3 phần tử profit, demand, competition, points trong 0..maxPoints, tổng ≈ overallScore, 4–6 câu; #43 PRODUCT_RESEARCH +1 thành công | HTTP 200 | Đạt |
| TC-RES-03 | Phân tích AI | #17 POST /api/products/{id}/analyze | Sản phẩm thuộc nhóm cấm → 422, xóa kết quả cũ, ghi log | Sản phẩm đã phân tích được, sau đó đổi tên thành "Thuốc lá điện tử …" | 422 PRODUCT_PROHIBITED, message từ AI Service; #43 PRODUCT_RESEARCH +1 thất bại | HTTP 422 PRODUCT_PROHIBITED | Đạt |
| TC-RES-04 | Phân tích AI | #18 GET /api/products/{id}/analysis | Sau 422 PRODUCT_PROHIBITED, kết quả phân tích đã bị xóa → 404 | id sản phẩm bị chặn ở ca trước | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-RES-05 | Phân tích AI | #17 POST /api/products/{id}/analyze | IDOR: B phân tích sản phẩm của A → 404, không gọi AI | Token B, id P1 | 404 NOT_FOUND; #43 PRODUCT_RESEARCH không tăng | HTTP 404 NOT_FOUND | Đạt |
| TC-RES-06 | Phân tích AI | #17 POST /api/products/{id}/analyze | Sản phẩm không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-RES-07 | Phân tích AI | #17 POST /api/products/{id}/analyze | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-RES-08 | Phân tích AI | #17 POST /api/products/{id}/analyze | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-RES-09 | Phân tích AI | #18 GET /api/products/{id}/analysis | Đọc kết quả phân tích → 200 | id P1 | 200; overallScore = lần phân tích gần nhất; rank ≥ 1 | HTTP 200 | Đạt |
| TC-RES-17 | Phân tích AI | #18 GET /api/products/{id}/analysis | Đọc kết quả: scoreBreakdown, explanations khớp lần phân tích gần nhất (V2.11) | id P1 (sau TC-RES-16) | 200; có 2 khóa scoreBreakdown, explanations; giá trị bằng đúng response #17 gần nhất (null nếu lần đó không có) | HTTP 200 | Đạt |
| TC-RES-10 | Phân tích AI | #18 GET /api/products/{id}/analysis | Sản phẩm chưa phân tích → 404 | Sản phẩm mới tạo | 404 NOT_FOUND "Sản phẩm chưa được phân tích" | HTTP 404 NOT_FOUND | Đạt |
| TC-RES-11 | Phân tích AI | #18 GET /api/products/{id}/analysis | IDOR: người bán B truy cập kết quả phân tích của A → 404 | Token B, id kết quả phân tích của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-RES-12 | Phân tích AI | #18 GET /api/products/{id}/analysis | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-RES-13 | Phân tích AI | #18 GET /api/products/{id}/analysis | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-RES-14 | Phân tích AI | #5 GET /api/products/{id} | Sau phân tích, chi tiết sản phẩm có overallScore, rank, analyzedCount | id P1 đã phân tích | 200; overallScore = điểm phân tích; rank ≥ 1; analyzedCount ≥ rank | HTTP 200 | Đạt |
| TC-RES-15 | Phân tích AI | #17 POST /api/products/{id}/analyze | AI Service tắt → 503, ghi log thất bại, giữ kết quả cũ | Đã dừng AI Service; sản phẩm đã có kết quả phân tích | 503 AI_SERVICE_UNAVAILABLE; #43 PRODUCT_RESEARCH +1 thất bại; #18 vẫn trả kết quả cũ | HTTP 503 AI_SERVICE_UNAVAILABLE | Đạt |
| TC-RES-18 | Phân tích AI | #17 POST /api/products/{id}/analyze | WireMock: AI trả đủ scoreBreakdown, explanations, nameVi → 200, lưu và trả đúng (V2.11) | Sản phẩm tên có [EXPLAIN] (mapping research-14-explain.json) | 200; scoreBreakdown 4,86 / 13,27 / 16,52, overallScore 34,65; 5 câu giải thích; similarProducts[0].nameVi có, [1] không có; #43 PRODUCT_RESEARCH +1 thành công | HTTP 200 | Đạt |
| TC-RES-19 | Phân tích AI | #18 GET /api/products/{id}/analysis | WireMock: đọc lại đúng phần giải thích đã lưu (V2.11) | Sản phẩm [EXPLAIN] sau TC-RES-18 | 200; scoreBreakdown, explanations, similarProducts[].nameVi giống response #17 | HTTP 200 | Đạt |
| TC-RES-20 | Phân tích AI | #17 POST /api/products/{id}/analyze | WireMock: AI không trả phần giải thích → 200, scoreBreakdown và explanations null (V2.11) | Sản phẩm không đánh dấu (mapping research-1-ok.json) | 200; scoreBreakdown = null, explanations = null; #18 cũng null | HTTP 200 | Đạt |
| TC-RES-21 | Phân tích AI | #17 POST /api/products/{id}/analyze | WireMock: phân tích lại sản phẩm đã có giải thích, lần này AI không trả → ghi đè NULL (V2.11) | Sản phẩm [EXPLAIN] đổi tên bỏ dấu [EXPLAIN] (#6), phân tích lại | 200; scoreBreakdown = null, explanations = null; #18 null (không giữ giá trị cũ) | HTTP 200 | Đạt |
| TC-RES-22 | Phân tích AI | #17 POST /api/products/{id}/analyze | WireMock: chỉ có scoreBreakdown, thiếu explanations → 502, không lưu, ghi log thất bại (V2.11) | Sản phẩm tên có [HALF] (mapping research-15-explain-half.json) | 502 AI_SERVICE_ERROR; #18 → 404 (không lưu); #43 PRODUCT_RESEARCH +1 thất bại | HTTP 502 AI_SERVICE_ERROR | Đạt |
| TC-RES-23 | Phân tích AI | #17 POST /api/products/{id}/analyze | WireMock: tổng points lệch overallScore quá 0,05 → 502, không lưu (V2.11) | Sản phẩm tên có [SUMOFF] (mapping research-16-explain-sum.json: tổng 34,75, overallScore 34,65) | 502 AI_SERVICE_ERROR; #18 → 404; #43 PRODUCT_RESEARCH +1 thất bại | HTTP 502 AI_SERVICE_ERROR | Đạt |

## Nội dung AI

| Mã TC | Nhóm chức năng | API | Mô tả | Dữ liệu vào | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|---|---|---|
| TC-CON-01 | Nội dung AI | #19 POST /api/products/{id}/contents | Sinh nội dung → 201 DRAFT, ghi ai_usage_logs thành công | contentType = generate | 201; status DRAFT; title, description; keywords, hashtags, missingInfo là mảng; #43 CONTENT_GENERATION +1 thành công | HTTP 201 | Đạt |
| TC-CON-02 | Nội dung AI | #19 POST /api/products/{id}/contents | contentType không hỗ trợ → 400, không gọi AI | contentType = rewrite | 400 VALIDATION_ERROR; #43 CONTENT_GENERATION không tăng | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-CON-03 | Nội dung AI | #19 POST /api/products/{id}/contents | Sản phẩm thuộc nhóm cấm → 422, không lưu nội dung, ghi log | Sản phẩm "Thuốc lá điện tử …" | 422 PRODUCT_PROHIBITED; không có Content mới; #43 CONTENT_GENERATION +1 thất bại | HTTP 422 PRODUCT_PROHIBITED | Đạt |
| TC-CON-04 | Nội dung AI | #19 POST /api/products/{id}/contents | IDOR: người bán B truy cập sản phẩm của A → 404 | Token B, id sản phẩm của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-CON-05 | Nội dung AI | #19 POST /api/products/{id}/contents | Sản phẩm không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-CON-06 | Nội dung AI | #19 POST /api/products/{id}/contents | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-CON-07 | Nội dung AI | #19 POST /api/products/{id}/contents | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-CON-08 | Nội dung AI | #20 GET /api/products/{id}/contents | Danh sách nội dung → 200, mới nhất trước | id P1 | 200; phần tử đầu là nội dung vừa tạo; không có missingInfo | HTTP 200 | Đạt |
| TC-CON-09 | Nội dung AI | #20 GET /api/products/{id}/contents | IDOR: người bán B truy cập nội dung của sản phẩm của A → 404 | Token B, id nội dung của sản phẩm của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-CON-10 | Nội dung AI | #20 GET /api/products/{id}/contents | Sản phẩm không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-CON-11 | Nội dung AI | #20 GET /api/products/{id}/contents | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-CON-12 | Nội dung AI | #20 GET /api/products/{id}/contents | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-CON-13 | Nội dung AI | #21 PUT /api/contents/{id} | Sửa nội dung DRAFT → 200, vẫn DRAFT | title có khoảng trắng, description chứa "hotline" và số điện thoại (dùng cho #25) | 200; DRAFT; title, keywords đã bỏ khoảng trắng hai đầu | HTTP 200 | Đạt |
| TC-CON-14 | Nội dung AI | #21 PUT /api/contents/{id} | Tiêu đề rỗng → 400 | title chỉ có khoảng trắng | 400 VALIDATION_ERROR, fieldErrors.title | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-CON-15 | Nội dung AI | #21 PUT /api/contents/{id} | Từ khóa chứa dấu phẩy → 400 | keywords = ["nhẫn, bạc"] | 400 VALIDATION_ERROR, fieldErrors keywords[0] | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-CON-16 | Nội dung AI | #21 PUT /api/contents/{id} | IDOR: người bán B truy cập nội dung của A → 404 | Token B, id nội dung của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-CON-17 | Nội dung AI | #21 PUT /api/contents/{id} | Nội dung không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-CON-18 | Nội dung AI | #21 PUT /api/contents/{id} | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-CON-19 | Nội dung AI | #21 PUT /api/contents/{id} | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-CON-20 | Nội dung AI | #22 POST /api/contents/{id}/ready | DRAFT → READY | Nội dung đang DRAFT | 200; status READY | HTTP 200 | Đạt |
| TC-CON-21 | Nội dung AI | #22 POST /api/contents/{id}/ready | READY → READY → 400 INVALID_STATE | Nội dung đang READY | 400 INVALID_STATE | HTTP 400 INVALID_STATE | Đạt |
| TC-CON-22 | Nội dung AI | #21 PUT /api/contents/{id} | Sửa nội dung READY → tự về DRAFT | Nội dung đang READY | 200; status DRAFT | HTTP 200 | Đạt |
| TC-CON-23 | Nội dung AI | #22 POST /api/contents/{id}/ready | Đánh dấu sẵn sàng lại → READY; #5 trả readyContentId | Nội dung đang DRAFT | 200 READY; GET #5: readyContentId = id nội dung, latestContentStatus = READY | HTTP 200 | Đạt |
| TC-CON-24 | Nội dung AI | #22 POST /api/contents/{id}/ready | IDOR: người bán B truy cập nội dung của A → 404 | Token B, id nội dung của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-CON-25 | Nội dung AI | #22 POST /api/contents/{id}/ready | Nội dung không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-CON-26 | Nội dung AI | #22 POST /api/contents/{id}/ready | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-CON-27 | Nội dung AI | #22 POST /api/contents/{id}/ready | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-CON-28 | Nội dung AI | #23 POST /api/contents/{id}/archive | READY → ARCHIVED | Nội dung đang READY | 200; status ARCHIVED | HTTP 200 | Đạt |
| TC-CON-29 | Nội dung AI | #23 POST /api/contents/{id}/archive | ARCHIVED → ARCHIVED → 400 INVALID_STATE | Nội dung đang ARCHIVED | 400 INVALID_STATE | HTTP 400 INVALID_STATE | Đạt |
| TC-CON-30 | Nội dung AI | #22 POST /api/contents/{id}/ready | ARCHIVED → READY → 400 INVALID_STATE | Nội dung đang ARCHIVED | 400 INVALID_STATE | HTTP 400 INVALID_STATE | Đạt |
| TC-CON-31 | Nội dung AI | #23 POST /api/contents/{id}/archive | IDOR: người bán B truy cập nội dung của A → 404 | Token B, id nội dung của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-CON-32 | Nội dung AI | #23 POST /api/contents/{id}/archive | Nội dung không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-CON-33 | Nội dung AI | #23 POST /api/contents/{id}/archive | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-CON-34 | Nội dung AI | #23 POST /api/contents/{id}/archive | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-CON-35 | Nội dung AI | #24 POST /api/contents/{id}/restore | ARCHIVED → DRAFT | Nội dung đang ARCHIVED | 200; status DRAFT | HTTP 200 | Đạt |
| TC-CON-36 | Nội dung AI | #24 POST /api/contents/{id}/restore | DRAFT → restore → 400 INVALID_STATE | Nội dung đang DRAFT | 400 INVALID_STATE | HTTP 400 INVALID_STATE | Đạt |
| TC-CON-37 | Nội dung AI | #24 POST /api/contents/{id}/restore | IDOR: người bán B truy cập nội dung của A → 404 | Token B, id nội dung của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-CON-38 | Nội dung AI | #24 POST /api/contents/{id}/restore | Nội dung không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-CON-39 | Nội dung AI | #24 POST /api/contents/{id}/restore | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-CON-40 | Nội dung AI | #24 POST /api/contents/{id}/restore | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-CON-41 | Nội dung AI | #19 POST /api/products/{id}/contents | AI Service tắt → 503, không lưu nội dung, ghi log thất bại | Đã dừng AI Service | 503 AI_SERVICE_UNAVAILABLE; số nội dung không đổi; #43 CONTENT_GENERATION +1 thất bại | HTTP 503 AI_SERVICE_UNAVAILABLE | Đạt |

## Tuân thủ

| Mã TC | Nhóm chức năng | API | Mô tả | Dữ liệu vào | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|---|---|---|
| TC-CMP-01 | Tuân thủ | #25 POST /api/contents/{id}/compliance-check | Kiểm tra nội dung có hotline, số điện thoại → 201 ERROR | description: "Liên hệ hotline 0912345678 để được tư vấn." | 201; status ERROR; warningDetails có cảnh báo RULE CONTACT-INFO-*, severity ERROR; #43 COMPLIANCE_CHECK +1 thành công | HTTP 201 | Đạt |
| TC-CMP-02 | Tuân thủ | #25 POST /api/contents/{id}/compliance-check | IDOR: B kiểm tra nội dung của A → 404, không gọi AI | Token B, id nội dung của A | 404 NOT_FOUND; #43 COMPLIANCE_CHECK không tăng | HTTP 404 NOT_FOUND | Đạt |
| TC-CMP-03 | Tuân thủ | #25 POST /api/contents/{id}/compliance-check | Nội dung không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-CMP-04 | Tuân thủ | #25 POST /api/contents/{id}/compliance-check | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-CMP-05 | Tuân thủ | #25 POST /api/contents/{id}/compliance-check | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-CMP-06 | Tuân thủ | #26 GET /api/contents/{id}/compliance-checks | Lịch sử kiểm tra → 200, mới nhất trước | id nội dung | 200; phần tử đầu là lần kiểm tra vừa rồi; warningDetails là mảng | HTTP 200 | Đạt |
| TC-CMP-07 | Tuân thủ | #26 GET /api/contents/{id}/compliance-checks | IDOR: người bán B truy cập lịch sử kiểm tra của A → 404 | Token B, id lịch sử kiểm tra của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-CMP-08 | Tuân thủ | #26 GET /api/contents/{id}/compliance-checks | Nội dung không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-CMP-09 | Tuân thủ | #26 GET /api/contents/{id}/compliance-checks | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-CMP-10 | Tuân thủ | #26 GET /api/contents/{id}/compliance-checks | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-CMP-12 | Tuân thủ | #61 POST /api/contents/{contentId}/compliance-suggestions | Gợi ý sửa nội dung có hotline (AI thật) → 200, hoặc 503 khi Gemini không phục vụ được; không lưu kết quả | Token A, nội dung contentA (mô tả có hotline, số điện thoại); không có body; gọi AI Service thật | 200: contentId khớp; cảnh báo CONTACT-INFO-* mức ERROR; mọi cảnh báo có suggestion (null hoặc {text, start, end}) và severity; #43 COMPLIANCE_SUGGEST +1 thành công. Hoặc 503 AI_SERVICE_UNAVAILABLE (Gemini hết hạn mức), #43 COMPLIANCE_SUGGEST +1 thất bại. Cả hai: #26 không thêm bản ghi, trạng thái nội dung không đổi | HTTP 200 | Đạt |
| TC-CMP-13 | Tuân thủ | #61 POST /api/contents/{contentId}/compliance-suggestions | IDOR: người bán B xin gợi ý sửa nội dung của A → 404, không gọi AI | Token B, id nội dung của A | 404 NOT_FOUND (không lộ dữ liệu của A); #43 COMPLIANCE_SUGGEST không đổi | HTTP 404 NOT_FOUND | Đạt |
| TC-CMP-14 | Tuân thủ | #61 POST /api/contents/{contentId}/compliance-suggestions | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-CMP-15 | Tuân thủ | #61 POST /api/contents/{contentId}/compliance-suggestions | Sai vai trò: token Admin gọi Gợi ý sửa → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-CMP-11 | Tuân thủ | #25 POST /api/contents/{id}/compliance-check | AI Service tắt → 503, không lưu kết quả, ghi log thất bại | Đã dừng AI Service | 503 AI_SERVICE_UNAVAILABLE; lịch sử #26 không đổi; #43 COMPLIANCE_CHECK +1 thất bại | HTTP 503 AI_SERVICE_UNAVAILABLE | Đạt |
| TC-CMP-16 | Tuân thủ | #61 POST /api/contents/{contentId}/compliance-suggestions | WireMock: AI trả câu sửa cho mọi cảnh báo → 200, gắn severity, không lưu (V2.13) | Nội dung ví dụ C.4, tiêu đề có [SUGGEST] (mapping compliance-10-suggest-ok.json) | 200; status ERROR; 5 cảnh báo đều có suggestion và severity; câu sửa tiêu đề {Nhẫn bạc thời trang, 0, 17}; #26 rỗng; #43 COMPLIANCE_SUGGEST +1 thành công | HTTP 200 | Đạt |
| TC-CMP-17 | Tuân thủ | #61 POST /api/contents/{contentId}/compliance-suggestions | WireMock: một số cảnh báo không có câu sửa (suggestion null) → 200 (V2.13) | Nội dung ví dụ C.4, tiêu đề có [SUGGEST-NULL] (mapping compliance-11-suggest-null.json) | 200; suggestion null vẫn có trong JSON (không bị bỏ khóa); #43 COMPLIANCE_SUGGEST +1 thành công | HTTP 200 | Đạt |
| TC-CMP-18 | Tuân thủ | #61 POST /api/contents/{contentId}/compliance-suggestions | WireMock: suggestion.end vượt độ dài trường → 502, không trả câu sửa, ghi log thất bại (V2.13) | Nội dung ví dụ C.4, tiêu đề có [SUGGEST-BAD] (mapping compliance-12-suggest-bad.json) | 502 AI_SERVICE_ERROR (log ghi AI_INVALID_RESPONSE); #26 rỗng; #43 COMPLIANCE_SUGGEST +1 thất bại | HTTP 502 AI_SERVICE_ERROR | Đạt |
| TC-CMP-19 | Tuân thủ | #61 POST /api/contents/{contentId}/compliance-suggestions | WireMock: AI trả 503 LLM_UNAVAILABLE → 503, ghi log thất bại (V2.13) | Nội dung ví dụ C.4, tiêu đề có [SUGGEST-503] (mapping compliance-13-suggest-ai503.json) | 503 AI_SERVICE_UNAVAILABLE; #26 rỗng; #43 COMPLIANCE_SUGGEST +1 thất bại | HTTP 503 AI_SERVICE_UNAVAILABLE | Đạt |

## Tài chính

| Mã TC | Nhóm chức năng | API | Mô tả | Dữ liệu vào | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|---|---|---|
| TC-FIN-01 | Tài chính | #27 POST /api/products/{id}/costs | Thêm khoản chi phí → 201 | amount 300000, date hôm nay | 201; id, productId, amount 300000, description, date, createdAt | HTTP 201 | Đạt |
| TC-FIN-02 | Tài chính | #27 POST /api/products/{id}/costs | Thêm khoản chi phí 2 chữ số lẻ → 201 | amount 50000.55 | 201; amount = 50000.55 | HTTP 201 | Đạt |
| TC-FIN-03 | Tài chính | #27 POST /api/products/{id}/costs | Số tiền bằng 0 → 400 | amount = 0 | 400 VALIDATION_ERROR, fieldErrors.amount | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-FIN-04 | Tài chính | #27 POST /api/products/{id}/costs | Ngày ở tương lai → 400 | date = hôm nay + 2 ngày | 400 VALIDATION_ERROR, fieldErrors.date | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-FIN-05 | Tài chính | #27 POST /api/products/{id}/costs | Thiếu mô tả → 400 | không có description | 400 VALIDATION_ERROR, fieldErrors.description | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-FIN-06 | Tài chính | #27 POST /api/products/{id}/costs | Ngày sai định dạng → 400 | date = 22/11/2026 | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-FIN-07 | Tài chính | #27 POST /api/products/{id}/costs | IDOR: người bán B truy cập sản phẩm của A → 404 | Token B, id sản phẩm của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-FIN-08 | Tài chính | #27 POST /api/products/{id}/costs | Sản phẩm không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-FIN-09 | Tài chính | #27 POST /api/products/{id}/costs | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-FIN-10 | Tài chính | #27 POST /api/products/{id}/costs | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-FIN-11 | Tài chính | #28 GET /api/products/{id}/costs | Danh sách chi phí → 200, ngày giảm dần, cùng ngày id giảm dần | id sản phẩm tài chính | 200; 2 khoản; khoản tạo sau đứng trước | HTTP 200 | Đạt |
| TC-FIN-12 | Tài chính | #28 GET /api/products/{id}/costs | IDOR: người bán B truy cập chi phí của sản phẩm của A → 404 | Token B, id chi phí của sản phẩm của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-FIN-13 | Tài chính | #28 GET /api/products/{id}/costs | Sản phẩm không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-FIN-14 | Tài chính | #28 GET /api/products/{id}/costs | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-FIN-15 | Tài chính | #28 GET /api/products/{id}/costs | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-FIN-16 | Tài chính | #29 DELETE /api/costs/{id} | IDOR: người bán B truy cập khoản chi phí của A → 404 | Token B, id khoản chi phí của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-FIN-17 | Tài chính | #29 DELETE /api/costs/{id} | Xóa khoản chi phí → 204 | id khoản thứ 2 | 204; danh sách còn 1 khoản | HTTP 204 | Đạt |
| TC-FIN-18 | Tài chính | #29 DELETE /api/costs/{id} | Xóa lại khoản đã xóa → 404 | id vừa xóa | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-FIN-19 | Tài chính | #29 DELETE /api/costs/{id} | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-FIN-20 | Tài chính | #29 DELETE /api/costs/{id} | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-FIN-21 | Tài chính | #30 POST /api/products/{id}/revenues | Thêm khoản doanh thu → 201 | amount 200000, date hôm nay | 201; id, productId, amount 200000, description, date, createdAt | HTTP 201 | Đạt |
| TC-FIN-22 | Tài chính | #30 POST /api/products/{id}/revenues | Thêm khoản doanh thu 2 chữ số lẻ → 201 | amount 50000.55 | 201; amount = 50000.55 | HTTP 201 | Đạt |
| TC-FIN-23 | Tài chính | #30 POST /api/products/{id}/revenues | Số tiền bằng 0 → 400 | amount = 0 | 400 VALIDATION_ERROR, fieldErrors.amount | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-FIN-24 | Tài chính | #30 POST /api/products/{id}/revenues | Ngày ở tương lai → 400 | date = hôm nay + 2 ngày | 400 VALIDATION_ERROR, fieldErrors.date | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-FIN-25 | Tài chính | #30 POST /api/products/{id}/revenues | Thiếu mô tả → 400 | không có description | 400 VALIDATION_ERROR, fieldErrors.description | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-FIN-26 | Tài chính | #30 POST /api/products/{id}/revenues | Ngày sai định dạng → 400 | date = 22/11/2026 | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-FIN-27 | Tài chính | #30 POST /api/products/{id}/revenues | IDOR: người bán B truy cập sản phẩm của A → 404 | Token B, id sản phẩm của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-FIN-28 | Tài chính | #30 POST /api/products/{id}/revenues | Sản phẩm không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-FIN-29 | Tài chính | #30 POST /api/products/{id}/revenues | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-FIN-30 | Tài chính | #30 POST /api/products/{id}/revenues | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-FIN-31 | Tài chính | #31 GET /api/products/{id}/revenues | Danh sách doanh thu → 200, ngày giảm dần, cùng ngày id giảm dần | id sản phẩm tài chính | 200; 2 khoản; khoản tạo sau đứng trước | HTTP 200 | Đạt |
| TC-FIN-32 | Tài chính | #31 GET /api/products/{id}/revenues | IDOR: người bán B truy cập doanh thu của sản phẩm của A → 404 | Token B, id doanh thu của sản phẩm của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-FIN-33 | Tài chính | #31 GET /api/products/{id}/revenues | Sản phẩm không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-FIN-34 | Tài chính | #31 GET /api/products/{id}/revenues | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-FIN-35 | Tài chính | #31 GET /api/products/{id}/revenues | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-FIN-36 | Tài chính | #32 DELETE /api/revenues/{id} | IDOR: người bán B truy cập khoản doanh thu của A → 404 | Token B, id khoản doanh thu của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-FIN-37 | Tài chính | #32 DELETE /api/revenues/{id} | Xóa khoản doanh thu → 204 | id khoản thứ 2 | 204; danh sách còn 1 khoản | HTTP 204 | Đạt |
| TC-FIN-38 | Tài chính | #32 DELETE /api/revenues/{id} | Xóa lại khoản đã xóa → 404 | id vừa xóa | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-FIN-39 | Tài chính | #32 DELETE /api/revenues/{id} | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-FIN-40 | Tài chính | #32 DELETE /api/revenues/{id} | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-FIN-41 | Tài chính | #33 GET /api/products/{id}/effectiveness | Hiệu quả sản phẩm → 200, profit = doanh thu − chi phí | Chi phí 300000, doanh thu 200000 | 200; totalCost 300000, totalRevenue 200000, profit −100000 | HTTP 200 | Đạt |
| TC-FIN-42 | Tài chính | #33 GET /api/products/{id}/effectiveness | Sản phẩm chưa có khoản nào → 0, không cộng Product.cost | P1 (cost = 165000, chưa có Cost/Revenue) | 200; totalCost 0, totalRevenue 0, profit 0 | HTTP 200 | Đạt |
| TC-FIN-43 | Tài chính | #33 GET /api/products/{id}/effectiveness | IDOR: người bán B truy cập hiệu quả sản phẩm của A → 404 | Token B, id hiệu quả sản phẩm của A | 404 NOT_FOUND (không lộ dữ liệu của A) | HTTP 404 NOT_FOUND | Đạt |
| TC-FIN-44 | Tài chính | #33 GET /api/products/{id}/effectiveness | Sản phẩm không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-FIN-45 | Tài chính | #33 GET /api/products/{id}/effectiveness | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-FIN-46 | Tài chính | #33 GET /api/products/{id}/effectiveness | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |

## Báo cáo

| Mã TC | Nhóm chức năng | API | Mô tả | Dữ liệu vào | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|---|---|---|
| TC-RPT-01 | Báo cáo | #34 GET /api/dashboard/overview | Tổng quan mặc định 30 ngày → 200 | Không query | 200; from = hôm nay − 29, to = hôm nay; productCount = số phần tử #4; profit = totalRevenue − totalCost | HTTP 200 | Đạt |
| TC-RPT-02 | Báo cáo | #34 GET /api/dashboard/overview | Số liệu của B không gồm dữ liệu của A | Token B (không có chi phí, doanh thu) | 200; totalCost 0, totalRevenue 0, profitMargin null | HTTP 200 | Đạt |
| TC-RPT-03 | Báo cáo | #34 GET /api/dashboard/overview | from sau to → 400 | from=2026-11-10, to=2026-11-01 | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-RPT-04 | Báo cáo | #34 GET /api/dashboard/overview | Ngày sai định dạng → 400 | from=01-11-2026 | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-RPT-05 | Báo cáo | #34 GET /api/dashboard/overview | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-RPT-06 | Báo cáo | #34 GET /api/dashboard/overview | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-RPT-07 | Báo cáo | #35 GET /api/dashboard/products | Hiệu quả theo sản phẩm sort=profit → 200 | sort=profit | 200; SP tài chính: cost 300000, revenue 200000, profit −100000, profitMargin −50; P1: 0 và profitMargin null; profit giảm dần | HTTP 200 | Đạt |
| TC-RPT-08 | Báo cáo | #35 GET /api/dashboard/products | Khoảng ngày không có khoản nào → số liệu 0 | from=2020-01-01, to=2020-01-31, sort=name | 200; SP tài chính có totalCost 0, totalRevenue 0 | HTTP 200 | Đạt |
| TC-RPT-09 | Báo cáo | #35 GET /api/dashboard/products | sort không hợp lệ → 400 | sort=abc | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-RPT-10 | Báo cáo | #35 GET /api/dashboard/products | Danh sách của B không có sản phẩm của A | Token B | 200; không có SP tài chính của A | HTTP 200 | Đạt |
| TC-RPT-11 | Báo cáo | #35 GET /api/dashboard/products | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-RPT-12 | Báo cáo | #35 GET /api/dashboard/products | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-RPT-13 | Báo cáo | #36 GET /api/dashboard/alerts | Cảnh báo hiệu quả → 200, SP tài chính bị LOSS | Không query | 200; SP tài chính có cảnh báo LOSS; P1 (không có khoản) không bị cảnh báo; sắp xếp LOSS → NO_REVENUE → LOW_MARGIN | HTTP 200 | Đạt |
| TC-RPT-14 | Báo cáo | #36 GET /api/dashboard/alerts | from sau to → 400 | from=2026-11-10, to=2026-11-01 | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-RPT-15 | Báo cáo | #36 GET /api/dashboard/alerts | Cảnh báo của B không có sản phẩm của A | Token B | 200; không có cảnh báo của SP tài chính | HTTP 200 | Đạt |
| TC-RPT-16 | Báo cáo | #36 GET /api/dashboard/alerts | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-RPT-17 | Báo cáo | #36 GET /api/dashboard/alerts | Sai vai trò: token Admin gọi API kinh doanh → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |

## Quản trị

| Mã TC | Nhóm chức năng | API | Mô tả | Dữ liệu vào | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|---|---|---|
| TC-ADM-01 | Quản trị | #37 GET /api/admin/users | Danh sách người dùng → 200, gồm Admin, mới nhất trước | Không query | 200; có tài khoản Admin và A; createdAt giảm dần; chỉ có id, email, role, status, createdAt | HTTP 200 | Đạt |
| TC-ADM-02 | Quản trị | #37 GET /api/admin/users | Lọc status=ACTIVE → chỉ ACTIVE | status=ACTIVE | 200; mọi phần tử status = ACTIVE | HTTP 200 | Đạt |
| TC-ADM-03 | Quản trị | #37 GET /api/admin/users | status không hợp lệ → 400 | status=abc | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-04 | Quản trị | #37 GET /api/admin/users | status=DELETED (không thuộc ACTIVE/LOCKED) → 400 | status=DELETED | 400 VALIDATION_ERROR (Contract A.9: chỉ nhận ACTIVE, LOCKED) | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-05 | Quản trị | #37 GET /api/admin/users | Sai vai trò: token người bán gọi API Admin → 403 | Token người bán A | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-ADM-06 | Quản trị | #37 GET /api/admin/users | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-ADM-07 | Quản trị | #38 PATCH /api/admin/users/{id}/lock | Khóa người bán C → 200 LOCKED | id C | 200; status LOCKED | HTTP 200 | Đạt |
| TC-ADM-08 | Quản trị | #38 PATCH /api/admin/users/{id}/lock | Khóa lại tài khoản đang khóa → 200 (idempotent) | id C (đang LOCKED) | 200; status LOCKED | HTTP 200 | Đạt |
| TC-ADM-09 | Quản trị | #38 PATCH /api/admin/users/{id}/lock | Tài khoản bị khóa, token còn hạn gọi #4 GET /api/products → 403 ACCOUNT_LOCKED | Token C (đăng nhập trước khi bị khóa) gọi #4 GET /api/products | 403 ACCOUNT_LOCKED | HTTP 403 ACCOUNT_LOCKED | Đạt |
| TC-ADM-10 | Quản trị | #38 PATCH /api/admin/users/{id}/lock | Tài khoản bị khóa, token còn hạn gọi #49 GET /api/catalog → 403 ACCOUNT_LOCKED | Token C (đăng nhập trước khi bị khóa) gọi #49 GET /api/catalog | 403 ACCOUNT_LOCKED | HTTP 403 ACCOUNT_LOCKED | Đạt |
| TC-ADM-11 | Quản trị | #38 PATCH /api/admin/users/{id}/lock | Tài khoản bị khóa, token còn hạn gọi #9 GET /api/suppliers → 403 ACCOUNT_LOCKED | Token C (đăng nhập trước khi bị khóa) gọi #9 GET /api/suppliers | 403 ACCOUNT_LOCKED | HTTP 403 ACCOUNT_LOCKED | Đạt |
| TC-ADM-12 | Quản trị | #38 PATCH /api/admin/users/{id}/lock | Tài khoản bị khóa, token còn hạn gọi #3 POST /api/products → 403 ACCOUNT_LOCKED | Token C (đăng nhập trước khi bị khóa) gọi #3 POST /api/products | 403 ACCOUNT_LOCKED | HTTP 403 ACCOUNT_LOCKED | Đạt |
| TC-ADM-13 | Quản trị | #38 PATCH /api/admin/users/{id}/lock | Tài khoản bị khóa, token còn hạn gọi #34 GET /api/dashboard/overview → 403 ACCOUNT_LOCKED | Token C (đăng nhập trước khi bị khóa) gọi #34 GET /api/dashboard/overview | 403 ACCOUNT_LOCKED | HTTP 403 ACCOUNT_LOCKED | Đạt |
| TC-ADM-14 | Quản trị | #38 PATCH /api/admin/users/{id}/lock | Tài khoản bị khóa đăng nhập đúng mật khẩu → 403 ACCOUNT_LOCKED | #2 với email/mật khẩu đúng của C | 403 ACCOUNT_LOCKED | HTTP 403 ACCOUNT_LOCKED | Đạt |
| TC-ADM-15 | Quản trị | #38 PATCH /api/admin/users/{id}/lock | Khóa tài khoản Admin → 400 INVALID_STATE | id Admin (tự khóa mình) | 400 INVALID_STATE "Không thể khóa tài khoản Admin" | HTTP 400 INVALID_STATE | Đạt |
| TC-ADM-16 | Quản trị | #38 PATCH /api/admin/users/{id}/lock | Người dùng không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-ADM-17 | Quản trị | #38 PATCH /api/admin/users/{id}/lock | Sai vai trò: token người bán gọi API Admin → 403 | Token người bán A | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-ADM-18 | Quản trị | #38 PATCH /api/admin/users/{id}/lock | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-ADM-19 | Quản trị | #39 PATCH /api/admin/users/{id}/unlock | Mở khóa C → 200 ACTIVE | id C (đang LOCKED) | 200; status ACTIVE | HTTP 200 | Đạt |
| TC-ADM-20 | Quản trị | #39 PATCH /api/admin/users/{id}/unlock | Sau mở khóa, token cũ của C dùng lại được ngay | Token C cấp trước khi bị khóa | 200 | HTTP 200 | Đạt |
| TC-ADM-21 | Quản trị | #39 PATCH /api/admin/users/{id}/unlock | Mở khóa tài khoản đang ACTIVE → 200 (idempotent) | id C (đang ACTIVE) | 200; status ACTIVE | HTTP 200 | Đạt |
| TC-ADM-22 | Quản trị | #39 PATCH /api/admin/users/{id}/unlock | Người dùng không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-ADM-23 | Quản trị | #39 PATCH /api/admin/users/{id}/unlock | Sai vai trò: token người bán gọi API Admin → 403 | Token người bán A | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-ADM-24 | Quản trị | #39 PATCH /api/admin/users/{id}/unlock | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-ADM-25 | Quản trị | #40 GET /api/admin/compliance-rules | Danh sách quy tắc → 200, mới nhất trước | Không query | 200; mảng > 0; exceptions luôn là mảng; có legalReference; createdAt giảm dần | HTTP 200 | Đạt |
| TC-ADM-26 | Quản trị | #40 GET /api/admin/compliance-rules | Lọc active=true → chỉ quy tắc đang bật | active=true | 200; mọi phần tử active = true | HTTP 200 | Đạt |
| TC-ADM-27 | Quản trị | #40 GET /api/admin/compliance-rules | active=abc → 400 | active=abc | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-28 | Quản trị | #40 GET /api/admin/compliance-rules | active=yes (không phải true/false) → 400 | active=yes | 400 VALIDATION_ERROR (Contract A.9: chỉ nhận true, false) | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-29 | Quản trị | #40 GET /api/admin/compliance-rules | Sai vai trò: token người bán gọi API Admin → 403 | Token người bán A | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-ADM-30 | Quản trị | #40 GET /api/admin/compliance-rules | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-ADM-31 | Quản trị | #41 POST /api/admin/compliance-rules | Tạo quy tắc → 201 | ruleCode PM_<runId>, exceptions [], fields null, keywords có khoảng trắng | 201; active true; exceptions []; fields null; keywords đã bỏ khoảng trắng | HTTP 201 | Đạt |
| TC-ADM-32 | Quản trị | #41 POST /api/admin/compliance-rules | Trùng ruleCode → 409 | ruleCode vừa tạo | 409 CONFLICT | HTTP 409 CONFLICT | Đạt |
| TC-ADM-33 | Quản trị | #41 POST /api/admin/compliance-rules | ruleCode chữ thường → 400 | ruleCode = pm_thuong | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-34 | Quản trị | #41 POST /api/admin/compliance-rules | fields = [] → 400 | fields = [] | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-35 | Quản trị | #41 POST /api/admin/compliance-rules | Mẫu REGEX không biên dịch được → 400 | keywords = ["([a-z"] | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-36 | Quản trị | #41 POST /api/admin/compliance-rules | Thiếu name → 400 | không có name | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-37 | Quản trị | #41 POST /api/admin/compliance-rules | Sai vai trò: token người bán gọi API Admin → 403 | Token người bán A | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-ADM-38 | Quản trị | #41 POST /api/admin/compliance-rules | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-ADM-39 | Quản trị | #42 PUT /api/admin/compliance-rules/{id} | Sửa và tắt quy tắc → 200 | Gửi lại ruleCode cũ, active = false, fields [title] | 200; active false; severity ERROR; fields [title] | HTTP 200 | Đạt |
| TC-ADM-40 | Quản trị | #42 PUT /api/admin/compliance-rules/{id} | Thiếu active → 400 | không có active | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-41 | Quản trị | #42 PUT /api/admin/compliance-rules/{id} | Đổi ruleCode → 400 | ruleCode khác mã hiện tại | 400 VALIDATION_ERROR "ruleCode không được thay đổi" | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-42 | Quản trị | #42 PUT /api/admin/compliance-rules/{id} | Quy tắc không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-ADM-43 | Quản trị | #42 PUT /api/admin/compliance-rules/{id} | Sai vai trò: token người bán gọi API Admin → 403 | Token người bán A | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-ADM-44 | Quản trị | #42 PUT /api/admin/compliance-rules/{id} | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-ADM-45 | Quản trị | #43 GET /api/admin/stats | Thống kê toàn thời gian → 200 | Không query | 200; from, to = null; users.total = số phần tử #37; aiUsage đủ 5 chức năng theo thứ tự cố định (V2.13 thêm COMPLIANCE_SUGGEST, V2.15 thêm CHATBOT cuối); successRate null khi total 0 | HTTP 200 | Đạt |
| TC-ADM-46 | Quản trị | #43 GET /api/admin/stats | Lọc from = to = hôm nay → 200 | from = to = hôm nay | 200; from, to trả đúng; newInPeriod ≥ 1 (lần chạy có đăng ký mới); PRODUCT_RESEARCH.total ≥ 1 | HTTP 200 | Đạt |
| TC-ADM-47 | Quản trị | #43 GET /api/admin/stats | from sau to → 400 | from=2026-11-10, to=2026-11-01 | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-48 | Quản trị | #43 GET /api/admin/stats | Ngày sai định dạng → 400 | to=2026-13-01 | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-49 | Quản trị | #43 GET /api/admin/stats | Sai vai trò: token người bán gọi API Admin → 403 | Token người bán A | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-ADM-50 | Quản trị | #43 GET /api/admin/stats | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-ADM-51 | Quản trị | #53 GET /api/admin/suppliers | Danh sách nhà cung cấp → 200, gồm cả đã ngừng, mới nhất trước | Không query | 200; có NCC đang dùng và đã ngừng; NCC tạo sau đứng trước; có linkedProductCount, không có productCount | HTTP 200 | Đạt |
| TC-ADM-52 | Quản trị | #53 GET /api/admin/suppliers | Lọc active=false → chỉ NCC đã ngừng | active=false | 200; có NCC test đã ngừng; mọi phần tử active = false | HTTP 200 | Đạt |
| TC-ADM-53 | Quản trị | #53 GET /api/admin/suppliers | Tìm q không dấu, không phân biệt hoa thường → ra tên có dấu | q = "XUONG PM <runId>" | 200; đúng 2 NCC test của lần chạy này | HTTP 200 | Đạt |
| TC-ADM-54 | Quản trị | #53 GET /api/admin/suppliers | active=abc → 400 | active=abc | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-55 | Quản trị | #53 GET /api/admin/suppliers | active=yes (không phải true/false) → 400 | active=yes | 400 VALIDATION_ERROR (Contract A.5: giá trị khác true/false → 400) | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-56 | Quản trị | #53 GET /api/admin/suppliers | Sai vai trò: token người bán gọi API Admin → 403 | Token người bán A | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-ADM-57 | Quản trị | #53 GET /api/admin/suppliers | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-ADM-58 | Quản trị | #54 GET /api/admin/suppliers/{id} | Chi tiết NCC → 200, linkedProductCount | id NCC đang dùng (P1 của A gắn) | 200; linkedProductCount ≥ 1; không có productCount | HTTP 200 | Đạt |
| TC-ADM-59 | Quản trị | #54 GET /api/admin/suppliers/{id} | Nhà cung cấp không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-ADM-60 | Quản trị | #54 GET /api/admin/suppliers/{id} | Sai vai trò: token người bán gọi API Admin → 403 | Token người bán A | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-ADM-61 | Quản trị | #54 GET /api/admin/suppliers/{id} | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-ADM-62 | Quản trị | #55 POST /api/admin/suppliers | Tạo NCC đủ hồ sơ → 201, chuẩn hóa dữ liệu | Đủ 17 trường A.5; address chỉ khoảng trắng; email chữ hoa; mảng có phần tử trùng; gửi kèm taxCode (đã bỏ) và active | 201; active true; address null; email chữ thường; mảng bỏ trùng; không có taxCode; linkedProductCount 0 | HTTP 201 | Đạt |
| TC-ADM-63 | Quản trị | #55 POST /api/admin/suppliers | Trùng tên → 409 | name trùng NCC vừa tạo | 409 CONFLICT | HTTP 409 CONFLICT | Đạt |
| TC-ADM-64 | Quản trị | #55 POST /api/admin/suppliers | Trùng tên khác dấu, khác hoa thường → 409 | name = "XUONG BAC PM <runId>" | 409 CONFLICT, message nêu "không phân biệt hoa thường và dấu" | HTTP 409 CONFLICT | Đạt |
| TC-ADM-65 | Quản trị | #55 POST /api/admin/suppliers | Không có thông tin liên hệ → 400 contactProvided | chỉ có name, address | 400 VALIDATION_ERROR, fieldErrors.contactProvided | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-66 | Quản trị | #55 POST /api/admin/suppliers | paymentMethods giá trị lạ → 400 không có fieldErrors | paymentMethods = ["BITCOIN"] | 400 VALIDATION_ERROR "Dữ liệu gửi lên không đúng định dạng JSON", không có fieldErrors | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-67 | Quản trị | #55 POST /api/admin/suppliers | Số điện thoại sai định dạng → 400 | phone = abc | 400 VALIDATION_ERROR, fieldErrors.phone | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-68 | Quản trị | #55 POST /api/admin/suppliers | Thiếu tên → 400 | không có name | 400 VALIDATION_ERROR, fieldErrors.name | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-69 | Quản trị | #55 POST /api/admin/suppliers | Sai vai trò: token người bán gọi API Admin → 403 | Token người bán A | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-ADM-70 | Quản trị | #55 POST /api/admin/suppliers | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-ADM-71 | Quản trị | #56 PUT /api/admin/suppliers/{id} | Sửa NCC (PUT thay toàn bộ) → 200 | Chỉ gửi name (giữ nguyên) và email | 200; trường không gửi thành null/[]; active giữ true | HTTP 200 | Đạt |
| TC-ADM-72 | Quản trị | #56 PUT /api/admin/suppliers/{id} | Đổi tên trùng NCC khác → 409 | name = tên NCC test đang dùng | 409 CONFLICT | HTTP 409 CONFLICT | Đạt |
| TC-ADM-73 | Quản trị | #56 PUT /api/admin/suppliers/{id} | Đổi tên CJ Dropshipping → 400 INVALID_STATE | name mới cho CJ | 400 INVALID_STATE "Không thể đổi tên nhà cung cấp hệ thống CJ Dropshipping" | HTTP 400 INVALID_STATE | Đạt |
| TC-ADM-74 | Quản trị | #56 PUT /api/admin/suppliers/{id} | Bỏ hết thông tin liên hệ → 400 | chỉ có name | 400 VALIDATION_ERROR, fieldErrors.contactProvided | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-ADM-75 | Quản trị | #56 PUT /api/admin/suppliers/{id} | Nhà cung cấp không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-ADM-76 | Quản trị | #56 PUT /api/admin/suppliers/{id} | Sai vai trò: token người bán gọi API Admin → 403 | Token người bán A | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-ADM-77 | Quản trị | #56 PUT /api/admin/suppliers/{id} | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-ADM-78 | Quản trị | #57 PATCH /api/admin/suppliers/{id}/deactivate | Ngừng sử dụng NCC → 200 active false | id NCC vừa tạo | 200; active false | HTTP 200 | Đạt |
| TC-ADM-79 | Quản trị | #57 PATCH /api/admin/suppliers/{id}/deactivate | Ngừng lại NCC đã ngừng → 200 (idempotent) | id NCC đã ngừng | 200; active false | HTTP 200 | Đạt |
| TC-ADM-80 | Quản trị | #57 PATCH /api/admin/suppliers/{id}/deactivate | Sau khi ngừng, người bán không còn thấy NCC ở #9 | Token A gọi #9 | 200; không có NCC vừa ngừng | HTTP 200 | Đạt |
| TC-ADM-81 | Quản trị | #57 PATCH /api/admin/suppliers/{id}/deactivate | Ngừng CJ Dropshipping → 400 INVALID_STATE | id CJ | 400 INVALID_STATE "Không thể ngừng sử dụng nhà cung cấp hệ thống CJ Dropshipping" | HTTP 400 INVALID_STATE | Đạt |
| TC-ADM-82 | Quản trị | #57 PATCH /api/admin/suppliers/{id}/deactivate | Nhà cung cấp không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-ADM-83 | Quản trị | #57 PATCH /api/admin/suppliers/{id}/deactivate | Sai vai trò: token người bán gọi API Admin → 403 | Token người bán A | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-ADM-84 | Quản trị | #57 PATCH /api/admin/suppliers/{id}/deactivate | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-ADM-85 | Quản trị | #58 PATCH /api/admin/suppliers/{id}/activate | Kích hoạt lại NCC → 200 active true | id NCC đã ngừng | 200; active true | HTTP 200 | Đạt |
| TC-ADM-86 | Quản trị | #58 PATCH /api/admin/suppliers/{id}/activate | Kích hoạt NCC đang dùng → 200 (idempotent) | id NCC đang dùng | 200; active true | HTTP 200 | Đạt |
| TC-ADM-87 | Quản trị | #58 PATCH /api/admin/suppliers/{id}/activate | Nhà cung cấp không tồn tại → 404 | id = 999999999 | 404 NOT_FOUND | HTTP 404 NOT_FOUND | Đạt |
| TC-ADM-88 | Quản trị | #58 PATCH /api/admin/suppliers/{id}/activate | Sai vai trò: token người bán gọi API Admin → 403 | Token người bán A | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-ADM-89 | Quản trị | #58 PATCH /api/admin/suppliers/{id}/activate | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |

## Thông tin cá nhân

| Mã TC | Nhóm chức năng | API | Mô tả | Dữ liệu vào | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|---|---|---|
| TC-PRF-01 | Thông tin cá nhân | #59 GET /api/account/profile | Người bán xem thông tin cá nhân → 200 | Token người bán A | 200; đủ 6 key email, fullName, phone, shopName, role, createdAt; email của A; role USER | HTTP 200 | Đạt |
| TC-PRF-02 | Thông tin cá nhân | #59 GET /api/account/profile | Sai vai trò: token Admin xem thông tin cá nhân → 403 (V2.14) | Token Admin | 403 FORBIDDEN (#59, #60 chỉ dành cho người bán) | HTTP 403 FORBIDDEN | Đạt |
| TC-PRF-03 | Thông tin cá nhân | #59 GET /api/account/profile | Tài khoản bị khóa → 403 ACCOUNT_LOCKED | Token C, Admin khóa C ở pre-request (mở khóa lại sau khi kiểm tra) | 403 ACCOUNT_LOCKED | HTTP 403 ACCOUNT_LOCKED | Đạt |
| TC-PRF-04 | Thông tin cá nhân | #59 GET /api/account/profile | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-PRF-05 | Thông tin cá nhân | #60 PUT /api/account/profile | Body {} → cả 3 trường về null | body {} | 200; fullName, phone, shopName = null (PUT thay thế toàn bộ) | HTTP 200 | Đạt |
| TC-PRF-06 | Thông tin cá nhân | #60 PUT /api/account/profile | Cập nhật thông tin cá nhân → 200, bỏ khoảng trắng hai đầu, lưu thật | fullName, shopName có khoảng trắng hai đầu; phone +84912345678 | 200; giá trị đã bỏ khoảng trắng; GET #59 trả đúng giá trị vừa lưu | HTTP 200 | Đạt |
| TC-PRF-07 | Thông tin cá nhân | #60 PUT /api/account/profile | Gửi kèm email, role, status → bị bỏ qua, email không đổi | Thêm email mới, role ADMIN, status LOCKED vào body | 200; email, role giữ nguyên; tài khoản vẫn ACTIVE (#37), vẫn đăng nhập bằng email cũ | HTTP 200 | Đạt |
| TC-PRF-08 | Thông tin cá nhân | #60 PUT /api/account/profile | Số điện thoại có khoảng trắng "0912 345 678" → 400 | phone = "0912 345 678" | 400 VALIDATION_ERROR, fieldErrors.phone | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-PRF-09 | Thông tin cá nhân | #60 PUT /api/account/profile | Số điện thoại có chữ, dấu gạch → 400 | phone = "09-123abc" | 400 VALIDATION_ERROR, fieldErrors.phone | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-PRF-10 | Thông tin cá nhân | #60 PUT /api/account/profile | Số điện thoại quá 20 ký tự → 400 | phone = "+" + 20 chữ số (21 ký tự) | 400 VALIDATION_ERROR, fieldErrors.phone | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-PRF-11 | Thông tin cá nhân | #60 PUT /api/account/profile | Họ tên 101 ký tự → 400 | fullName 101 ký tự | 400 VALIDATION_ERROR, fieldErrors.fullName | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-PRF-12 | Thông tin cá nhân | #60 PUT /api/account/profile | Tên cửa hàng 101 ký tự → 400 | shopName 101 ký tự | 400 VALIDATION_ERROR, fieldErrors.shopName | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-PRF-13 | Thông tin cá nhân | #60 PUT /api/account/profile | Sai vai trò: token Admin cập nhật thông tin cá nhân → 403 (V2.14) | Token Admin; body hợp lệ | 403 FORBIDDEN (#59, #60 chỉ dành cho người bán) | HTTP 403 FORBIDDEN | Đạt |
| TC-PRF-14 | Thông tin cá nhân | #60 PUT /api/account/profile | JSON sai cú pháp → 400 | body JSON hỏng | 400 VALIDATION_ERROR "Dữ liệu gửi lên không đúng định dạng JSON" | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-PRF-15 | Thông tin cá nhân | #60 PUT /api/account/profile | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-PRF-16 | Thông tin cá nhân | #60 PUT /api/account/profile | DELETE /api/account/profile → 405 | Token A, phương thức DELETE | 405 METHOD_NOT_ALLOWED | HTTP 405 METHOD_NOT_ALLOWED | Đạt |
| TC-PRF-17 | Thông tin cá nhân | #48 DELETE /api/account (đã bỏ) | Sau khi thêm /api/account/profile, DELETE /api/account vẫn 404 | Token A | 404 NOT_FOUND; thông tin cá nhân của A vẫn còn | HTTP 404 NOT_FOUND | Đạt |

## Chatbot

| Mã TC | Nhóm chức năng | API | Mô tả | Dữ liệu vào | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|---|---|---|
| TC-CHAT-01 | Chatbot | #62 POST /api/chat/messages | Hỏi chung, không gắn sản phẩm (AI thật) → 200, lưu 2 tin | Token A; message có khoảng trắng hai đầu, không có productId; gọi AI Service thật và Gemini | 200; userMessage USER (câu hỏi đã bỏ khoảng trắng, inScope null, mảng rỗng), assistantMessage ASSISTANT (answer chuỗi khác rỗng, inScope boolean, sources và suggestedProducts là mảng); productId null; #63 limit=2 trả đúng 2 tin này, cũ trước; #43 CHATBOT +1 thành công. Không kiểm nội dung câu trả lời | HTTP 200 | Đạt |
| TC-CHAT-02 | Chatbot | #62 POST /api/chat/messages | Hỏi kèm sản phẩm P1 (AI thật) → 200, productId gắn ở cả 2 tin | Token A; productId = P1; chờ 5 giây trước khi gửi (giảm tải Gemini) | 200; đúng cấu trúc như TC-CHAT-01; userMessage.productId = assistantMessage.productId = P1; #43 CHATBOT +1 thành công | HTTP 200 | Đạt |
| TC-CHAT-03 | Chatbot | #62 POST /api/chat/messages | Câu hỏi ngoài phạm vi (AI thật) → 200, inScope false | Token A; câu hỏi về thời tiết; chờ 5 giây trước khi gửi | 200; assistantMessage.inScope = false (chỉ kiểm trường này) | HTTP 200 | Đạt |
| TC-CHAT-04 | Chatbot | #62 POST /api/chat/messages | Câu hỏi chỉ có khoảng trắng → 400, không gọi AI | Token A; message = "   " | 400 VALIDATION_ERROR, message "Dữ liệu không hợp lệ"; fieldErrors có message = "Vui lòng nhập câu hỏi"; #43 CHATBOT không đổi | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-CHAT-05 | Chatbot | #62 POST /api/chat/messages | Câu hỏi 1001 ký tự → 400 | Token A; message dài 1001 ký tự | 400 VALIDATION_ERROR, message "Dữ liệu không hợp lệ"; fieldErrors có message = "Câu hỏi tối đa 1000 ký tự" | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-CHAT-06 | Chatbot | #62 POST /api/chat/messages | productId = 0 → 400 | Token A; productId = 0 | 400 VALIDATION_ERROR; fieldErrors có productId | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-CHAT-07 | Chatbot | #62 POST /api/chat/messages | IDOR: người bán B hỏi kèm sản phẩm của A → 404, không gọi AI | Token B; productId = P1 của A | 404 NOT_FOUND; #43 CHATBOT không đổi | HTTP 404 NOT_FOUND | Đạt |
| TC-CHAT-08 | Chatbot | #62 POST /api/chat/messages | Thiếu token → 401 | Không gửi header Authorization | 401 UNAUTHORIZED | HTTP 401 UNAUTHORIZED | Đạt |
| TC-CHAT-09 | Chatbot | #62 POST /api/chat/messages | Sai vai trò: token Admin → 403 | Token Admin | 403 FORBIDDEN (chatbot chỉ dành cho người bán) | HTTP 403 FORBIDDEN | Đạt |
| TC-CHAT-10 | Chatbot | #63 GET /api/chat/messages | Xem lịch sử (limit mặc định) → 200, cũ trước mới sau | Token A; không có limit (mặc định 50) | 200; mảng ≤ 50 tin, id tăng dần, có ít nhất 6 tin của TC-CHAT-01 đến 03; role USER/ASSISTANT; tin USER có inScope null, sources và suggestedProducts rỗng; tin ASSISTANT có inScope boolean | HTTP 200 | Đạt |
| TC-CHAT-11 | Chatbot | #63 GET /api/chat/messages | limit=2 → đúng 2 tin mới nhất | Token A; limit=2 | 200; 2 tin: câu hỏi của TC-CHAT-03 ("Hôm nay thời tiết ở Hà Nội thế nào?") rồi câu trả lời | HTTP 200 | Đạt |
| TC-CHAT-12 | Chatbot | #63 GET /api/chat/messages | limit=0 → 400 | Token A; limit=0 | 400 VALIDATION_ERROR; message nêu tham số limit | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-CHAT-13 | Chatbot | #63 GET /api/chat/messages | limit=abc → 400 | Token A; limit=abc | 400 VALIDATION_ERROR | HTTP 400 VALIDATION_ERROR | Đạt |
| TC-CHAT-14 | Chatbot | #63 GET /api/chat/messages | Sai vai trò: token Admin → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-CHAT-15 | Chatbot | #64 DELETE /api/chat/messages | Xóa toàn bộ lịch sử → 204, #63 rỗng | Token A | 204; #63 trả mảng rỗng | HTTP 204 | Đạt |
| TC-CHAT-16 | Chatbot | #64 DELETE /api/chat/messages | Sai vai trò: token Admin → 403 | Token Admin | 403 FORBIDDEN | HTTP 403 FORBIDDEN | Đạt |
| TC-CHAT-26 | Chatbot | #62 POST /api/chat/messages | AI Service tắt → 503, không lưu tin, ghi log thất bại | Đã dừng AI Service; token A; câu hỏi không gắn sản phẩm | 503 AI_SERVICE_UNAVAILABLE; tin mới nhất ở #63 không đổi; #43 CHATBOT +1 thất bại | HTTP 503 AI_SERVICE_UNAVAILABLE | Đạt |
| TC-CHAT-17 | Chatbot | #62 POST /api/chat/messages | WireMock: AI trả 401 → 502, không lưu tin, ghi log thất bại (V2.15) | Token A; câu hỏi có [CHAT-401] (mapping chat-2-unauth.json) | 502 AI_SERVICE_ERROR (log AI_UNAUTHORIZED); #63 không thêm tin; #43 CHATBOT +1 thất bại | HTTP 502 AI_SERVICE_ERROR | Đạt |
| TC-CHAT-18 | Chatbot | #62 POST /api/chat/messages | WireMock: AI trả 422 INVALID_INPUT → 502, không lưu tin (V2.15) | Token A; câu hỏi có [CHAT-422] (mapping chat-3-invalid-input.json) | 502 AI_SERVICE_ERROR (lỗi phía hệ thống, không trả 422 cho người dùng); #63 không thêm tin; #43 CHATBOT +1 thất bại | HTTP 502 AI_SERVICE_ERROR | Đạt |
| TC-CHAT-19 | Chatbot | #62 POST /api/chat/messages | WireMock: AI trả 500 → 502, không lưu tin (V2.15) | Token A; câu hỏi có [CHAT-500] (mapping chat-4-ai500.json) | 502 AI_SERVICE_ERROR; #63 không thêm tin; #43 CHATBOT +1 thất bại | HTTP 502 AI_SERVICE_ERROR | Đạt |
| TC-CHAT-20 | Chatbot | #62 POST /api/chat/messages | WireMock: AI trả 503 CHAT_UNAVAILABLE → 503, không lưu tin (V2.15) | Token A; câu hỏi có [CHAT-503] (mapping chat-5-ai503.json) | 503 AI_SERVICE_UNAVAILABLE; #63 không thêm tin; #43 CHATBOT +1 thất bại | HTTP 503 AI_SERVICE_UNAVAILABLE | Đạt |
| TC-CHAT-21 | Chatbot | #62 POST /api/chat/messages | WireMock: answer rỗng → 502, không lưu tin (V2.15) | Token B; câu hỏi có [CHAT-BAD-EMPTY] (mapping chat-6-bad-empty.json) | 502 AI_SERVICE_ERROR (log AI_INVALID_RESPONSE); #63 không thêm tin; #43 CHATBOT +1 thất bại | HTTP 502 AI_SERVICE_ERROR | Đạt |
| TC-CHAT-22 | Chatbot | #62 POST /api/chat/messages | WireMock: overallScore ngoài 0..100 → 502, không lưu tin (V2.15) | Token B; câu hỏi có [CHAT-BAD-SP] (mapping chat-7-bad-score.json) | 502 AI_SERVICE_ERROR (log AI_INVALID_RESPONSE); #63 không thêm tin; #43 CHATBOT +1 thất bại | HTTP 502 AI_SERVICE_ERROR | Đạt |
| TC-CHAT-23 | Chatbot | #62 POST /api/chat/messages | WireMock: AI trả lời hợp lệ → 200, lưu 2 tin, tra catalogId theo Kho (V2.15) | Token A; productId = sản phẩm chatbot của A; câu hỏi không đánh dấu (mapping chat-1-ok.json) | 200; đúng cấu trúc; inScope true; sources đúng 1 đoạn; suggestedProducts[0] có trong Kho → catalogId là số, suggestedProducts[1] không có trong Kho → catalogId null; #43 CHATBOT +1 thành công | HTTP 200 | Đạt |
| TC-CHAT-24 | Chatbot | #7 DELETE /api/products/{id} | WireMock: xóa sản phẩm có tin chat → 204, tin còn lại với productId null (#7, V2.15) | Token A; sản phẩm chatbot vừa được hỏi ở TC-CHAT-23 (không có chi phí, doanh thu, nội dung) | 204 (tin chat không chặn việc xóa); #63 vẫn 2 tin, cả 2 có productId null; GET #5 sản phẩm → 404 | HTTP 204 | Đạt |
| TC-CHAT-25 | Chatbot | #62 POST /api/chat/messages | WireMock: câu thứ 6 trong 60 giây → 429, không gọi AI (V2.15) | Token A; A đã gửi 5 câu từ TC-CHAT-17 (4 lỗi AI vẫn được đếm, 1 thành công) | 429 TOO_MANY_ATTEMPTS; message nêu tối đa 5 câu hỏi mỗi phút; #63 không thêm tin; #43 CHATBOT không đổi | HTTP 429 TOO_MANY_ATTEMPTS | Đạt |
