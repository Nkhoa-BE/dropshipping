import numpy as np
from src import config
from src.similarity import most_similar


def min_max(values):
    arr = np.array(values, dtype=float)
    span = arr.max() - arr.min()
    if span == 0:
        return np.zeros_like(arr)
    return (arr - arr.min()) / span


def raw_profit_margin(product):
    cost = product[config.AVG_COST_KEY]
    suggested = product[config.AVG_SUGGESTED_KEY]
    return (suggested - cost) / suggested


def raw_competition(vectors):
    return [
        np.mean([s for _, s in most_similar(vectors, i, config.COMPETITION_TOP_K)])
        for i in range(len(vectors))
    ]


def component_scores(products, vectors):
    return {
        config.COMPONENT_PROFIT: min_max([raw_profit_margin(p) for p in products]),
        config.COMPONENT_DEMAND: min_max([p[config.LISTED_NUM_FIELD] for p in products]),
        config.COMPONENT_COMPETITION: 1 - min_max(raw_competition(vectors)),
    }
    

def total_scores(components):
    return sum(
        config.SCORE_WEIGHTS[name] * arr for name, arr in components.items()
    )


def rank_indices(totals):
    return np.argsort(-totals).tolist()