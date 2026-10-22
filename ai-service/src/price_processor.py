def average_variant_value(variants, field):
    values = [v[field] for v in variants if v.get(field) is not None]
    if not values:
        return None
    return sum(float(x) for x in values) / len(values)


def round_price(value, decimals):
    return None if value is None else round(value, decimals)


def usd_to_vnd(value, rate):
    return None if value is None else round(value * rate)
