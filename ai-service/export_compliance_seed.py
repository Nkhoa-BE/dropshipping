import json

from src import config
from src.compliance_export import build_seed
from src.compliance_loader import load_rules


def main():
    seed = build_seed(load_rules())
    config.COMPLIANCE_SEED_PATH.parent.mkdir(parents=True, exist_ok=True)
    config.COMPLIANCE_SEED_PATH.write_text(
        json.dumps(seed, ensure_ascii=False, indent=config.COMPLIANCE_SEED_JSON_INDENT) + "\n",
        encoding="utf-8")
    print(f"Đã ghi {len(seed)} quy tắc vào {config.COMPLIANCE_SEED_PATH}")
    for rule in seed:
        print(f"  {rule['ruleCode']:34} {rule['severity']:8} {len(rule['keywords']):2} mẫu | {rule['legalReference']}")


if __name__ == "__main__":
    main()
