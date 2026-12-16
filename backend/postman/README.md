# Kiểm thử tích hợp Backend bằng Postman

Bộ kiểm thử 60 Public API theo **API Contract V2.15** (V2.9 thêm #59, #60 thông tin cá nhân, thư mục `12 Thông tin cá nhân`; V2.11 thêm giải thích điểm ở #17, #18 và tên, mô tả tiếng Việt của Kho ở #49, #50, #51; V2.12 mở rộng Kho lên 132 sản phẩm, 15 danh mục; V2.13 thêm #61 Gợi ý sửa; V2.14 Admin gọi #59, #60 → 403; V2.15 thêm #62–#64 chatbot, thư mục `13 Chatbot`) (`docs/api-contract.md` trên nhánh `main`), gồm cả các API đã bỏ (#8, #10, #11 → 405; #48 → 404). 5 Internal API được kiểm gián tiếp qua #17, #19, #25, #61, #62.

| File | Nội dung |
|---|---|
| `dropship-assistant.postman_collection.json` | Collection Postman v2.1, 400 test case |
| `local.postman_environment.example.json` | Environment mẫu (commit được, không có mật khẩu thật) |
| `local.postman_environment.json` | Bản bạn điền, **bị `.gitignore` chặn** |
| `tools/build-testcases.mjs` | Sinh `test-cases.md` từ file kết quả chạy |
| `cleanup-test-data.sql` | Xóa tài khoản `pm.reg.…@example.test` mà các lượt chạy tạo ra (mục 5) |
| `test-cases.md` | Bảng test case cho báo cáo |
| `reports/` | Kết quả chạy (không commit) |

## 1. Chuẩn bị

1. Chạy MySQL, **Backend** (`:8080`) và **AI Service** (`:8000`, đúng `X-Internal-Api-Key`).
2. Tạo file environment thật từ bản mẫu (nếu chưa có):
   ```powershell
   Copy-Item backend\postman\local.postman_environment.example.json backend\postman\local.postman_environment.json
   ```
3. Mở `local.postman_environment.json`, điền:
   - `adminEmail`, `adminPassword`: đúng giá trị `ADMIN_EMAIL`, `ADMIN_PASSWORD` dùng khi chạy Backend.
   - `sellerEmail`/`sellerPassword` (người bán A), `sellerB…`, `sellerC…`: để nguyên giá trị mẫu cũng được. Collection tự đăng ký nếu tài khoản chưa có. Mật khẩu phải đúng quy tắc A.1 (8–64 ký tự, có chữ và số).
   - `tokenAdmin`, `tokenA`, `tokenB`, `tokenC`: để trống, collection tự lưu sau khi đăng nhập.

Còn giá trị bắt đầu bằng `DIEN_` thì lượt chạy dừng ngay ở bước đầu. Đăng nhập Admin không ra vai trò `ADMIN` thì cũng dừng, để không tạo dữ liệu sai vào tài khoản người bán.

## 2. Chạy phần chính (00 → 99)

Chạy từ thư mục gốc repo. **Postman CLI** đã cài sẵn trên máy, không cần cài thêm:

```powershell
postman collection run backend\postman\dropship-assistant.postman_collection.json -e backend\postman\local.postman_environment.json --timeout-request 90000 --reporters cli,json --reporter-json-export backend\postman\reports\main.json
```

Hoặc **newman** qua `npx` (tải vào cache của npx, không cài toàn cục):

```powershell
npx -y newman@6 run backend\postman\dropship-assistant.postman_collection.json -e backend\postman\local.postman_environment.json --timeout-request 90000 --reporters cli,json --reporter-json-export backend\postman\reports\main.json
```

Muốn có thêm báo cáo HTML của newman thì thêm `htmlextra` (gói `newman-reporter-htmlextra`, cũng chạy qua `npx`), hoặc dùng `--reporters cli,json,junit` để có JUnit XML cho CI.

Trong Postman app: Import collection và environment, chọn environment, rồi Run collection (Collection Runner) với các thư mục `00` đến `99`, **bỏ chọn thư mục "AI tắt" và "AI giả lập (WireMock)"**.

## 3. Chạy thư mục "AI tắt" (riêng, sau phần chính)

1. Dừng AI Service (Backend vẫn chạy).
2. Chạy:
   ```powershell
   postman collection run backend\postman\dropship-assistant.postman_collection.json -e backend\postman\local.postman_environment.json -i "AI tắt" --env-var runAiOff=true --timeout-request 90000 --reporters cli,json --reporter-json-export backend\postman\reports\ai-off.json
   ```
   (newman: `--folder "AI tắt"` thay cho `-i "AI tắt"`.)
3. Bật lại AI Service.

Thư mục này dùng sản phẩm và nội dung mà phần chính đã tạo, nên phải chạy phần chính ít nhất một lần trước. TC-CHAT-26 (V2.15) gửi một câu hỏi chatbot: mong đợi 503, tin mới nhất ở #63 không đổi, #43 `CHATBOT` +1 thất bại.

## 3b. Chạy thư mục "AI giả lập (WireMock)" (riêng, V2.11, V2.13, V2.15)

AI Service thật chỉ trả phần giải thích điểm khi bật `RESEARCH_INCLUDE_EXPLANATION`, và không bao giờ trả sai hợp đồng. Thư mục này cho Backend gọi WireMock (`backend/wiremock-ai`) để kiểm chắc chắn các trường hợp đó (TC-RES-18 đến TC-RES-23 cho #17, TC-CMP-16 đến TC-CMP-19 cho #61 Gợi ý sửa, TC-CHAT-17 đến TC-CHAT-25 cho #62 chatbot):

| Tên sản phẩm có | Mapping | Mong đợi |
|---|---|---|
| `[EXPLAIN]` | `research-14-explain.json` | 200, đủ `scoreBreakdown`, `explanations`, `similarProducts[0].nameVi` |
| (không đánh dấu) | `research-1-ok.json` | 200, hai trường giải thích `null`; phân tích lại sản phẩm đã có giải thích thì ghi đè `NULL` |
| `[HALF]` | `research-15-explain-half.json` | 502 `AI_SERVICE_ERROR` (chỉ có `scoreBreakdown`), không lưu |
| `[SUMOFF]` | `research-16-explain-sum.json` | 502 (tổng `points` lệch `overallScore` 0,10), không lưu |

#61 Gợi ý sửa (V2.13) chọn mapping theo **tiêu đề nội dung**. Trước mỗi ca, script lưu (#21) nội dung ví dụ C.4 với tiêu đề `Nhẫn bạc giảm giá <đánh dấu>`:

| Tiêu đề có | Mapping | Mong đợi |
|---|---|---|
| `[SUGGEST]` | `compliance-10-suggest-ok.json` | 200, 5 cảnh báo đều có `suggestion` và `severity`, không lưu ComplianceCheck |
| `[SUGGEST-NULL]` | `compliance-11-suggest-null.json` | 200, 2 cảnh báo có `suggestion: null` |
| `[SUGGEST-BAD]` | `compliance-12-suggest-bad.json` | 502 `AI_SERVICE_ERROR` (`suggestion.end` vượt độ dài tiêu đề), log `AI_INVALID_RESPONSE` |
| `[SUGGEST-503]` | `compliance-13-suggest-ai503.json` | 503 `AI_SERVICE_UNAVAILABLE` |
| (không đánh dấu) | `compliance-9-suggest-safe.json` | 200 `SAFE`, không cảnh báo (thư mục không dùng) |

#62 chatbot (V2.15) chọn mapping theo **câu hỏi** (`$.message`):

| Câu hỏi có | Người gửi | Mapping | Mong đợi |
|---|---|---|---|
| `[CHAT-401]` | A | `chat-2-unauth.json` | 502 `AI_SERVICE_ERROR` (log `AI_UNAUTHORIZED`) |
| `[CHAT-422]` | A | `chat-3-invalid-input.json` | 502 (422 `INVALID_INPUT` là lỗi phía hệ thống) |
| `[CHAT-500]` | A | `chat-4-ai500.json` | 502 |
| `[CHAT-503]` | A | `chat-5-ai503.json` | 503 `AI_SERVICE_UNAVAILABLE` |
| `[CHAT-BAD-EMPTY]` | B | `chat-6-bad-empty.json` | 502, `answer` rỗng (log `AI_INVALID_RESPONSE`) |
| `[CHAT-BAD-SP]` | B | `chat-7-bad-score.json` | 502, `overallScore` 150 |
| (không đánh dấu) | A | `chat-1-ok.json` | 200, lưu 2 tin; `suggestedProducts[0]` có trong Kho → `catalogId` là số, `[1]` không có → `null` |

Các ca lỗi đều kiểm #63 không thêm tin và #43 `CHATBOT` +1 thất bại. Sau ca 200, TC-CHAT-24 xóa sản phẩm đã hỏi (#7 → 204) và kiểm 2 tin còn lại có `productId` null; TC-CHAT-25 là câu thứ 6 của A trong 60 giây → 429. Giới hạn 5 câu/phút giữ trong bộ nhớ Backend, nên chạy lại thư mục này thì khởi động lại Backend hoặc chờ quá 60 giây kể từ câu cuối của A. Không có ca hết thời gian chờ 60 giây (đã kiểm bằng test Java của `AiServiceClient`). `chat-1-ok.json` dùng `referenceId` 2609160737371634000 của seed Kho V2.12.

Các mapping #61 dùng `ruleCode` của seed (`TITLE-PROMO-WORD-KEYWORD-ERROR`, `CONTACT-INFO-KEYWORD`, `CONTACT-INFO-REGEX`, `COUNTERFEIT-KEYWORD-ERROR`). Admin tắt một quy tắc trong số đó thì Backend coi response là sai hợp đồng và TC-CMP-16, TC-CMP-17 ra 502.

Thư mục tự tạo 4 sản phẩm thử cho A (tên gắn số lượt chạy) và xóa chúng ở cuối, cùng sản phẩm `Nhẫn chat WM <số>` (xóa ở TC-CHAT-24); đầu phần chatbot xóa lịch sử chat của A và B (#64), không cần chạy phần chính trước. Sản phẩm `Nhẫn gợi ý sửa WM <số>` của #61 có nội dung nên **không xóa được** (409); mỗi lượt để lại 1 sản phẩm này cho A.

1. Chạy WireMock với response templating toàn cục (các mapping lấy `productId` từ request). Repo chưa có script khởi động WireMock; lệnh dưới đây là **giả định**, dùng jar `wiremock-standalone` 3.13.2 mà Maven đã tải về theo `pom.xml`, cổng 8089:
   ```powershell
   java -jar "$env:USERPROFILE\.m2\repository\org\wiremock\wiremock-standalone\3.13.2\wiremock-standalone-3.13.2.jar" --port 8089 --root-dir backend\wiremock-ai --global-response-templating
   ```
2. Chạy Backend trỏ `ai-service.base-url` vào WireMock, khóa nội bộ khớp mapping (`dev-key-123`):
   ```powershell
   $env:SPRING_APPLICATION_JSON = '{"ai-service.base-url":"http://localhost:8089"}'; $env:AI_SERVICE_API_KEY = 'dev-key-123'; .\mvnw spring-boot:run
   ```
   (chạy trong thư mục `backend`; xong thì `Remove-Item Env:SPRING_APPLICATION_JSON` rồi khởi động lại Backend với AI Service thật.)
3. Chạy:
   ```powershell
   postman collection run backend\postman\dropship-assistant.postman_collection.json -e backend\postman\local.postman_environment.json -i "AI giả lập (WireMock)" --env-var runWireMock=true --timeout-request 90000 --reporters cli,json --reporter-json-export backend\postman\reports\wiremock.json
   ```
   (newman: `--folder "AI giả lập (WireMock)"`.) Thiếu `runWireMock=true` thì thư mục dừng ngay sau bước đăng nhập Admin.

Trong lúc Backend trỏ vào WireMock, đừng chạy phần chính: các ca 422 `PRODUCT_PROHIBITED` sẽ không đạt (xem Giới hạn).

## 4. Sinh bảng test case

```powershell
node backend\postman\tools\build-testcases.mjs backend\postman\reports\main.json backend\postman\reports\ai-off.json
```

Nhiều lượt chạy (ví dụ lượt 1 trước khi sửa lỗi, lượt 2 sau khi sửa): mỗi lượt có cặp cột riêng; nguyên nhân và cách sửa của test case đã sửa lấy từ `fix-notes.json`:

```powershell
node backend\postman\tools\build-testcases.mjs --run "Lượt 1" backend\postman\reports\run1-main.json backend\postman\reports\run1-ai-off.json --run "Lượt 2" backend\postman\reports\run2-main.json backend\postman\reports\run2-ai-off.json
```

Thêm `--run-note "<ghi chú>"` ngay sau một lượt để ghi chú cho lượt đó (ví dụ lần chạy bị loại vì AI Service chưa bật, kèm lý do); ghi chú hiện dưới dòng nguồn kết quả của lượt.

Lệnh này ghi đè `backend/postman/test-cases.md`:
- Cột "Kết quả thực tế" và "Đạt/Không đạt" lấy từ các file kết quả. Test case không có trong file nào thì để trống.
- Cuối bảng có bảng tổng hợp theo nhóm, danh sách test case không đạt, và các bước chuẩn bị bị lỗi.

## 5. Dọn tài khoản test (SQL)

Mỗi lượt chạy để lại 1 tài khoản `pm.reg.<số>@example.test` (ca đăng ký #1). `cleanup-test-data.sql` xóa các tài khoản này cùng dữ liệu phụ thuộc nếu có:
- `password_reset_tokens`, `ai_usage_logs`, `chat_messages` (V2.15; xóa trước sản phẩm và tài khoản vì có khóa ngoại tới cả hai);
- sản phẩm của tài khoản và mọi thứ gắn với sản phẩm (`contents` → `compliance_checks`, `costs`, `revenues`, `product_analyses`, `product_suppliers`);
- quy tắc tuân thủ mã `PM_…` đã tắt (`active = 0`): mỗi lượt TC-ADM-31 tạo 1 quy tắc, TC-ADM-39 tắt nó, không có API xóa nên chúng tích dần trong `compliance_rules`. Không bảng nào có khóa ngoại tới `compliance_rules`.

Script **giữ** `postman.seller.a/b/c@example.test`, Admin và mọi tài khoản thật (chỉ chọn email khớp `pm.reg.%@example.test` và `role = 'USER'`). Không đụng `suppliers`, `catalog_products` và các quy tắc tuân thủ khác.

Thứ tự trong script:
1. Xem trước: danh sách tài khoản sẽ xóa và số dòng sẽ xóa ở từng bảng.
2. Xóa trong một transaction.
3. In kiểm tra sau khi xóa: còn 0 `pm.reg`, giữ 3 `postman.seller`, giữ Admin.
4. **Mặc định ROLLBACK** (chạy thử). Chỉ COMMIT khi đặt `@cleanup_apply = 1`.

Chạy từ thư mục gốc repo, dùng tài khoản MySQL của Backend (`DB_USERNAME`; MySQL Shell hỏi mật khẩu). Nên dừng Backend hoặc không chạy collection trong lúc dọn.

Chạy thử (không xóa gì):

```powershell
mysqlsh --sql --uri root@localhost:3306/dropship_assistant --result-format=table -f backend\postman\cleanup-test-data.sql
```

Xem kết quả rồi mới xóa thật. Lệnh ghi một file tạm có thêm `SET @cleanup_apply = 1;` ở đầu, chạy file đó, rồi xóa file tạm:

```powershell
$f = Join-Path $env:TEMP 'cleanup-apply.sql'; [IO.File]::WriteAllText($f, "SET @cleanup_apply = 1;`n" + [IO.File]::ReadAllText((Resolve-Path backend\postman\cleanup-test-data.sql))); mysqlsh --sql --uri root@localhost:3306/dropship_assistant --result-format=table -f $f; Remove-Item $f
```

Không pipe SQL vào `mysqlsh` từ Windows PowerShell 5.1 (`'SET …', (Get-Content …) | mysqlsh …`). PowerShell chèn BOM vào đầu dữ liệu, MySQL báo lỗi 1064 ở dòng 1 và không xóa gì. `WriteAllText` ghi UTF-8 không BOM nên không gặp lỗi này. Trong Git Bash thì pipe được: `{ echo "SET @cleanup_apply = 1;"; cat backend/postman/cleanup-test-data.sql; } | mysqlsh --sql --uri … --result-format=table`.

Dòng `che_do` đầu tiên cho biết đang chạy thử hay xóa thật; dòng `ket_qua` cuối cùng cho biết đã COMMIT hay ROLLBACK. Gặp lỗi giữa chừng thì script dừng, transaction chưa COMMIT nên không có gì bị xóa.

## Cách collection kiểm tra

- **Mỗi request `TC-…` là một test case.** Phần mô tả của request ghi Nhóm, API (#), Mô tả, Dữ liệu vào, Kết quả mong đợi. Script `pm.test` kiểm mã HTTP, mã `error` và định dạng lỗi A.2, `fieldErrors`, và các trường quan trọng trong body.
- **Thứ tự chạy tự tạo dữ liệu.** `00 Chuẩn bị` đăng nhập Admin, đăng ký hoặc dùng lại A/B/C, tạo 2 nhà cung cấp test và sản phẩm P1. Tên sản phẩm, tên nhà cung cấp và `ruleCode` gắn `runId` nên chạy lại không bị trùng. Món kho để chọn (#51) lấy món A chưa chọn.
- **IDOR.** Người bán B gọi vào sản phẩm, nguồn, nội dung, khoản tài chính của A, và phải nhận 404.
- **Sai vai trò và tài khoản bị khóa.**
  - Mỗi API kinh doanh có ca gọi bằng token Admin (403 `FORBIDDEN`), mỗi API Admin có ca gọi bằng token người bán (403).
  - Ở #38, Admin khóa C, rồi kiểm tra token còn hạn của C trên #3, #4, #9, #34, #49 và kiểm tra đăng nhập của C. Tất cả phải ra 403 `ACCOUNT_LOCKED`. Sau đó mở khóa (#39).
- **`ai_usage_logs`.** Không có API đọc trực tiếp bảng này, nên script gọi #43 trước và sau mỗi lời gọi AI, rồi so `aiUsage[feature].total/success/failed`. Áp dụng cho:
  - thành công (#17, #19, #25, #61, #62);
  - 422 `PRODUCT_PROHIBITED` (#17, #19);
  - 503 khi AI tắt, và 502/503 của #61, #62 ở thư mục WireMock;
  - ca không được gọi AI (IDOR, 400, 429 của #62): số liệu không đổi.

  Vì so số liệu toàn hệ thống, đừng gọi AI từ chỗ khác trong lúc chạy.
- **Dọn dữ liệu (`99`).** Ngừng nhà cung cấp test, xóa sản phẩm xóa được, mở khóa C. Mỗi lượt chạy để lại:
  - 1 sản phẩm P1 của A (đã có nội dung, Contract không có API xóa nội dung);
  - (nếu chạy thư mục WireMock) 1 sản phẩm `Nhẫn gợi ý sửa WM <số>` của A, cùng lý do;
  - 1 tài khoản đăng ký ngẫu nhiên (#1), xóa bằng `cleanup-test-data.sql` (mục 5);
  - 3 nhà cung cấp test ở trạng thái đã ngừng;
  - 1 quy tắc tuân thủ test ở trạng thái đã tắt.

## Giới hạn

- #46 không kiểm được luồng đặt lại thành công vì token nằm trong email; chỉ kiểm token sai và mật khẩu mới sai. #47 kiểm theo cờ ở #44: đang tắt thì mong đợi 404.
- Gia hạn token `X-New-Token` (sau 15 phút) và token hết hạn (30 phút) không đưa vào lượt chạy tự động; thay bằng ca token sai chữ ký → 401.
- Ca 422 `PRODUCT_PROHIBITED` cần AI Service thật có luật `BANNED-*` (dùng tên "Thuốc lá điện tử …"). Chạy với WireMock (`backend/wiremock-ai`) thì các ca này và ca đếm `ai_usage_logs` có thể không đạt vì stub không có luật này.
- #19 gọi Gemini thật nên có thể chậm hoặc lỗi tạm thời: đó là kết quả thật, ghi vào bảng như các ca khác.
- V2.11, phần chính chạy với AI Service thật: TC-RES-16, TC-RES-17 đạt ở cả hai trạng thái của `RESEARCH_INCLUDE_EXPLANATION` (tắt thì kiểm hai trường cùng `null`, bật thì kiểm đúng dạng); log của TC-RES-16 ghi AI đang bật hay tắt giải thích. Kiểm chắc chắn có giải thích và các ca sai hợp đồng ở thư mục WireMock (mục 3b).
- V2.13, #61 Gợi ý sửa ở phần chính (TC-CMP-12) gọi AI Service thật và Gemini: chấp nhận 200 hoặc 503 (Gemini hết hạn mức, AI Service thiếu khóa Gemini). Log của ca ghi rõ nhận 200 (bao nhiêu cảnh báo có câu sửa) hay 503. Cả hai trường hợp đều kiểm #43 `COMPLIANCE_SUGGEST` và #26 không thêm bản ghi. AI Service chưa có `/compliance/suggest` (chưa pull commit `7444373`) thì Backend trả 502 và ca không đạt. #61 có thể chờ tới 60 giây; `--timeout-request 90000` đã đủ.
- V2.12, Kho 132 sản phẩm, 15 danh mục: TC-CAT-23 (lọc `category=Thú cưng`) và TC-CAT-24 (chọn sản phẩm ngành mới, kiểm tên tiếng Việt) chỉ đạt sau khi Backend đã đồng bộ file seed V2.12 (`CATALOG_SYNC_ON_STARTUP=true`, xem `backend/src/main/resources/seed/`); trước đó hai ca báo rõ "Kho đã đồng bộ seed V2.12". TC-CAT-01 kiểm mọi `category` thuộc 15 tên F.8 nhưng không kiểm cứng `catalogSize` = 132.
- V2.11, tên tiếng Việt của Kho: khi seed chưa có `nameVi`, TC-CAT-20 tìm theo tên gốc và TC-CAT-22 kiểm tên gốc (vẫn đạt). Phần `name_vi` chỉ được kiểm thật sau khi nạp seed có `nameVi` (`CATALOG_SYNC_ON_STARTUP=true`). TC-CAT-21 không dùng `Intl` (sandbox của newman không có): tên được chuẩn hóa NFD, bỏ dấu, đổi `đ/Đ` thành `d~`, chữ thường rồi so chuỗi thường. Đ là chữ riêng đứng sau D (MySQL xếp "Dụng cụ…", "Dzô…" trước "Đầm…"); `~` lớn hơn mọi chữ thường nên tên bắt đầu bằng "đ" đứng sau mọi tên bắt đầu bằng "d". Cách này gần với collation `utf8mb4_0900_ai_ci` cho tên chữ cái, có thể lệch ở tên có ký tự đặc biệt.
- V2.15, chatbot ở phần chính (`13 Chatbot`): TC-CHAT-01 đến TC-CHAT-03 gọi AI Service thật và Gemini nên chỉ kiểm cấu trúc (`answer` là chuỗi khác rỗng, `inScope` boolean, `sources` và `suggestedProducts` là mảng, 2 tin đúng role, đúng `productId`); ca ngoài phạm vi chỉ kiểm `inScope === false`. Không chấp nhận 503: Gemini hết hạn mức thì 3 ca này không đạt. TC-CHAT-02, 03 chờ 5 giây trước khi gửi. Người bán A gửi 3 câu đếm vào giới hạn 5 câu/phút, nên chạy lại phần chính ngay trong vòng 60 giây có thể nhận 429. AI Service chưa có `/chat` thì Backend trả 502 và các ca này không đạt. TC-CHAT-15 xóa lịch sử chat của A ở cuối thư mục. Bảng `chat_messages` do Backend V2.15 tạo khi khởi động; `cleanup-test-data.sql` cần bảng này nên chạy Backend V2.15 ít nhất một lần trước khi dọn.
