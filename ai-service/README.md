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
| `GEMINI_FALLBACK_MODEL` | không | Model dự phòng, mặc định `gemini-3.5-flash-lite`. Model chính (`GEMINI_MODEL`) lỗi (hết hạn mức 429, quá tải 503, quá thời gian 504, không có model) thì `/content/generate` chuyển ngay sang model này trong cùng yêu cầu; model vừa lỗi được cho nghỉ 60 giây (`LLM_FAILOVER_COOLDOWN_SECONDS`). Trùng model chính thì coi như không có dự phòng |
| `CJ_ACCESS_TOKEN` | không | Chỉ để thu thập lại dữ liệu CJ, không cần để chạy dịch vụ |

`embeddings.npz` nằm trong `.gitignore` nên phải tạo lại trên mỗi máy, và **tạo lại mỗi khi sửa file dữ liệu tham chiếu**.

## 3. Chạy
```powershell
python -m uvicorn src.api:app --port 8000
```
Đợi dòng `Application startup complete.` (khoảng 12–20 giây). Mở `http://127.0.0.1:8000/docs`, bấm **Authorize** và dán giá trị `AI_SERVICE_API_KEY` để thử từng endpoint.

**Kiểm tra nhanh** (mở cửa sổ terminal thứ hai, kích hoạt môi trường ảo, rồi chạy):
```powershell
python demo_smoke_test.py                  # 12 bước, gồm cả bước gọi Gemini thật
python demo_smoke_test.py --skip-content   # bỏ bước gọi Gemini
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
```

Lỗi luôn có dạng `{ "error": "...", "message": "...", "ruleCode": ... }`:

| HTTP | `error` | Khi nào |
|---|---|---|
| 401 | `UNAUTHORIZED` | Thiếu hoặc sai khóa |
| 422 | `INVALID_INPUT` | Request hoặc quy tắc không hợp lệ (`ruleCode` chỉ quy tắc lỗi) |
| 400 | `UNSUPPORTED_CONTENT_TYPE` | `contentType` khác `generate` |
| 422 | `PRODUCT_PROHIBITED` | `/content/generate` (trước khi gọi Gemini) và `/research/score` (trước khi chấm điểm) từ chối sản phẩm thuộc nhóm cấm đăng bán: tên, danh mục hoặc mô tả chứa từ khóa nguyên văn của luật ERROR nhóm `BANNED-*` hoặc `COUNTERFEIT-*` (`ruleCode` là luật trúng). Không gọi Gemini. Mã này chưa có trong Contract, cần Backend ghi nhận |
| 502 | `CONTENT_GENERATION_FAILED` | Gemini trả nội dung nhưng sau 3 lần thử vẫn không đạt kiểm tra |
| 503 | `LLM_UNAVAILABLE` | Không gọi được Gemini (hết hạn mức, quá tải, thiếu khóa, quá thời gian) |

## 5. Cấu trúc thư mục
| Đường dẫn | Nội dung |
|---|---|
| `src/api.py`, `src/api_auth.py` | FastAPI, xác thực khóa, khuôn lỗi |
| `src/research_scorer.py`, `similarity.py`, `scoring.py`, `embedder.py` | Research |
| `src/content_service.py`, `content_generator.py`, `content_validator.py`, `content_compliance_check.py` | Content (sinh, kiểm tra, thử lại) |
| `src/compliance_loader.py`, `compliance_matcher.py`, `compliance_checker.py`, `compliance_export.py` | Compliance |
| `src/config.py` | **Mọi ngưỡng, đường dẫn, tên trường** (không viết cứng trong code) |
| `prompts/content_system.txt` | Lời nhắc hệ thống cho Gemini |
| `rules/` | Bộ luật Compliance (xem mục 7) |
| `data/processed/` | Bộ tham chiếu Research và `embeddings.npz` |
| `data/glossary/` | Bảng dịch loại sản phẩm Việt–Anh cho Research |
| `data/demo/` | Dữ liệu mẫu của bộ kiểm tra nhanh |
| `data/seed/catalog_products.json` | File seed Kho sản phẩm cho Backend (Contract A.12), **được sinh ra, không sửa tay** |
| `export_catalog.py`, `src/catalog_*.py` | Xuất file seed Kho (xem mục 6) |

## 6. Dữ liệu Research
- Bộ tham chiếu gồm **140 sản phẩm CJ thật** (từ 28/11/2026; 50 sản phẩm ảo trước đây đã bỏ):
  - `products_clean.json`: 49 trang sức, cũng là nguồn của Kho. Lấy ngày 22/10/2026 (suy từ git: `listedNum` đổi ngay trước commit 23/10/2026 02:16, cùng đợt tỷ giá 22/10).
  - `products_cj_extra.json`: 91 sản phẩm của 10 ngành khác (50 danh mục cấp 3 trong `data/sources/cj_selected_categories.json`, mỗi danh mục tối đa 2), lấy ngày 27/11/2026. **Chỉ làm tham chiếu chấm điểm, không vào Kho.** Nhật ký từng ứng viên và lý do bỏ: `data/raw/cj_extra_fetch_log.json`.
  - `data/sources/cj_excluded_pids.json`: mã CJ loại bằng tay kèm lý do; `fetch_cj_products.py` bỏ qua các mã này. Ngày 30/11/2026 loại 1 dụng cụ xay thuốc lá: tên tiếng Anh lọt bộ chặn (bộ chặn chỉ có từ khóa tiếng Việt), lộ ra khi dịch tên sang tiếng Việt. Bỏ sản phẩm này không làm đổi khoảng D, C.
- Ảnh và tên tiếng Việt (chỉ để hiển thị; chấm điểm vẫn dùng tên tiếng Anh gốc):
  - `data/processed/product_images.json` {pid: link ảnh}: `python fetch_product_images.py` lấy ảnh cho mọi sản phẩm tham chiếu còn thiếu (1 giây mỗi sản phẩm).
  - `data/processed/product_names_vi.json` {pid: tên tiếng Việt}: `python translate_names.py` dịch bằng Gemini theo lô 25 tên, chỉ dịch tên còn thiếu, lưu sau mỗi lô; tên dịch hỏng (rỗng, không dấu, giữ nguyên tiếng Anh, quá dài) được gửi lại một vòng. Script kiểm thêm tên tiếng Việt bằng bộ chặn sản phẩm cấm và in CẢNH BÁO nếu trúng. Muốn dịch lại một sản phẩm: xóa dòng của nó rồi chạy lại.
- Điểm tổng = (0,10·P + 0,45·D + 0,45·(1−C)) × 100. P là biên lợi nhuận. C là độ giống trung bình với 5 sản phẩm tương tự nhất.
- **Giải thích điểm** (`src/score_explainer.py`): chia `overallScore` thành phần đóng góp của lợi nhuận, độ phổ biến, cạnh tranh (cộng lại đúng bằng tổng) và vài câu tiếng Việt ghép từ mẫu trong `data/explain/score_explain_vi.json` (không gọi Gemini). Công tắc `RESEARCH_INCLUDE_EXPLANATION` **đang tắt** vì Contract C.1 chưa có hai trường `scoreBreakdown`, `explanations` (đề xuất cho Backend: `docs/proposal_score_explanation.md`). Ngưỡng mức Thấp/Trung bình/Cao ở `EXPLAIN_LEVEL_THRESHOLDS`. Sửa câu chữ chỉ cần sửa file mẫu; file sai thì dịch vụ không khởi động và báo đúng câu lỗi. Kiểm thử: `python try_score_explainer.py`.
- **Căn cứ, độ nhạy trọng số, đánh giá bởi người, tài liệu tham khảo và mẫu câu trả lời hội đồng:** `docs/scoring_rationale.md` (script `evaluate_weights.py`, `prepare_human_eval.py`, `evaluate_human_eval.py`; kết quả trong `data/eval/results/`).
- **D là tốc độ được niêm yết, không phải tổng `listedNum`** (`src/demand_signal.py`): `log(1 + listedNum / số tháng tuổi)`, tuổi tính từ `createrTime` tới `fetchedAt` (tối thiểu 1 tháng), lấy trung bình trên 5 sản phẩm tương tự. Lý do: `listedNum` cộng dồn theo thời gian; trang sức tạo 09/2026 có 0..15 trong khi hàng tạo 2020–2025 tới 1379, nên min-max trên tổng đẩy D của trang sức về 0, dù theo tháng hai nhóm như nhau (trung vị 2,7 và 2,0 lượt/tháng).
- Khoảng chuẩn hóa của D và C **tính từ bộ tham chiếu mỗi lần khởi động** (in ra log), không viết cứng. Hiện tại D 0..3,596, C 0,305..0,863.
- **Mỗi sản phẩm phải có `listedNum` (số nguyên), `createrTime` và `fetchedAt`**; thiếu hoặc sai thì dịch vụ không khởi động và báo đúng sản phẩm. Script lấy dữ liệu tự ghi `fetchedAt`.
- **Lấy thêm sản phẩm CJ** (cần `CJ_ACCESS_TOKEN`; khoảng 3–5 phút vì tài khoản miễn phí chỉ được 1 yêu cầu/giây):
  1. Sửa danh sách danh mục trong `data/sources/cj_selected_categories.json` (mã cấp 3 lấy từ `GET /product/getCategory`); số sản phẩm mỗi danh mục ở `CJ_PRODUCTS_PER_CATEGORY`.
  2. `python fetch_cj_products.py`: gọi `/product/listV2` theo thứ tự mặc định của CJ (không sắp theo `listedNum` để D không bị lệch), rồi `/product/query` lấy chi tiết; bỏ `SUPPLIER_PRODUCT`, sản phẩm cấm, mã trùng và mã trong danh sách loại trừ; lấy luôn ảnh của sản phẩm mới.
  3. `python translate_names.py` (xem CẢNH BÁO sản phẩm cấm; trúng thì thêm mã vào `cj_excluded_pids.json`, xóa khỏi các file và chạy lại bước 2 hoặc xóa tay), `python -m src.build_embeddings`, `python export_catalog.py --skip-images`, chạy lại kiểm thử; khoảng D, C đổi thì báo Backend cập nhật Contract C.1.
- Câu hỏi tiếng Việt được nối thêm từ tiếng Anh theo `data/glossary/product_types_vi_en.json` (chỉ phía câu hỏi). Đo 28/11/2026 trên 20 câu viết trước, không chỉnh theo kết quả: 49/100 vị trí đúng ngành khi chưa có bảng của ngành mới, 62/100 khi có.

**Xuất lại file seed Kho sản phẩm** (49 sản phẩm CJ, Contract V2.5 A.12):
```powershell
python export_catalog.py                  # gọi CJ cho sản phẩm còn thiếu ảnh (cần CJ_ACCESS_TOKEN), rồi ghi data/seed/catalog_products.json
python export_catalog.py --skip-images    # không gọi CJ, dùng data/processed/product_images.json
```
- Cột tên tiếng Việt `nameVi`: công tắc `CATALOG_INCLUDE_NAME_VI` trong `src/config.py`, **đang tắt** vì Contract A.12 chưa có cột này (chỉ có `name` là tên gốc tiếng Anh). Khi Backend thêm cột: bật công tắc rồi chạy `python export_catalog.py --skip-images`.
- File chỉ được ghi khi qua các điều kiện seeder của Backend (pid là chuỗi 19 chữ số, không trùng; danh mục thuộc 5 tên tiếng Việt; điểm 0–100; giá > 0; `imageUrl` bắt đầu bằng `https://`).
- Điểm tính sẵn dùng đúng hàm của `/research/score`, kèm `referenceId` để **loại chính sản phẩm đó** khỏi tập so sánh. Công tắc `CATALOG_SCORE_USES_SOURCE_COST` trong `src/config.py`: `True` tính lợi nhuận bằng giá nguồn CJ; `False` coi như chưa có giá vốn (khớp điểm sau khi người dùng chọn sản phẩm, thấp hơn khoảng 9 điểm). **Đang dùng `False` từ 13/11/2026**: giá "bán gợi ý" của CJ chỉ là giá nhập nhân khoảng 10–26 lần nên phần lợi nhuận gần như bằng nhau ở mọi sản phẩm. Đổi công tắc rồi chạy `python export_catalog.py --skip-images`, sau đó Backend nạp lại bảng kho.
- **pid CJ thường kết thúc bằng `00`** (48/49 sản phẩm; năm sản phẩm mới đăng ngày 10/11/2026 cũng vậy) vì đó là định dạng của CJ, không phải do làm tròn. CJ trả pid dạng chuỗi nên dữ liệu của ta không đi qua kiểu số. Bộ xuất chỉ báo thông tin này, không coi là lỗi.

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

## 8. Kiểm thử
- `demo_smoke_test.py` nằm trong repo (mục 3).
- Các script kiểm thử chi tiết `try_*.py` (Research, Content, Compliance, xác thực) **bị git bỏ qua** (`.gitignore` ở thư mục gốc) nên không có trong repo; chúng được chạy tay trên máy phát triển.
- Test của Content chạy giả lập Gemini; thêm `--live` để gọi Gemini thật.
- Khi đo Gemini thật, giãn cách tối thiểu 5 giây giữa các sản phẩm: gói miễn phí giới hạn 15 yêu cầu mỗi phút.

## 9. Hạn chế đã biết
- **Gemini gói miễn phí** giới hạn 15 yêu cầu/phút và thỉnh thoảng quá tải. Mỗi model có hạn mức riêng và có model bị khóa miễn phí chặn hẳn (`gemini-4-argon`, `gemini-4-carbon`: hạn mức 0, đo 14/11/2026); `gemini-4-hydrogen` dùng được nhưng chậm (trung bình 18 giây, 7/10 qua) nên nên đặt làm model chính kèm dự phòng. Dịch vụ thử lại một lần với lỗi tạm thời (500/503/504/quá thời gian), trong ngân sách 50 giây cho mỗi request; hỏng kéo dài thì trả 503.
- **Chất lượng chưa được đánh giá bằng nhãn người** (dự kiến làm ở giai đoạn đánh giá): Research đúng loại khoảng 20/30 trên câu hỏi trang sức và 62/100 đúng ngành trên câu hỏi các ngành khác; Content và Compliance chưa đo tỷ lệ sai.
- **Hàng ngành khác còn mỏng và nhiễu**: mỗi danh mục chỉ 2 sản phẩm (4 danh mục CJ không trả được sản phẩm nào); nhãn danh mục của CJ có chỗ sai ("Air Conditioning Appliances" có cần câu, "Face Masks" có mũ trùm đầu). Bộ chặn sản phẩm cấm chỉ có từ khóa tiếng Việt nên không lọc tên tiếng Anh của CJ (ví dụ dao Damascus vẫn nằm trong tập tham chiếu; không ảnh hưởng người dùng vì hàng này không vào Kho).
- **Compliance** chưa có nhóm quảng cáo so sánh và chưa có phần LLM. Luật Admin thêm sau qua Backend không có trong file seed nên Content không biết khi tự kiểm.
- **Chặn sản phẩm cấm chỉ bắt từ khóa nguyên văn** ở `/content/generate` và `/research/score`. Tên như "bột trắng" hay "chất cấm" vẫn qua. Phụ kiện đựng hoặc cắt (gạt tàn, hộp/bao/túi đựng thuốc lá, hộp đựng xì gà, dao cắt xì gà) đã có ngoại lệ trong `rules/wordlists/banned_tobacco.yaml`; dụng cụ chế biến hoặc hút thuốc (máy cuốn thuốc lá, tẩu, kẹp thuốc lá) cố ý vẫn bị chặn. Từ cấm khác dùng cho phụ kiện hợp lệ vẫn có thể bị chặn oan: thêm ngoại lệ vào file từ khóa tương ứng rồi chạy lại `export_compliance_seed.py`. Nhóm luật bị chặn đặt ở `PRODUCT_GUARD_RULE_PREFIXES` trong `src/config.py`.
- `similarProducts` chưa cho biết sản phẩm tham chiếu thuộc Kho (trang sức) hay chỉ là tham chiếu (ngành khác).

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
