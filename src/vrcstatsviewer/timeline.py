"""Compact day-by-day data so the report page can recompute every chart for any date range.

Days are whole numbers counted from BASE (local dates). Long lists are stored as columns of
whole numbers, sorted and delta-encoded where that keeps them short; web/ranged.js decodes them.
"""
from datetime import date

BASE = date(2017, 1, 1)
HANG_EDGES = [(0, 5), (5, 15), (15, 30), (30, 60), (60, 120), (120, 240), (240, 1e9)]


def day(s):
    """'YYYY-MM-DD...' -> day number."""
    return date(int(s[:4]), int(s[5:7]), int(s[8:10])).toordinal() - BASE.toordinal()


def deltas(xs):
    out, prev = [], 0
    for x in xs:
        out.append(x - prev)
        prev = x
    return out


def person_days(pmin, days_seen, order):
    """pmin: {(uid, 'YYYY-MM-DD'): ms together}, days_seen: {uid: {dates}}, order: uids in index order.
    -> {'u': uid-index deltas, 'd': day numbers (delta within a user), 'm': whole minutes}"""
    by = {}
    for u, ds in days_seen.items():
        for d in ds:
            by.setdefault(u, {})[d] = 0
    for (u, d), ms in pmin.items():
        by.setdefault(u, {})[d] = by.get(u, {}).get(d, 0) + ms
    us, ds_, ms_ = [], [], []
    for i, u in enumerate(order):
        prev = None
        for d in sorted(by.get(u, {})):
            n = day(d)
            us.append(i)
            ds_.append(n if prev is None else n - prev)
            ms_.append(round(by[u][d] / 60000))
            prev = n
    return {'u': deltas(us), 'd': ds_, 'm': ms_}


def hang_bucket(minutes):
    for i, (lo, hi) in enumerate(HANG_EDGES):
        if lo <= minutes < hi:
            return i
    return len(HANG_EDGES) - 1


def rows_by_day(counter, width):
    """{date: [width numbers]} -> [[day, n0, n1, ...]] sorted by day."""
    return [[day(d)] + [round(x, 1) if isinstance(x, float) else x for x in counter[d][:width]] for d in sorted(counter)]
