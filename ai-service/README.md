# AI Service — AI Dropship Assistant

Dịch vụ Python (FastAPI) cung cấp ba chức năng AI cho Backend. Dịch vụ **không lưu dữ liệu**: nhận request, xử lý, trả response. Việc lưu kết quả và hiển thị thuộc Backend và Frontend. Định dạng request/response theo `docs/api-contract.md` (Contract V2.4); khi README và Contract khác nhau thì theo Contract.

| Endpoint | Việc làm | Thời gian Backend chờ (Contract A.3) |
|---|---|---|
| `POST /research/score` | Chấm điểm tiềm năng sản phẩm bằng embedding, độ tương đồng và công thức điểm; trả 5 sản phẩm tương tự | 15 giây |
| `POST /content/generate` | Sinh tiêu đề, mô tả, từ khóa, hashtag bằng Gemini; tự kiểm tra và thử lại | 60 giây |
| `POST /compliance/check` | Kiểm tra nội dung với bộ luật Backend gửi kèm, trả cảnh báo kèm vị trí `start`/`end` | 10 giây |

## 1. Yêu cầu
- Python 3.13 (đã thử với 3.13.2). Các thư viện chính đã thử: FastAPI 0.162.0, uvicorn 0.54.0, Pydantic 2.14.1, sentence-transformers 6.1.0, google-genai 2.29.0, numpy 2.5.3.
- Internet ở lần đầu chạy: tải model embedding `paraphrase-multilingual-MiniLM-L12-v2` về máy.
- Khóa Gemini (`GEMINI_API_KEY`) cho `/content/generate`. Hai endpoint còn lại không cần Gemini.

## 2. Cài đặt (làm một lần)
Chạy mọi lệnh từ thư mục `ai-service/` (chạy sai thư mục sẽ báo `No module named 'src'`).

```powershell
python -m venv .venv                      # hoặc dùng môi trường ảo có sẵn
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env               # rồi mở .env và điền giá trị (xem bảng dưới)
python -m src.build_embeddings            # tạo data/processed/embeddings.npz (~30 giây khi model đã tải)
```

File `.env` (không được đưa lên git):

| Biến | Bắt buộc | Dùng để |
|---|---|---|
| `AI_SERVICE_API_KEY` | có | Khóa dùng chung với Backend, gửi trong header `X-Internal-Api-Key`. Thiếu thì máy chủ **không khởi động**. Tạo: `python -c "import secrets; print(secrets.token_urlsafe(32))"` |
| `GEMINI_API_KEY` | cho Content | Thiếu thì `/content/generate` trả 503, các endpoint khác vẫn chạy |
| `GEMINI_MODEL` | không | Đổi model Gemini mà không sửa code; để trống = model mặc định trong `src/config.py`. Mỗi khóa truy cập được các model khác nhau |
| `GEMINI_FALLBACK_MODEL` | không | Model dự phòng, mặc định `gemini-3.1-flash-lite,gemini-4-helium,gemini-4-hydrogen`; ghi được nhiều model ngăn bằng dấu phẩy, thử lần lượt (cấu hình demo: `gemini-3.1-flash-lite,gemini-4-helium,gemini-4-hydrogen`). Model chính (`GEMINI_MODEL`) lỗi (429, 503, 504, không có model) thì chuyển ngay sang model kế tiếp trong cùng yêu cầu; model vừa lỗi được nghỉ `LLM_FAILOVER_COOLDOWN_SECONDS` giây. Áp dụng cho Content, Gợi ý sửa và chatbot. |
| `CJ_ACCESS_TOKEN` | không | Chỉ để thu thập lại dữ liệu CJ, không cần để chạy dịch vụ |

`embeddings.npz` nằm trong `.gitignore` nên phải tạo lại trên mỗi máy, và **tạo lại mỗi khi sửa file dữ liệu tham chiếu**.

## 3. Chạy
```powershell
python -m uvicorn src.api:app --port 8000
```
Đợi dòng `Application startup complete.` (khoảng 12–20 giây). Mở `http://127.0.0.1:8000/docs`, bấm **Authorize** và dán giá trị `AI_SERVICE_API_KEY` để thử từng endpoint.

**Kiểm tra nhanh** (mở cửa sổ terminal thứ hai, kích hoạt môi trường ảo, rồi chạy):
```powershell
python demo_smoke_test.py                  # 19 bước, gồm cả bước gọi Gemini thật (Content và câu sửa Compliance)
python demo_smoke_test.py --skip-content   # bỏ các bước gọi Gemini (còn 16 bước)
python demo_smoke_test.py --url http://host:8000
```
In `ĐẠT` hoặc `KHÔNG ĐẠT` cho từng bước; mã thoát 0 khi tất cả đạt, 1 khi có bước hỏng. Dòng `->` dưới bước hỏng nói rõ nguyên nhân. Dữ liệu mẫu nằm ở `data/demo/smoke_cases.json`.

## 4. Dùng API
Mọi endpoint cần header `X-Internal-Api-Key`.

```jsonc
// POST /research/score          (name và price bắt buộc; category không tham gia tính điểm;
//                                referenceId tùy chọn: pid sản phẩm kho, loại khỏi tập so sánh; pid lạ thì bỏ qua)
{ "productId": 1, "name": "Nhẫn bạc đính đá", "category": "Nhẫn", "price": 350000, "cost": 180000, "description": "Nhẫn bạc thời trang", "referenceId": null }

// POST /content/generate        (chỉ name bắt buộc; contentType chỉ nhận "generate")
{ "productId": 15, "name": "Vòng tay đá mã não đen", "category": "Vòng tay", "description": "Hạt 8mm, dây co giãn", "contentType": "generate" }

// POST /compliance/check        (rules do Backend gửi kèm mỗi lần; xem mục A.9 và C.3 của Contract)
{ "contentId": 1, "title": "...", "description": "...", "keywords": [], "hashtags": [], "rules": [ { "ruleCode": "...", "ruleType": "KEYWORD", "keywords": ["..."], "severity": "ERROR", "message": "...", "fields": null, "exceptions": [] } ] }

// POST /compliance/suggest      (body giống hệt /compliance/check; trả kết quả của /check, mỗi cảnh báo thêm
//                                "suggestion": {"text", "start", "end"} hoặc null. Gọi Gemini, Backend chờ 60 giây.
//                                Gemini lỗi mà chưa có câu sửa nào: 503 LLM_UNAVAILABLE. Đặc tả: docs/proposal_compliance_suggestion.md)

// POST /research/what-if       (HOÃN, hướng phát triển; không có trong Contract, Backend không gọi. Tính thử giá bán: giá vốn, các chi phí mỗi đơn, phí sàn % và 1-10 mức giá)
{ "productId": 15, "name": "Nhẫn bạc đính đá", "cost": 180000, "shippingFee": 25000, "platformFeePercent": 10, "adCostPerOrder": 40000, "prices": [250000, 350000] }
```

Response `/research/score` gồm 4 khóa của C.1 (`productId`, `competitivenessScore`, `similarProducts`, `overallScore`), cộng `scoreBreakdown` và `explanations` (công tắc `RESEARCH_INCLUDE_EXPLANATION`, đang bật), và `nameVi` tiếng Việt trong mỗi phần tử `similarProducts` khi sản phẩm đã có bản dịch (công tắc `RESEARCH_INCLUDE_SIMILAR_NAME_VI`, đang bật). Chi tiết mục 6.

Lỗi luôn có dạng `{ "error": "...", "message": "...", "ruleCode": ... }`:

| HTTP | `error` | Khi nào |
|---|---|---|
| 401 | `UNAUTHORIZED` | Thiếu hoặc sai khóa |
| 422 | `INVALID_INPUT` | Request hoặc quy tắc không hợp lệ (`ruleCode` chỉ quy tắc lỗi) |
| 400 | `UNSUPPORTED_CONTENT_TYPE` | `contentType` khác `generate` |
| 422 | `PRODUCT_PROHIBITED` | `/content/generate` (trước khi gọi Gemini) và `/research/score` (trước khi chấm điểm) từ chối sản phẩm thuộc nhóm cấm đăng bán: tên, danh mục hoặc mô tả chứa từ khóa nguyên văn của luật ERROR nhóm `BANNED-*` hoặc `COUNTERFEIT-*` (`ruleCode` là luật trúng). Không gọi Gemini. Mã này chưa có trong Contract, cần Backend ghi nhận |
| 502 | `CONTENT_GENERATION_FAILED` | Gemini trả nội dung nhưng sau 3 lần thử vẫn không đạt kiểm tra |
| 503 | `LLM_UNAVAILABLE` | Không gọi được Gemini (hết hạn mức, quá tải, thiếu khóa, quá thời gian). Với `/compliance/suggest`: chỉ khi chưa có câu sửa nào |

## 5. Cấu trúc thư mục
| Đường dẫn | Nội dung |
|---|---|
| `src/api.py`, `src/api_auth.py` | FastAPI, xác thực khóa, khuôn lỗi |
| `src/research_scorer.py`, `similarity.py`, `scoring.py`, `embedder.py` | Research |
| `src/content_service.py`, `content_generator.py`, `content_validator.py`, `content_compliance_check.py` | Content (sinh, kiểm tra, thử lại) |
| `src/compliance_loader.py`, `compliance_matcher.py`, `compliance_checker.py`, `compliance_export.py` | Compliance |
| `src/compliance_fixer.py`, `prompts/compliance_fix.txt`, `evaluate_compliance_suggest.py` | Câu sửa cho cảnh báo Compliance (`POST /compliance/suggest`, Gemini) và script đo thời gian |
| `src/config.py` | **Mọi ngưỡng, đường dẫn, tên trường** (không viết cứng trong code) |
| `prompts/content_system.txt` | Lời nhắc hệ thống cho Gemini |
| `rules/` | Bộ luật Compliance (xem mục 7) |
| `data/processed/` | Bộ tham chiếu Research và `embeddings.npz` |
| `data/glossary/` | Bảng dịch loại sản phẩm Việt–Anh cho Research |
| `data/demo/` | Dữ liệu mẫu của bộ kiểm tra nhanh |
| `data/seed/catalog_products.json` | File seed Kho sản phẩm cho Backend (Contract A.12), **được sinh ra, không sửa tay** |
| `export_catalog.py`, `src/catalog_*.py` | Xuất file seed Kho (xem mục 6) |
| `src/name_translator.py`, `description_translator.py`, `batch_translate.py`, `translate_names.py`, `translate_descriptions.py` | Dịch tên và mô tả sản phẩm sang tiếng Việt bằng Gemini (`nameVi`, `descriptionVi`) |
| `src/score_explainer.py`, `data/explain/` | Giải thích điểm (`scoreBreakdown`, `explanations`) và mẫu câu tiếng Việt |
| `src/what_if.py` | `POST /research/what-if`: tính thử giá bán (hoãn, hướng phát triển) |
| `fetch_cj_products.py`, `fetch_training_products.py`, `fetch_product_images.py`, `src/cj_*.py` | Lấy sản phẩm CJ (bộ tham chiếu, dữ liệu train model A, ảnh) |
| `src/demand_model.py`, `demand_model_store.py`, `demand_data.py`, `train_demand_model.py`, `export_demand_model.py`, `evaluate_demand_source.py`, `data/models/` | Model A đoán nhu cầu thị trường (công tắc `DEMAND_SOURCE`, giữ `"neighbors"`; số đo dùng cho báo cáo) |
| `src/score_evaluation.py`, `human_eval.py`, `evaluate_weights.py`, `prepare_human_eval.py`, `evaluate_human_eval.py`, `data/eval/` | Đánh giá công thức điểm: độ nhạy trọng số, bộ chấm bởi người, kết quả |
| `evaluate_research.py`, `evaluate_content.py`, `evaluate_compliance.py`, `scan_catalog_compliance.py`, `docs/evaluation_chapter4.md` | Số liệu đánh giá cho báo cáo Chương 4 (Research không gọi mạng; Content và câu sửa Compliance gọi Gemini thật); câu hỏi trong `data/eval/*_cases.json`, kết quả trong `data/eval/results/` |
| `src/chat_*.py`, `data/chat/`, `prompts/chat_system.txt`, `chat_cli.py`, `evaluate_chat.py` | Chatbot hỏi đáp `POST /chat` (gọi Gemini). Chat thử: `python chat_cli.py` (thêm `--context` để gửi kèm số liệu mẫu). Đặc tả và số đo: `docs/proposal_chat.md`. Test: `python try_chat.py` |
| `data/sources/` | Danh mục CJ đã chọn, mã CJ loại bằng tay (`cj_excluded_pids.json`) và mã không đưa vào Kho (`catalog_excluded_pids.json`) |
| `docs/` | Căn cứ công thức điểm và các bản đề xuất gửi Backend (`proposal_*.md`) |

## 6. Dữ liệu Research
- Bộ tham chiếu gồm **140 sản phẩm CJ thật** (từ 28/11/2026; 50 sản phẩm ảo trước đây đã bỏ):
  - `products_clean.json`: 49 trang sức, nguồn của 49 dòng trang sức trong Kho (83 dòng ngành khác lấy từ `products_cj_extra.json`). Lấy ngày 22/10/2026 (suy từ git: `listedNum` đổi ngay trước commit 23/10/2026 02:16, cùng đợt tỷ giá 22/10).
  - `products_cj_extra.json`: 91 sản phẩm của 10 ngành khác (50 danh mục cấp 3 trong `data/sources/cj_selected_categories.json`, mỗi danh mục tối đa 2), lấy ngày 27/11/2026. **Chỉ làm tham chiếu chấm điểm, không vào Kho.** Nhật ký từng ứng viên và lý do bỏ: `data/raw/cj_extra_fetch_log.json`.
  - `data/sources/cj_excluded_pids.json`: mã CJ loại bằng tay kèm lý do; `fetch_cj_products.py` bỏ qua các mã này. Ngày 30/11/2026 loại 1 dụng cụ xay thuốc lá: tên tiếng Anh lọt bộ chặn (bộ chặn chỉ có từ khóa tiếng Việt), lộ ra khi dịch tên sang tiếng Việt. Bỏ sản phẩm này không làm đổi khoảng D, C.
- Ảnh và tên tiếng Việt (chỉ để hiển thị; chấm điểm vẫn dùng tên tiếng Anh gốc):
  - `data/processed/product_images.json` {pid: link ảnh}: `python fetch_product_images.py` lấy ảnh cho mọi sản phẩm tham chiếu còn thiếu (1 giây mỗi sản phẩm).
  - `data/processed/product_names_vi.json` {pid: tên tiếng Việt}: `python translate_names.py` dịch bằng Gemini theo lô 25 tên, chỉ dịch tên còn thiếu, lưu sau mỗi lô; tên dịch hỏng (rỗng, không dấu, giữ nguyên tiếng Anh, quá dài) được gửi lại một vòng. Script kiểm thêm tên tiếng Việt bằng bộ chặn sản phẩm cấm và in CẢNH BÁO nếu trúng. Muốn dịch lại một sản phẩm: xóa dòng của nó rồi chạy lại.
- Điểm tổng = (0,10·P + 0,45·D + 0,45·(1−C)) × 100. P là biên lợi nhuận. C là độ giống trung bình với 5 sản phẩm tương tự nhất.
- **Giải thích điểm** (`src/score_explainer.py`): chia `overallScore` thành phần đóng góp của lợi nhuận, nhu cầu thị trường, cạnh tranh (cộng lại đúng bằng tổng) và vài câu tiếng Việt ghép từ mẫu trong `data/explain/score_explain_vi.json` (không gọi Gemini). Công tắc `RESEARCH_INCLUDE_EXPLANATION` **đang bật** từ 02/12/2026 (Backend Contract V2.11 đã nhận `scoreBreakdown`, `explanations`; đề xuất gốc: `docs/proposal_score_explanation.md`). Tên thành phần hiển thị: "lợi nhuận", "nhu cầu thị trường", "mức cạnh tranh" (đổi ở `data/explain/score_explain_vi.json`). **`nameVi` trong `similarProducts`** (trường tùy chọn của V2.11, lấy từ `data/processed/product_names_vi.json`; sản phẩm chưa có bản dịch thì không có khóa này): công tắc `RESEARCH_INCLUDE_SIMILAR_NAME_VI`, đang bật. Ngưỡng mức Thấp/Trung bình/Cao ở `EXPLAIN_LEVEL_THRESHOLDS`. Sửa câu chữ chỉ cần sửa file mẫu; file sai thì dịch vụ không khởi động và báo đúng câu lỗi. Kiểm thử: `python try_score_explainer.py`.
- **Tính thử giá bán** `POST /research/what-if` (`src/what_if.py`): nhận giá vốn, phí ship, phí sàn (%), quảng cáo mỗi đơn, chi phí khác và 1–10 mức giá; trả giá hòa vốn và cho từng mức giá: lãi mỗi đơn, biên lợi nhuận, quảng cáo tối đa trước khi lỗ, ROAS hòa vốn, `overallScore` (khớp đúng `/research/score`). D, C tính một lần; không gọi Gemini. **Nhóm hoãn sang hướng phát triển (04/12/2026)**: không kịp làm Contract, Backend, Frontend và sửa báo cáo trước khóa chức năng tuần 13; P chỉ tính theo giá vốn (chưa trừ phí) nên có mức giá đang lỗ mà điểm vẫn trung bình; Cố vấn tài chính trên Trang chủ (Backend) đã cho thấy lãi/lỗ thật của từng sản phẩm. Code giữ lại, Backend không gọi; đề xuất gốc ở `docs/proposal_what_if.md`. Kiểm thử: `python try_what_if.py`.
- **Model A: đoán nhu cầu thị trường (D) bằng model tự train; nhóm chốt KHÔNG bật, số đo dùng cho báo cáo** (`src/demand_model.py`, `src/demand_model_store.py`, `src/demand_data.py`). Học từ 956 sản phẩm CJ ngoài bộ tham chiếu (831 ngành khác + 125 trang sức; `python fetch_training_products.py`, rồi `--append` để thêm trang sức; file `data/processed/products_cj_train.json`): đầu vào là embedding của tên + mô tả, nhãn là `log(1 + listedNum / tháng)` như D. `python train_demand_model.py` so sánh bằng kiểm tra chéo 5 phần, đo riêng từng nhóm (Spearman): ngành khác (831) kNN 140 sản phẩm (đang chạy) 0,22, kNN cùng dữ liệu 0,44, Ridge 0,42; trang sức (125) kNN 140 sản phẩm 0,07, kNN cùng dữ liệu 0,31, Ridge 0,11. So với cách đang chạy, model tốt hơn rõ ở ngành khác (+0,20) và ngang ở trang sức; cách tốt nhất cho trang sức là bộ tham chiếu lớn hơn (kNN trên 956 sản phẩm), chưa làm vì đổi C và điểm Kho. Không bật vì điểm đổi nhiều (Spearman 0,81 với điểm cũ, chênh trung bình 7,7 điểm) và Contract C.1 phải cập nhật khoảng D; **nhóm chốt giữ `"neighbors"` ngày 04/12/2026**. `python export_demand_model.py` ghi `data/models/demand_model.json`; `python evaluate_demand_source.py` đo tác động khi bật trên 140 sản phẩm tham chiếu (`data/eval/results/demand_source_impact.json`). Công tắc `DEMAND_SOURCE` trong `src/config.py`: `"neighbors"` (cách cũ, **đang dùng**) hoặc `"model"` (D lấy từ model; C, P, `similarProducts` không đổi). Chi tiết số đo: `docs/proposal_demand_model.md`. Nhãn là mức quan tâm của người bán, không phải doanh số. Kiểm thử: `python try_demand_model.py`, `python try_demand_source.py`.
- **Căn cứ, độ nhạy trọng số, đánh giá bởi người, tài liệu tham khảo và mẫu câu trả lời hội đồng:** `docs/scoring_rationale.md` (script `evaluate_weights.py`, `prepare_human_eval.py`, `evaluate_human_eval.py`; kết quả trong `data/eval/results/`).
- **D là tốc độ được niêm yết, không phải tổng `listedNum`** (`src/demand_signal.py`): `log(1 + listedNum / số tháng tuổi)`, tuổi tính từ `createrTime` tới `fetchedAt` (tối thiểu 1 tháng), lấy trung bình trên 5 sản phẩm tương tự. Lý do: `listedNum` cộng dồn theo thời gian; trang sức tạo 09/2026 có 0..15 trong khi hàng tạo 2020–2025 tới 1379, nên min-max trên tổng đẩy D của trang sức về 0, dù theo tháng hai nhóm như nhau (trung vị 2,7 và 2,0 lượt/tháng).
- Khoảng chuẩn hóa của D và C **tính từ bộ tham chiếu mỗi lần khởi động** (in ra log), không viết cứng. Hiện tại D 0..3,596, C 0,305..0,863.
- **Mỗi sản phẩm phải có `listedNum` (số nguyên), `createrTime` và `fetchedAt`**; thiếu hoặc sai thì dịch vụ không khởi động và báo đúng sản phẩm. Script lấy dữ liệu tự ghi `fetchedAt`.
- **Lấy thêm sản phẩm CJ** (cần `CJ_ACCESS_TOKEN`; khoảng 3–5 phút vì tài khoản miễn phí chỉ được 1 yêu cầu/giây):
  1. Sửa danh sách danh mục trong `data/sources/cj_selected_categories.json` (mã cấp 3 lấy từ `GET /product/getCategory`); số sản phẩm mỗi danh mục ở `CJ_PRODUCTS_PER_CATEGORY`.
  2. `python fetch_cj_products.py`: gọi `/product/listV2` theo thứ tự mặc định của CJ (không sắp theo `listedNum` để D không bị lệch), rồi `/product/query` lấy chi tiết; bỏ `SUPPLIER_PRODUCT`, sản phẩm cấm, mã trùng và mã trong danh sách loại trừ; lấy luôn ảnh của sản phẩm mới.
  3. `python translate_names.py` (xem CẢNH BÁO sản phẩm cấm; trúng thì thêm mã vào `cj_excluded_pids.json`, xóa khỏi các file và chạy lại bước 2 hoặc xóa tay), `python -m src.build_embeddings`, `python export_catalog.py --skip-images`, chạy lại kiểm thử; khoảng D, C đổi thì báo Backend cập nhật Contract C.1.
- Câu hỏi tiếng Việt được nối thêm từ tiếng Anh theo `data/glossary/product_types_vi_en.json` (chỉ phía câu hỏi). Đo bằng `python evaluate_research.py` (không gọi mạng; câu hỏi trong `data/eval/research_eval_cases.json`, kết quả `data/eval/results/research_eval.json`), một vị trí = một trong 5 sản phẩm tương tự, đúng khi nhãn CJ trùng nhãn mong đợi. Đo 09/12/2026 trên bộ 140 sản phẩm: **6 câu trang sức (30 vị trí, đúng loại): 11/30 khi không có bảng, 21/30 khi có**; **20 câu ngành khác (100 vị trí, đúng ngành): 49/100 và 62/100**. Đúng ngành dễ hơn đúng loại nên hai số không so với nhau. 6 câu trang sức đã được dùng để quyết định làm bảng tra (không phải kiểm tra độc lập); 20 câu ngành khác viết trước khi đo, không chỉnh theo kết quả. Số 20/30 từng ghi trước đây đo ngày 03/11/2026 trên bộ cũ 99 sản phẩm (có 50 sản phẩm ảo).

**Xuất lại file seed Kho sản phẩm** (132 sản phẩm CJ, 15 danh mục, Contract A.12 mở rộng V2.12; từ 03/12/2026 xuất cả bộ tham chiếu trừ 8 mã trong `data/sources/catalog_excluded_pids.json`):
```powershell
python export_catalog.py                  # gọi CJ cho sản phẩm còn thiếu ảnh (cần CJ_ACCESS_TOKEN), rồi ghi data/seed/catalog_products.json
python export_catalog.py --skip-images    # không gọi CJ, dùng data/processed/product_images.json
```
- **Phạm vi Kho:** 49 trang sức (danh mục theo đường dẫn CJ, bảng `catalog_categories_vi.json`) + 83 sản phẩm ngành khác (danh mục = trường `group` của `cj_selected_categories.json`, **khớp theo `categoryId`** vì CJ đổi cách ghi tên nên khớp theo tên sót 15/91 sản phẩm); 10 tên nhóm đã thêm vào `CATALOG_ALLOWED_CATEGORIES`. **8 sản phẩm không đưa vào Kho** vì `pid` CJ dạng UUID 36 ký tự (không vừa cột `reference_id` VARCHAR(30) và quy tắc 19 chữ số của seeder; hai trong số đó còn có mô tả gốc vô nghĩa "1" và "Note Book", vài sản phẩm bị CJ xếp sai danh mục); chúng vẫn nằm trong bộ tham chiếu 140 sản phẩm để chấm điểm, nên có thể xuất hiện trong `similarProducts` (đo: khoảng 9% lượt chấm có ít nhất một sản phẩm UUID). **Nhóm chốt giữ 132 sản phẩm, không nới cột `reference_id` (04/12/2026; Contract V2.12 ghi 132).** Muốn đưa lại một sản phẩm về sau: xóa dòng của nó trong `catalog_excluded_pids.json` (cần Backend nới cột trước). Điểm tính sẵn vẫn loại chính sản phẩm đó khỏi tập so sánh; điểm 49 dòng trang sức giữ nguyên so với seed cũ.
- Cột tiếng Việt: `nameVi` (công tắc `CATALOG_INCLUDE_NAME_VI`, đang **bật**) và `descriptionVi` (công tắc `CATALOG_INCLUDE_DESCRIPTION_VI`, đang **bật**; tối đa `CATALOG_DESCRIPTION_MAX_CHARS` = 5000 ký tự). `python translate_names.py` và `python translate_descriptions.py` dịch bằng Gemini vào `data/processed/product_names_vi.json`, `product_descriptions_vi.json` (đã đủ cho cả 132 sản phẩm Kho; sản phẩm đã có thì không dịch lại; bản dịch hỏng như rỗng, không dấu, bị cắt bớt thì tự gửi lại một vòng). Kiểm thử: `python try_description_translator.py`, `python try_name_translator.py`, `python try_catalog_export.py`.
- File chỉ được ghi khi qua các điều kiện seeder của Backend (pid là chuỗi 19 chữ số, không trùng; danh mục thuộc 15 tên tiếng Việt cho phép; điểm 0–100; giá > 0; `imageUrl` bắt đầu bằng `https://`; mô tả tối đa 5000 ký tự; có `nameVi` và `descriptionVi` khi công tắc bật).
- Điểm tính sẵn dùng đúng hàm của `/research/score`, kèm `referenceId` để **loại chính sản phẩm đó** khỏi tập so sánh. Công tắc `CATALOG_SCORE_USES_SOURCE_COST` trong `src/config.py`: `True` tính lợi nhuận bằng giá nguồn CJ; `False` coi như chưa có giá vốn (khớp điểm sau khi người dùng chọn sản phẩm, thấp hơn khoảng 9 điểm). **Đang dùng `False` từ 13/11/2026**: giá "bán gợi ý" của CJ chỉ là giá nhập nhân khoảng 10–26 lần nên phần lợi nhuận gần như bằng nhau ở mọi sản phẩm. Đổi công tắc rồi chạy `python export_catalog.py --skip-images`, sau đó Backend nạp lại bảng kho.
- **pid CJ thường kết thúc bằng `00`** (48/49 trang sức, 85/132 sản phẩm của Kho; năm sản phẩm mới đăng ngày 10/11/2026 cũng vậy) vì đó là định dạng của CJ, không phải do làm tròn. CJ trả pid dạng chuỗi nên dữ liệu của ta không đi qua kiểu số. Bộ xuất chỉ báo thông tin này, không coi là lỗi.

## 7. Bộ luật Compliance
- `rules/compliance_rules.yaml`: nguồn căn cứ (`sources`) và các luật (`rules`). Mỗi luật trỏ tới một file từ khóa trong `rules/wordlists/`.
- `rules/seed/compliance_rules_seed.json`: bộ luật xuất ra theo định dạng API quản trị của Backend (#41). **File này được sinh ra, không sửa tay.**
- Thêm hoặc sửa một nhóm luật chỉ là sửa dữ liệu, không sửa code:
  1. Thêm file từ khóa trong `rules/wordlists/` và khai báo luật trong `compliance_rules.yaml`.
  2. Chạy `python export_compliance_seed.py` để tạo lại file seed, rồi nhờ Backend nạp lại.
  3. Nội dung do Content sinh cũng được kiểm bằng file seed này, nên sau khi đổi luật cần chạy lại kiểm thử Content.
- Quy ước của bộ luật:
  - Chỉ cụm có **nguyên văn** trong luật hoặc chính sách mới được `level: error` và `origin: source`. Cụm chỉ là ví dụ hoặc do nhóm mở rộng thì `warning` và `origin: extended`.
  - **Không liệt kê hai cụm chồng nhau** trong cùng một luật (ví dụ "nhái" và "hàng nhái"): bộ so khớp sinh một cảnh báo cho mỗi cụm nên sẽ báo hai lần cho cùng một chỗ.
  - Chữ ngắn dễ báo nhầm ("mác", "lê", "bom", "kiếm"...) bị bỏ có chủ ý; ghi lý do trong ghi chú của file từ khóa.
  - Kết quả chỉ là cảnh báo tham khảo, không phải kết luận pháp lý.
- **Câu sửa** `POST /compliance/suggest` (`src/compliance_fixer.py`; Khoa chọn endpoint riêng ngày 05/12/2026): kiểm như `/compliance/check`, rồi gửi Gemini một lần cho mọi mục cần sửa (cả tiêu đề, cả một từ khóa/hashtag, hoặc riêng câu chứa vi phạm trong mô tả). Câu sửa được **kiểm lại bằng chính bộ luật trong request**; còn vi phạm, rỗng ở tiêu đề, dài bất thường (`COMPLIANCE_SUGGESTION_MAX_CHARS`), mất dấu hoặc trùng từ khóa đã có thì bị loại và gửi lại một vòng (`COMPLIANCE_FIX_ROUNDS`). Ngân sách 50 giây (`COMPLIANCE_FIX_BUDGET_SECONDS`). `/compliance/check` không gọi Gemini và không đổi. **Hàng cấm và hàng giả không được gợi ý sửa (09/12/2026):** cảnh báo có mã bắt đầu bằng `BANNED-` hoặc `COUNTERFEIT-` (`COMPLIANCE_FIX_BLOCKED_RULE_PREFIXES`; cả ERROR lẫn WARNING) trả `suggestion = null`, cả mục/câu chứa nó không gửi Gemini; lý do: đo thử thấy Gemini đổi "Dao bấm" thành "Dụng cụ", xóa "hàng fake" để qua bộ luật. Luật hàng cấm mới phải giữ tiền tố mã này. Đo 05/12/2026 (`python evaluate_compliance_suggest.py`, gọi Gemini thật): model chính trung vị 10,3 giây, chậm nhất 29,2 giây; model dự phòng trung vị 3,4 giây; 40/40 cảnh báo có câu sửa (trước khi có quy tắc trên). Kiểm lại chỉ bắt được từ có trong luật, nên câu sửa vẫn có thể còn ý nhẹ hơn ("hỗ trợ giấc ngủ", "hỗ trợ cho người tiểu đường"). Kiểm thử: `python try_compliance_fixer.py`.

## 8. Kiểm thử
- `demo_smoke_test.py` nằm trong repo (mục 3).
- Các script kiểm thử chi tiết `try_*.py` (Research, Content, Compliance, xác thực) **bị git bỏ qua** (`.gitignore` ở thư mục gốc) nên không có trong repo; chúng được chạy tay trên máy phát triển.
- Test của các phần mới (không gọi mạng, trừ khi nói khác): `try_catalog_export.py`, `try_name_translator.py`, `try_description_translator.py`, `try_what_if.py`, `try_score_explainer.py`, `try_score_evaluation.py`, `try_demand_model.py`, `try_demand_source.py`, `try_cj_collect.py`, `try_api_research.py`, `try_compliance_fixer.py`.
- Test của Content chạy giả lập Gemini; thêm `--live` để gọi Gemini thật.
- Khi đo Gemini thật, giãn cách tối thiểu 5 giây giữa các sản phẩm: gói miễn phí giới hạn 15 yêu cầu mỗi phút.

## 9. Hạn chế đã biết
- **Gemini gói miễn phí** giới hạn 15 yêu cầu/phút và thỉnh thoảng quá tải. Mỗi model có hạn mức riêng và có model bị khóa miễn phí chặn hẳn (`gemini-4-argon`, `gemini-4-carbon`: hạn mức 0, đo 14/11/2026); Cấu hình demo (20/12/2026): `GEMINI_MODEL=gemini-3.5-flash-lite`, `GEMINI_FALLBACK_MODEL=gemini-3.1-flash-lite,gemini-4-helium,gemini-4-hydrogen` (như `.env.example`). `gemini-4-hydrogen` và `gemini-4-helium` dùng được nhưng hay chậm, quá tải (503) hoặc quá 20 giây nên để cuối chuỗi; để trống cả hai biến thì dùng mặc định trong `src/config.py`, giống cấu hình demo. Dịch vụ thử lại một lần với lỗi tạm thời (500/503/504/quá thời gian), trong ngân sách 50 giây cho mỗi request; hỏng kéo dài thì trả 503.
- **Chất lượng chưa được đánh giá bằng nhãn người** (dự kiến làm ở giai đoạn đánh giá): Research đúng loại 21/30 trên câu hỏi trang sức và 62/100 đúng ngành trên câu hỏi các ngành khác (mục 6, bộ câu hỏi do AI soạn); Content (60 lượt) và Compliance (30 câu) đã đo bằng bộ câu do AI soạn, số liệu ở `docs/evaluation_chapter4.md`, chưa có nhãn người cho tin đăng thật.
- **Hàng ngành khác còn mỏng và nhiễu**: mỗi danh mục chỉ 2 sản phẩm (4 danh mục CJ không trả được sản phẩm nào); nhãn danh mục của CJ có chỗ sai ("Air Conditioning Appliances" có cần câu, "Face Masks" có mũ trùm đầu). Bộ chặn sản phẩm cấm chỉ có từ khóa tiếng Việt nên không lọc tên tiếng Anh của CJ (ví dụ dao Damascus vẫn nằm trong tập tham chiếu; không ảnh hưởng người dùng vì hàng này không vào Kho).
- **Compliance** chưa có nhóm quảng cáo so sánh và chưa có phần LLM. Luật Admin thêm sau qua Backend không có trong file seed nên Content không biết khi tự kiểm.
- **Chặn sản phẩm cấm chỉ bắt từ khóa nguyên văn** ở `/content/generate` và `/research/score`. Tên như "bột trắng" hay "chất cấm" vẫn qua. Phụ kiện đựng hoặc cắt (gạt tàn, hộp/bao/túi đựng thuốc lá, hộp đựng xì gà, dao cắt xì gà) đã có ngoại lệ trong `rules/wordlists/banned_tobacco.yaml`; dụng cụ chế biến hoặc hút thuốc (máy cuốn thuốc lá, tẩu, kẹp thuốc lá) cố ý vẫn bị chặn. Từ cấm khác dùng cho phụ kiện hợp lệ vẫn có thể bị chặn oan: thêm ngoại lệ vào file từ khóa tương ứng rồi chạy lại `export_compliance_seed.py`. Nhóm luật bị chặn đặt ở `PRODUCT_GUARD_RULE_PREFIXES` trong `src/config.py`.
- `similarProducts` chưa cho biết sản phẩm tham chiếu thuộc Kho hay không. Kho có 132 sản phẩm, còn bộ tham chiếu có 140: **8 sản phẩm có pid dạng UUID 36 ký tự không vào được Kho** (không vừa cột `reference_id` VARCHAR(30)) nhưng vẫn dùng để chấm điểm, nên khoảng 9% lượt chấm có ít nhất một sản phẩm UUID trong `similarProducts`. Không gây lỗi: Backend lưu `similarProducts` dạng JSON, không giới hạn 30 ký tự (Khoa xác nhận 04/12/2026).

## 10. Xử lý sự cố
| Hiện tượng | Nguyên nhân thường gặp |
|---|---|
| `No module named 'src'` | Chạy sai thư mục: phải đứng trong `ai-service/` |
| `Thiếu biến môi trường AI_SERVICE_API_KEY` | Chưa tạo `.env` hoặc chưa điền khóa |
| `FileNotFoundError ... embeddings.npz` rồi `Application startup failed` | Chưa chạy `python -m src.build_embeddings` |
| `embedding lệch với danh sách sản phẩm` | Đã đổi file sản phẩm tham chiếu (ví dụ sau `git pull`) mà chưa chạy lại `python -m src.build_embeddings` |
| `... sản phẩm tham chiếu không tính được D` | Sản phẩm thiếu `fetchedAt`/`createrTime` hoặc `listedNum` sai kiểu; thông báo nêu `pid` |
| 401 `UNAUTHORIZED` | Khóa gửi lên khác `AI_SERVICE_API_KEY` trong `.env` của máy chủ |
| 503 `LLM_UNAVAILABLE` ở Content | Gemini quá tải, hết hạn mức hoặc thiếu `GEMINI_API_KEY`; thử lại sau vài phút |
| 422 `INVALID_INPUT` | Đọc `message`: nó nêu trường hoặc quy tắc sai |
| Chữ tiếng Việt hiện sai trong terminal | Đặt `$env:PYTHONIOENCODING = "utf-8"` trước khi chạy |
