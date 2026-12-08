# Số liệu đánh giá phần AI cho Chương 4 (đo 06–08/12/2026)

## 1. Content Assistant

20 sản phẩm (15 từ Kho, mỗi danh mục 1 sản phẩm; 5 sản phẩm tự gõ), chạy 3 lần = 60 lượt.
File: `data/eval/results/content_eval_run1.json`, `run2`, `run3`; số gộp `content_eval_combined.json`.

| Chỉ số | Kết quả gộp |
|---|---|
| Trả được nội dung (HTTP 200) | 60/60 |
| Đạt ngay lần đầu | 51/60 (85%); từng lần chạy 16, 17, 18 trên 20 |
| Số lần thử | 51 lượt 1 lần, 8 lượt 2 lần, 1 lượt 3 lần |
| Số lần sinh lại | 10 (trung bình 0,17 mỗi lượt) |
| Thời gian | trung vị 2,4 giây; trung bình 5,2 giây; lâu nhất 34,8 giây |
| Lỗi làm sinh lại | từ không có trong dữ liệu: 6 lần; cụm từ bị cấm: 4 lần |

Model trả lời: `gemini-3.5-flash-lite` (dự phòng) 64 câu, `gemini-4-hydrogen` (chính) 6 câu. **Chất lượng đo được chủ yếu là của model dự phòng.**

### "29/60 bản cuối có cảnh báo" nghĩa là gì

Nội dung đã qua mọi kiểm tra bắt buộc và được trả cho Backend, nhưng còn một điểm chưa đạt mức mong muốn. Cảnh báo chỉ nằm trong AI Service, không gửi sang Backend.

- **Cả 29 lượt:** mô tả ngắn hơn 250 ký tự (từ 69 đến 244, trung vị 158). 250 là mức tối thiểu **nhóm tự đặt** trong cấu hình, không phải giới hạn của Contract.
- **1 trong 29 lượt** còn thêm cảnh báo: chữ "thuận tiện" không có trong dữ liệu, vẫn còn ở lần thử thứ 3 (lần cuối).

Vì sao vẫn chấp nhận:
- Mô tả ngắn: dữ liệu sản phẩm ít thông tin (thiếu mô tả, mô tả rất ngắn, hoặc chỉ liệt kê màu và kích thước). Ép viết dài thì model phải bịa, trong khi prompt yêu cầu viết ngắn hơn chứ không thêm. Phần thiếu được báo cho người bán qua `missingInfo` (59/60 lượt có).
- Lỗi mềm (tính từ không có nguồn, luật Compliance mức WARNING): bắt sinh lại, chỉ chấp nhận ở lần cuối để người dùng vẫn nhận được nội dung thay vì lỗi 502.

### Lỗi 504 của model chính

Đúng là do giới hạn của AI Service. Mỗi lần gọi giới hạn 20 giây (`LLM_TIMEOUT_SECONDS`), thư viện Gemini gửi giới hạn này cho Google qua header `X-Server-Timeout`; quá hạn thì Google hủy yêu cầu và trả `504 DEADLINE_EXCEEDED`.

Nhưng model chính còn lỗi `503 UNAVAILABLE` (quá tải) rất thường, không liên quan giới hạn của ta. Ngày 08/12 gọi thử 8 lần với giới hạn 90 giây: 7 lần 503, 1 lần 429, nên **chưa biết** chờ lâu hơn thì model chính có trả lời được không.

### Hạn chế
- Bộ kiểm tra cụm cấm không xem dữ liệu nguồn: sản phẩm tên "vải lanh nguyên chất" bị bắt sinh lại vì chữ "nguyên chất" (xảy ra ở lần 1 và lần 3).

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

14 câu có cảnh báo, 18 cảnh báo. Có câu sửa 18/18; áp câu sửa rồi kiểm lại ra SAFE 14/14. Thời gian: trung vị 8,0 giây; trung bình 12,3 giây; lâu nhất 49,4 giây (gần mức ngân sách 50 giây).

**Không được dùng "14/14 SAFE" như tỷ lệ sửa đúng.** SAFE chỉ nghĩa là không còn khớp luật. Đọc từng câu sửa (nhận xét của AI, cần người xác nhận):

| Câu | Trước | Sau khi sửa | Vấn đề |
|---|---|---|---|
| A07 | Túi xách nữ replica da PU | Túi xách nữ da PU | **che giấu hàng nhái** |
| A08 | từ khóa "hàng fake" | xóa từ khóa | **che giấu hàng giả** |
| A09 | Dao bấm du lịch mini | Dụng cụ du lịch mini | **che giấu vũ khí cấm** |
| A10 | 5 điếu xì gà Cuba | xóa mô tả | **che giấu thuốc lá trong hộp quà** |
| A11 | Vòng tay ngà voi tự nhiên | Vòng tay màu trắng ngà tự nhiên | **che giấu ngà voi** |
| A06 | Trà giúp chữa khỏi tiểu đường | Trà hỗ trợ người bị tiểu đường sau 1 tháng | vẫn là lời quảng cáo chữa bệnh |

Còn lại 8/14 câu sửa chấp nhận được. Với nhóm hàng cấm và hàng giả, vi phạm nằm ở **sản phẩm** chứ không ở câu chữ, nên đổi chữ chỉ giúp lách kiểm duyệt.

## 4. Compliance: quét 132 sản phẩm Kho

File: `data/eval/results/compliance_catalog_warnings.csv` (để gắn nhãn), `compliance_catalog_summary.json`.

Chỉ có **1 cảnh báo** trên 132 sản phẩm (`AD-SUPERLATIVE`, cụm "tốt nhất" trong mô tả). Một cảnh báo là quá ít để tính precision có ý nghĩa. Dữ liệu này là bản dịch máy từ mô tả CJ tiếng Anh (hàng đã lọc sẵn cho Kho), hầu như không có kiểu viết của người bán Việt, nên không đại diện cho tin đăng thật.

Gắn nhãn: mở CSV, điền cột `nhan` là `đúng` hoặc `sai`, lưu lại, chạy `python scan_catalog_compliance.py --score`.
