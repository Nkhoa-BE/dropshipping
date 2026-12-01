"""Hai hàm gọi CJ dùng chung cho các script lấy sản phẩm (fetch_cj_products.py, fetch_training_products.py).
Tách riêng để hai script không chép code của nhau; cj_collect.collect nhận hai hàm này qua tham số."""
from src import config
from src.cj_api_client import cj_get, fetch_product_detail, list_v2_products


def make_fetch_list(candidates):
    """Trả về hàm fetch_list(category_id) lấy tối đa `candidates` ứng viên của một danh mục (thứ tự mặc định của CJ)."""
    def fetch_list(category_id):
        data = cj_get(config.CJ_API_BASE_URL, config.CJ_PRODUCT_LIST_ENDPOINT, config.CJ_TOKEN_HEADER, config.CJ_ACCESS_TOKEN,
                      {config.CJ_LIST_CATEGORY_PARAM: category_id, config.CJ_LIST_PAGE_PARAM: 1,
                       config.CJ_LIST_SIZE_PARAM: candidates},
                      config.REQUEST_TIMEOUT_SECONDS)
        return list_v2_products(data)
    return fetch_list


def fetch_detail(pid):
    return fetch_product_detail(pid, config.CJ_API_BASE_URL, config.CJ_PRODUCT_QUERY_ENDPOINT, config.CJ_TOKEN_HEADER,
                                config.CJ_ACCESS_TOKEN, config.CJ_PRODUCT_ID_PARAM, config.REQUEST_TIMEOUT_SECONDS)
