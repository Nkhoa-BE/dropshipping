import requests


def cj_get(base_url, endpoint, token_header, token, params, timeout):
    """Gọi một API GET của CJ và trả về phần "data"; CJ báo lỗi (result = false) thì ném RuntimeError."""
    response = requests.get(
        base_url + endpoint,
        headers={token_header: token},
        params=params,
        timeout=timeout,
    )
    response.raise_for_status()
    body = response.json()
    if not body.get("result"):
        raise RuntimeError(f"CJ API {endpoint} lỗi với {params}: {body.get('message')}")
    return body["data"]


def fetch_product_detail(pid, base_url, endpoint, token_header, token,
                         pid_param, timeout):
    return cj_get(base_url, endpoint, token_header, token, {pid_param: pid}, timeout)


def list_v2_products(data):
    """listV2 trả sản phẩm lồng trong data.content[].productList; gộp lại thành một danh sách."""
    return [p for block in (data or {}).get("content") or [] for p in block.get("productList") or []]
