"""Eras (chapters of your history), months and years, and the reasons a new era started."""
import collections
import math
import re
import traceback
from datetime import datetime, timedelta

from . import extras as vx


ERA_SPLIT_COST = 0.02  # lower = more, shorter eras (per week of history, so long histories keep the same density)


ERA_REF_WEEKS = 62      # history length ERA_SPLIT_COST was tuned on


ERAS_PER_YEAR = 10      # most eras any one calendar year may hold


def _segment_pen(X, Wt, min_len=2, frac=0.05):
    """Optimal partition of weekly fingerprints. Each extra era costs `frac` of the average weekly
    spread times ERA_REF_WEEKS, so the number of eras follows the data and scales with history length.
    X, Wt: rows of feature values and per-value weights. Returns list of (start, end_exclusive)."""
    n, dim = len(X), len(X[0]) if X else 0
    if n < 2 * min_len:
        return [(0, n)]
    S0 = [[0.0] * dim for _ in range(n + 1)]
    S1 = [[0.0] * dim for _ in range(n + 1)]
    S2 = [[0.0] * dim for _ in range(n + 1)]
    for i in range(n):
        for d in range(dim):
            w, x = Wt[i][d], X[i][d]
            S0[i + 1][d] = S0[i][d] + w
            S1[i + 1][d] = S1[i][d] + w * x
            S2[i + 1][d] = S2[i][d] + w * x * x

    def cost(a, b):
        c = 0.0
        for d in range(dim):
            w = S0[b][d] - S0[a][d]
            if w > 1e-9:
                s1 = S1[b][d] - S1[a][d]
                c += (S2[b][d] - S2[a][d]) - s1 * s1 / w
        return c
    beta = frac * cost(0, n) / n * ERA_REF_WEEKS
    INF = float('inf')
    F, back = [INF] * (n + 1), [0] * (n + 1)
    F[0] = 0.0
    for b in range(min_len, n + 1):
        for a in range(0, b - min_len + 1):
            if F[a] == INF or (0 < a < min_len):
                continue
            v = F[a] + cost(a, b) + beta
            if v < F[b]:
                F[b], back[b] = v, a
    segs, b = [], n
    while b > 0:
        a = back[b]
        segs.append((a, b))
        b = a
    return segs[::-1]


def _seg_mean(X, Wt, a, b):
    dim = len(X[0])
    out = []
    for d in range(dim):
        w = sum(Wt[i][d] for i in range(a, b))
        out.append(sum(Wt[i][d] * X[i][d] for i in range(a, b)) / w if w > 1e-9 else None)
    return out


def _dlabel(s, e):
    a, b = datetime.strptime(s, '%Y-%m-%d'), datetime.strptime(e, '%Y-%m-%d')
    if a.year == b.year:
        return f'{a:%b} {a.day} – {b:%b} {b.day}, {b.year}'
    return f'{a:%b} {a.day}, {a.year} – {b:%b} {b.day}, {b.year}'


def _short_world(w):
    w = re.split(r'\s+\|\s+', w)[0].strip()
    return re.sub(r'^(the)\s+', '', w, flags=re.I) or w


def eras_and_months(data, R):
    V = data.get('visits') or []
    S = data.get('social') or {}
    if not V:
        return [], []
    name_of = {p['key']: p['name'] for p in S.get('people') or []}
    pm = collections.defaultdict(dict)
    for r in S.get('peopleMonthly') or []:
        pm[r['month']][r['key']] = r['hours']

    # per-month raw facts
    M = collections.OrderedDict()
    seen_worlds = set()
    for v in sorted(V, key=lambda v: v['start']):
        mo = v['start'][:7]
        f = M.setdefault(mo, {'month': mo, 'hours': 0.0, 'daily': collections.Counter(), 'clock': [0.0] * 24, 'worlds': collections.Counter(),
                              'new_worlds': [], 'visits': 0, 'inst': collections.Counter(), 'peak': None})
        f['visits'] += 1
        f['worlds'][v['world']] += v['minutes'] / 60
        f['inst'][v['instance']] += v['minutes'] / 60
        if v['world'] not in seen_worlds:
            seen_worlds.add(v['world'])
            f['new_worlds'].append(v['world'])
        if v.get('peak') and (not f['peak'] or v['peak'] > f['peak']['people']):
            f['peak'] = {'people': v['peak'], 'world': v['world'], 'date': v['start'][:10]}
        t = datetime.strptime(v['start'], '%Y-%m-%dT%H:%M')
        left = min(v['minutes'], 24 * 60)
        while left > 0:
            nxt = t.replace(minute=0) + timedelta(hours=1)
            part = min(left, (nxt - t).total_seconds() / 60)
            mo2 = t.strftime('%Y-%m')
            g = M.setdefault(mo2, {'month': mo2, 'hours': 0.0, 'daily': collections.Counter(), 'clock': [0.0] * 24, 'worlds': collections.Counter(),
                                   'new_worlds': [], 'visits': 0, 'inst': collections.Counter(), 'peak': None})
            g['hours'] += part / 60
            g['daily'][t.day] += part / 60
            g['clock'][t.hour] += part / 60
            left -= part
            t = nxt
    months = sorted(M)
    life_world = collections.Counter()
    for mo in months:
        life_world.update(M[mo]['worlds'])


    avatars = data.get('avatars') or []
    events = S.get('friendEvents') or []
    growth = S.get('friendGrowth') or []
    def friends_at(day, default=None):
        val = default
        for g in growth:
            if g['date'] <= day:
                val = g['friends']
        return val

    # behaviour types: score each period, compared with your lifetime
    vids = ((S.get('_extras') or {}).get('_video_months')) or {}
    by_month_v = collections.defaultdict(list)
    for v in V:
        by_month_v[v['start'][:7]].append(v)
    added_m = collections.Counter(e['date'][:7] for e in events if e['change'] == 'Added')

    def feats(ms_):
        vv = [v for m_ in ms_ for v in by_month_v[m_]]
        ph = collections.Counter()
        for m_ in ms_:
            ph.update(pm[m_])
        f_ = vx.period_features(vv, ph, sum(added_m[m_] for m_ in ms_), sum(vids.get(m_, 0) for m_ in ms_))
        f_['new_per10h'] = sum(len(M[m_]['new_worlds']) for m_ in ms_) / max(1e-9, f_['hours']) * 10
        return vx.trait_scores(f_)
    life_scores = feats(months)
    # months are compared with your average month (a single month isn't on the same scale as a lifetime)
    month_scores = {m_: feats([m_]) for m_ in months}
    month_base = {k: sum(month_scores[m_][k] for m_ in months) / max(1, len(months)) for k in life_scores}
    R['personality'] = vx.pick_types(life_scores, None, 6)
    R['traits'] = sorted(({'id': k, 'name': vx.TYPE_INFO[k]['name'], 'icon': vx.TYPE_INFO[k]['icon'], 'score': round(v_)} for k, v_ in life_scores.items()), key=lambda t: -t['score'])

    # ---------------- eras from weekly fingerprints (any number, any length >= 2 weeks)
    def monday(d):
        dt = datetime.strptime(d[:10], '%Y-%m-%d')
        return (dt - timedelta(days=dt.weekday())).strftime('%Y-%m-%d')
    day0 = min(v['start'][:10] for v in V)
    day1 = max(v['start'][:10] for v in V)
    weeks, d_ = [], datetime.strptime(monday(day0), '%Y-%m-%d')
    while d_.strftime('%Y-%m-%d') <= monday(day1):
        weeks.append(d_.strftime('%Y-%m-%d'))
        d_ += timedelta(days=7)
    WK = {w: {'hours': 0.0, 'days': set(), 'worlds': collections.Counter(), 'night': 0.0, 'public': 0.0} for w in weeks}
    for v in V:
        f = WK[monday(v['start'])]
        hh = v['minutes'] / 60
        f['hours'] += hh
        f['days'].add(v['start'][:10])
        f['worlds'][v['world']] += hh
        if int(v['start'][11:13]) < 6:
            f['night'] += hh
        if v['instance'] in ('public', 'group public'):
            f['public'] += hh
    pw = collections.defaultdict(dict)
    for r in S.get('peopleWeekly') or []:
        if r['week'] in WK:
            pw[r['week']][r['key']] = r['hours']
    top_people = [k for k, _ in sorted(((k, sum(pm[m].get(k, 0) for m in months)) for k in name_of), key=lambda kv: -kv[1])[:30]]
    top_worlds = [w for w, _ in life_world.most_common(40)]
    max_rate = max((WK[w]['hours'] / 7 for w in weeks), default=1) or 1
    X, Wt = [], []
    for w in weeks:
        f = WK[w]
        hrs, conf = f['hours'], min(1.0, f['hours'] / 6)
        ph = [pw[w].get(k, 0) for k in top_people]
        wh = [f['worlds'].get(x, 0) for x in top_worlds]
        sp, sw = sum(ph), sum(wh)
        X.append([x / sp if sp else 0 for x in ph] + [x / sw if sw else 0 for x in wh] +
                 [math.log1p(hrs / 7) / math.log1p(max_rate), f['night'] / hrs if hrs else 0, f['public'] / hrs if hrs else 0])
        Wt.append([conf if sp else 0] * len(ph) + [conf if sw else 0] * len(wh) + [1.5, 0.6 * conf, 0.6 * conf])
    # no calendar year may hold more than ERAS_PER_YEAR eras: raise the split cost until each year fits
    # (smallest raise that fits, so years keep as many eras as the cap allows)
    def over(sg):
        return max(collections.Counter(weeks[a][:4] for a, _ in sg).values()) > ERAS_PER_YEAR
    lo = ERA_SPLIT_COST
    segs = _segment_pen(X, Wt, min_len=2, frac=lo)
    if over(segs):
        hi = lo * 1.3
        best = _segment_pen(X, Wt, min_len=2, frac=hi)
        while over(best) and hi < 5:
            lo, hi = hi, hi * 1.3
            best = _segment_pen(X, Wt, min_len=2, frac=hi)
        for _ in range(7):
            mid = (lo + hi) / 2
            sg = _segment_pen(X, Wt, min_len=2, frac=mid)
            if over(sg):
                lo = mid
            else:
                hi, best = mid, sg
        segs = best
    NP, NW = len(top_people), len(top_worlds)

    first_seen = {}
    for v in sorted(V, key=lambda v: v['start']):
        first_seen.setdefault(v['world'], v['start'][:10])
    vid_days = ((S.get('_extras') or {}).get('_video_days')) or {}

    def range_feats(s0, e0, vv, ppl):
        added_n = sum(1 for ev in events if ev['change'] == 'Added' and s0 <= ev['date'][:10] <= e0)
        vids_n = sum(n for dd, n in vid_days.items() if s0 <= dd <= e0)
        f_ = vx.period_features(vv, ppl, added_n, vids_n)
        f_['new_per10h'] = sum(1 for dd in first_seen.values() if s0 <= dd <= e0) / max(1e-9, f_['hours']) * 10
        return vx.trait_scores(f_)
    AWAY = {'id': 'away', 'name': 'Time Away', 'icon': '⏸', 'blurb': 'You barely logged in.', 'score': 100}
    ROMAN = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X']

    eras = []
    used_titles = set()
    type_count = collections.Counter()
    prev_type = None
    for i, (a, b) in enumerate(segs):
        wks = weeks[a:b]
        s0 = max(wks[0], day0)
        e0 = min((datetime.strptime(wks[-1], '%Y-%m-%d') + timedelta(days=6)).strftime('%Y-%m-%d'), day1)
        vv = [v for v in V if s0 <= v['start'][:10] <= e0]
        hours = sum(v['minutes'] for v in vv) / 60
        days = len({v['start'][:10] for v in vv})
        worlds = collections.Counter()
        for v in vv:
            worlds[v['world']] += v['minutes'] / 60
        ppl = collections.Counter()
        for w in wks:
            ppl.update(pw[w])
        sig = None
        for w, hrs in worlds.most_common(15):
            if hrs >= 2 and hrs / (life_world[w] or 1) >= 0.5 and w not in used_titles:
                sig = w
                break
        sig = sig or (worlds.most_common(1)[0][0] if worlds else '')
        if sig:
            used_titles.add(sig)
        retired = sorted((x for x in avatars if s0 <= x.get('last', '') <= e0 + 'z' and x.get('own')), key=lambda x: -x['hours'])[:3]
        esc = range_feats(s0, e0, vv, ppl)
        types = vx.pick_types(esc, month_base, 3, avoid=(prev_type,) if prev_type else ())
        if hours / max(1, len(wks)) < 1.5:
            types = [AWAY] + types[:2]
        prev_type = types[0]['id']
        type_count[prev_type] += 1
        added = [e['name'] for e in events if e['change'] == 'Added' and s0 <= e['date'][:10] <= e0]
        removed = [e['name'] for e in events if e['change'] == 'Removed' and s0 <= e['date'][:10] <= e0]
        span = (datetime.strptime(e0, '%Y-%m-%d') - datetime.strptime(s0, '%Y-%m-%d')).days + 1
        # why the split happened here: the biggest jump in the weekly fingerprint
        split = ''
        if i:
            pa, pb = segs[i - 1]
            m1, m2 = _seg_mean(X, Wt, pa, pb), _seg_mean(X, Wt, a, b)
            def blk(lo, hi):
                return sum((x - y) ** 2 for x, y in zip(m1[lo:hi], m2[lo:hi]) if x is not None and y is not None)
            parts = {'who you played with': blk(0, NP) / 2, 'where you hung out': blk(NP, NP + NW) / 2,
                     'how much you played': blk(NP + NW, NP + NW + 1) * 1.5, 'what time of day you played': blk(NP + NW + 1, NP + NW + 2),
                     'how public your instances were': blk(NP + NW + 2, NP + NW + 3)}
            split = parts
        eras.append({
            'n': i + 1, 'title': f"The {types[0]['name']} era{ROMAN[min(9, type_count[prev_type] - 1)]}", 'type': types[0], 'types': types,
            'traits': {k: round(v_) for k, v_ in esc.items()}, 'world': sig, 'world_short': _short_world(sig) if sig else '',
            'start': s0, 'end': e0, 'label': _dlabel(s0, e0), 'weeks': len(wks), 'span_days': span, 'months': round(span / 30.44, 2),
            'hours': round(hours), 'per_day': round(hours / max(1, days), 1), 'per_week': round(hours / max(1, len(wks)), 1), 'days': days,
            'top_worlds': [{'name': w, 'hours': round(h_)} for w, h_ in worlds.most_common(3)],
            'people': [{'key': k, 'name': name_of.get(k, '?'), 'hours': round(h_)} for k, h_ in ppl.most_common(5) if h_ >= 1],
            'retired': [{'name': x['avatar'], 'hours': round(x['hours'])} for x in retired],
            'added': len(added), 'removed': len(removed), 'added_names': added[:6],
            'friends_start': friends_at(s0, growth[0]['friends'] if growth else None),
            'friends_end': friends_at(e0),
            'new_worlds': sum(1 for dd in first_seen.values() if s0 <= dd <= e0),
            'split': split,
            '_st': {'pw': hours / max(1, len(wks)), 'dpw': days / max(1, len(wks)),
                    'night': sum(WK[w]['night'] for w in wks) / max(1e-9, sum(WK[w]['hours'] for w in wks)),
                    'public': sum(WK[w]['public'] for w in wks) / max(1e-9, sum(WK[w]['hours'] for w in wks)),
                    'worlds': worlds, 'ppl': ppl, 'nw': len(wks)},
        })
    # explain each split by the factor that changed most compared with how much it usually changes
    keys_ = [k for e in eras[1:] for k in e['split']][:5]
    typical = {k: (sum(e['split'][k] for e in eras[1:]) / max(1, len(eras) - 1)) or 1e-9 for k in keys_}
    for i, e in enumerate(eras):
        if e['split']:
            rel = sorted(((v_ / typical[k], k) for k, v_ in e['split'].items()), reverse=True)
            e['why'] = _era_why(eras[i - 1], e, rel, name_of)
            e['split'] = rel[0][1] + (f' and {rel[1][1]}' if rel[1][0] > 0.8 * rel[0][0] else '')
    for e in eras:
        e.pop('_st', None)
    week_era = {}
    for e in eras:
        for w in weeks:
            if e['start'] <= (datetime.strptime(w, '%Y-%m-%d') + timedelta(days=6)).strftime('%Y-%m-%d') and w <= e['end']:
                week_era.setdefault(w, e['n'])
    R['weeks'] = [{'week': w, 'hours': round(WK[w]['hours'], 1), 'era': week_era.get(w)} for w in weeks]
    # what changed going into each era
    for prev, cur in zip(eras, eras[1:]):
        ch = []
        if prev['per_day'] and 'how much you played' not in {w_['factor'] for w_ in cur.get('why') or []}:
            d = (cur['per_day'] - prev['per_day']) / prev['per_day'] * 100
            if abs(d) >= 15:
                ch.append({'dir': 'up' if d > 0 else 'down', 'text': f"Play time {'rose' if d > 0 else 'fell'} {abs(round(d))}%, from {prev['per_day']} to {cur['per_day']} h a day"})
        p1 = prev['people'][0] if prev['people'] else None
        c1 = cur['people'][0] if cur['people'] else None
        if c1 and (not p1 or p1['key'] != c1['key']):
            ch.append({'dir': 'swap', 'text': f"{c1['name']} became your most-seen person" + (f", taking over from {p1['name']}" if p1 else '')})
        pk = {x['key'] for x in prev['people']}
        newcomers = [x['name'] for x in cur['people'] if x['key'] not in pk and (not c1 or x['key'] != c1['key'])]
        whys = {w_['factor'] for w_ in cur.get('why') or []}
        if 'who you played with' in whys:
            newcomers = []
        if newcomers:
            ch.append({'dir': 'up', 'text': 'New in your top 5: ' + ', '.join(newcomers[:3])})
        ck = {x['key'] for x in cur['people']}
        faded = [x['name'] for x in prev['people'] if x['key'] not in ck]
        if faded and 'who you played with' not in whys:
            ch.append({'dir': 'down', 'text': 'Out of your top 5: ' + ', '.join(faded[:3])})
        if cur['world'] != prev['world'] and 'where you hung out' not in whys:
            ch.append({'dir': 'swap', 'text': f"Your hangout moved from {prev['world']} to {cur['world']}"})
        if cur.get('why'):
            for k_, w_ in enumerate(cur['why']):
                ch.insert(k_, {'dir': w_['dir'], 'why': True, 'text': ('Main reason: ' if k_ == 0 else 'Also: ') + w_['text']})
        elif cur.get('split'):
            ch.insert(0, {'dir': 'swap', 'text': f"Split here because {cur['split']} changed the most"})
        if cur['type']['id'] != prev['type']['id']:
            ch.insert(len(cur.get('why') or []) if cur.get('why') else (1 if cur.get('split') else 0), {'dir': 'swap', 'text': f"Your vibe shifted from {prev['type']['name']} to {cur['type']['name']}: {cur['type']['blurb'][0].lower() + cur['type']['blurb'][1:]}"})
        if prev['retired'] and prev is not eras[-1]:
            ch.append({'dir': 'down', 'text': f"Left behind: {prev['retired'][0]['name']} ({prev['retired'][0]['hours']} h total) wasn't worn again"})
        if cur['added'] or cur['removed']:
            ch.append({'dir': 'up' if cur['added'] >= cur['removed'] else 'down', 'text': f"Friends list: +{cur['added']} added, −{cur['removed']} removed"})
        cur['changes'] = ch
    if eras:
        eras[0]['changes'] = [{'dir': 'up', 'text': 'Where the logs begin'}]
        rates = [e['per_week'] for e in eras]
        for e in eras:
            e['tag'] = 'Peak grind' if e['per_week'] == max(rates) and len(eras) > 1 else 'Quietest stretch' if e['per_week'] == min(rates) and len(eras) > 1 else ''

    def era_at(day):
        for e in eras:
            if e['start'] <= day <= e['end']:
                return e['n']
        return eras[-1]['n'] if eras else None
    era_hours = collections.defaultdict(collections.Counter)
    for v in V:
        era_hours[v['start'][:7]][era_at(v['start'][:10])] += v['minutes']
    era_of = {m: c.most_common(1)[0][0] for m, c in era_hours.items()}
    month_eras = {m: [{'n': e['n'], 'title': e['title'], 'icon': e['type']['icon'], 'label': e['label']} for e in eras
                      if e['start'][:7] <= m <= e['end'][:7]] for m in months}
    sessions = data.get('sessions') or []
    inv = collections.defaultdict(collections.Counter)
    for r in S.get('invites') or []:
        inv[r['month']][r['kind']] += r['count']
    ppl_month = {r['month']: r for r in data.get('people') or []}
    out = []
    prev = None
    for m in months:
        f = M[m]
        ndays = (datetime.strptime(m + '-01', '%Y-%m-%d').replace(day=28) + timedelta(days=4)).replace(day=1) - timedelta(days=1)
        ndays = ndays.day
        top_ppl = sorted(pm[m].items(), key=lambda kv: -kv[1])[:5]
        ss = [x for x in sessions if x['start'][:7] == m]
        bd = max(f['daily'], key=f['daily'].get) if f['daily'] else None
        added = [e for e in events if e['change'] == 'Added' and e['date'][:7] == m]
        removed = [e for e in events if e['change'] == 'Removed' and e['date'][:7] == m]
        tot_inst = sum(f['inst'].values()) or 1
        row = {
            'month': m, 'label': datetime.strptime(m + '-15', '%Y-%m-%d').strftime('%B %Y'), 'era': era_of.get(m),
            'era_title': next((e['title'] for e in eras if e['n'] == era_of.get(m)), ''), 'eras_in': month_eras.get(m, []),
            'hours': round(f['hours'], 1), 'days_played': len(f['daily']), 'days_in_month': ndays,
            'per_day': round(f['hours'] / max(1, len(f['daily'])), 1),
            'daily': [round(f['daily'].get(d, 0), 1) for d in range(1, ndays + 1)],
            'busiest_day': {'date': f'{m}-{bd:02d}', 'hours': round(f['daily'][bd], 1)} if bd else None,
            'clock': [round(x, 1) for x in f['clock']],
            'visits': f['visits'], 'worlds_count': len(f['worlds']),
            'top_worlds': [{'name': w, 'hours': round(h, 1)} for w, h in f['worlds'].most_common(5)],
            'new_worlds': len(f['new_worlds']), 'top_new_world': max(f['new_worlds'], key=lambda w: f['worlds'][w]) if f['new_worlds'] else '',
            'instances': [{'type': k, 'share': round(v / tot_inst * 100)} for k, v in f['inst'].most_common() if v / tot_inst >= 0.005],
            'people_seen': (ppl_month.get(m) or {}).get('seen', 0), 'people_new': (ppl_month.get(m) or {}).get('new', 0),
            'biggest_crowd': f['peak'],
            'top_people': [{'key': k, 'name': name_of.get(k, '?'), 'hours': round(h, 1)} for k, h in top_ppl if h >= 0.5],
            'added': [e['name'] for e in added], 'removed': [e['name'] for e in removed],
            'friends_end': friends_at(m + '-31'),
            'last_worn': [{'name': x['avatar'], 'hours': round(x['hours'])} for x in sorted((x for x in avatars if x.get('last', '')[:7] == m), key=lambda x: -x['hours'])[:3]],
            'last_worn_count': sum(1 for x in avatars if x.get('last', '')[:7] == m),
            'vibe': vx.pick_types(month_scores[m], month_base, 2),
            'traits': {k: round(v_) for k, v_ in month_scores[m].items()},
            'runs': len(ss), 'crashes': sum(1 for x in ss if x.get('exit') == 'crash'),
            'invites': dict(inv.get(m, {})),
        }
        # rank movement and changes vs previous month
        ch = []
        if prev:
            for p_ in row['top_people']:
                old = [x['key'] for x in prev['top_people']]
                p_['move'] = 'new' if p_['key'] not in old else (old.index(p_['key']) - row['top_people'].index(p_))
            if prev['hours']:
                d = (row['hours'] - prev['hours']) / prev['hours'] * 100
                ch.append({'dir': 'up' if d >= 0 else 'down', 'text': f"{abs(round(d))}% {'more' if d >= 0 else 'less'} time in worlds than {prev['label'].split()[0]} ({prev['hours']:.0f} → {row['hours']:.0f} h)"})
            dd = row['days_played'] - prev['days_played']
            if dd:
                ch.append({'dir': 'up' if dd > 0 else 'down', 'text': f"{abs(dd)} {'more' if dd > 0 else 'fewer'} days played ({prev['days_played']} → {row['days_played']})"})
            if row['top_people'] and prev['top_people'] and row['top_people'][0]['key'] != prev['top_people'][0]['key']:
                ch.append({'dir': 'swap', 'text': f"{row['top_people'][0]['name']} took the #1 spot from {prev['top_people'][0]['name']}"})
            newc = [x['name'] for x in row['top_people'] if x.get('move') == 'new']
            if newc:
                ch.append({'dir': 'up', 'text': 'New in your top 5: ' + ', '.join(newc)})
            if row['top_worlds'] and prev['top_worlds'] and row['top_worlds'][0]['name'] != prev['top_worlds'][0]['name']:
                ch.append({'dir': 'swap', 'text': f"Top world switched from {prev['top_worlds'][0]['name']} to {row['top_worlds'][0]['name']}"})
            if row['friends_end'] is not None and prev['friends_end'] is not None and row['friends_end'] != prev['friends_end']:
                d = row['friends_end'] - prev['friends_end']
                ch.append({'dir': 'up' if d > 0 else 'down', 'text': f"Friends list {'grew' if d > 0 else 'shrank'} by {abs(d)} ({prev['friends_end']} → {row['friends_end']})"})
            started = [x for x in row['eras_in'] if x['n'] not in {y['n'] for y in prev['eras_in']}]
            if started:
                ch.append({'dir': 'swap', 'text': ('A new era began: ' if len(started) == 1 else f'{len(started)} new eras began: ') + ', '.join(x['title'] for x in started)})
        else:
            for p_ in row['top_people']:
                p_['move'] = 'new'
            ch.append({'dir': 'up', 'text': 'Your first logged month'})
        row['changes'] = ch
        if row['days_played'] < row['days_in_month'] and m == months[-1]:
            row['partial'] = True
        out.append(row)
        prev = row
    try:
        R['years'] = _years(out, M, pm, name_of, eras, events, avatars, feats, life_scores, friends_at, by_month_v)
    except Exception:
        traceback.print_exc()
    return eras, out


def _era_why(prev, cur, rel, name_of):
    """Concrete before -> after reasons for the factors that changed most going into `cur`, strongest first."""
    a, b = prev['_st'], cur['_st']
    pct = lambda x: f'{round(x * 100)}%'
    # a factor that is unusual for you but small in absolute terms shouldn't lead
    def size(k):
        if k == 'what time of day you played':
            return 1 if abs(b['night'] - a['night']) >= 0.08 else 0.3
        if k == 'how public your instances were':
            return 1 if abs(b['public'] - a['public']) >= 0.08 else 0.3
        if k == 'how much you played':
            return 1 if abs(b['pw'] - a['pw']) / max(1e-9, a['pw']) >= 0.15 else 0.3
        return 1
    rel = sorted(((sc * size(k), k) for sc, k in rel), reverse=True)
    top = rel[0][0] or 1e-9
    out = []
    for score, k in rel:
        if len(out) >= 3 or (out and score < 0.35 * top):
            break
        if k == 'how much you played':
            d = (b['pw'] - a['pw']) / max(1e-9, a['pw']) * 100
            t = (f"you played {a['pw']:.0f} h a week before and {b['pw']:.0f} h a week after "
                 f"({'+' if d >= 0 else '−'}{abs(round(d))}%), on about {b['dpw']:.1f} days a week instead of {a['dpw']:.1f}")
            out.append({'factor': k, 'dir': 'up' if d >= 0 else 'down', 'text': t[0].upper() + t[1:]})
        elif k == 'what time of day you played':
            up = b['night'] >= a['night']
            out.append({'factor': k, 'dir': 'up' if up else 'down',
                        'text': f"Your hours moved {'later' if up else 'earlier'}: time after midnight (12–6 am) went from {pct(a['night'])} to {pct(b['night'])} of your play"})
        elif k == 'how public your instances were':
            up = b['public'] >= a['public']
            out.append({'factor': k, 'dir': 'up' if up else 'down',
                        'text': f"You {'opened up' if up else 'went more private'}: public instances went from {pct(a['public'])} to {pct(b['public'])} of your time"})
        elif k == 'who you played with':
            p5 = [x for x, _ in a['ppl'].most_common(5)]
            c5 = [x for x, _ in b['ppl'].most_common(5)]
            new = [name_of.get(x, '?') for x in c5 if x not in p5]
            gone = [name_of.get(x, '?') for x in p5 if x not in c5]
            if new or gone:
                t = f"Your crowd changed: {len(new)} of your top 5 people {'was' if len(new) == 1 else 'were'} new"
                if new:
                    t += f" ({', '.join(new[:3])} moved in"
                    t += f"; {', '.join(gone[:3])} dropped out)" if gone else ')'
            else:
                # same faces: who you spent much more or less time with
                diffs = sorted(((b['ppl'][x] / b['nw'] - a['ppl'][x] / a['nw'], x) for x in c5), key=lambda d_: -abs(d_[0]))
                dv, x = diffs[0] if diffs else (0, None)
                t = 'Same top 5 people, but the time with them shifted'
                if x:
                    t += f": {name_of.get(x, '?')} went from {a['ppl'][x] / a['nw']:.0f} to {b['ppl'][x] / b['nw']:.0f} h a week together"
            out.append({'factor': k, 'dir': 'swap', 'text': t})
        elif k == 'where you hung out':
            ta, tb = sum(a['worlds'].values()) or 1, sum(b['worlds'].values()) or 1
            same = sum(min(a['worlds'][w] / ta, b['worlds'][w] / tb) for w in b['worlds'])
            wa = a['worlds'].most_common(1)[0][0] if a['worlds'] else ''
            wb = b['worlds'].most_common(1)[0][0] if b['worlds'] else ''
            t = f"You moved worlds: only {pct(same)} of your time matched where you'd been playing before"
            if wb and wb != wa:
                t += f", and {wb} ({pct(b['worlds'][wb] / tb)} of your time) took over from {wa}"
            elif wb:
                t += f"; {wb} stayed your main spot"
            out.append({'factor': k, 'dir': 'swap', 'text': t})
    return out


def _years(rows, M, pm, name_of, eras, events, avatars, feats, life_scores, friends_at, by_month_v):
    """One summary per calendar year, built from the month rows and the raw per-month facts."""
    by_year = collections.OrderedDict()
    for r in rows:
        by_year.setdefault(r['month'][:4], []).append(r)
    today = datetime.now().strftime('%Y-%m-%d')
    out, prev = [], None
    for y, rs in by_year.items():
        ms = [r['month'] for r in rs]
        worlds, clock, ppl = collections.Counter(), [0.0] * 24, collections.Counter()
        daily = {}
        for m in ms:
            worlds.update(M[m]['worlds'])
            clock = [a + b for a, b in zip(clock, M[m]['clock'])]
            ppl.update(pm[m])
            for d, hh in M[m]['daily'].items():
                daily[f'{m}-{d:02d}'] = round(hh, 2)
        new_worlds = [w for m in ms for w in M[m]['new_worlds']]
        # longest daily streak inside the year
        best, run, last, start = (0, None, None), 0, None, None
        for d in sorted(daily):
            dt = datetime.strptime(d, '%Y-%m-%d')
            run = run + 1 if last and (dt - last).days == 1 else 1
            start = d if run == 1 else start
            if run > best[0]:
                best = (run, start, d)
            last = dt
        hours = sum(r['hours'] for r in rs)
        end = min(today, f'{y}-12-31')
        first = f'{y}-01-01' if prev or not daily else min(daily)
        days_in = (datetime.strptime(end, '%Y-%m-%d') - datetime.strptime(first, '%Y-%m-%d')).days + 1
        bm = max(rs, key=lambda r: r['hours'])
        bd = max(daily, key=daily.get) if daily else None
        crowds = [r['biggest_crowd'] for r in rs if r.get('biggest_crowd')]
        added = [e['name'] for e in events if e['change'] == 'Added' and e['date'][:4] == y]
        removed = [e['name'] for e in events if e['change'] == 'Removed' and e['date'][:4] == y]
        inv = collections.Counter()
        for r in rs:
            inv.update(r.get('invites') or {})
        ys = feats(ms)
        row = {
            'year': y, 'label': y, 'hours': round(hours, 1), 'days_played': len(daily), 'days_in_year': days_in, 'first_day': first,
            'per_day': round(hours / max(1, len(daily)), 1), 'daily': daily,
            'months': [{'month': f'{y}-{i:02d}', 'hours': next((r['hours'] for r in rs if r['month'] == f'{y}-{i:02d}'), 0)} for i in range(1, 13)],
            'best_month': {'month': bm['month'], 'label': bm['label'], 'hours': bm['hours']},
            'busiest_day': {'date': bd, 'hours': round(daily[bd], 1)} if bd else None,
            'streak': {'days': best[0], 'start': best[1], 'end': best[2]} if best[0] else None,
            'clock': [round(x, 1) for x in clock],
            'worlds_count': len(worlds), 'visits': sum(r['visits'] for r in rs),
            'top_worlds': [{'name': w, 'hours': round(hh, 1)} for w, hh in worlds.most_common(5)],
            'new_worlds': len(new_worlds), 'top_new_world': max(new_worlds, key=lambda w: worlds[w]) if new_worlds else '',
            'people_new': sum(r.get('people_new') or 0 for r in rs),
            'biggest_crowd': max(crowds, key=lambda c: c['people']) if crowds else None,
            'top_people': [{'key': k, 'name': name_of.get(k, '?'), 'hours': round(hh, 1)} for k, hh in ppl.most_common(5) if hh >= 0.5],
            'added': added, 'removed': removed,
            'friends_start': friends_at(f'{int(y) - 1}-12-31'), 'friends_end': friends_at(f'{y}-12-31'),
            'last_worn_count': sum(1 for x in avatars if x.get('last', '')[:4] == y),
            'vibe': vx.pick_types(ys, life_scores, 3),
            'eras_in': [{'n': e['n'], 'title': e['title'], 'icon': e['type']['icon'], 'label': e['label'], 'weeks': e.get('weeks')}
                        for e in eras if e['start'][:4] <= y <= e['end'][:4]],
            'runs': sum(r.get('runs') or 0 for r in rs), 'crashes': sum(r.get('crashes') or 0 for r in rs),
            'invites': dict(inv), 'partial': y == today[:4],
        }
        ch = []
        if prev:
            if prev['hours']:
                d = (row['hours'] - prev['hours']) / prev['hours'] * 100
                ch.append({'dir': 'up' if d >= 0 else 'down', 'text': f"{abs(round(d))}% {'more' if d >= 0 else 'less'} time in worlds than {prev['year']} ({prev['hours']:.0f} → {row['hours']:.0f} h)"})
            dd = row['days_played'] - prev['days_played']
            if dd:
                ch.append({'dir': 'up' if dd > 0 else 'down', 'text': f"{abs(dd)} {'more' if dd > 0 else 'fewer'} days played ({prev['days_played']} → {row['days_played']})"})
            if row['top_people'] and prev['top_people'] and row['top_people'][0]['key'] != prev['top_people'][0]['key']:
                ch.append({'dir': 'swap', 'text': f"{row['top_people'][0]['name']} took the #1 spot from {prev['top_people'][0]['name']}"})
            old = {x['key'] for x in prev['top_people']}
            newc = [x['name'] for x in row['top_people'] if x['key'] not in old]
            if newc:
                ch.append({'dir': 'up', 'text': 'New in your top 5: ' + ', '.join(newc)})
            if row['top_worlds'] and prev['top_worlds'] and row['top_worlds'][0]['name'] != prev['top_worlds'][0]['name']:
                ch.append({'dir': 'swap', 'text': f"Top world switched from {prev['top_worlds'][0]['name']} to {row['top_worlds'][0]['name']}"})
            if row['vibe'] and prev['vibe'] and row['vibe'][0]['id'] != prev['vibe'][0]['id']:
                ch.append({'dir': 'swap', 'text': f"Your vibe went from {prev['vibe'][0]['name']} to {row['vibe'][0]['name']}"})
            for p_ in row['top_people']:
                ol = [x['key'] for x in prev['top_people']]
                p_['move'] = 'new' if p_['key'] not in ol else ol.index(p_['key']) - row['top_people'].index(p_)
        else:
            ch.append({'dir': 'up', 'text': 'Your first logged year'})
            for p_ in row['top_people']:
                p_['move'] = 'new'
        row['changes'] = ch
        out.append(row)
        prev = row
    return out
