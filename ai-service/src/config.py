import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

# --- CJ API ---
CJ_ACCESS_TOKEN = os.getenv("CJ_ACCESS_TOKEN")
CJ_API_BASE_URL = "https://developers.cjdropshipping.com/api2.0/v1"
CJ_PRODUCT_QUERY_ENDPOINT = "/product/query"
CJ_TOKEN_HEADER = "CJ-Access-Token"
CJ_PRODUCT_ID_PARAM = "pid"
REQUEST_TIMEOUT_SECONDS = 30
REQUEST_DELAY_SECONDS = 1                  # tài khoản CJ miễn phí: tối đa 1 yêu cầu/giây
# Danh sách sản phẩm theo danh mục (Product List V2; /product/list cũ CJ đã ngừng phát triển)
CJ_PRODUCT_LIST_ENDPOINT = "/product/listV2"
CJ_LIST_CATEGORY_PARAM = "categoryId"      # mã danh mục cấp 3
CJ_LIST_PAGE_PARAM = "page"
CJ_LIST_SIZE_PARAM = "size"                # CJ cho tối đa 100
CJ_LIST_PRODUCT_ID_FIELD = "id"            # listV2 gọi mã sản phẩm là "id", chính là pid của /product/query
CJ_LIST_CANDIDATES = 20                    # số ứng viên lấy mỗi danh mục (thứ tự mặc định của CJ, không sắp theo listedNum)
CJ_PRODUCTS_PER_CATEGORY = 2               # số sản phẩm giữ lại mỗi danh mục, để các ngành cân bằng

# --- Đường dẫn dữ liệu ---
RAW_PRODUCTS_PATH = BASE_DIR / "data" / "raw" / "products.json"
PROCESSED_PRODUCTS_PATH = BASE_DIR / "data" / "processed" / "products_clean.json"   # 49 trang sức CJ, cũng là nguồn của Kho
# Sản phẩm CJ các ngành ngoài trang sức (thay 50 sản phẩm ảo cũ từ 27/11/2026); chỉ làm tham chiếu chấm điểm, không vào Kho.
CJ_SELECTED_CATEGORIES_PATH = BASE_DIR / "data" / "sources" / "cj_selected_categories.json"
CJ_EXTRA_LOG_PATH = BASE_DIR / "data" / "raw" / "cj_extra_fetch_log.json"
CJ_EXTRA_PRODUCTS_PATH = BASE_DIR / "data" / "processed" / "products_cj_extra.json"
CJ_EXCLUDED_PIDS_PATH = BASE_DIR / "data" / "sources" / "cj_excluded_pids.json"   # mã CJ loại bằng tay, kèm lý do
# Dữ liệu để train model A (đoán tốc độ niêm yết, src/demand_model.py): sản phẩm CJ ngoài bộ tham chiếu, cùng 50 danh mục đã chọn.
# KHÔNG nằm trong REFERENCE_PRODUCT_PATHS nên không ảnh hưởng điểm hiện tại.
MODEL_TRAIN_PRODUCTS_PATH = BASE_DIR / "data" / "processed" / "products_cj_train.json"
MODEL_TRAIN_LOG_PATH = BASE_DIR / "data" / "raw" / "cj_train_fetch_log.json"
MODEL_TRAIN_PER_CATEGORY = 20       # số sản phẩm giữ lại mỗi danh mục (50 danh mục x 20 = tối đa 1.000)
MODEL_TRAIN_CANDIDATES = 40         # số ứng viên lấy mỗi danh mục; dư để bù hàng trùng, hàng nhà cung cấp, hàng cấm
# Lấy thêm trang sức cho dữ liệu train (fetch_training_products.py --append): 49 sản phẩm Kho đã nằm trong bộ tham chiếu nên bị loại,
# còn ứng viên đầu danh sách của CJ nhiều khả năng là chính các sản phẩm đó, nên lấy nhiều ứng viên hơn.
MODEL_TRAIN_EXTRA_CATEGORIES_PATH = BASE_DIR / "data" / "sources" / "cj_train_extra_categories.json"
MODEL_TRAIN_EXTRA_LOG_PATH = BASE_DIR / "data" / "raw" / "cj_train_extra_fetch_log.json"
MODEL_TRAIN_EXTRA_PER_CATEGORY = 25
MODEL_TRAIN_EXTRA_CANDIDATES = 60
JEWELRY_ROOT_CATEGORY = "Jewelry & Watches"   # gốc danh mục CJ của trang sức, để đo riêng nhóm này khi đánh giá model A
# Bộ sản phẩm tham chiếu của Research = nối các file này theo thứ tự (trang sức trước, ngành khác sau).
REFERENCE_PRODUCT_PATHS = [PROCESSED_PRODUCTS_PATH, CJ_EXTRA_PRODUCTS_PATH]
EMBEDDINGS_PATH = BASE_DIR / "data" / "processed" / "embeddings.npz"
JSON_INDENT = 2

# --- Tên trường trong dữ liệu thô ---
PRODUCT_TYPE_FIELD = "productType"
EXCLUDED_PRODUCT_TYPES = {"SUPPLIER_PRODUCT"}
PRODUCT_ID_FIELD = "pid"
NAME_FIELD = "productNameEn"
CATEGORY_ID_FIELD = "categoryId"
CATEGORY_NAME_FIELD = "categoryName"
CATEGORY_ID_FIELD = "categoryId"
LISTED_NUM_FIELD = "listedNum"
DESCRIPTION_FIELD = "description"
VARIANTS_FIELD = "variants"
VARIANT_COST_FIELD = "variantSellPrice"
VARIANT_SUGGESTED_FIELD = "variantSugSellPrice"

# --- Tên khóa trong dữ liệu đã xử lý ---
CREATED_TIME_FIELD = "createrTime"      # tên trường do CJ đặt (viết sai chính tả, giữ nguyên)
# Thời điểm lấy dữ liệu của từng sản phẩm (ISO 8601), do nhóm ghi khi thu thập; cần để tính tuổi sản phẩm cho D (src/demand_signal.py)
FETCHED_AT_FIELD = "fetchedAt"
KEEP_FIELDS = [
    PRODUCT_ID_FIELD, NAME_FIELD, CATEGORY_ID_FIELD,
    CATEGORY_NAME_FIELD, LISTED_NUM_FIELD, CREATED_TIME_FIELD, PRODUCT_TYPE_FIELD,
]
CLEAN_DESCRIPTION_KEY = "description_clean"

# --- Làm sạch dữ liệu CJ ---
CATEGORY_PATH_SEPARATOR = " > "
CATEGORY_PATH_ALT_SEPARATORS = [" / "]      # CJ đôi khi trả " / " thay cho " > "
DESCRIPTION_TRAILING_MARKERS = ["Product Image:"]   # nhãn thừa luôn nằm cuối mô tả
AVG_COST_KEY = "avg_cost"
AVG_SUGGESTED_KEY = "avg_suggested_price"
AVG_COST_VND_KEY = "avg_cost_vnd"
AVG_SUGGESTED_VND_KEY = "avg_suggested_price_vnd"
PRICE_DECIMALS = 4                         # làm tròn giá USD, bỏ nhiễu số thực

# --- Tỷ giá USD/VND (giá CJ tính bằng USD, hệ thống dùng VND) ---
USD_VND_RATE = 26050
USD_VND_RATE_SOURCE = "Vietcombank, tỷ giá bán ra USD (portal.vietcombank.com.vn)"
USD_VND_RATE_DATE = "2026-10-22"

# --- Embedding ---
EMBEDDING_MODEL_NAME = "paraphrase-multilingual-MiniLM-L12-v2"
EMBED_TEXT_FIELDS = [NAME_FIELD, CLEAN_DESCRIPTION_KEY]
EMBED_TEXT_VARIANTS = [[NAME_FIELD], EMBED_TEXT_FIELDS]
EMBED_TEXT_SEPARATOR = ". "
EMBED_NOISE_PHRASES = [
    "Product information:", "Product Overview:", "Product Overview",
    "Specifications:", "Specifications", "Specification:", "Product Image:",
]

# --- Demo sản phẩm tương tự ---
SIMILAR_TOP_K = 3
DEMO_SAMPLE_COUNT = 5
SCORE_DECIMALS = 3

# --- Phân tích phân bố ---
DISTRIBUTION_PERCENTILES = [0, 25, 50, 75, 90, 100]

# --- Scoring ---
COMPONENT_PROFIT = "profit_margin"
COMPONENT_DEMAND = "demand_signal"
SCORE_TOP_N = 10

COMPONENT_COMPETITION = "competition_level"
COMPETITION_TOP_K = 5
SCORE_WEIGHTS = {
    COMPONENT_PROFIT: 0.10,
    COMPONENT_DEMAND: 0.45,
    COMPONENT_COMPETITION: 0.45,
}

# --- Chấm điểm sản phẩm người dùng (POST /research/score, Contract V2.3) ---
RESEARCH_NEIGHBOR_COUNT = COMPETITION_TOP_K          # D và C đều dựa trên 5 sản phẩm tham chiếu giống nhất
# Khoảng min..max cố định của D và C KHÔNG viết cứng: ResearchScorer tính từ bộ tham chiếu khi khởi động
# (REFERENCE_PRODUCT_PATHS + embeddings.npz), làm tròn RESEARCH_RANGE_DECIMALS chữ số.
#   D: min và max của log(1 + listedNum/số tháng tuổi) trên cả bộ tham chiếu (src/demand_signal.py)
#   C: với mỗi sản phẩm, trung bình độ giống (cosine) với 5 sản phẩm giống nhất KHÁC nó (scoring.raw_competition); min và max
# Giá trị thực tế in ra log khi khởi động và ghi trong README; Contract V2.7 còn ghi bản cũ (99 sản phẩm, D theo listedNum 0..15).
# Sau khi sửa file sản phẩm phải chạy lại: python -m src.build_embeddings. Nếu sửa products_clean.json hoặc embeddings.npz thì
# khoảng có thể đổi: chạy try_api_research.py (ca 6, 7) để thấy, rồi báo Khoa cập nhật Contract và báo cáo.
RESEARCH_RANGE_DECIMALS = 3
DEMAND_DAYS_PER_MONTH = 30.4375                     # 365,25 / 12
DEMAND_MIN_AGE_MONTHS = 1                           # sản phẩm dưới 1 tháng tuổi tính là 1 tháng, tránh chia cho số rất nhỏ
RESEARCH_SCORE_SCALE = 100
RESEARCH_SCORE_DECIMALS = 2                         # Contract: tối đa 2 chữ số lẻ
RESEARCH_SIMILARITY_DECIMALS = 3
# Tên tiếng Việt (product_names_vi.json) của từng phần tử similarProducts. Trường tùy chọn: sản phẩm chưa có bản dịch thì không có khóa này.
# BẬT từ 02/12/2026: Backend Contract V2.11 đã nhận nameVi trong similarProducts.
RESEARCH_INCLUDE_SIMILAR_NAME_VI = True
RESEARCH_SIMILAR_NAME_VI_FIELD = "nameVi"

# --- Giải thích điểm Research (src/score_explainer.py) ---
# Thêm scoreBreakdown và explanations vào response /research/score. BẬT từ 02/12/2026: Backend Contract V2.11 đã nhận hai trường này.
# Tắt đi (False) thì response về đúng 4 khóa như C.1 cũ.
RESEARCH_INCLUDE_EXPLANATION = True
EXPLAIN_BREAKDOWN_FIELD = "scoreBreakdown"
EXPLAIN_SENTENCES_FIELD = "explanations"
EXPLAIN_TEMPLATES_PATH = BASE_DIR / "data" / "explain" / "score_explain_vi.json"   # tên thành phần, mẫu câu tiếng Việt
EXPLAIN_LEVEL_THRESHOLDS = (0.33, 0.66)    # dưới 0,33: mức 1 (Thấp); 0,33 đến dưới 0,66: mức 2; từ 0,66: mức 3 (Cao)
EXPLAIN_VALUE_DECIMALS = 3
EXPLAIN_RATE_DECIMALS = 1                  # lượt niêm yết mỗi tháng hiển thị trong câu
EXPLAIN_PERCENT_DECIMALS = 1               # biên lợi nhuận (%) hiển thị trong câu
EXPLAIN_SIMILARITY_DECIMALS = 2            # độ giống trung bình hiển thị trong câu
# Tên thành phần trong response -> khóa trọng số trong SCORE_WEIGHTS (thứ tự này cũng là thứ tự trong scoreBreakdown)
EXPLAIN_COMPONENT_KEYS = {"profit": COMPONENT_PROFIT, "demand": COMPONENT_DEMAND, "competition": COMPONENT_COMPETITION}

# --- Tính thử giá bán (What-if, src/what_if.py): tiền của một đơn hàng ở nhiều mức giá ---
# Không đặt sẵn phí sàn: phí Shopee/TikTok Shop đổi theo thời gian và loại cửa hàng, người dùng tự nhập (bỏ trống là 0).
WHATIF_MAX_PRICES = 10                   # số mức giá tối đa trong một lần tính
WHATIF_MONEY_DECIMALS = 0                # tiền VND làm tròn tới đồng
WHATIF_RATIO_DECIMALS = 3                # biên lợi nhuận 0..1
WHATIF_ROAS_DECIMALS = 2
WHATIF_FEE_PERCENT_MAX = 100             # phí sàn phải nhỏ hơn 100% giá bán
# Tên trường chi phí trong request (tất cả là số >= 0, đơn vị như giá bán; thiếu hoặc null là 0)
WHATIF_COST_FIELDS = ("shippingFee", "adCostPerOrder", "otherCostPerOrder")
# Bảng loại sản phẩm Việt-Anh: dữ liệu CJ viết tiếng Anh nên câu hỏi tiếng Việt khớp kém (đo 03/11/2026: 9/30 vị trí đúng loại,
# thêm một từ loại tiếng Anh thì 20/30). Từ tiếng Anh chỉ được nối vào phía câu hỏi, không đổi embedding của bộ tham chiếu.
QUERY_GLOSSARY_PATH = BASE_DIR / "data" / "glossary" / "product_types_vi_en.json"

# --- LLM ---
LLM_API_KEY_ENV = "GEMINI_API_KEY"          # tên biến trong .env
LLM_API_KEY = os.getenv(LLM_API_KEY_ENV)
LLM_MODEL_ENV = "GEMINI_MODEL"                      # tên biến trong .env để đổi model mà không sửa code (mỗi khóa Gemini truy cập được các model khác nhau)
LLM_MODEL_DEFAULT = "gemini-3.5-flash-lite"
LLM_MODEL = os.getenv(LLM_MODEL_ENV) or LLM_MODEL_DEFAULT
# Model dự phòng: model chính lỗi (hết hạn mức 429, quá tải 503, quá thời gian 504, không có model) thì chuyển sang model này
# ngay trong cùng yêu cầu. Có thể ghi nhiều model, ngăn bằng dấu phẩy, thử lần lượt theo thứ tự ghi. Trùng model chính thì bỏ qua.
LLM_FALLBACK_SEPARATOR = ","
LLM_FALLBACK_MODEL_ENV = "GEMINI_FALLBACK_MODEL"
LLM_FALLBACK_MODEL_DEFAULT = "gemini-3.1-flash-lite,gemini-4-helium,gemini-4-hydrogen"
LLM_FALLBACK_MODEL = os.getenv(LLM_FALLBACK_MODEL_ENV) or LLM_FALLBACK_MODEL_DEFAULT
LLM_FAILOVER_COOLDOWN_SECONDS = 60                  # model vừa lỗi được cho nghỉ từng này giây: các yêu cầu sau thử model còn lại trước
LLM_TIMEOUT_SECONDS = 20                            # mỗi lần gọi Gemini; tổng các lần gọi của một request bị giới hạn bởi CONTENT_TOTAL_BUDGET_SECONDS
LLM_TRANSIENT_STATUS_CODES = (500, 503, 504)        # Gemini lỗi tạm thời, quá tải hoặc quá thời hạn: đáng gọi lại (429 thì không, phải chờ cả phút)
LLM_MAX_CALLS_PER_ATTEMPT = 2                       # một lần gọi và một lần gọi lại khi gặp lỗi tạm thời
LLM_RETRY_WAIT_SECONDS = 1.5
LLM_MIN_CALL_SECONDS = 8                            # còn ít hơn từng này trong ngân sách thì không bắt đầu lần gọi mới


# --- Content Assistant ---
CONTENT_PLATFORM = "shopee"
CONTENT_LIMITS = {
    "shopee":  {"title_max": 120, "description_min": 250, "description_max": 1500},
    "tiktok":  {"title_max": 255, "description_min": 250, "description_max": 1500},
}
CONTENT_KEYWORDS_RANGE = (3, 10)
CONTENT_HASHTAGS_RANGE = (3, 5)
CONTENT_PROMPT_PATH = BASE_DIR / "prompts" / "content_system.txt"
CONTENT_INPUT_FIELDS = [NAME_FIELD, CATEGORY_NAME_FIELD, CLEAN_DESCRIPTION_KEY]
CONTENT_TEMPERATURE = 0.4
# Chặn sản phẩm thuộc nhóm cấm TRƯỚC khi gọi Gemini (product_guard.py): chỉ luật ERROR có mã bắt đầu bằng một tiền tố này
PRODUCT_GUARD_RULE_PREFIXES = ("BANNED-", "COUNTERFEIT-")
# Trường của sản phẩm -> trường Compliance dùng để so khớp (category là một phần tử của keywords)
PRODUCT_GUARD_FIELD_MAP = {NAME_FIELD: "title", CLEAN_DESCRIPTION_KEY: "description", CATEGORY_NAME_FIELD: "keywords"}
# Tên trường bằng tiếng Việt: Backend chuyển nguyên message lỗi này cho người dùng
PRODUCT_GUARD_FIELD_LABELS = {NAME_FIELD: "tên sản phẩm", CATEGORY_NAME_FIELD: "danh mục", CLEAN_DESCRIPTION_KEY: "mô tả"}
CONTENT_BANNED_PHRASES = [
    "hot nhất", "bán chạy nhất", "giảm giá", "freeship", "miễn phí vận chuyển",
    "nguyên chất", "cao cấp", "chính hãng", "dành cho nữ", "dành cho nam",
    "đá quý",
]
# Cụm mô tả (không phải khuyến mãi) trong danh sách trên: được dùng khi tên, danh mục hoặc mô tả sản phẩm đã có sẵn cụm đó,
# ví dụ sản phẩm tên "vải lanh nguyên chất". Các cụm còn lại luôn bị cấm.
CONTENT_SOURCE_ALLOWED_PHRASES = ("nguyên chất",)
CONTENT_GENDER_TERMS = {
    "nữ": ["women", "woman", "female", "ladies", "lady", "girl"],
    "nam": ["men", "man", "male", "boy"],
}
CONTENT_UNISEX_TERMS = ["unisex"]
# Tính từ và lợi ích AI hay tự thêm. Chỉ được dùng khi dữ liệu nguồn có đúng từ đó (tiếng Việt)
# hoặc một từ tương ứng trong danh sách (tiếng Anh, vì dữ liệu CJ viết tiếng Anh).
CONTENT_UNSUPPORTED_TERMS = {
    "mềm mại": ["soft"],
    "thoáng khí": ["breathable"],
    "năng động": ["dynamic", "active", "energetic", "sporty"],
    "tiện lợi": ["convenient", "handy"],
    "thuận tiện": ["convenient"],
    "linh hoạt": ["flexible"],
    "mang lại": [],
    "tinh tế": ["delicate", "exquisite", "refined"],
    "sang trọng": ["luxury", "luxurious", "elegant"],
    "thanh lịch": ["elegant"],
    "thoải mái": ["comfortable", "comfy"],
    "tiện ích": ["utility", "useful"],
    "tiện dụng": ["handy", "practical"],
}
# "màu" đi liền mã kiểu viết hoa (màu YL, màu E316): mã không phải tên màu. Mẫu hẹp để không chặn nhầm USB, LED.
CONTENT_COLOR_CODE_PATTERN = r"\bmàu\s+[A-Z]{1,4}\d*\b"
# Quy tắc Backend áp cho nội dung AI trả về (Contract V2.4, mục A.11). Sai thì Backend trả 502, không lưu và không tự sửa.
CONTENT_CONTRACT_TITLE_MAX = 255
CONTENT_CONTRACT_DESCRIPTION_MAX = 5000
CONTENT_CONTRACT_LIST_MAX = 30                      # số phần tử tối đa của keywords và của hashtags
CONTENT_CONTRACT_ITEM_MAX = 100                     # số ký tự tối đa của mỗi keyword, hashtag
CONTENT_MAX_ATTEMPTS = 3
CONTENT_TOTAL_BUDGET_SECONDS = 50                   # mọi lần gọi Gemini của một request cộng lại; Backend chờ tối đa 60 giây (Contract A.3)
CONTENT_TYPES = ("generate",)                       # Contract V2.3: rewrite chưa triển khai (mục F.5)
CONTENT_TYPE_DEFAULT = "generate"
CONTENT_REQUEST_DELAY_SECONDS = 5
CONTENT_SAMPLE_COUNT = 5
CONTENT_OUTPUT_PATH = BASE_DIR / "data" / "processed" / "content_generated.json"
CONTENT_FAILURES_PATH = BASE_DIR / "data" / "processed" / "content_failures.json"

# --- Compliance ---
COMPLIANCE_RULES_PATH = BASE_DIR / "rules" / "compliance_rules.yaml"
COMPLIANCE_WORDLIST_DIR = BASE_DIR / "rules" / "wordlists"
COMPLIANCE_SEED_PATH = BASE_DIR / "rules" / "seed" / "compliance_rules_seed.json"
COMPLIANCE_SEED_JSON_INDENT = 2
COMPLIANCE_LEVELS = ("error", "warning")
COMPLIANCE_PLATFORMS = ("shopee", "tiktok")
COMPLIANCE_FIELDS = ("title", "description", "keywords", "hashtags")
COMPLIANCE_LIST_FIELDS = ("keywords", "hashtags")    # các trường là mảng chuỗi
COMPLIANCE_KIND_PHRASE = "phrase"
COMPLIANCE_KIND_REGEX = "regex"
COMPLIANCE_TERM_KINDS = (COMPLIANCE_KIND_PHRASE, COMPLIANCE_KIND_REGEX)
COMPLIANCE_DEFAULT_KIND = COMPLIANCE_KIND_PHRASE
COMPLIANCE_NORMALIZATION_FORM = "NFC"                 # dạng chuẩn hóa Unicode theo Contract V2.2
COMPLIANCE_DEFAULT_PLATFORM = "shopee"                # MVP chỉ có Shopee
# Loại mẫu trong code <-> ruleType của Contract: bảng duy nhất, các chiều khác suy ra từ đây
COMPLIANCE_RULE_TYPE_BY_KIND = {COMPLIANCE_KIND_PHRASE: "KEYWORD", COMPLIANCE_KIND_REGEX: "REGEX"}
# Mức độ trong YAML <-> severity của Contract
COMPLIANCE_SEVERITY_BY_LEVEL = {"error": "ERROR", "warning": "WARNING"}
COMPLIANCE_RULE_CODE_SEPARATOR = "-"                  # ghép mã quy tắc xuất ra: CONTACT-INFO-KEYWORD
COMPLIANCE_LEGAL_REFERENCE_SEPARATOR = "; "           # nối các căn cứ của một quy tắc
COMPLIANCE_LEGAL_REFERENCE_MAX_LENGTH = 500           # Contract V2.2: legalReference tối đa 500 ký tự
COMPLIANCE_WORDLIST_KEYS = ("terms", "exceptions")   # khóa cho phép ở cấp file wordlist
COMPLIANCE_SOURCE_REQUIRED_KEYS = ("title", "kind", "updated", "read_date")
COMPLIANCE_RULE_REQUIRED_KEYS = ("id", "wordlist", "platforms", "basis", "explanation")
COMPLIANCE_BASIS_REQUIRED_KEYS = ("source", "clause")
COMPLIANCE_ORIGINS = ("source", "extended")

# --- Compliance: định dạng request/response theo Contract V2.2 ---
COMPLIANCE_RULE_TYPES = tuple(COMPLIANCE_RULE_TYPE_BY_KIND.values())
COMPLIANCE_SEVERITIES = ("WARNING", "ERROR")          # tăng dần theo mức độ
COMPLIANCE_RULE_CODE_PATTERN = r"^[A-Z0-9_-]{1,50}$"
COMPLIANCE_REGEX_MAX_LENGTH = 200
COMPLIANCE_REGEX_TIMEOUT_SECONDS = 1.0               # giới hạn thời gian chạy của mỗi mẫu regex
COMPLIANCE_MAX_TEXT_LENGTH = 20000                   # ký tự, cho mỗi trường hoặc mỗi phần tử
COMPLIANCE_STATUS_SAFE = "SAFE"
COMPLIANCE_SOURCE_RULE = "RULE"

# --- Compliance: câu sửa do Gemini đề xuất, endpoint riêng POST /compliance/suggest (src/compliance_fixer.py;
#     Khoa chọn cách A ngày 05/12/2026, đặc tả ở docs/proposal_compliance_suggestion.md). /compliance/check không đổi. ---
COMPLIANCE_SUGGESTION_FIELD = "suggestion"           # khóa gắn vào từng phần tử warningDetails: {"text", "start", "end"}
# Độ dài tối đa của câu sửa theo trường (ký tự). Tiêu đề và từ khóa/hashtag theo giới hạn Backend áp cho Content (A.11).
COMPLIANCE_SUGGESTION_MAX_CHARS = {"title": 255, "description": 1000, "keywords": 100, "hashtags": 100}
COMPLIANCE_FIX_PROMPT_PATH = BASE_DIR / "prompts" / "compliance_fix.txt"
COMPLIANCE_FIX_TEMPERATURE = 0.3                     # thấp: sửa sát câu gốc, không sáng tác thêm
COMPLIANCE_FIX_BUDGET_SECONDS = 50                   # mọi lần gọi Gemini của một lượt đề xuất cộng lại
COMPLIANCE_FIX_ROUNDS = 2                            # câu sửa hỏng (vẫn vi phạm, rỗng...) được gửi lại thêm một vòng
COMPLIANCE_FIX_BATCH_SIZE = 20                       # số câu gửi trong một lần gọi; thường một lượt kiểm tra chỉ có vài câu => 1 lần gọi
# Hết câu: . ! ? đứng trước khoảng trắng hoặc cuối văn bản (dấu chấm giữa link "shop.vn", số "0912.345.678" không tính), hoặc xuống dòng
COMPLIANCE_FIX_SENTENCE_END_PATTERN = r"[.!?]+(?=\s|$)|\n"
COMPLIANCE_FIX_FIELD_LABELS = {"title": "tiêu đề", "description": "mô tả", "keywords": "từ khóa", "hashtags": "hashtag"}
COMPLIANCE_FIX_SENTENCE_FIELDS = ("description",)    # trường dài: chỉ sửa câu chứa đoạn vi phạm; trường khác sửa cả phần tử
COMPLIANCE_FIX_REQUIRED_FIELDS = ("title",)          # không được đề xuất xóa hẳn (câu sửa rỗng)
COMPLIANCE_FIX_DIACRITIC_FIELDS = ("title", "description")   # bản gốc có dấu thì câu sửa cũng phải có dấu
COMPLIANCE_FIX_MAX_RATIO = 2.0                       # câu sửa dài hơn từng này lần câu gốc coi là hỏng (Gemini viết thêm)
COMPLIANCE_FIX_MIN_BASE_CHARS = 40                   # câu gốc ngắn hơn thì so với độ dài này (từ khóa ngắn vẫn được sửa dài hơn chút)
COMPLIANCE_FIX_HASHTAG_PREFIX = "#"
# Luật hàng cấm/hàng giả (cả ERROR lẫn WARNING): vi phạm nằm ở sản phẩm, đổi chữ chỉ giúp lách kiểm duyệt nên không gợi ý sửa.
# Cả mục chứa cảnh báo đó (tiêu đề, câu mô tả, từ khóa, hashtag) không gửi Gemini; mọi cảnh báo trong mục có suggestion = null.
COMPLIANCE_FIX_BLOCKED_RULE_PREFIXES = PRODUCT_GUARD_RULE_PREFIXES
# Đo thời gian /compliance/suggest theo từng model (evaluate_compliance_suggest.py, gọi Gemini thật)
COMPLIANCE_SUGGEST_EVAL_CASES_PATH = BASE_DIR / "data" / "eval" / "compliance_suggest_cases.json"
COMPLIANCE_SUGGEST_EVAL_RESULT_PATH = BASE_DIR / "data" / "eval" / "results" / "compliance_suggest_timing.json"
COMPLIANCE_SUGGEST_EVAL_REPEATS = 2                  # mỗi mẫu chạy từng này lần cho mỗi model
COMPLIANCE_SUGGEST_EVAL_GAP_SECONDS = 5              # giãn cách giữa các lượt (gói miễn phí 15 yêu cầu/phút)

# --- Đánh giá Content cho báo cáo Chương 4 (evaluate_content.py, gọi Gemini thật) ---
CONTENT_EVAL_CASES_PATH = BASE_DIR / "data" / "eval" / "content_eval_products.json"
CONTENT_EVAL_RESULT_DIR = BASE_DIR / "data" / "eval" / "results"
CONTENT_EVAL_RUN_FILE = "content_eval_run{n}.json"    # mỗi lần chạy một file, không ghi đè lần trước
CONTENT_EVAL_COMBINED_FILE = "content_eval_combined.json"   # số gộp mọi lần chạy (python evaluate_content.py --combine)
CONTENT_EVAL_GAP_SECONDS = 5                         # giãn cách giữa hai sản phẩm (gói miễn phí 15 yêu cầu/phút)
# Gom thông báo lỗi/cảnh báo của từng lần thử thành nhóm để đếm "lỗi hay gặp": (tên nhóm, mẫu regex), xét theo thứ tự,
# khớp mẫu đầu tiên thì thuộc nhóm đó; không khớp mẫu nào thì vào CONTENT_EVAL_OTHER_GROUP.
CONTENT_EVAL_ERROR_GROUPS = [
    ("Vi phạm luật Compliance", r"vi phạm luật "),
    ("Gán giới tính không có trong dữ liệu", r"không nêu giới tính"),
    ("Từ ngữ không có trong dữ liệu", r"nhưng dữ liệu không nêu\."),
    ("Mã kiểu thay cho tên màu", r"là mã kiểu"),
    ("Cụm từ bị cấm", r"chứa cụm bị cấm"),
    ("Thiếu dấu tiếng Việt", r"không có dấu tiếng Việt"),
    ("Độ dài vượt giới hạn", r" dài \d+ > "),
    ("Mô tả quá ngắn", r"description ngắn"),
    ("Số từ khóa/hashtag ngoài khoảng", r"ngoài khoảng"),
    ("Từ khóa/hashtag sai định dạng", r"hashtag|keywords có|hashtags có"),
    ("Trường rỗng", r"rỗng"),
    ("Viết hoa toàn bộ hoặc ký tự &", r"viết hoa toàn bộ|ký tự &"),
    ("Gemini trả JSON sai cấu trúc", r"JSON"),
]
CONTENT_EVAL_OTHER_GROUP = "Khác"

# --- Đánh giá Compliance cho báo cáo Chương 4 (evaluate_compliance.py; phần câu sửa gọi Gemini thật) ---
COMPLIANCE_EVAL_CASES_PATH = BASE_DIR / "data" / "eval" / "compliance_eval_cases.json"
COMPLIANCE_EVAL_RESULT_PATH = BASE_DIR / "data" / "eval" / "results" / "compliance_eval.json"
COMPLIANCE_EVAL_APPROVED_STATUS = "ĐÃ DUYỆT"        # labelStatus của bộ mẫu phải đúng chuỗi này mới chạy (chốt nhãn trước)
COMPLIANCE_EVAL_GROUP_PATTERN = r"-(KEYWORD|REGEX)(-ERROR|-WARNING)?$"   # bỏ đuôi này khỏi ruleCode thì ra tên nhóm vi phạm
COMPLIANCE_EVAL_GAP_SECONDS = 5                      # giãn cách giữa hai lần gọi /compliance/suggest
# Quét bộ luật trên tên + mô tả tiếng Việt của Kho (scan_catalog_compliance.py), người gắn nhãn đúng/sai trong file CSV
CATALOG_COMPLIANCE_CSV_PATH = BASE_DIR / "data" / "eval" / "results" / "compliance_catalog_warnings.csv"
CATALOG_COMPLIANCE_SUMMARY_PATH = BASE_DIR / "data" / "eval" / "results" / "compliance_catalog_summary.json"
CATALOG_COMPLIANCE_LABEL_TRUE = "đúng"               # cảnh báo đúng là vi phạm
CATALOG_COMPLIANCE_LABEL_FALSE = "sai"               # báo nhầm

# --- Đánh giá Research cho báo cáo Chương 4 (evaluate_research.py; không gọi mạng) ---
RESEARCH_EVAL_CASES_PATH = BASE_DIR / "data" / "eval" / "research_eval_cases.json"
RESEARCH_EVAL_RESULT_PATH = BASE_DIR / "data" / "eval" / "results" / "research_eval.json"
RESEARCH_EVAL_JEWELRY_GROUP = "Trang sức"            # nhãn ngành của các sản phẩm trong PROCESSED_PRODUCTS_PATH (hàng thêm lấy `group` từ CJ_EXTRA_LOG_PATH)
RESEARCH_EVAL_REQUEST = {"productId": 1, "price": 1}  # phần còn lại của request giả khi chỉ đo láng giềng (tên và mô tả lấy từ bộ câu hỏi)
RESEARCH_EVAL_LABEL_BY_CATEGORY = "category"         # `labelBy` trong bộ câu hỏi: đúng loại = trùng đoạn cuối đường dẫn danh mục CJ
RESEARCH_EVAL_LABEL_BY_GROUP = "group"               # đúng ngành = trùng nhóm ngành lớn

# --- Chatbot hỏi đáp (POST /chat; src/chat_*.py) ---
CHAT_DOCS_DIR = BASE_DIR / "data" / "chat"            # tài liệu *.md; mỗi mục "## " là một đoạn tìm kiếm, mã "<tên file>#<số>"
CHAT_PROMPT_PATH = BASE_DIR / "prompts" / "chat_system.txt"
CHAT_PRODUCT_TOP_K = 3                                # sản phẩm Kho có tên gần với câu hỏi
CHAT_PRODUCT_MIN_SIMILARITY = 0.5
CHAT_TOP_PRODUCTS = 5                                 # sản phẩm điểm cao nhất (cho câu hỏi "nên bán gì")
# Cách gọi trong câu hỏi -> các danh mục Kho (ngoài việc khớp đúng tên danh mục)
CHAT_CATEGORY_ALIASES = {
    "trang sức": ("Nhẫn", "Bông tai", "Dây chuyền & mặt dây", "Vòng tay", "Bộ trang sức"),
    "dây chuyền": ("Dây chuyền & mặt dây",), "gia dụng": ("Đồ gia dụng nhà bếp", "Đồ gia đình"),
    "nhà bếp": ("Đồ gia dụng nhà bếp",), "mỹ phẩm": ("Mỹ phẩm và chăm sóc da",), "thời trang": ("Thời trang nam", "Thời trang nữ"),
    "đồ chơi": ("Đồ chơi trẻ em",), "thể thao": ("Thể thao và dã ngoại",), "điện tử": ("Điện tử nhỏ",),
    "văn phòng": ("Văn phòng phẩm",), "chó": ("Thú cưng",), "mèo": ("Thú cưng",),
}
CHAT_MAX_MESSAGE_CHARS = 1000
CHAT_MAX_HISTORY = 6                                  # số lượt gần nhất được giữ (cũ hơn bỏ đi)
CHAT_HISTORY_ITEM_CHARS = 1000                        # mỗi lượt cũ cắt còn tối đa từng này ký tự
CHAT_MAX_DASHBOARD_CHARS = 6000                       # số liệu tổng quan Backend gửi kèm, tính theo độ dài JSON
CHAT_BUDGET_SECONDS = 40                              # mọi lần gọi Gemini của một câu hỏi
CHAT_TEMPERATURE = 0.3
# Che dữ liệu cá nhân trong câu hỏi và lịch sử trước khi gửi ra Gemini: (mẫu regex, chữ thay)
CHAT_REDACT_PATTERNS = (
    (r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+", "[email]"),
    (r"(?<!\d)(?:\+84|0)[\s.\-]?\d(?:[\s.\-]?\d){8}(?!\d)", "[số điện thoại]"),
)

# Đo chatbot (evaluate_chat.py) và chat thử (chat_cli.py)
CHAT_EVAL_CASES_PATH = BASE_DIR / "data" / "eval" / "chat_eval_cases.json"
CHAT_EVAL_RESULT_PATH = BASE_DIR / "data" / "eval" / "results" / "chat_eval.json"
CHAT_EVAL_CONTEXT_PATH = BASE_DIR / "data" / "demo" / "chat_context.json"   # sản phẩm và số liệu mẫu
CHAT_EVAL_GAP_SECONDS = 5                             # giãn cách giữa hai câu (gói miễn phí 15 yêu cầu/phút)
CHAT_EVAL_NUMBER_DIGITS = 3                           # số từ ngần này chữ số mà không có trong dữ liệu gửi đi là "số lạ"

# --- API (FastAPI) ---
API_CHAT_PATH = "/chat"
# Mức giá người dùng nêu trong câu hỏi ("250k", "1tr2", "giảm 50k"): chat_prices.py nhận ra, code tính sẵn lãi lỗ cho Gemini
CHAT_PRICE_UNITS = {"k": 1_000, "nghìn": 1_000, "ngàn": 1_000, "tr": 1_000_000, "triệu": 1_000_000,
                    "đ": 1, "đồng": 1, "vnd": 1, "vnđ": 1}
CHAT_PRICE_MIN_PLAIN_DIGITS = 5          # số không đơn vị, không dấu phân nhóm: từ 5 chữ số mới coi là tiền (bỏ "bạc 925", "30 ngày")
CHAT_PRICE_MIN_AMOUNT = 1_000
CHAT_PRICE_CONTEXT_CHARS = 20            # số ký tự đứng trước con số dùng để đoán nó là giá bán hay khoản khác
CHAT_PRICE_NOT_SELLING_WORDS = ("vốn", "nhập", "ship", "vận chuyển", "quảng cáo", "ads", "phí", "lãi", "lời", "lỗ")
CHAT_PRICE_SELLING_WORD = "bán"          # đứng sau các từ trên thì con số vẫn là giá bán ("lãi nếu bán 280k")
CHAT_PRICE_DOWN_PATTERN = r"(?:giảm|bớt|hạ)(?: giá)?(?: bán)?(?: thêm| đi)?\s*$"    # "giảm 50k" là mức giảm, không phải giá mới
CHAT_PRICE_UP_PATTERN = r"tăng(?: giá)?(?: bán)?(?: thêm)?\s*$"
CHAT_MAX_ASKED_PRICES = 3
API_CHAT_UNAVAILABLE_STATUS = 503                    # chatbot không nạp được lúc khởi động; các endpoint khác vẫn chạy
API_CHAT_UNAVAILABLE_ERROR = "CHAT_UNAVAILABLE"
API_TITLE = "AI Dropship Assistant - AI Service"
API_VERSION = "0.1.0"
API_COMPLIANCE_PATH = "/compliance/check"
API_COMPLIANCE_SUGGEST_PATH = "/compliance/suggest"  # câu sửa bằng Gemini, chỉ gọi khi người dùng bấm "Gợi ý sửa"
API_RESEARCH_PATH = "/research/score"
API_WHATIF_PATH = "/research/what-if"                # tính thử nhiều mức giá (chưa có trong Contract, xem docs/proposal_what_if.md)
API_CONTENT_PATH = "/content/generate"
API_INVALID_INPUT_STATUS = 422                       # Contract V2.2: request hoặc quy tắc không hợp lệ
API_INVALID_INPUT_ERROR = "INVALID_INPUT"
API_UNREADABLE_BODY_STATUS = 400                    # FastAPI trả mã này khi body không đọc được (sai UTF-8)
API_KEY_ENV = "AI_SERVICE_API_KEY"                   # tên biến trong .env; Backend gửi cùng giá trị này
API_KEY = os.getenv(API_KEY_ENV)
API_KEY_HEADER = "X-Internal-Api-Key"
API_UNAUTHORIZED_STATUS = 401
API_UNAUTHORIZED_ERROR = "UNAUTHORIZED"
API_MAX_TEXT_LENGTH = 5000                          # ký tự, cho mỗi trường văn bản trong request (name, description...)
API_UNSUPPORTED_CONTENT_TYPE_STATUS = 400          # Contract V2.3 C.2: contentType khác generate
API_UNSUPPORTED_CONTENT_TYPE_ERROR = "UNSUPPORTED_CONTENT_TYPE"
API_CONTENT_FAILED_STATUS = 502                    # Gemini trả nội dung nhưng sau mọi lần thử vẫn không đạt kiểm tra
API_CONTENT_FAILED_ERROR = "CONTENT_GENERATION_FAILED"
API_LLM_UNAVAILABLE_STATUS = 503                   # không gọi được Gemini (hết hạn mức, mạng, quá thời gian chờ)
API_LLM_UNAVAILABLE_ERROR = "LLM_UNAVAILABLE"
API_PRODUCT_PROHIBITED_STATUS = 422                  # sản phẩm thuộc nhóm cấm đăng bán: không sinh nội dung (chờ Contract ghi nhận mã riêng)
API_PRODUCT_PROHIBITED_ERROR = "PRODUCT_PROHIBITED"

# --- Bộ kiểm tra nhanh trước demo (demo_smoke_test.py) ---
SMOKE_CASES_PATH = BASE_DIR / "data" / "demo" / "smoke_cases.json"
SMOKE_BASE_URL_ENV = "AI_SERVICE_URL"                 # địa chỉ máy chủ cần kiểm tra; bỏ trống thì dùng mặc định
SMOKE_BASE_URL_DEFAULT = "http://127.0.0.1:8000"
# Thời gian tối đa Backend chờ mỗi endpoint (Contract A.3); vượt là KHÔNG ĐẠT
SMOKE_TIMEOUT_SECONDS = {API_RESEARCH_PATH: 15, API_CONTENT_PATH: 60, API_COMPLIANCE_PATH: 10, API_COMPLIANCE_SUGGEST_PATH: 60,
                         API_CHAT_PATH: 60}
SMOKE_OPENAPI_PATH = "/openapi.json"                  # dùng để biết máy chủ đã mở chưa
SMOKE_MAX_SIMILAR_PRODUCTS = 10                       # Backend từ chối similarProducts quá 10 phần tử (Contract C.1)

# --- Kho sản phẩm (Catalog, Contract V2.5 mục A.12): file seed cho Backend ---
CATALOG_SEED_PATH = BASE_DIR / "data" / "seed" / "catalog_products.json"
CATALOG_IMAGES_PATH = BASE_DIR / "data" / "processed" / "product_images.json"      # {pid: link ảnh chính}
CATALOG_CATEGORY_MAP_PATH = BASE_DIR / "data" / "glossary" / "catalog_categories_vi.json"   # đường dẫn danh mục CJ -> tên tiếng Việt
CJ_IMAGE_FIELD = "productImage"                      # chuỗi JSON của mảng link; phần tử đầu là ảnh chính
CJ_MAIN_IMAGE_FIELD = "bigImage"                     # dự phòng: link ảnh chính
CATALOG_IMAGE_URL_PREFIX = "https://"
# Contract F.8: 5 tên trang sức, cộng 10 tên nhóm ngành khác (Khoa thêm 03/12/2026 khi đưa 91 sản phẩm CJ ngành khác vào Kho).
# Tên nhóm của 91 sản phẩm lấy từ trường "group" trong cj_selected_categories.json, khớp theo categoryId (không theo tên danh mục:
# CJ đổi cách ghi tên nên 15/91 sản phẩm không khớp được theo tên).
CATALOG_ALLOWED_CATEGORIES = ("Nhẫn", "Bông tai", "Dây chuyền & mặt dây", "Vòng tay", "Bộ trang sức",
                              "Đồ gia dụng nhà bếp", "Đồ gia đình", "Mỹ phẩm và chăm sóc da", "Thời trang nam", "Thời trang nữ",
                              "Đồ chơi trẻ em", "Thể thao và dã ngoại", "Điện tử nhỏ", "Văn phòng phẩm", "Thú cưng")
CATALOG_EXCLUDED_PIDS_PATH = BASE_DIR / "data" / "sources" / "catalog_excluded_pids.json"   # mã không đưa vào Kho, kèm lý do
CATALOG_DESCRIPTION_MAX_CHARS = 5000     # giới hạn cột mô tả của Backend (description và descriptionVi)
CATALOG_PID_LENGTH = 19                              # pid CJ gồm 19 chữ số
CATALOG_PRICE_DECIMALS = 2                           # cột DECIMAL(10,2) của Backend
# True: điểm tính sẵn dùng giá nguồn CJ làm giá vốn (phần lợi nhuận ~93%, do giá gợi ý CJ chỉ là giá nhập nhân ~10-26 lần).
# False (đang dùng, chọn 13/11/2026): coi như chưa có giá vốn (cost = null),
# khớp điểm Backend gửi sau khi người dùng chọn sản phẩm (#51 để cost = null). Hai cách chênh nhau khoảng 9 điểm.
CATALOG_SCORE_USES_SOURCE_COST = False
CATALOG_ZERO_SUFFIX = "00"                           # đuôi pid CJ: chỉ để báo thông tin, không phải lỗi
CATALOG_FIELDS = ("referenceId", "name", "description", "category", "sourceCostUsd", "suggestedPriceUsd",
                  "listedNum", "overallScore", "competitivenessScore", "imageUrl")
# Cột tên tiếng Việt `nameVi` của file Kho (Contract: cột name_vi). False thì file seed về đúng các cột A.12 gốc.
CATALOG_INCLUDE_NAME_VI = True       # BẬT 03/12/2026: Khoa báo Backend V2.11 đã có cột name_vi
# Cột mô tả tiếng Việt `descriptionVi` của Kho (cột description_vi), dịch bằng python translate_descriptions.py cho mọi sản phẩm Kho.
# False thì file seed không có khóa này.
CATALOG_INCLUDE_DESCRIPTION_VI = True       # BẬT 03/12/2026 theo yêu cầu của Khoa (Contract V2.12, descriptionVi tối đa 5000 ký tự)
CATALOG_DESCRIPTION_VI_FIELD = "descriptionVi"
CATALOG_NAME_VI_FIELD = "nameVi"

# --- Tên sản phẩm tiếng Việt (translate_names.py): chỉ để hiển thị, chấm điểm vẫn dùng tên tiếng Anh gốc ---
NAME_VI_PATH = BASE_DIR / "data" / "processed" / "product_names_vi.json"   # {pid: tên tiếng Việt}
NAME_VI_PROMPT_PATH = BASE_DIR / "prompts" / "translate_names.txt"
NAME_VI_BATCH_SIZE = 25                  # số tên gửi trong một lần gọi Gemini (140 sản phẩm = 6 lần)
NAME_VI_MAX_CHARS = 120                  # tên dài hơn coi là dịch hỏng (cột name của Backend là VARCHAR(255))
NAME_VI_TEMPERATURE = 0.2                # thấp: dịch sát nghĩa, không sáng tác
NAME_VI_BUDGET_SECONDS = 50              # thời gian tối đa cho một lần gọi (kể cả chuyển model dự phòng)
NAME_VI_ROUNDS = 2                       # tên dịch hỏng được gửi lại thêm một vòng

# --- Dịch mô tả sản phẩm Kho sang tiếng Việt (src/description_translator.py, translate_descriptions.py) ---
DESC_VI_PATH = BASE_DIR / "data" / "processed" / "product_descriptions_vi.json"   # {pid: mô tả tiếng Việt}
DESC_VI_PROMPT_PATH = BASE_DIR / "prompts" / "translate_descriptions.txt"
DESC_VI_BATCH_SIZE = 8                   # số mô tả gửi trong một lần gọi Gemini (49 sản phẩm = 7 lần); mô tả dài hơn tên nên lô nhỏ hơn
DESC_VI_MAX_CHARS = 5000                 # dài hơn coi là dịch hỏng (giới hạn cột của Backend; mô tả gốc dài nhất 1.380 ký tự)
DESC_VI_MIN_RATIO = 0.5                  # bản dịch ngắn hơn một nửa bản gốc coi là bị cắt bớt
DESC_VI_TEMPERATURE = 0.2                # thấp: dịch sát nghĩa, không sáng tác
DESC_VI_BUDGET_SECONDS = 90              # thời gian tối đa cho một lần gọi (kể cả chuyển model dự phòng)
DESC_VI_ROUNDS = 2                       # mô tả dịch hỏng được gửi lại thêm một vòng

# --- Đánh giá công thức điểm (evaluate_weights.py, prepare_human_eval.py, evaluate_human_eval.py) ---
EVAL_DIR = BASE_DIR / "data" / "eval"
WEIGHT_SCENARIOS_PATH = EVAL_DIR / "weight_scenarios.json"            # các bộ trọng số đem so với SCORE_WEIGHTS
WEIGHT_SENSITIVITY_RESULT_PATH = EVAL_DIR / "results" / "weight_sensitivity.json"
EVAL_TOP_N = 10                          # so số sản phẩm trùng trong top N giữa hai cách xếp hạng
EVAL_DECIMALS = 3
HUMAN_EVAL_DIR = EVAL_DIR / "human_ranking"
HUMAN_EVAL_PAGE_TEMPLATE_PATH = EVAL_DIR / "phieu_cham_template.html"   # khung trang, chỗ trống {count} {items} {scale_min} {scale_max}
HUMAN_EVAL_SHEET_PATH = HUMAN_EVAL_DIR / "phieu_cham.html"            # trang người chấm xem (ảnh, tên, giá nhập)
HUMAN_EVAL_TEMPLATE_PATH = HUMAN_EVAL_DIR / "mau_cham_diem.csv"       # người chấm điền cột diem rồi lưu vào ratings/
HUMAN_EVAL_KEY_PATH = HUMAN_EVAL_DIR / "dap_an_he_thong.json"         # điểm của hệ thống: KHÔNG gửi cho người chấm
HUMAN_EVAL_RATINGS_DIR = HUMAN_EVAL_DIR / "ratings"                   # mỗi người chấm một file .csv
HUMAN_EVAL_RESULT_PATH = EVAL_DIR / "results" / "human_eval.json"
HUMAN_EVAL_COUNT = 20                    # số sản phẩm đem chấm, chọn rải đều từ điểm thấp tới cao
HUMAN_EVAL_SEED = 2026                   # thứ tự hiển thị xáo trộn cố định để người chấm không đoán được điểm
HUMAN_EVAL_SCALE = (1, 5)                # thang điểm người chấm
HUMAN_EVAL_CODE_PREFIX = "SP"            # mã hiển thị SP01..SP20 thay cho pid
HUMAN_EVAL_CSV_ENCODING = "utf-8-sig"    # có BOM để Excel mở đúng tiếng Việt

# --- Model A: đoán tốc độ niêm yết (D) từ embedding của tên + mô tả (src/demand_model.py, train_demand_model.py) ---
MODEL_TRAIN_EMBEDDINGS_PATH = BASE_DIR / "data" / "processed" / "train_embeddings.npz"   # vector của products_cj_train.json (git bỏ qua *.npz)
DEMAND_MODEL_RESULT_PATH = EVAL_DIR / "results" / "demand_model_comparison.json"
DEMAND_MODEL_FOLDS = 5                   # chia dữ liệu thành 5 phần; lần lượt 1 phần làm đề thi, 4 phần còn lại để học (80/20 năm lần)
DEMAND_MODEL_SEED = 2026                 # cách chia và khởi tạo mạng nơ-ron cố định, để chạy lại ra đúng kết quả cũ
DEMAND_RIDGE_ALPHAS = (0.001, 0.01, 0.1, 1.0, 10.0)   # mức "phạt" của Ridge; chọn bằng kiểm tra chéo trong phần học, không nhìn đề thi
DEMAND_RIDGE_INNER_FOLDS = 5
DEMAND_MLP_HIDDEN = (64,)                # mạng nơ-ron nhỏ: một lớp ẩn 64 nút
DEMAND_MLP_L2 = 0.01
DEMAND_MLP_MAX_ITER = 500
DEMAND_BOOTSTRAP_ROUNDS = 2000           # số lần lấy mẫu lại để ước lượng khoảng tin cậy của chênh lệch giữa hai cách
DEMAND_CI_LEVEL = 0.95
DEMAND_MODEL_DECIMALS = 3
DEMAND_SOURCE_IMPACT_PATH = EVAL_DIR / "results" / "demand_source_impact.json"   # tác động của việc bật DEMAND_SOURCE = "model"
DEMAND_MIN_GROUP_SIZE = 20               # nhóm hàng ít hơn số này sản phẩm thì không đo riêng (quá ít để kết luận)
# Nguồn của D trong /research/score: "neighbors" = trung bình tốc độ niêm yết của 5 sản phẩm giống nhất (cách cũ);
# "model" = model A đoán thẳng từ embedding (file DEMAND_MODEL_PATH, tạo bằng export_demand_model.py). Chỉ D đổi:
# C, P, danh sách similarProducts vẫn tính trên bộ tham chiếu. Để "neighbors" cho tới khi Khoa cập nhật khoảng D trong Contract C.1.
DEMAND_SOURCE = "neighbors"
DEMAND_SOURCES = ("neighbors", "model")
DEMAND_SOURCE_MODEL = "model"
DEMAND_MODEL_PATH = BASE_DIR / "data" / "models" / "demand_model.json"
DEMAND_MODEL_TYPE = "ridge"
DEMAND_MODEL_TYPE_FIELD = "type"
DEMAND_MODEL_COEF_FIELD = "coef"
DEMAND_MODEL_INTERCEPT_FIELD = "intercept"
DEMAND_MODEL_EMBEDDING_FIELD = "embeddingModel"          # model embedding lúc train; khác với EMBEDDING_MODEL_NAME thì từ chối nạp
DEMAND_MODEL_REQUIRED_FIELDS = (DEMAND_MODEL_TYPE_FIELD, DEMAND_MODEL_COEF_FIELD, DEMAND_MODEL_INTERCEPT_FIELD,
                                DEMAND_MODEL_EMBEDDING_FIELD)
