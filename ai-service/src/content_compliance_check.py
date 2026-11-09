import json
from functools import lru_cache

from src import config
from src.compliance_checker import check_content


@lru_cache(maxsize=1)
def seed_rules():
    """Bộ luật seed của AI Service (nạp một lần), dùng chung cho mọi nơi trong Content cần kiểm bằng luật."""
    return json.loads(config.COMPLIANCE_SEED_PATH.read_text(encoding="utf-8"))


def check_against_rules(content: dict) -> tuple[list[str], list[str]]:
    """Đưa nội dung AI vừa sinh qua bộ luật Compliance (seed của AI Service) để Content không viết ra thứ
    Compliance sẽ báo. Trả về (lỗi cứng, lỗi mềm) kèm góp ý cho Gemini viết lại:
    luật mức ERROR là lỗi cứng, luật mức WARNING là lỗi mềm."""
    rules = seed_rules()
    severity = {r["ruleCode"]: r["severity"] for r in rules}
    request = {"contentId": 0, "rules": rules, **{f: content[f] for f in config.COMPLIANCE_FIELDS}}
    hard, soft = [], []
    for w in check_content(request)["warningDetails"]:
        message = f'Cụm "{w["matched"]}" trong {w["field"]} vi phạm luật {w["ruleCode"]}: {w["message"]} Bỏ cụm này.'
        target = hard if severity[w["ruleCode"]] == config.COMPLIANCE_SEVERITIES[-1] else soft  # SEVERITIES tăng dần
        if message not in target:
            target.append(message)
    return hard, soft
