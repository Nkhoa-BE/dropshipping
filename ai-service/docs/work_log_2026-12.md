# Nhật ký công việc AI Service (đợt trước khi push 03/12/2026)

Người thực hiện: Duy (AI Service). Tài liệu này ghi lại đã làm gì, gặp vấn đề gì và còn gì treo, để đưa vào báo cáo và để Khoa nắm.

## 1. Đã làm

### 1.1 Model A: tự train model đoán nhu cầu thị trường (điểm D)
- Lấy 956 sản phẩm CJ làm dữ liệu train (831 ngành khác và 125 trang sức), không trùng 140 sản phẩm tham chiếu hay Kho. Script `fetch_training_products.py`.
- Train và so sánh bằng kiểm tra chéo 5 phần, có khoảng tin cậy bootstrap, đo riêng trang sức và ngành khác (`train_demand_model.py`). Kết quả ở `data/eval/results/demand_model_comparison.json`.
- Xuất model dạng JSON (`export_demand_model.py` → `data/models/demand_model.json`), nạp có kiểm tra (`src/demand_model_store.py`).
- Gắn vào dịch vụ qua công tắc `DEMAND_SOURCE` (`src/research_scorer.py`), kèm câu giải thích riêng khi D lấy từ model.
- Đo tác động khi bật trên 140 sản phẩm tham chiếu (`evaluate_demand_source.py` → `demand_source_impact.json`).
- Kết quả: ngành khác model tốt hơn cách đang chạy; trang sức chỉ ngang. Bật `"model"` làm điểm đổi trung bình 7,7 điểm và đổi khoảng D, nên **công tắc để tắt**; Khoa chốt không bật (mục 5). Báo cáo ở `docs/proposal_demand_model.md`.

### 1.2 Giải thích điểm và What-if
- Bật `RESEARCH_INCLUDE_EXPLANATION` (Backend V2.11 đã sẵn sàng), đổi nhãn "độ phổ biến" thành "nhu cầu thị trường" ở mọi nơi (mẫu câu, tài liệu, bộ đo).
- Thêm `nameVi` (tùy chọn) vào `similarProducts`.
- What-if (`src/what_if.py`) và bản đề xuất `docs/proposal_what_if.md` để gửi Khoa (Khoa hoãn sang hướng phát triển, mục 5).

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

### 2.3 8 sản phẩm có mã UUID (đã chốt)
Cột `reference_id` của Kho là VARCHAR(30) và pid CJ chuẩn dài 19 chữ số, nhưng 8 sản phẩm trong bộ tham chiếu có pid UUID 36 ký tự nên không nạp được. Vì vậy Kho là **132 chứ không phải 140**. Khoảng 9% lượt chấm có UUID trong `similarProducts`. Khoa chốt giữ 132, không nới cột; Backend lưu `similarProducts` dạng JSON nên UUID không gây lỗi (xem mục 5).

## 3. Còn treo (chưa làm trong đợt này)
- Câu sửa cho Compliance: đã xong (mục 6), chờ Khoa đưa vào Contract.
- Cố vấn tài chính 4 nhóm: Backend đã có Cố vấn tài chính trên Trang chủ, cần hỏi Khoa để tránh làm trùng.
- Chatbot, Model B (phân loại ý định), DeepSeek: cần Khoa đồng ý vì kéo theo Contract, Backend, Frontend trong lúc sắp khóa chức năng tuần 13.
- Khoa đang làm Contract V2.12 (Kho 132 sản phẩm).
- Bộ chấm bởi người (SP01..SP20) chờ 2 đến 3 người chấm không phải Duy.
- ~~`CONTENT_DIACRITIC_CHARS` thiếu khoảng 30 chữ có dấu~~: đã sửa 05/12 (mục 7).
- Dữ liệu Tiki chờ thầy quyết.

## 4. Đã push
Commit c619fda (Model A bước 1) và cbdf522 (toàn bộ đợt này, 39 file) lên nhánh `duy-ai-service` ngày 04/12/2026.

## 5. Quyết định của Khoa sau khi push (04/12/2026)
| Việc | Quyết định | Lý do |
|---|---|---|
| Kho | Giữ 132 sản phẩm, không nới cột `reference_id`; Contract V2.12 đính chính thành 132 | 8 sản phẩm UUID vẫn chấm điểm bình thường; Backend lưu `similarProducts` dạng JSON, không giới hạn 30 ký tự |
| What-if | Hoãn, đưa vào hướng phát triển (code giữ lại, Backend không gọi) | Không kịp Contract, Backend, Frontend, báo cáo trước khóa chức năng tuần 13; P chưa trừ phí nên điểm có thể mâu thuẫn với `isLoss`; trùng Cố vấn tài chính trên Trang chủ |
| Model A | Giữ `DEMAND_SOURCE = "neighbors"`, số đo dùng cho báo cáo | Bật thì điểm đổi trung bình 7,7 điểm, phải sửa C.1 và nạp lại Kho |

README và `docs/` (proposal_what_if, proposal_demand_model, scoring_rationale) đã sửa theo các quyết định này.

## 6. Câu sửa cho Compliance (04 đến 05/12/2026)
- Phần lõi `src/compliance_fixer.py` và `prompts/compliance_fix.txt`: gom cảnh báo thành mục cần sửa (cả tiêu đề, cả từ khóa/hashtag, hoặc riêng câu chứa vi phạm trong mô tả), gọi Gemini một lần, kiểm lại câu sửa bằng chính bộ luật, gửi lại một vòng nếu hỏng.
- **Vấn đề gặp phải:** Backend chỉ chờ `/compliance/check` 10 giây, trong khi model chính mất trung bình khoảng 10 giây và có lúc 29 giây. Gắn vào `/check` sẽ làm hỏng chức năng đang chạy. Khoa chọn **cách A**: endpoint riêng `POST /compliance/suggest`, Backend chờ 60 giây, chỉ gọi khi người dùng bấm "Gợi ý sửa". Công tắc `COMPLIANCE_INCLUDE_SUGGESTION` (chỉ dùng cho cách B) đã bỏ.
- **Lỗi phát hiện khi làm ví dụ:** từ khóa "hàng fake" được sửa thành "nhẫn bạc", trùng từ khóa đã có. Đã sửa: Gemini được báo các phần tử đã có, câu sửa trùng thì bị loại.
- **Lỗi của tôi:** viết vị trí 52..61 cho ví dụ `null` trong đề xuất mà chưa tính. Đã kiểm bằng code, số đúng là 91..100.
- Đo thật 05/12/2026 (`evaluate_compliance_suggest.py`): model chính 6/6 thành công, trung vị 10,3 giây, chậm nhất 29,2 giây; model dự phòng 6/6, trung vị 3,4 giây, chậm nhất 7,4 giây; 40/40 cảnh báo có câu sửa.
- Test `try_compliance_fixer.py` 37/37; các test Compliance, API và dịch cũ vẫn đúng.
- Đặc tả cho Khoa lên Contract: `docs/proposal_compliance_suggestion.md`.

## 7. Sửa kiểm "có dấu tiếng Việt" của Content (05/12/2026)
- **Vấn đề:** `content_validator.py` kiểm bằng danh sách chữ liệt kê tay `CONTENT_DIACRITIC_CHARS`, thiếu 30/67 chữ có dấu (`ấầẩẫậắằẳẵặếềểễệốồổỗộớờởỡợứừửữự`). Tái hiện được: tiêu đề "Nhẫn ống mới" có dấu đầy đủ vẫn bị báo "không có dấu tiếng Việt", nên Gemini phải viết lại vô ích. Văn bản dạng tách dấu (NFD) cũng bị báo sai, kể cả "Nhẫn bạc".
- **Cách sửa:** chuyển hàm `has_vietnamese_marks` (tách dấu bằng Unicode NFD, vốn dùng cho dịch tên) sang file riêng `src/vietnamese_text.py`, để `content_validator` dùng được mà không tạo vòng import. Bỏ `CONTENT_DIACRITIC_CHARS` khỏi config.
- **Kiểm chứng:** `try_vietnamese_text.py` 9/9 (đủ 67 chữ, chữ hoa, NFD, văn bản không dấu vẫn bị báo). `try_api_content` (64 ca), `try_content`, `try_content_guard`, dịch tên, dịch mô tả, câu sửa, Kho vẫn đúng.

## 8. Đưa câu sửa vào bộ kiểm tra nhanh trước demo (05/12/2026)
- `demo_smoke_test.py` thêm 2 bước: (1) nội dung có vi phạm: mỗi cảnh báo có `suggestion` đúng khóa, bao đúng đoạn vi phạm, không quá độ dài tối đa; áp mọi câu sửa rồi gọi lại `/compliance/check` phải hết cảnh báo (gọi Gemini, bỏ khi `--skip-content`); (2) nội dung không vi phạm trả SAFE ngay (không gọi Gemini, luôn chạy). Mẫu trong `data/demo/smoke_cases.json` (`suggest`, `suggestSafe`).
- Hàm áp câu sửa chuyển từ test vào `compliance_fixer.apply_suggestions` để test và bộ kiểm tra nhanh dùng chung (cũng là bản mẫu cho nút "Áp dụng" của Frontend).
- **Chạy trên dịch vụ thật: 19/19 bước đạt** (câu sửa 8,6 giây, Content 6,3 giây).

## 9. Lịch tiếp theo
Lịch gốc: Cố vấn tài chính 4 nhóm (03/12), gán nhãn câu hỏi và chatbot cùng Model B (04 đến 06/12), DeepSeek dự phòng thứ ba (06 đến 07/12), Compliance kép Regex và ngữ nghĩa cùng Auto-Fix (07 đến 09/12), đánh giá (09 đến 12/12), dự phòng 13/12.

Điều chỉnh sau quyết định ngày 04/12: câu sửa Compliance (Auto-Fix) lên trước vì Khoa đang chờ; các tính năng mới còn lại chờ Khoa xác nhận vì sắp khóa chức năng tuần 13.

## 10. Số liệu đánh giá cho Chương 4 (06 đến 10/12/2026)
Khoa chốt ngày 06/12: bỏ Cố vấn tài chính 4 nhóm (trùng Trang chủ); không nhận chatbot, Model B, DeepSeek trước khóa chức năng; Duy làm số liệu đánh giá. Tài liệu cho Khoa: `docs/evaluation_chapter4.md`.

| Phần | Cách đo | Kết quả |
|---|---|---|
| Content | `evaluate_content.py`, 20 sản phẩm × 3 lần | 60/60 trả được nội dung, 51/60 đạt ngay lần đầu, trung vị 2,4 giây |
| Compliance | `evaluate_compliance.py`, 30 câu có nhãn | precision 85,7%, recall 60%; vi phạm diễn đạt khác bị sót 8/8 |
| Quét Kho | `scan_catalog_compliance.py`, 132 sản phẩm | 1 cảnh báo, quá ít để tính precision |
| Research | `evaluate_research.py`, bộ tham chiếu 140 | trang sức đúng loại 21/30; ngành khác đúng ngành 62/100 |

- Lỗi 504 của model chính là do giới hạn 20 giây mỗi lần gọi của AI Service (gửi cho Google qua header). Model chính còn hay lỗi 503, không liên quan giới hạn này.
- README còn ghi 20/30, là số đo ngày 03/11 trên bộ cũ có 50 sản phẩm ảo. Đã thay bằng 21/30 và thêm script để chạy lại được.
- **Lỗi của tôi:** một lệnh sửa file hỏng nhưng lệnh chạy đứng sau vẫn chạy, thành một lượt đo thật ngoài ý muốn. Đã dừng trước khi ghi file (tốn một ít hạn mức), thêm chặn tham số lạ cho script.

## 11. Gợi ý sửa Compliance giúp lách kiểm duyệt (08 đến 09/12/2026)
- **Vấn đề:** khi đo 30 câu, `/compliance/suggest` "sửa" cả hàng cấm và hàng giả để qua được bộ luật: "Dao bấm" thành "Dụng cụ", "ngà voi" thành "trắng ngà", xóa "hàng fake" và "replica". Kết quả "14/14 SAFE" vì vậy không phải tỷ lệ sửa đúng.
- **Cách sửa:** cảnh báo có mã `BANNED-` hoặc `COUNTERFEIT-` (cả WARNING) trả `suggestion = null`; cả mục hoặc câu chứa nó không gửi Gemini.
- **Kiểm chứng:** `try_compliance_fixer.py` 41/41, bộ kiểm tra nhanh 19/19; đo lại: 7 câu hàng cấm, giả đều `null`, 7 câu còn lại ra SAFE. Số liệu trước khi sửa: `data/eval/results/compliance_eval_before_block.json`.
- **Còn hạn chế:** "chữa khỏi tiểu đường" thành "hỗ trợ cho người tiểu đường" vẫn là lời chữa bệnh; "tốt nhất" thành "phổ biến" là thêm ý không có.
- Cần Khoa: thêm quy tắc vào Contract; giao diện hiện "Không có gợi ý cho mục này".

## 12. Cấu hình model cho demo và sửa bắt nhầm "nguyên chất" (11/12/2026)
- **Model:** trong `.env` đặt `GEMINI_MODEL=gemini-3.5-flash-lite`, `GEMINI_FALLBACK_MODEL=gemini-4-hydrogen` (đổi thứ tự, không sửa code), để không phải chờ model hay quá tải lỗi rồi mới đến model còn lại. Máy chạy demo khác phải đặt đúng hai dòng này.
- **"nguyên chất":** `content_validator.py` cho phép cụm trong `CONTENT_SOURCE_ALLOWED_PHRASES` khi dữ liệu sản phẩm có sẵn; các cụm khuyến mãi và "chính hãng", "cao cấp" vẫn cấm.
- **Đo lại 3 lần Content:** 59/60 trả được nội dung (1 lượt cả hai model 503), 52/60 đạt lần đầu, trung vị 6,5 giây (chậm hơn lần trước 2,4 giây, chưa rõ nguyên nhân). Số cũ giữ ở `data/eval/results/content_before_fix/`.
- **Còn hạn chế:** "dành cho nữ/nam" bị cấm cả khi dữ liệu ghi rõ giới tính (3 lượt trong lần đo mới). Chưa sửa.

## 13. Còn treo (đến 11/12/2026)
- Chờ Khoa: Contract thêm quy tắc `suggestion = null` và giao diện tương ứng; gắn nhãn 1 cảnh báo quét Kho; viết Chương 4.
- Chờ người chấm: bộ SP01..SP20. Chờ thầy: dữ liệu Tiki.
- Trước demo: chạy thử cả hệ thống cùng Khoa.

## 14. Chatbot hỏi đáp (11/12/2026)
- Duy quyết làm ngay phía AI Service, không chờ Khoa. Nhánh riêng `duy-chatbot`; giao diện và Backend chưa có.
- `POST /chat`: tài liệu cách dùng, điểm AI, tài chính, dropshipping, hàng cấm; sản phẩm Kho; sản phẩm và số liệu người dùng nếu gửi kèm. Số tiền do code tính (dùng lại what-if), Gemini chỉ diễn giải.
- **Vấn đề gặp phải:** bản đầu chọn 4 đoạn tài liệu theo độ giống, trượt 6/19 câu hỏi đời thường và làm trả lời sai. Tài liệu chỉ khoảng 10.000 ký tự nên đổi sang gửi cả.
- **Đo:** 44 câu, trả lời 44/44, từ chối đúng 6/6, đúng đoạn tài liệu 28/28. 32 câu đầu đã dùng để sửa nên không độc lập; 12 câu sau: 9/9 và 2/2.
- Hạn chế: danh mục CJ có chỗ gắn nhầm; tài liệu cách dùng phải sửa khi giao diện đổi.

## 15. Tính lãi theo giá trong câu hỏi, model dự phòng thứ ba (17/12/2026)
- **Lỗi:** hỏi "giảm còn 250k thì sao" (dữ liệu có đủ phí), chatbot trả lời chưa đủ để tính. Nay `chat_prices.py` nhận giá trong câu hỏi, code tính sẵn, Gemini chỉ diễn giải; câu trả lời nêu chi phí chưa tính.
- **Gemini lỗi:** trong ngày, `gemini-3.5-flash-lite` và `gemini-4-hydrogen` liên tục 503/504. Gọi thử các model khóa hiện tại truy cập được: `gemini-3.1-flash-lite` trả lời ổn định, thêm làm dự phòng thứ nhất. Đo riêng Content bằng model này: 20/20 đạt, 19 đạt lần đầu, trung vị 2,7 giây.
- **Sửa kèm:** thông báo hết thời gian không còn ghi nhầm số giây của Content; `evaluate_compliance_suggest.py` đọc đúng danh sách model.
- **Cách dùng ứng dụng:** viết lại theo giao diện mới của Khoa (5 bước, trợ lý AI, bỏ xóa tài khoản).
- **Kiểm chứng:** bộ kiểm tra nhanh 20/20; chat 44 câu: 42 trả được (2 câu mọi model đều lỗi), từ chối đúng 6/6, đúng đoạn 28/28.
- **Hạn chế:** Gemini gói miễn phí vẫn có lúc lỗi cả ba model; "giảm 10%" chưa được tính sẵn.

## 16. Chuẩn hóa số trong bộ đo chat, thêm gemini-4-helium (20/12/2026)
- **Bộ đo chat:** `56.60` và `56.6` từng bị coi là hai số khác nhau nên D01 bị đánh dấu nhầm. Sửa `numbers()`, thêm `--rescore` chấm lại trên câu trả lời đã lưu (không gọi Gemini). Trước khi sửa, dựng lại dữ liệu và chấm bằng hàm cũ ra đúng kết quả đã lưu ở cả 42 câu. Sau khi sửa: câu có số lạ từ 1 còn 0, số liệu khác giữ nguyên.
- **Thêm `gemini-4-helium`** vào cuối chuỗi dự phòng (3 model dự phòng). Gọi thử riêng model này: chậm (khoảng 5-20 giây), có lần 504; chạy bộ kiểm tra nhanh chỉ với model này: lượt 1 đạt 20/20, lượt 2 đạt 19/20 (chat bị 429, gọi lại sau 45 giây thì được).
- **Kiểm chứng:** bộ kiểm tra nhanh với cấu hình demo 20/20; 36 file `try_*.py` đều thoát mã 0.
- **Không làm:** Claude làm dự phòng (sát ngày nộp).
- **Đổi thứ tự (cùng ngày):** gọi mỗi model 5 lần: `3.5-flash-lite` và `3.1-flash-lite` 5/5, `4-helium` 4/5, `4-hydrogen` 0/5 (503/504). Chuyển `4-hydrogen` xuống cuối: 3.1-flash-lite, 4-helium, 4-hydrogen.
- **Mặc định dự phòng (cùng ngày):** `LLM_FALLBACK_MODEL_DEFAULT` trước đây trùng model chính nên máy thiếu dòng `GEMINI_FALLBACK_MODEL` không có dự phòng; nay mặc định là chuỗi 3 model của cấu hình demo.
