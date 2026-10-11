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
SCORE_WEIGHTS = {
    COMPONENT_PROFIT: 0.10,
    COMPONENT_DEMAND: 0.45,
}
SCORE_TOP_N = 10

COMPONENT_COMPETITION = "competition_level"
COMPETITION_TOP_K = 5
SCORE_WEIGHTS = {
    COMPONENT_PROFIT: 0.10,
    COMPONENT_DEMAND: 0.45,
    COMPONENT_COMPETITION: 0.45,
}