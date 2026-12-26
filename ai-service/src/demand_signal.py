"""Tín hiệu phổ biến D của Product Research: tốc độ được niêm yết, không phải tổng tích lũy.

listedNum của CJ (số cửa hàng đã lấy sản phẩm về bán) cộng dồn theo thời gian, nên so trực tiếp thì hàng cũ luôn thắng hàng mới.
Đo 27/11/2026: trang sức tạo 09/2026 có listedNum 0..15, hàng tạo 2020-2025 tới 1379; min-max trên listedNum đẩy D của trang sức
về 0, dù tính theo tháng thì trang sức (trung vị 2,7 lượt/tháng) không kém hàng khác (2,0).

    tốc độ = listedNum / số tháng tuổi lúc lấy dữ liệu (createrTime -> fetchedAt, tối thiểu DEMAND_MIN_AGE_MONTHS)
    giá trị = log(1 + tốc độ)   (nén vài sản phẩm cực "hot" để chúng không ép phần còn lại về 0)
D của một sản phẩm người dùng = min-max của trung bình giá trị 5 sản phẩm tham chiếu giống nhất, theo khoảng của cả bộ tham chiếu.
Mỗi sản phẩm tự mang fetchedAt, nên thêm lô dữ liệu lấy vào ngày khác vẫn tính đúng tuổi."""
import math
from datetime import datetime, timezone

from src import config


def parse_time(value):
    """Chuỗi ISO 8601 (có hoặc không có múi giờ, hoặc chỉ ngày) -> datetime có múi giờ; không có múi giờ thì coi là UTC."""
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"không phải chuỗi thời gian: {value!r}")
    moment = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    return moment if moment.tzinfo else moment.replace(tzinfo=timezone.utc)


def age_months(product):
    days = (parse_time(product[config.FETCHED_AT_FIELD]) - parse_time(product[config.CREATED_TIME_FIELD])).total_seconds() / 86400
    return max(days / config.DEMAND_DAYS_PER_MONTH, config.DEMAND_MIN_AGE_MONTHS)


def listing_rate(product):
    """Số lần được niêm yết trung bình mỗi tháng tính đến lúc lấy dữ liệu."""
    return product[config.LISTED_NUM_FIELD] / age_months(product)


def demand_value(product):
    return math.log1p(listing_rate(product))


def demand_problems(products):
    """Các sản phẩm không tính được D (để từ chối dữ liệu thay vì lặng lẽ cho điểm sai); danh sách rỗng là hợp lệ."""
    problems = []
    for product in products:
        where = f"{config.PRODUCT_ID_FIELD}={product.get(config.PRODUCT_ID_FIELD)}"
        listed = product.get(config.LISTED_NUM_FIELD)
        if not isinstance(listed, int) or isinstance(listed, bool) or listed < 0:
            problems.append(f"{where}: {config.LISTED_NUM_FIELD} = {listed!r} phải là số nguyên >= 0")
        times = {}
        for field in (config.CREATED_TIME_FIELD, config.FETCHED_AT_FIELD):
            try:
                times[field] = parse_time(product.get(field))
            except (ValueError, TypeError) as e:
                problems.append(f"{where}: {field} không đọc được ({e})")
        if len(times) == 2 and times[config.FETCHED_AT_FIELD] < times[config.CREATED_TIME_FIELD]:
            problems.append(f"{where}: {config.FETCHED_AT_FIELD} sớm hơn {config.CREATED_TIME_FIELD}")
    return problems
