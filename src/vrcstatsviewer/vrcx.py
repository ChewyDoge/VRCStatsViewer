"""VRCX's local database: world visits, people you were with, friends, circles and cached pictures."""
import collections
import os
import re
import shutil
import sqlite3
import tempfile
import traceback
from datetime import datetime, timedelta

from . import extras as vx
from . import timeline as tl
from .util import _parse_utc, instance_type, site_of, utc_to_local


def vrcx_data():
    src = os.path.join(os.environ.get('APPDATA', ''), 'VRCX', 'VRCX.sqlite3')
    if not os.path.exists(src):
        return None
    tmp = tempfile.mkdtemp(prefix='vrcstats_')
    db = os.path.join(tmp, 'vrcx.db')
    shutil.copy2(src, db)
    for ext in ('-wal', '-shm'):
        if os.path.exists(src + ext):
            shutil.copy2(src + ext, db + ext)
    c = sqlite3.connect(db)
    tables = {r[0] for r in c.execute("select name from sqlite_master where type='table'")}

    # this account's id: the per-user table prefix with the most avatar history
    prefixes = [t[:-len('_avatar_history')] for t in tables if t.endswith('_avatar_history')]
    prefix = None
    if prefixes:
        prefix = max(prefixes, key=lambda p: c.execute(f'select count(*) from "{p}_avatar_history"').fetchone()[0])
    self_id = None
    if prefix and re.fullmatch(r'usr[0-9a-f]{32}', prefix):
        h = prefix[3:]
        self_id = f'usr_{h[:8]}-{h[8:12]}-{h[12:16]}-{h[16:20]}-{h[20:]}'

    out = {'source': 'VRCX'}
    visits, raw = [], []
    if 'gamelog_location' in tables:
        for created, loc, wid, wname, tms in c.execute('select created_at, location, world_id, world_name, time from gamelog_location order by id'):
            try:
                visits.append({'start': utc_to_local(created).strftime('%Y-%m-%dT%H:%M'), 'world': wname or wid or '?',
                               'minutes': round(int(tms or 0) / 60000, 1), 'instance': instance_type(loc)})
                raw.append((created, loc, int(tms or 0)))
            except Exception:
                pass
    out['visits'] = visits
    try:
        out['social'] = vrcx_social(c, tables, prefix, self_id, visits, raw)
    except Exception:
        traceback.print_exc()
        out['social'] = {}

    name, first_seen, month_sets = None, {}, collections.defaultdict(set)
    if 'gamelog_join_leave' in tables:
        for created, typ, uid, dname in c.execute("select created_at, type, user_id, display_name from gamelog_join_leave where type='OnPlayerJoined'"):
            key = uid or ('name:' + (dname or ''))
            if self_id and uid == self_id:
                name = dname
                continue
            try:
                mo = utc_to_local(created).strftime('%Y-%m')
            except Exception:
                continue
            month_sets[mo].add(key)
            first_seen.setdefault(key, mo)
    newm = collections.Counter(first_seen.values())
    out['people'] = [{'month': m, 'seen': len(month_sets[m]), 'new': newm.get(m, 0)} for m in sorted(month_sets)]
    out['peopleTotal'] = len(first_seen)
    out['name'] = name

    friends = None
    if prefix and f'{prefix}_friend_log_current' in tables:
        friends = c.execute(f'select count(*) from "{prefix}_friend_log_current"').fetchone()[0]
    out['friends'] = friends

    avatars = []
    if prefix:
        names = {}
        if 'cache_avatar' in tables:
            names = {r[0]: (r[1], r[2] == self_id) for r in c.execute('select id, name, author_id from cache_avatar')}
        for aid, created, tms in c.execute(f'select avatar_id, created_at, time from "{prefix}_avatar_history"'):
            n, mine = names.get(aid, ('Unknown avatar', False))
            try:
                last = utc_to_local(created).strftime('%Y-%m-%d')
            except Exception:
                last = ''
            avatars.append({'avatar': n, 'own': mine, 'hours': round(int(tms or 0) / 3600000, 2), 'last': last})
    out['avatars'] = sorted(avatars, key=lambda a: -a['hours'])

    sites = collections.Counter()
    if 'gamelog_video_play' in tables:
        for (url,) in c.execute('select video_url from gamelog_video_play'):
            sites[site_of(url)] += 1
    out['video'] = sites.most_common()
    c.close()
    shutil.rmtree(tmp, ignore_errors=True)
    return out


def _louvain_level(W):
    """One Louvain pass on a weighted graph {node: {nbr: w}}; returns node -> community."""
    k = {n: sum(W[n].values()) for n in W}
    m2 = sum(k.values()) or 1.0
    comm = {n: n for n in W}
    tot = dict(k)
    moved = True
    passes = 0
    while moved and passes < 20:
        moved, passes = False, passes + 1
        for n in sorted(W, key=lambda x: -k[x]):
            c0 = comm[n]
            tot[c0] -= k[n]
            links = collections.defaultdict(float)
            for nb, w in W[n].items():
                if nb != n:
                    links[comm[nb]] += w
            best, gain = c0, links.get(c0, 0) - tot[c0] * k[n] / m2
            for c, kin in links.items():
                g = kin - tot[c] * k[n] / m2
                if g > gain + 1e-12:
                    best, gain = c, g
            comm[n] = best
            tot[best] += k[n]
            if best != c0:
                moved = True
    return comm


def _label_propagation(nodes, adj, rounds=30):
    """Community detection (Louvain: local moves, then merge communities and repeat)."""
    label = {n: n for n in nodes}
    W = {n: {m: 1.0 for m in sorted(adj[n])} for n in nodes}
    for _ in range(6):
        comm = _louvain_level(W)
        if len(set(comm.values())) == len(W):
            break
        label = {n: comm[label[n]] for n in nodes}
        NW = collections.defaultdict(lambda: collections.defaultdict(float))
        for a in W:
            for b, w in W[a].items():
                NW[comm[a]][comm[b]] += w
        W = {a: dict(bs) for a, bs in NW.items()}
        for n in sorted(set(comm.values())):
            W.setdefault(n, {})
    # renumber: biggest community = 0; singletons and tiny groups share one "other" id
    sizes = collections.Counter(label.values())
    ranked = [l for l, s in sizes.most_common() if s >= 4]
    remap = {l: i for i, l in enumerate(ranked[:8])}
    return {n: remap.get(label[n], len(remap)) for n in nodes}


def vrcx_social(c, tables, prefix, self_id, visits, raw):
    """Social stats, including per-person detail with display names (everything stays on this PC)."""
    S = {}
    TL = S['timeline'] = {'base': tl.BASE.isoformat()}
    P = lambda t: f'"{prefix}_{t}"' if prefix else None
    has = lambda t: prefix and f'{prefix}_{t}' in tables
    friends_now = set()
    if has('friend_log_current'):
        friends_now = {r[0] for r in c.execute(f'select user_id from {P("friend_log_current")}')}

    # ---- crowd per visit: unique others and peak at once, from join/leave events
    if 'gamelog_join_leave' in tables:
        by_loc = collections.defaultdict(list)
        together = collections.defaultdict(float)   # user -> ms together
        days_seen = collections.defaultdict(set)
        hangouts = []
        pmin = collections.Counter()                 # (user, day of the join) -> ms together
        hang_day = collections.defaultdict(lambda: [0] * 7 + [0.0] * 7)   # day -> 7 counts, 7 minute sums
        join_day = {}
        for created, typ, uid, loc, tms in c.execute('select created_at, type, user_id, location, time from gamelog_join_leave order by id'):
            if not uid or uid == self_id:
                continue
            by_loc[loc].append((created, typ, uid))
            if typ == 'OnPlayerJoined':
                try:
                    d = utc_to_local(created).strftime('%Y-%m-%d')
                    days_seen[uid].add(d)
                    join_day[uid] = d
                except Exception:
                    pass
            elif tms:
                ms = int(tms)
                if ms > 0:
                    together[uid] += ms
                    hangouts.append(ms / 60000)
                    # the encounter belongs to the day they joined (or the day it started, if the join wasn't logged)
                    d = join_day.get(uid)
                    if not d:
                        try:
                            d = (utc_to_local(created) - timedelta(milliseconds=ms)).strftime('%Y-%m-%d')
                            days_seen[uid].add(d)
                        except Exception:
                            d = None
                    if d:
                        pmin[(uid, d)] += ms
                        b = tl.hang_bucket(ms / 60000)
                        hang_day[d][b] += 1
                        hang_day[d][7 + b] += ms / 60000
        for v, (created, loc, tms) in zip(visits, raw):
            evs = by_loc.get(loc, [])
            end = (_parse_utc(created) + timedelta(milliseconds=tms + 60000)).strftime('%Y-%m-%dT%H:%M:%S') if tms else created[:19] + 'Z'
            cur, peak, uniq = set(), 0, set()
            for e_t, typ, uid in evs:
                if e_t[:19] < created[:19]:
                    continue
                if e_t[:19] > end[:19]:
                    break
                if typ == 'OnPlayerJoined':
                    cur.add(uid); uniq.add(uid); peak = max(peak, len(cur))
                else:
                    cur.discard(uid)
            v['people'] = len(uniq)
            v['peak'] = peak
        # how long encounters last
        edges = [(0, 5, 'Under 5 min'), (5, 15, '5–15 min'), (15, 30, '15–30 min'), (30, 60, '30–60 min'),
                 (60, 120, '1–2 h'), (120, 240, '2–4 h'), (240, 1e9, '4 h or more')]
        S['hangouts'] = [{'length': lab, 'encounters': sum(1 for m in hangouts if lo <= m < hi),
                          'hours': round(sum(m for m in hangouts if lo <= m < hi) / 60, 1)} for lo, hi, lab in edges]
        # regulars: people grouped by how many different days you've seen them
        groups = [(1, 1, 'Seen on 1 day'), (2, 4, '2–4 days'), (5, 19, '5–19 days'), (20, 49, '20–49 days'), (50, 10 ** 6, '50+ days')]
        S['regulars'] = []
        for lo, hi, lab in groups:
            ids = [u for u, d in days_seen.items() if lo <= len(d) <= hi]
            S['regulars'].append({'group': lab, 'people': len(ids), 'hours_together': round(sum(together[u] for u in ids) / 3600000),
                                  'friends': sum(1 for u in ids if u in friends_now)})
        top = sorted(together.items(), key=lambda kv: -kv[1])[:30]
        S['companions'] = [{'rank': i + 1, 'hours': round(ms / 3600000, 1), 'days': len(days_seen[u]),
                            'friend': 'yes' if u in friends_now else 'no'} for i, (u, ms) in enumerate(top)]
        rank_of = {u: i + 1 for i, (u, _) in enumerate(top)}
        TL['hang'] = [[tl.day(d)] + r[:7] + [round(x) for x in r[7:]] for d, r in sorted(hang_day.items())]
    else:
        together, rank_of, days_seen, pmin = {}, {}, {}, {}

    # ---- friend count over time (walk back from today's count)
    if has('friend_log_history'):
        ev = collections.defaultdict(lambda: [0, 0])
        for created, typ in c.execute(f"select created_at, type from {P('friend_log_history')} where type in ('Friend','Unfriend')"):
            d = utc_to_local(created).strftime('%Y-%m-%d')
            ev[d][0 if typ == 'Friend' else 1] += 1
        count = len(friends_now) or 0
        rows = []
        for d in sorted(ev, reverse=True):
            rows.append({'date': d, 'added': ev[d][0], 'removed': ev[d][1], 'friends': count})
            count -= ev[d][0] - ev[d][1]
        S['friendGrowth'] = rows[::-1]

    # ---- when friends are online: average friends online per weekday x hour
    if has('feed_online_offline'):
        grid = [0.0] * 168
        on_day = collections.defaultdict(lambda: [0.0] * 24)   # day -> friend-hours online in each clock hour
        first = last = None
        for created, tms in c.execute(f"select created_at, time from {P('feed_online_offline')} where type='Offline' and time > 0"):
            end = utc_to_local(created)
            ms = int(tms)
            if ms <= 0 or ms > 2 * 86400000:
                continue
            t = end - timedelta(milliseconds=ms)
            first = t if first is None or t < first else first
            last = end if last is None or end > last else last
            while t < end:
                nxt = (t + timedelta(hours=1)).replace(minute=0, second=0, microsecond=0)
                chunk = (min(nxt, end) - t).total_seconds() / 3600
                grid[t.weekday() * 24 + t.hour] += chunk
                on_day[t.strftime('%Y-%m-%d')][t.hour] += chunk
                t = nxt
        if first:
            weeks = max(1.0, (last - first).total_seconds() / (7 * 86400))
            S['friendsOnline'] = [{'day': i // 24, 'hour': i % 24, 'avg_online': round(g / weeks, 2)} for i, g in enumerate(grid)]
            TL['online'] = {'first': tl.day(first.strftime('%Y-%m-%d')), 'last': tl.day(last.strftime('%Y-%m-%d')),
                            'span': round((last - first).total_seconds() / 86400, 3),
                            'rows': [[tl.day(d)] + [round(x * 10) for x in on_day[d]] for d in sorted(on_day)]}   # tenths of an hour

    # ---- where friends hang out (from VRCX's friend location feed)
    if has('feed_gps'):
        mine = collections.Counter()
        for v in visits:
            mine[v['world']] += v['minutes']
        fw = collections.defaultdict(lambda: [0, set()])
        for wname, uid in c.execute(f"select world_name, user_id from {P('feed_gps')} where world_name != ''"):
            fw[wname][0] += 1
            fw[wname][1].add(uid)
        top = sorted(fw.items(), key=lambda kv: (-len(kv[1][1]), -kv[1][0]))[:20]
        S['friendWorlds'] = [{'world': w, 'friends': len(s), 'visits': n, 'my_hours': round(mine.get(w, 0) / 60, 1)} for w, (n, s) in top]

    # ---- invites and requests per month
    if has('notifications'):
        names = {'invite': 'Invites received', 'requestInvite': 'Invite requests', 'boop': 'Boops'}
        cnt = collections.Counter()
        for created, typ in c.execute(f"select created_at, type from {P('notifications')} where type in ('invite','requestInvite','boop')"):
            cnt[(utc_to_local(created).strftime('%Y-%m'), names[typ])] += 1
        S['invites'] = [{'month': m, 'kind': k, 'count': n} for (m, k), n in sorted(cnt.items())]

    # ---- mutual-friend network (anonymous nodes)
    if has('mutual_graph_friends') and has('mutual_graph_links'):
        nodes = [r[0] for r in c.execute(f'select friend_id from {P("mutual_graph_friends")}')]
        idx = {n: i for i, n in enumerate(nodes)}
        adj = {n: set() for n in nodes}
        for a, b in c.execute(f'select friend_id, mutual_id from {P("mutual_graph_links")}'):
            if a in idx and b in idx and a != b:
                adj[a].add(b); adj[b].add(a)
        comm = _label_propagation(nodes, adj)
        sizes = collections.Counter(comm.values())
        other = max(sizes) if sizes else 0
        real = {g for g, s in sizes.items() if s >= 4}
        # the renumbering puts leftovers (isolated friends, tiny groups) in the last id
        if other in real and len(real) > 1 and sizes[other] > min(sizes[g] for g in real if g != other):
            real.discard(other)
        circle = lambda g: f'Circle {g + 1}' if g in real else 'Loose ties'
        S['network'] = {
            'nodes': [{'id': idx[n], 'degree': len(adj[n]), 'group': comm[n], 'circle': circle(comm[n]), 'hours_together': round(together.get(n, 0) / 3600000, 1),
                       'top_companion': rank_of.get(n, 0)} for n in nodes],
            'links': sorted({(min(idx[a], idx[b]), max(idx[a], idx[b])) for a in nodes for b in adj[a]}),
        }
        S['network']['links'] = [{'source': a, 'target': b} for a, b in S['network']['links']]
        circle_of = {n: circle(comm[n]) for n in nodes}
        mutuals = {n: len(adj[n]) for n in nodes}
        node_uids = nodes
    else:
        circle_of, mutuals, node_uids = {}, {}, []
    try:
        people, name_of, key_of = vrcx_people(c, tables, prefix, self_id, visits, raw, together, days_seen, friends_now, circle_of, mutuals, rank_of)
        S.update(people)
        if 'companions' in S:
            top = sorted(together.items(), key=lambda kv: -kv[1])[:30]
            for row, (u, _) in zip(S['companions'], top):
                row['name'] = name_of.get(u, '?')
                row['key'] = key_of.get(u, '')
        if 'network' in S:
            for row, u in zip(S['network']['nodes'], node_uids):
                row['name'] = name_of.get(u, '?')
                row['key'] = key_of.get(u, '')
    except Exception:
        traceback.print_exc()
        name_of, key_of = {}, {}
    # everyone you've shared an instance with, by day, so any date range can be counted
    try:
        if days_seen:
            order = sorted(set(days_seen) | {u for u, _ in pmin}, key=lambda u: (-together.get(u, 0), u))
            TL['pd'] = tl.person_days(pmin, days_seen, order)
            # names only for people who could make a top list (an hour together or more, or in the people list)
            names = [[name_of.get(u, '?'), key_of.get(u, ''), 1 if u in friends_now else 0] if together.get(u, 0) >= 3600000 or u in key_of else 0 for u in order]
            while names and names[-1] == 0:
                names.pop()
            TL['names'] = names
            uix = {u: i for i, u in enumerate(order)}
            inv_key = {k: u for u, k in key_of.items()}
            for row in S.get('people', []):
                row['uix'] = uix.get(inv_key.get(row['key']), -1)
    except Exception:
        traceback.print_exc()
    try:
        wh = collections.Counter()
        for v in visits:
            wh[v['world']] += v['minutes']
        S['images'] = vrcx_images(c, tables, prefix, key_of, [w for w, _ in wh.most_common(10)])
        for row in S.get('people', []):
            row['avatar'] = S['images']['avatarName'].get(row['key'], '')
    except Exception:
        traceback.print_exc()
    try:
        S['_extras'] = vx.vrcx_extras(c, tables, prefix, visits, raw, dict(name_of), key_of, friends_now, together, days_seen, self_id, TL)
    except Exception:
        traceback.print_exc()
        S['_extras'] = {}
    return S


def vrcx_people(c, tables, prefix, self_id, visits, raw, together, days_seen, friends_now, circle_of, mutuals, rank_of):
    """Per-person stats for current friends plus your top 50 companions."""
    P = lambda t: f'"{prefix}_{t}"'
    has = lambda t: prefix and f'{prefix}_{t}' in tables
    world_of = {loc: v['world'] for v, (created, loc, tms) in zip(visits, raw)}

    # names: friend list first, then the latest name seen in instances
    name_of, trust_of = {}, {}
    if 'gamelog_join_leave' in tables:
        for uid, dname in c.execute("select user_id, display_name from gamelog_join_leave where user_id != '' order by id"):
            if dname:
                name_of[uid] = dname
    if has('friend_log_current'):
        for uid, dname, trust in c.execute(f'select user_id, display_name, trust_level from {P("friend_log_current")}'):
            if dname:
                name_of[uid] = dname
            trust_of[uid] = trust or ''

    top50 = [u for u, _ in sorted(together.items(), key=lambda kv: -kv[1])[:50]]
    people = list(dict.fromkeys(sorted(friends_now, key=lambda u: (-together.get(u, 0), u)) + top50))
    key_of = {u: f'p{i + 1}' for i, u in enumerate(people)}
    want = set(people)

    # time together by week and by world, first/last together, recent vs earlier 90 days
    weekly = collections.defaultdict(lambda: collections.defaultdict(float))
    monthly = collections.defaultdict(lambda: collections.defaultdict(float))
    worlds = collections.defaultdict(lambda: collections.defaultdict(float))
    first_t, last_t, encounters, stamps = {}, {}, collections.Counter(), []
    if 'gamelog_join_leave' in tables:
        for created, uid, loc, tms in c.execute("select created_at, user_id, location, time from gamelog_join_leave where type='OnPlayerLeft' and time > 0"):
            if uid not in want:
                continue
            try:
                end = utc_to_local(created)
            except Exception:
                continue
            ms = int(tms)
            start = end - timedelta(milliseconds=ms)
            monday = (start - timedelta(days=start.weekday())).strftime('%Y-%m-%d')
            weekly[uid][monday] += ms
            monthly[uid][start.strftime('%Y-%m')] += ms
            worlds[uid][world_of.get(loc, '?')] += ms
            d = start.strftime('%Y-%m-%d')
            first_t[uid] = min(first_t.get(uid, d), d)
            last_t[uid] = max(last_t.get(uid, d), end.strftime('%Y-%m-%d'))
            encounters[uid] += 1
            stamps.append((uid, end, ms))
    latest = max((e for _, e, _ in stamps), default=datetime.now())
    recent, earlier = collections.Counter(), collections.Counter()
    for uid, end, ms in stamps:
        age = (latest - end).days
        if age < 90:
            recent[uid] += ms
        elif age < 180:
            earlier[uid] += ms

    # their online time, by hour of day
    online, online_hour, online_days = collections.Counter(), collections.defaultdict(lambda: [0.0] * 24), collections.defaultdict(set)
    if has('feed_online_offline'):
        for created, uid, tms in c.execute(f"select created_at, user_id, time from {P('feed_online_offline')} where type='Offline' and time > 0"):
            if uid not in want:
                continue
            ms = int(tms)
            if ms <= 0 or ms > 2 * 86400000:
                continue
            end = utc_to_local(created)
            t = end - timedelta(milliseconds=ms)
            online[uid] += ms
            while t < end:
                nxt = (t + timedelta(hours=1)).replace(minute=0, second=0, microsecond=0)
                online_hour[uid][t.hour] += (min(nxt, end) - t).total_seconds() / 3600
                online_days[uid].add(t.strftime('%Y-%m-%d'))
                t = nxt

    # where they go, from the friend location feed
    their_worlds = collections.defaultdict(collections.Counter)
    if has('feed_gps'):
        for uid, wname in c.execute(f"select user_id, world_name from {P('feed_gps')} where world_name != ''"):
            if uid in want:
                their_worlds[uid][wname] += 1

    # notifications they sent you
    sent = collections.defaultdict(collections.Counter)
    if has('notifications'):
        for uid, typ in c.execute(f"select sender_user_id, type from {P('notifications')} where type in ('invite','requestInvite','boop')"):
            if uid in want:
                sent[uid][typ] += 1

    # friend log: when they became a friend, and a named change log
    friend_since, events = {}, []
    if has('friend_log_history'):
        for created, typ, uid, dname, prev in c.execute(f"select created_at, type, user_id, display_name, previous_display_name from {P('friend_log_history')} order by id"):
            d = utc_to_local(created).strftime('%Y-%m-%d')
            if typ == 'Friend':
                friend_since[uid] = d
            label = {'Friend': 'Added', 'Unfriend': 'Removed', 'DisplayName': 'Renamed', 'TrustLevel': 'Trust rank changed'}.get(typ)
            if label:
                events.append({'date': d, 'change': label, 'name': dname or name_of.get(uid, '?'),
                               'detail': (f'was {prev}' if typ == 'DisplayName' and prev and prev != 'None' else ''),
                               'key': key_of.get(uid, '')})

    h = lambda ms: round(ms / 3600000, 1)
    month_rows = []
    rows, weekly_rows, world_rows, hour_rows = [], [], [], []
    for u in people:
        k = key_of[u]
        top_with = max(worlds[u].items(), key=lambda kv: kv[1])[0] if worlds[u] else ''
        top_theirs = their_worlds[u].most_common(1)[0][0] if their_worlds[u] else ''
        rows.append({
            'key': k, 'name': name_of.get(u, '?'), 'friend': 'yes' if u in friends_now else 'no',
            'hours_together': h(together.get(u, 0)), 'days_together': len(days_seen.get(u, ())), 'encounters': encounters[u],
            'first_together': first_t.get(u, ''), 'last_together': last_t.get(u, ''),
            'hours_last_90d': h(recent[u]), 'hours_prev_90d': h(earlier[u]),
            'friend_since': friend_since.get(u, ''), 'circle': circle_of.get(u, ''), 'mutual_friends': mutuals.get(u, 0),
            'online_hours': h(online[u]), 'online_days': len(online_days[u]),
            'invites_from': sent[u]['invite'], 'requests_from': sent[u]['requestInvite'], 'boops_from': sent[u]['boop'],
            'top_world_together': top_with, 'top_world_theirs': top_theirs, 'companion_rank': rank_of.get(u, 0),
            'trust': trust_of.get(u, ''),
        })
        for wk, ms in sorted(weekly[u].items()):
            weekly_rows.append({'key': k, 'week': wk, 'hours': h(ms)})
        for mo, ms in sorted(monthly[u].items()):
            month_rows.append({'key': k, 'month': mo, 'hours': h(ms)})
        for wname, ms in sorted(worlds[u].items(), key=lambda kv: -kv[1])[:6]:
            world_rows.append({'key': k, 'world': wname, 'hours': h(ms)})
        if online[u]:
            row = {'key': k}
            row.update({f'h{hr}': round(v, 1) for hr, v in enumerate(online_hour[u])})
            hour_rows.append(row)
    return ({'people': rows, 'peopleMonthly': month_rows, 'peopleWeekly': weekly_rows, 'peopleWorlds': world_rows, 'peopleHours': hour_rows,
             'friendEvents': events[::-1]}, name_of, key_of)


def _thumb(path, size=112):
    """Small square JPEG data URI from a cached PNG, or None (Pillow missing, bad file)."""
    try:
        from PIL import Image
        import base64, io
        im = Image.open(path).convert('RGB')
        w, h = im.size
        side = min(w, h)
        im = im.crop(((w - side) // 2, (h - side) // 2, (w - side) // 2 + side, (h - side) // 2 + side)).resize((size, size), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, 'JPEG', quality=78, optimize=True)
        return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()
    except Exception:
        return None


def _cached_file(url, cache_dir):
    m = re.search(r'(file_[0-9a-f-]{36})/(\d+)', url or '')
    if not m:
        return None
    d = os.path.join(cache_dir, m.group(1))
    if not os.path.isdir(d):
        return None
    exact = os.path.join(d, m.group(2) + '.png')
    if os.path.exists(exact):
        return exact
    pngs = sorted((f for f in os.listdir(d) if f.endswith('.png')), key=lambda f: -int(re.sub(r'\D', '', f) or 0))
    return os.path.join(d, pngs[0]) if pngs else None


def vrcx_images(c, tables, prefix, key_of, world_names):
    """Friend avatar pictures (VRChat shows these as profile pictures unless someone set a custom one)
    and world thumbnails, taken only from what VRCX already cached on this PC."""
    cache_dir = os.path.join(os.environ.get('APPDATA', ''), 'VRCX', 'ImageCache')
    out = {'people': {}, 'avatarName': {}, 'worlds': {}}
    if not os.path.isdir(cache_dir):
        return out
    feed = f'{prefix}_feed_avatar' if prefix else None
    if feed in tables:
        hist = collections.defaultdict(list)
        for uid, aname, thumb in c.execute(f'select user_id, avatar_name, current_avatar_thumbnail_image_url from "{feed}" order by id desc'):
            if uid in key_of:
                hist[uid].append((aname, thumb))
        for uid, rows in hist.items():
            out['avatarName'][key_of[uid]] = rows[0][0] or ''
            for aname, thumb in rows:
                f = _cached_file(thumb, cache_dir)
                img = _thumb(f) if f else None
                if img:
                    out['people'][key_of[uid]] = img
                    break
    if 'cache_world' in tables and world_names:
        want = set(world_names)
        for name, thumb, img in c.execute('select name, thumbnail_image_url, image_url from cache_world'):
            if name in want and name not in out['worlds']:
                f = _cached_file(thumb, cache_dir) or _cached_file(img, cache_dir)
                t = _thumb(f, 160) if f else None
                if t:
                    out['worlds'][name] = t
    return out
