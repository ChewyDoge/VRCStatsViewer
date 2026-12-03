"""Facts for the animated lifetime review."""
import collections
import traceback
from datetime import datetime, timedelta

from .eras import eras_and_months


def review_facts(data):
    """One small block of all-time highlights for the animated lifetime review."""
    V = data.get('visits') or []
    S = data.get('social') or {}
    R = {'name': data.get('name') or ''}
    st = data.get('steam') or {}
    R['steam_hours'] = round(st.get('minTotal', 0) / 60) if st else 0
    R['inworld_hours'] = round(sum(v['minutes'] for v in V) / 60)
    daily = collections.Counter()
    hours = [0.0] * 24
    monthly = collections.Counter()
    worlds = collections.defaultdict(lambda: [0.0, 0])
    inst = collections.Counter()
    for v in V:
        # spread each visit over the clock hours it actually covered
        t = datetime.strptime(v['start'], '%Y-%m-%dT%H:%M')
        left = min(v['minutes'], 24 * 60)
        while left > 0:
            nxt = t.replace(minute=0) + timedelta(hours=1)
            part = min(left, (nxt - t).total_seconds() / 60)
            d = t.strftime('%Y-%m-%d')
            daily[d] += part / 60
            monthly[d[:7]] += part / 60
            hours[t.hour] += part / 60
            left -= part
            t = nxt
        worlds[v['world']][0] += v['minutes'] / 60
        worlds[v['world']][1] += 1
        inst[v['instance']] += v['minutes'] / 60
    if daily:
        days = sorted(daily)
        R['first_date'], R['last_date'] = days[0], days[-1]
        span = (datetime.strptime(days[-1], '%Y-%m-%d') - datetime.strptime(days[0], '%Y-%m-%d')).days + 1
        R['days_played'], R['span_days'] = len(days), span
        R['played_days'] = days
        bd = max(daily, key=daily.get)
        R['busiest_day'] = {'date': bd, 'hours': round(daily[bd], 1)}
        best, cur, start, bstart, bend = 0, 0, None, None, None
        prev = None
        for d in days:
            dt = datetime.strptime(d, '%Y-%m-%d')
            if prev and (dt - prev).days == 1:
                cur += 1
            else:
                cur, start = 1, d
            if cur > best:
                best, bstart, bend = cur, start, d
            prev = dt
        R['streak'] = {'days': best, 'start': bstart, 'end': bend}
    R['hours_by_hour'] = [round(h, 1) for h in hours]
    R['monthly'] = [{'month': m, 'hours': round(monthly[m], 1)} for m in sorted(monthly)]
    R['worlds_count'] = len(worlds)
    R['visits_count'] = len(V)
    R['top_worlds'] = [{'name': n, 'hours': round(h, 1), 'visits': c} for n, (h, c) in sorted(worlds.items(), key=lambda kv: -kv[1][0])[:5]]
    tot = sum(inst.values()) or 1
    R['instances'] = [{'type': k, 'share': round(v / tot * 100)} for k, v in inst.most_common()]
    av = data.get('avatars') or []
    R['avatars_count'] = len(av)
    R['own_avatars'] = sum(1 for a in av if a.get('own'))
    R['top_avatars'] = [{'name': a['avatar'], 'hours': round(a['hours'])} for a in av[:3]]
    R['people_met'] = data.get('peopleTotal') or 0
    crowd = max(V, key=lambda v: v.get('peak') or 0) if V else None
    if crowd and crowd.get('peak'):
        R['biggest_crowd'] = {'people': crowd['peak'], 'world': crowd['world'], 'date': crowd['start'][:10]}
    fg = S.get('friendGrowth') or []
    if fg:
        R['friends_start'], R['friends_now'] = fg[0]['friends'], fg[-1]['friends']
        R['friends_added'] = sum(r['added'] for r in fg)
        R['friends_removed'] = sum(r['removed'] for r in fg)
        R['friend_growth'] = [{'date': r['date'], 'friends': r['friends']} for r in fg]
    else:
        R['friends_now'] = data.get('friends') or 0
    ppl = [p for p in (S.get('people') or []) if p['hours_together'] > 0]
    imgs = (S.get('images') or {}).get('people', {})
    anames = (S.get('images') or {}).get('avatarName', {})
    R['top_friends'] = [{'key': p['key'], 'name': p['name'], 'hours': round(p['hours_together']), 'days': p['days_together'], 'first': p['first_together'],
                         'world': p['top_world_together'], 'friend': p['friend'], 'img': imgs.get(p['key'], ''), 'avatar': anames.get(p['key'], '')}
                        for p in sorted(ppl, key=lambda p: -p['hours_together'])[:5]]
    fr = [p for p in ppl if p['friend'] == 'yes' and p['hours_last_90d'] + p['hours_prev_90d'] >= 3]
    delta = lambda p: p['hours_last_90d'] - p['hours_prev_90d']
    pick = lambda p: {'key': p['key'], 'name': p['name'], 'before': round(p['hours_prev_90d']), 'after': round(p['hours_last_90d']), 'img': imgs.get(p['key'], '')}
    R['closer'] = [pick(p) for p in sorted((p for p in fr if delta(p) > 0), key=lambda p: -delta(p))[:3]]
    R['drifting'] = [pick(p) for p in sorted((p for p in fr if delta(p) < 0), key=delta)[:3]]
    nodes = (S.get('network') or {}).get('nodes') or []
    circ = collections.Counter(n['circle'] for n in nodes if n['circle'] != 'Loose ties')
    R['circles'] = [{'circle': k, 'size': v, 'names': [n['name'] for n in sorted((n for n in nodes if n['circle'] == k), key=lambda n: -n['hours_together'])[:3]]}
                    for k, v in circ.most_common()]
    inv = collections.Counter()
    for r in S.get('invites') or []:
        inv[r['kind']] += r['count']
    R['invites'] = dict(inv)
    ss = data.get('sessions') or []
    if ss:
        R['runs'] = len(ss)
        R['crashes'] = sum(1 for x in ss if x.get('exit') == 'crash')
        lg = max(ss, key=lambda x: x['minutes'])
        R['longest_run'] = {'hours': round(lg['minutes'] / 60, 1), 'date': lg['start'][:10]}
    vid = data.get('video') or []
    R['videos'] = sum(n for _, n in vid)
    R['top_video_site'] = vid[0][0] if vid else ''
    try:
        R['eras'], R['months'] = eras_and_months(data, R)
    except Exception:
        traceback.print_exc()
        R['eras'], R['months'] = [], []
    R['world_images'] = {w['name']: (S.get('images') or {}).get('worlds', {}).get(w['name'], '') for w in R['top_worlds']}
    return R
