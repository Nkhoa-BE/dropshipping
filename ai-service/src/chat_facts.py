"""Phần DỮ LIỆU gửi Gemini cho chatbot. Mọi con số do code tính (dùng lại công thức What-if và Research), Gemini chỉ diễn giải."""
import json

from src import config
from src.chat_prices import asked_prices
from src.chat_retriever import product_name
from src.product_guard import ProductProhibitedError
from src.research_scorer import ResearchInputError
from src.what_if import break_even_price, order_economics


def vnd(usd):
    """Quy đổi giá CJ như Backend (Contract A.12): nhân tỷ giá, làm tròn đến 1.000 đồng."""
    return int(usd * config.USD_VND_RATE / 1000 + 0.5) * 1000


def money(value):
    return f"{value:,.0f}".replace(",", ".") + " đ"


def catalog_line(product):
    return (f"- referenceId {product['referenceId']} | {product_name(product)} | danh mục {product['category']} | "
            f"điểm AI {product['overallScore']}/100 (chưa tính lợi nhuận) | điểm cạnh tranh {product['competitivenessScore']} | "
            f"giá nguồn CJ khoảng {money(vnd(product['sourceCostUsd']))} | "
            f"giá CJ gợi ý {money(vnd(product['suggestedPriceUsd']))}")


def _number(product, key):
    value = product.get(key)
    return value if isinstance(value, (int, float)) and not isinstance(value, bool) and value >= 0 else None


COST_LABELS = (("phí vận chuyển", "shippingFee"), ("quảng cáo", "adCostPerOrder"), ("chi phí khác", "otherCostPerOrder"),
               ("phí sàn", "platformFeePercent"))


def _result(e):
    return (f"tổng chi phí một đơn {money(e['totalCostPerOrder'])}; lãi một đơn {money(e['profitPerOrder'])}; "
            f"biên lợi nhuận {e['profitMargin'] * 100:.1f}%" + (" (ĐANG LỖ)" if e["isLoss"] else ""))


def economics_lines(product, message=""):
    """Tiền một đơn của sản phẩm người dùng, cần có giá bán và giá vốn. Giá khác được nêu trong câu hỏi cũng được tính sẵn."""
    price, cost = _number(product, "price"), _number(product, "cost")
    if not price or cost is None:
        missing = "giá bán" if not price else "giá vốn"
        return [f"- Chưa tính được lãi một đơn vì thiếu {missing}."]
    costs = {"cost": cost, **{k: _number(product, k) or 0 for k in config.WHATIF_COST_FIELDS},
             "platformFeePercent": min(_number(product, "platformFeePercent") or 0, config.WHATIF_FEE_PERCENT_MAX - 1)}
    e = order_economics(price, costs)
    counted = [f"{name} {costs[key]}%" if key == "platformFeePercent" else f"{name} {money(costs[key])}"
               for name, key in COST_LABELS if costs[key]]
    missing = [name for name, key in COST_LABELS if not costs[key]]
    lines = [f"- Giá bán {money(price)}, giá vốn {money(cost)}; đã tính thêm: {', '.join(counted) or 'chưa có chi phí nào khác'}"
             + (f"; CHƯA tính: {', '.join(missing)}" if missing else ""),
             f"- Ở giá bán hiện tại: {_result(e)}",
             f"- Giá bán hòa vốn {money(break_even_price(costs))}; quảng cáo tối đa mỗi đơn {money(e['maxAdCostPerOrder'])}"
             + (f"; ROAS hòa vốn {e['breakEvenRoas']}" if e["breakEvenRoas"] else "")]
    lines += [f"- GIẢ SỬ giá bán là {money(asked)}, giữ nguyên các chi phí: {_result(order_economics(asked, costs))}"
              for asked in asked_prices(message, price)]
    return lines


def score_lines(scorer, product):
    """Điểm AI của sản phẩm người dùng: dùng điểm Backend gửi nếu có, không thì chấm như /research/score."""
    if _number(product, "overallScore") is not None:
        return [f"- Điểm AI đã lưu: {product['overallScore']}/100"]
    if not _number(product, "price") or not str(product.get("name") or "").strip():
        return []
    request = {"productId": product.get("productId") or 0,
               **{k: product.get(k) for k in ("name", "description", "category", "price", "cost", "referenceId")}}
    try:
        result = scorer.score(request)
    except ProductProhibitedError as e:
        return [f"- Sản phẩm này thuộc nhóm CẤM đăng bán, không chấm điểm: {e}"]
    except ResearchInputError:
        return []
    lines = [f"- Điểm AI: {result['overallScore']}/100; điểm cạnh tranh {result['competitivenessScore']}"]
    return lines + [f"- {sentence}" for sentence in result.get(config.EXPLAIN_SENTENCES_FIELD, [])]


def build_facts(scorer, product, dashboard, similar, top, categories, message=""):
    blocks = []
    if product:
        lines = [f"- Tên: {product.get('name') or 'chưa có'}", f"- Danh mục: {product.get('category') or 'chưa có'}"]
        blocks.append("SẢN PHẨM NGƯỜI DÙNG ĐANG XEM\n" + "\n".join(lines + score_lines(scorer, product)
                                                             + economics_lines(product, message)))
    if dashboard:
        blocks.append("SỐ LIỆU KINH DOANH CỦA NGƯỜI DÙNG (đơn vị đồng; profitMargin là phần trăm)\n"
                      + json.dumps(dashboard, ensure_ascii=False))
    if similar:
        blocks.append("SẢN PHẨM TRONG KHO GẦN VỚI CÂU HỎI\n" + "\n".join(map(catalog_line, similar)))
    if top:
        scope = ", ".join(categories) if categories else "toàn kho"
        blocks.append(f"SẢN PHẨM ĐIỂM AI CAO NHẤT TRONG KHO ({scope})\n" + "\n".join(map(catalog_line, top)))
    return "\n\n".join(blocks)
