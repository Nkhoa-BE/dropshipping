"""Tính thử giá bán (POST /research/what-if): tiền của một đơn hàng ở nhiều mức giá, kèm điểm Research mới.
Nhu cầu thị trường (D) và cạnh tranh (C) không phụ thuộc giá nên chỉ tính một lần; mỗi mức giá chỉ tính lại phần tiền và P.
Không gọi Gemini."""
from src import config
from src.request_fields import read_number
from src.research_scorer import ResearchInputError, overall_score
from src.scoring import margin, profit_score


def _non_negative(request, key, required=False):
    value = read_number(request, key, required, ResearchInputError)
    if value is None:
        return 0
    if value < 0:
        raise ResearchInputError(f"{key} phải >= 0")
    return value


def parse_what_if(request):
    """Kiểm phần riêng của What-if: giá vốn, các chi phí mỗi đơn, phí sàn (%) và danh sách giá bán.
    Tên, mô tả, category, referenceId được kiểm như /research/score (qua ResearchScorer.components)."""
    if not isinstance(request, dict):
        raise ResearchInputError("body phải là một đối tượng JSON")
    prices = request.get("prices")
    if not isinstance(prices, list) or not prices:
        raise ResearchInputError("prices phải là danh sách có ít nhất một giá bán")
    if len(prices) > config.WHATIF_MAX_PRICES:
        raise ResearchInputError(f"prices có {len(prices)} mức giá, tối đa {config.WHATIF_MAX_PRICES}")
    for i, price in enumerate(prices):
        value = read_number({"price": price}, "price", True, ResearchInputError)
        if value <= 0:
            raise ResearchInputError(f"prices[{i}] phải > 0")
    fee = _non_negative(request, "platformFeePercent")
    if fee >= config.WHATIF_FEE_PERCENT_MAX:
        raise ResearchInputError(f"platformFeePercent phải nhỏ hơn {config.WHATIF_FEE_PERCENT_MAX}")
    return {
        "cost": _non_negative(request, "cost", required=True),
        "platformFeePercent": fee,
        **{key: _non_negative(request, key) for key in config.WHATIF_COST_FIELDS},
        "prices": prices,
    }


def _money(value):
    return round(value, config.WHATIF_MONEY_DECIMALS) if config.WHATIF_MONEY_DECIMALS else int(round(value))


def order_economics(price, costs):
    """Tiền của một đơn ở giá bán price.
    - platformFee = price × phí sàn %
    - totalCostPerOrder = giá vốn + ship + chi phí khác + quảng cáo + phí sàn
    - profitPerOrder = price − totalCostPerOrder; profitMargin = profitPerOrder / price
    - maxAdCostPerOrder = số tiền quảng cáo tối đa cho mỗi đơn trước khi lỗ (= lãi + quảng cáo đang tính)
    - breakEvenRoas = doanh thu cần trên mỗi đồng quảng cáo để hòa vốn (= price / maxAdCostPerOrder);
      None khi chưa tính quảng cáo đã lỗ (không có mức quảng cáo nào hòa vốn)."""
    platform_fee = price * costs["platformFeePercent"] / 100
    before_ads = costs["cost"] + costs["shippingFee"] + costs["otherCostPerOrder"] + platform_fee
    total = before_ads + costs["adCostPerOrder"]
    profit = price - total
    max_ad = price - before_ads
    return {
        "price": price,
        "platformFee": _money(platform_fee),
        "totalCostPerOrder": _money(total),
        "profitPerOrder": _money(profit),
        "profitMargin": round(profit / price, config.WHATIF_RATIO_DECIMALS),
        "maxAdCostPerOrder": _money(max(max_ad, 0)),
        "breakEvenRoas": round(price / max_ad, config.WHATIF_ROAS_DECIMALS) if max_ad > 0 else None,
        "isLoss": profit < 0,
    }


def break_even_price(costs):
    """Giá bán thấp nhất để không lỗ: (giá vốn + ship + khác + quảng cáo) / (1 − phí sàn %)."""
    fixed = costs["cost"] + costs["shippingFee"] + costs["otherCostPerOrder"] + costs["adCostPerOrder"]
    return _money(fixed / (1 - costs["platformFeePercent"] / 100))


def what_if(scorer, request):
    """Response của POST /research/what-if. Điểm của mỗi mức giá tính đúng như /research/score với cùng giá bán và
    giá vốn (P chỉ dùng giá vốn, như công thức C.1), nên khớp với điểm người dùng thấy ở trang chấm điểm."""
    costs = parse_what_if(request)
    research_request = {k: request.get(k) for k in ("productId", "name", "description", "category", "referenceId")}
    parts = scorer.components({**research_request, "price": costs["prices"][0], "cost": costs["cost"]})
    scenarios = []
    for price in costs["prices"]:
        profit = float(profit_score([margin(price, costs["cost"])])[0])
        scenarios.append({**order_economics(price, costs),
                          "overallScore": overall_score(profit, parts["demand"], parts["competition"])})
    return {"productId": parts["item"]["productId"], "breakEvenPrice": break_even_price(costs), "scenarios": scenarios}
