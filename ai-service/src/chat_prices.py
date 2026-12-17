"""Nhận ra mức giá bán người dùng nêu trong câu hỏi, để code tính sẵn lãi lỗ thay vì để Gemini tự tính."""
import re
import unicodedata

from src import config

_UNITS = "|".join(sorted(map(re.escape, config.CHAT_PRICE_UNITS), key=len, reverse=True))
_GROUPED = r"\d{1,3}(?:[.,]\d{3})+(?!\d)"              # 250.000, 1,200,000
_AMOUNT = re.compile(rf"(?<![\w.,])(?P<number>{_GROUPED}|\d+(?:[.,]\d+)?)"
                     rf"(?:\s*(?P<unit>{_UNITS})(?P<tail>\d{{1,3}})?(?![^\W\d_]))?")   # đơn vị không được dính chữ: "250 đơn"


def _value(match):
    """Số tiền (đồng) của một lần khớp, None nếu con số không giống tiền."""
    number, unit, tail = match["number"], match["unit"], match["tail"]
    grouped = re.fullmatch(_GROUPED, number)
    if not unit and not grouped and not (number.isdigit() and len(number) >= config.CHAT_PRICE_MIN_PLAIN_DIGITS):
        return None
    value = float(re.sub(r"[.,]", "", number) if grouped else number.replace(",", "."))
    if unit:
        scale = config.CHAT_PRICE_UNITS[unit]
        value *= scale
        if tail and scale > 1:
            value += int(tail) * scale / 10 ** len(tail)      # "1tr2" = 1.200.000
    return int(round(value))


def _is_other_money(before):
    """Con số đứng sau "vốn", "ship", "lãi"... là khoản khác, trừ khi sau đó lại có chữ "bán"."""
    after_selling = before.rsplit(config.CHAT_PRICE_SELLING_WORD, 1)[-1]
    return any(re.search(rf"\b{re.escape(word)}\b", after_selling) for word in config.CHAT_PRICE_NOT_SELLING_WORDS)


def asked_prices(message, current_price):
    """Các giá bán được hỏi tới, theo thứ tự xuất hiện, không trùng, khác giá hiện tại."""
    text = unicodedata.normalize("NFC", message).lower()
    prices, previous_end = [], 0
    for match in _AMOUNT.finditer(text):
        before = text[max(previous_end, match.start() - config.CHAT_PRICE_CONTEXT_CHARS):match.start()]
        previous_end = match.end()
        value = _value(match)
        if value is None or value < config.CHAT_PRICE_MIN_AMOUNT or _is_other_money(before):
            continue
        for pattern, sign in ((config.CHAT_PRICE_DOWN_PATTERN, -1), (config.CHAT_PRICE_UP_PATTERN, 1)):
            if re.search(pattern, before):
                value = current_price + sign * value if current_price else None
                break
        if value and value > 0 and value != current_price and value not in prices:
            prices.append(value)
    return prices[:config.CHAT_MAX_ASKED_PRICES]
