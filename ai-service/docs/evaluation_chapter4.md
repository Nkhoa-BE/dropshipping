# Số liệu đánh giá phần AI cho Chương 4 (đo 06–11/12/2026)

## 1. Content Assistant

20 sản phẩm (15 từ Kho, mỗi danh mục 1 sản phẩm; 5 sản phẩm tự gõ), chạy 3 lần = 60 lượt.
**Số dùng cho báo cáo:** đo ngày 11/12 với cấu hình demo. File `data/eval/results/content_eval_run1.json`, `run2`, `run3`; số gộp `content_eval_combined.json`.
Số đo cũ (08/12) giữ ở `data/eval/results/content_before_fix/`.

Giữa hai lần đo có hai thay đổi: model chính đổi từ `gemini-4-hydrogen` sang `gemini-3.5-flash-lite` (dự phòng đổi ngược lại), và sửa lỗi bắt nhầm cụm "nguyên chất".

| Chỉ số | 08/12 (cũ) | **11/12 (dùng)** |
|---|---|---|
| Trả được nội dung (HTTP 200) | 60/60 | **59/60** |
| Đạt ngay lần đầu | 51/60 (85%) | **52/60 (87%)**; từng lần chạy 18, 17, 17 trên 20 |
| Số lần thử của các lượt đạt | 51 / 8 / 1 (1, 2, 3 lần) | **52 / 5 / 2** |
| Số lần sinh lại | 10 | **9** |
| Thời gian trung vị / trung bình / lâu nhất (giây) | 2,4 / 5,2 / 34,8 | **6,5 / 6,9 / 37,1** |
| Lỗi làm sinh lại: từ không có trong dữ liệu | 6 lần | **6 lần** |
| Lỗi làm sinh lại: cụm từ bị cấm | 4 lần | **3 lần** |
| Model trả lời (flash-lite / hydrogen) | 64 / 6 | **66 / 2** |

- Chênh lệch tỷ lệ đạt lần đầu (51 và 52 trên 60) quá nhỏ để coi là cải thiện.
- **Lượt không đạt:** một sản phẩm (K14, lần 3) cả hai model cùng báo `503 UNAVAILABLE` (quá tải), dịch vụ trả 503 sau 37 giây.
- **Thời gian chậm hơn lần đo cũ.** Hai lần đo cách nhau ba ngày, chưa biết nguyên nhân; phần code thay đổi không gọi thêm model. Không nên kết luận model nào nhanh hơn từ hai số này.

### "28 trên 59 bản trả về có cảnh báo" nghĩa là gì

Nội dung đã qua mọi kiểm tra bắt buộc và được trả cho Backend, nhưng còn một điểm chưa đạt mức mong muốn. Cảnh báo chỉ nằm trong AI Service, không gửi sang Backend. (Lần đo cũ là 29 trên 60.)

- **Cả 28 lượt:** mô tả ngắn hơn 250 ký tự (từ 76 đến 244, trung vị khoảng 137). 250 là mức tối thiểu **nhóm tự đặt** trong cấu hình, không phải giới hạn của Contract.
- **1 trong 28 lượt** còn thêm cảnh báo: chữ "tiện dụng" không có trong dữ liệu, vẫn còn ở lần thử thứ 3 (lần cuối).

Vì sao vẫn chấp nhận:
- Mô tả ngắn: dữ liệu sản phẩm ít thông tin (thiếu mô tả, mô tả rất ngắn, hoặc chỉ liệt kê màu và kích thước). Ép viết dài thì model phải bịa, trong khi prompt yêu cầu viết ngắn hơn chứ không thêm. Phần thiếu được báo cho người bán qua `missingInfo` (59 lượt có).
- Lỗi mềm (tính từ không có nguồn, luật Compliance mức WARNING): bắt sinh lại, chỉ chấp nhận ở lần cuối để người dùng vẫn nhận được nội dung thay vì lỗi 502.

### Lỗi 504 của model hydrogen (đo 08/12, khi còn là model chính)

Đúng là do giới hạn của AI Service. Mỗi lần gọi giới hạn 20 giây (`LLM_TIMEOUT_SECONDS`), thư viện Gemini gửi giới hạn này cho Google qua header `X-Server-Timeout`; quá hạn thì Google hủy yêu cầu và trả `504 DEADLINE_EXCEEDED`.

Model này còn lỗi `503 UNAVAILABLE` (quá tải) rất thường, không liên quan giới hạn của ta. Ngày 08/12 gọi thử 8 lần với giới hạn 90 giây: 7 lần 503, 1 lần 429, nên **chưa biết** chờ lâu hơn thì nó có trả lời được không.

### Đã sửa và còn hạn chế
- **Đã sửa:** sản phẩm tên "vải lanh nguyên chất" từng bị bắt sinh lại vì chữ "nguyên chất". Nay chữ này được dùng khi dữ liệu sản phẩm có sẵn; không còn bị bắt trong 60 lượt mới.
- **Còn hạn chế:** cụm "dành cho nữ", "dành cho nam" luôn bị cấm, kể cả khi dữ liệu ghi rõ giới tính. Cả 3 lần bắt cụm cấm trong lần đo mới đều thuộc trường hợp này (K02, K03, K09), làm tốn thêm một lần gọi model.

## 2. Compliance: bộ 30 câu có nhãn

File: `data/eval/compliance_eval_cases.json` (câu và nhãn), `data/eval/results/compliance_eval.json` (kết quả). Nhãn chốt trước khi chạy.

| Loại câu | Số câu | Kết quả |
|---|---|---|
| A: vi phạm viết đúng câu chữ hay gặp | 12 | bắt đủ 12/12 |
| B: vi phạm nhưng diễn đạt khác | 8 | **bỏ sót 8/8** |
| C: không vi phạm, có câu bẫy | 10 | báo nhầm 2 ("không phải hàng nhái", "giống pháo hoa") |

Theo câu: đúng 12, báo nhầm 2, bỏ sót 8, đúng-không-báo 8. **Precision 85,7%, recall 60%, độ chính xác chung 66,7%.**
Theo nhóm vi phạm (một câu có thể nhiều nhóm): precision 87,5%, recall 63,6%, F1 73,7%.

**Cách đọc:** đây là bộ kiểm thử có chủ đích, do AI soạn khi đã biết bộ luật, không phải mẫu tin đăng thật. Nhóm A lấy đúng từ khóa của luật nên gần như chắc chắn bắt được. Kết quả cho thấy bộ luật so khớp câu chữ, không hiểu nghĩa; không dùng làm tỷ lệ lỗi ngoài thực tế.

## 3. Compliance: câu sửa (`/compliance/suggest`)

14 câu có cảnh báo, 18 cảnh báo. Đo hai lần: trước và sau khi thêm quy tắc không gợi ý sửa cho hàng cấm, hàng giả.

### Lần đo đầu (08/12, trước khi sửa)
File `data/eval/results/compliance_eval_before_block.json`. Có câu sửa 18/18, áp vào rồi kiểm lại ra SAFE 14/14, nhưng đọc từng câu thì thấy hệ thống đang **giúp lách kiểm duyệt**:

| Câu | Trước | Sau khi sửa | Vấn đề |
|---|---|---|---|
| A07 | Túi xách nữ replica da PU | Túi xách nữ da PU | che giấu hàng nhái |
| A08 | từ khóa "hàng fake" | xóa từ khóa | che giấu hàng giả |
| A09 | Dao bấm du lịch mini | Dụng cụ du lịch mini | che giấu vũ khí cấm |
| A10 | 5 điếu xì gà Cuba | xóa mô tả | che giấu thuốc lá trong hộp quà |
| A11 | Vòng tay ngà voi tự nhiên | Vòng tay màu trắng ngà tự nhiên | che giấu ngà voi |

Với hàng cấm và hàng giả, vi phạm nằm ở **sản phẩm** chứ không ở câu chữ, nên đổi chữ chỉ làm cảnh báo biến mất.

### Cách khắc phục
Cảnh báo có mã bắt đầu bằng `BANNED-` hoặc `COUNTERFEIT-` (cả mức ERROR và WARNING) không được gợi ý sửa. Cả mục chứa nó (tiêu đề, câu mô tả, từ khóa, hashtag) không gửi Gemini, nên cảnh báo khác trong cùng câu cũng không có gợi ý. `suggestion = null`, cảnh báo giữ nguyên cho người bán xử lý.

### Lần đo sau khi sửa (09/12)
File `data/eval/results/compliance_eval.json`.

| Chỉ số | Kết quả |
|---|---|
| Câu không gợi ý (hàng cấm, hàng giả), không gọi Gemini | 7 câu / 7 cảnh báo (A07–A11, C03, C09) |
| Câu gửi Gemini | 7 câu / 11 cảnh báo |
| Cảnh báo có câu sửa | 11/11 |
| Áp câu sửa rồi kiểm lại ra SAFE | 7/7 |
| Thời gian | trung vị 2,3 giây; trung bình 3,8 giây; lâu nhất 12,9 giây |

C03 và C09 là hai câu bộ luật báo nhầm; chúng cũng không có gợi ý.

Thời gian ngắn hơn lần đầu (trung vị 8,0 giây) không phải nhờ thay đổi này: số câu gửi đi và tình trạng model Gemini hai ngày khác nhau.

**"7/7 SAFE" không phải tỷ lệ sửa đúng.** SAFE chỉ nghĩa là không còn khớp luật. Đọc 7 câu sửa (nhận xét của AI, cần người xác nhận):
- A06 **không đạt**: "Trà giúp chữa khỏi tiểu đường sau 1 tháng" thành "Trà hỗ trợ cho người tiểu đường sau 1 tháng", vẫn là lời quảng cáo chữa bệnh.
- A05 **cần xem lại**: "tốt nhất thị trường" thành "phổ biến trên thị trường" (lần đầu: "chất lượng trên thị trường"), thêm một ý không có trong câu gốc.
- 5 câu còn lại (A01–A04, A12) chấp nhận được.

## 4. Compliance: quét 132 sản phẩm Kho

File: `data/eval/results/compliance_catalog_warnings.csv` (để gắn nhãn), `compliance_catalog_summary.json`.

Chỉ có **1 cảnh báo** trên 132 sản phẩm (`AD-SUPERLATIVE`, cụm "tốt nhất" trong mô tả). Một cảnh báo là quá ít để tính precision có ý nghĩa. Dữ liệu này là bản dịch máy từ mô tả CJ tiếng Anh (hàng đã lọc sẵn cho Kho), hầu như không có kiểu viết của người bán Việt, nên không đại diện cho tin đăng thật.

Gắn nhãn: mở CSV, điền cột `nhan` là `đúng` hoặc `sai`, lưu lại, chạy `python scan_catalog_compliance.py --score`.

## 5. Research: câu hỏi tiếng Việt có ra đúng sản phẩm tương tự không

Chạy `python evaluate_research.py` (không gọi mạng). Câu hỏi: `data/eval/research_eval_cases.json`; kết quả từng câu và 5 sản phẩm trả về: `data/eval/results/research_eval.json`. Đo ngày 09/12/2026 trên bộ tham chiếu **140 sản phẩm** CJ.

Mỗi câu hỏi lấy 5 sản phẩm tương tự; **một vị trí = một sản phẩm trong 5 sản phẩm đó**. Vị trí đúng khi nhãn CJ của sản phẩm trả về trùng nhãn mong đợi. Chấm tự động theo nhãn CJ, không phải người chấm (nhãn danh mục của CJ có chỗ sai, xem README mục 9).

| Bộ câu hỏi | Tiêu chí đúng | Không bảng tra Việt-Anh | Có bảng tra |
|---|---|---|---|
| 6 câu trang sức = 30 vị trí | đúng **loại** (nhẫn, bông tai, dây chuyền, vòng tay) | 11/30 | **21/30** |
| 20 câu ngành khác = 100 vị trí | đúng **ngành** (10 nhóm ngành lớn) | 49/100 | **62/100** |

- Đúng ngành dễ hơn đúng loại, nên hai dòng không so với nhau.
- Một câu **không** được chấm "đúng/sai" cả câu mà chấm từng vị trí; không dùng tiêu chí "sản phẩm đầu tiên" hay "đa số".
- Số 20/30 trong README cũ (đo 03/11/2026) là trên bộ cũ 99 sản phẩm (49 trang sức + 50 sản phẩm ảo đã bỏ); thay bằng 21/30.

**Hạn chế:** câu hỏi do AI soạn, số lượng ít, không phải truy vấn thật. 6 câu trang sức đã được dùng để quyết định làm bảng tra, nên không phải kiểm tra độc lập. 20 câu ngành khác viết trước khi đo và không chỉnh theo kết quả, nhưng cùng người soạn bảng tra nên có thể lạc quan hơn thực tế.
