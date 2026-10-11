import requests


def fetch_product_detail(pid, base_url, endpoint, token_header, token,
                         pid_param, timeout):
    response = requests.get(
        base_url + endpoint,
        headers={token_header: token},
        params={pid_param: pid},
        timeout=timeout,
    )
    response.raise_for_status()
    body = response.json()
    if not body.get("result"):
        raise RuntimeError(f"CJ API lỗi cho pid={pid}: {body.get('message')}")
    return body["data"]