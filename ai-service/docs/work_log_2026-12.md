# Nhật ký công việc AI Service (đợt trước khi push 03/12/2026)

Người thực hiện: Duy (AI Service). Tài liệu này ghi lại đã làm gì, gặp vấn đề gì và còn gì treo, để đưa vào báo cáo và để Khoa nắm.

## 1. Đã làm

### 1.1 Model A: tự train model đoán nhu cầu thị trường (điểm D)
- Lấy 956 sản phẩm CJ làm dữ liệu train (831 ngành khác và 125 trang sức), không trùng 140 sản phẩm tham chiếu hay Kho. Script `fetch_training_products.py`.
- Train và so sánh bằng kiểm tra chéo 5 phần, có khoảng tin cậy bootstrap, đo riêng trang sức và ngành khác (`train_demand_model.py`). Kết quả ở `data/eval/results/demand_model_comparison.json`.
- Xuất model dạng JSON (`export_demand_model.py` → `data/models/demand_model.json`), nạp có kiểm tra (`src/demand_model_store.py`).
- Gắn vào dịch vụ qua công tắc `DEMAND_SOURCE` (`src/research_scorer.py`), kèm câu giải thích riêng khi D lấy từ model.
- Đo tác động khi bật trên 140 sản phẩm tham chiếu (`evaluate_demand_source.py` → `demand_source_impact.json`).
- Kết quả: ngành khác model tốt hơn cách đang chạy; trang sức chỉ ngang. Bật `"model"` làm điểm đổi trung bình 7,7 điểm và đổi khoảng D, nên **công tắc để tắt**, chờ nhóm quyết. Báo cáo ở `docs/proposal_demand_model.md`.

### 1.2 Giải thích điểm và What-if
- Bật `RESEARCH_INCLUDE_EXPLANATION` (Backend V2.11 đã sẵn sàng), đổi nhãn "độ phổ biến" thành "nhu cầu thị trường" ở mọi nơi (mẫu câu, tài liệu, bộ đo).
- Thêm `nameVi` (tùy chọn) vào `similarProducts`.
- What-if (`src/what_if.py`) và bản đề xuất `docs/proposal_what_if.md` để gửi Khoa.

### 1.3 Kho sản phẩm mở rộng theo yêu cầu của Khoa (V2.12)
- Kho tăng từ 49 lên 132 sản phẩm, 15 danh mục (5 trang sức và 10 ngành khác). Danh mục khớp theo `categoryId`.
- Thêm cột `nameVi` và `descriptionVi` (mô tả tối đa 5000 ký tự). Dịch bằng Gemini theo lô, dùng chung bộ máy `src/batch_translate.py` (đã tách ra từ `name_translator.py`), `src/description_translator.py`, `translate_descriptions.py`. Kết quả 132/132.
- Xuất lại `data/seed/catalog_products.json` (12 cột). 49 dòng trang sức giữ nguyên điểm (0 ô khác so với bản trước).
- Loại 8 sản phẩm khỏi Kho, ghi lý do ở `data/sources/catalog_excluded_pids.json` (xem mục 2.3).

### 1.4 Kiểm thử
- `demo_smoke_test.py` chạy trên dịch vụ thật: 15/15.
- Các bộ test: demand_model 21, demand_source 16, description_translator 20, catalog_export (thêm 14), name_translator 19, cj_collect 18, what_if 18, api_research 44, api_auth 14, api_content 64, score_explainer, score_evaluation và các test Compliance đều đúng.
- README (mục What-if, bảng file, Model A, Kho, hạn chế) và `docs/` đã cập nhật.

## 2. Vấn đề gặp phải và cách xử lý

### 2.1 Lỗi do tôi gây ra (đã sửa)
| Vấn đề | Nguyên nhân | Cách sửa |
|---|---|---|
| `fetch_cj_products.py` lỗi cú pháp (xuống dòng giữa lệnh print) | Thêm phần lấy ảnh nhưng chưa chạy thật | Sửa lại, thêm kiểm `ast.parse` trước khi ghi file |
| Công cụ ghi file đổi `\n` trong chuỗi thành xuống dòng thật (lặp nhiều lần) | Cách ghi file bằng heredoc | Chuyển sang công cụ sửa file trực tiếp, luôn kiểm cú pháp trước khi ghi |
| Kết luận "model không giúp được Kho vì toàn trang sức" sai | Kho đã có 83 sản phẩm ngành khác | Sửa lại kết luận trong README và `docs/proposal_demand_model.md` |
| Lúc đầu khuyến nghị cách A, số đo cho thấy không giúp trang sức | Chưa đo riêng theo nhóm hàng | Rút lại khuyến nghị, đo lại theo nhóm, so với đúng cách đang chạy |

### 2.2 Test hỏng do thay đổi mới (đã sửa)
- Smoke test đòi đúng 4 khóa trong phản hồi → sửa theo V2.11 (có `scoreBreakdown`, `explanations`, `nameVi` tùy chọn).
- Test cũ giả định công tắc `nameVi`/`descriptionVi` tắt → test tự đặt và khôi phục công tắc.
- `try_demand_source` bật rồi quên khôi phục `RESEARCH_INCLUDE_EXPLANATION` → khôi phục giá trị gốc sau test.
- Test 39 của `try_api_research` thiếu `names_vi` → truyền thêm.

### 2.3 Vấn đề còn mở: 8 sản phẩm có mã UUID
Cột `reference_id` của Kho là VARCHAR(30) và pid CJ chuẩn dài 19 chữ số, nhưng 8 sản phẩm trong bộ tham chiếu có pid UUID 36 ký tự nên không nạp được. Vì vậy Kho là **132 chứ không phải 140**. Ngoài ra khoảng 9% lượt chấm có UUID trong `similarProducts`. Chờ Khoa chọn: giữ 132, nới cột, hoặc thay 8 sản phẩm.

## 3. Còn treo (chưa làm trong đợt này)
- Model A: bật `"model"`, làm cách B (mở rộng bộ tham chiếu) hay giữ nguyên, chờ nhóm quyết. Nghiêng về giữ công tắc tắt.
- Model B (phân loại ý định cho chatbot): chưa bắt đầu, cần danh sách nhóm ý định và khoảng 200 câu do người gán nhãn.
- Khoa cần: nhận `proposal_what_if.md`, cập nhật C.1 cho 140 sản phẩm, Contract V2.12, trả lời về 8 pid UUID.
- Bộ chấm bởi người (SP01..SP20) chờ 2 đến 3 người chấm không phải Duy.
- `CONTENT_DIACRITIC_CHARS` thiếu khoảng 30 chữ có dấu (ảnh hưởng 64 test Content, cần quyết riêng).
- Dữ liệu Tiki chờ thầy quyết.

## 4. Lịch tiếp theo
Cố vấn tài chính 4 nhóm (03/12), gán nhãn câu hỏi và chatbot cùng Model B (04 đến 06/12), DeepSeek dự phòng thứ ba (06 đến 07/12), Compliance kép Regex và ngữ nghĩa cùng Auto-Fix (07 đến 09/12), đánh giá (09 đến 12/12), dự phòng 13/12.
