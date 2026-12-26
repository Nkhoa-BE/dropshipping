import numpy as np
from src import config
from src.demand_signal import demand_value
from src.similarity import most_similar


def min_max(values):
    arr = np.array(values, dtype=float)
    span = arr.max() - arr.min()
    if span == 0:
        return np.zeros_like(arr)
    return (arr - arr.min()) / span


def profit_score(margins):
    # Biên lợi nhuận đã nằm trong 0..1 nên dùng thẳng, chỉ cắt giá trị ngoài khoảng.
    # Không min-max: CJ chỉ có 0.903..0.963 nên min-max sẽ phóng đại chênh lệch 6%.
    return np.clip(np.array(margins, dtype=float), 0, 1)


def margin(price, cost):
    # Giá vốn trống hoặc giá bán <= 0 thì không tính được biên lợi nhuận: coi là 0.
    if cost is None or price <= 0:
        return 0.0
    return (price - cost) / price


def raw_profit_margin(product):
    return margin(product[config.AVG_SUGGESTED_KEY], product[config.AVG_COST_KEY])


def raw_competition(vectors):
    return [
        np.mean([s for _, s in most_similar(vectors, i, config.COMPETITION_TOP_K)])
        for i in range(len(vectors))
    ]


def component_scores(products, vectors):
    return {
        config.COMPONENT_PROFIT: profit_score([raw_profit_margin(p) for p in products]),
        config.COMPONENT_DEMAND: min_max([demand_value(p) for p in products]),
        config.COMPONENT_COMPETITION: 1 - min_max(raw_competition(vectors)),
    }
    

def total_scores(components):
    return sum(
        config.SCORE_WEIGHTS[name] * arr for name, arr in components.items()
    )


def rank_indices(totals):
    return np.argsort(-totals).tolist()