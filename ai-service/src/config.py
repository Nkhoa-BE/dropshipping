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
REQUEST_DELAY_SECONDS = 1

# --- Đường dẫn dữ liệu ---
RAW_PRODUCTS_PATH = BASE_DIR / "data" / "raw" / "products.json"
PROCESSED_PRODUCTS_PATH = BASE_DIR / "data" / "processed" / "products_clean.json"
EMBEDDINGS_PATH = BASE_DIR / "data" / "processed" / "embeddings.npz"
JSON_INDENT = 2

# --- Tên trường trong dữ liệu thô ---
PRODUCT_TYPE_FIELD = "productType"
EXCLUDED_PRODUCT_TYPES = {"SUPPLIER_PRODUCT"}
PRODUCT_ID_FIELD = "pid"
NAME_FIELD = "productNameEn"
CATEGORY_ID_FIELD = "categoryId"
CATEGORY_NAME_FIELD = "categoryName"
LISTED_NUM_FIELD = "listedNum"
DESCRIPTION_FIELD = "description"
VARIANTS_FIELD = "variants"
VARIANT_COST_FIELD = "variantSellPrice"
VARIANT_SUGGESTED_FIELD = "variantSugSellPrice"

# --- Tên khóa trong dữ liệu đã xử lý ---
KEEP_FIELDS = [
    PRODUCT_ID_FIELD, NAME_FIELD, CATEGORY_ID_FIELD,
    CATEGORY_NAME_FIELD, LISTED_NUM_FIELD,
]
CLEAN_DESCRIPTION_KEY = "description_clean"
AVG_COST_KEY = "avg_cost"
AVG_SUGGESTED_KEY = "avg_suggested_price"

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

# --- LLM ---
LLM_API_KEY_ENV = "GEMINI_API_KEY"          # tên biến trong .env
LLM_API_KEY = os.getenv(LLM_API_KEY_ENV)
LLM_MODEL = "gemini-3.5-flash-lite"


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
CONTENT_BANNED_PHRASES = [
    "hot nhất", "bán chạy nhất", "giảm giá", "freeship", "miễn phí vận chuyển",
    "nguyên chất", "cao cấp", "chính hãng", "dành cho nữ", "dành cho nam",
    "đá quý",
]
CONTENT_GENDER_TERMS = {
    "nữ": ["women", "woman", "female", "ladies", "lady", "girl"],
    "nam": ["men", "man", "male", "boy"],
}
CONTENT_UNISEX_TERMS = ["unisex"]
CONTENT_DIACRITIC_CHARS = "ăâđêôơưàáạảãèéẹẻẽìíịỉĩòóọỏõùúụủũỳýỵỷỹ"
CONTENT_MAX_ATTEMPTS = 3
CONTENT_REQUEST_DELAY_SECONDS = 5
CONTENT_SAMPLE_COUNT = 5
CONTENT_OUTPUT_PATH = BASE_DIR / "data" / "processed" / "content_generated.json"
CONTENT_FAILURES_PATH = BASE_DIR / "data" / "processed" / "content_failures.json"

# --- Compliance ---
COMPLIANCE_RULES_PATH = BASE_DIR / "rules" / "compliance_rules.yaml"
COMPLIANCE_WORDLIST_DIR = BASE_DIR / "rules" / "wordlists"
COMPLIANCE_LEVELS = ("error", "warning")
COMPLIANCE_PLATFORMS = ("shopee", "tiktok")
COMPLIANCE_FIELDS = ("title", "description")
COMPLIANCE_TERM_KINDS = ("phrase", "regex")
COMPLIANCE_DEFAULT_KIND = "phrase"
COMPLIANCE_SOURCE_REQUIRED_KEYS = ("title", "kind", "updated", "read_date")
COMPLIANCE_RULE_REQUIRED_KEYS = ("id", "wordlist", "platforms", "basis", "explanation")
COMPLIANCE_BASIS_REQUIRED_KEYS = ("source", "clause")
COMPLIANCE_ORIGINS = ("source", "extended")
