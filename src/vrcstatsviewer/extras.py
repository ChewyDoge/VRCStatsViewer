"""Deep-dive stats, the 20 behaviour types, and YouTube video titles (the only online lookup; --offline skips it)."""
import collections
import json
import os
import re
import shutil
import threading
import urllib.request
from datetime import datetime, timedelta, timezone

from . import timeline as tl


def _local(s):
    return datetime.strptime(s[:19], '%Y-%m-%dT%H:%M:%S').replace(tzinfo=timezone.utc).astimezone().replace(tzinfo=None)


def _h(ms):
    return round(ms / 3600000, 1)


# ---------------------------------------------------------------- behaviour types
KW = {
    'cinema': r'cinema|theat|movie|popcorn|film|screen|watch|tv\b|anime',
    'game': r'game|billiard|pool parlor|among|prop hunt|murder|horror|golf|bowling|quiz|uno\b|card|poker|chess|arena|shoot|battle|race|kart|laser|paint|zombie|escape|puzzle|tag\b|hide|ghost|bomb|fps|tetris|ping|beat saber|dodge|minigame|casino|blackjack|trivia|piano tiles|jump|parkour',
    'cozy': r'rain|chill|cozy|cosy|lofi|lo-fi|sleep|bed|home|room|cabin|apartment|house|cuddle|comfy|nap|night|sunset|campfire|pillow|snug|daze',
    'club': r'club|\bdj\b|rave|dance|party|\bbar\b|lounge|music|concert|festival|furality|disco|stage|karaoke|nightclub',
    'avatar': r'avatar|test(ing)? chamber|mirror|optimi[sz]|\bpedestal|world of avatars|avatar world',
}
KW_RE = {k: re.compile(v, re.I) for k, v in KW.items()}

TYPES = [
    # id, name, icon, blurb
    ('night', 'Night Owl', '☾', 'Most of your hours happened after midnight.'),
    ('day', 'Daylight Regular', '☀', 'You played in the daytime more than usual.'),
    ('grind', 'Grinder', '⚡', 'Long days in VR, well above your normal hours.'),
    ('quiet', 'Quiet Spell', '…', 'You stepped back and played much less.'),
    ('explore', 'Explorer', '⌖', 'Lots of worlds you had never been to before.'),
    ('home', 'Homebody', '⌂', 'You stuck to a few favourite worlds.'),
    ('butterfly', 'Social Butterfly', '✿', 'Time spread across lots of different people.'),
    ('circle', 'Inner Circle', '◎', 'Most of your time went to a small core group.'),
    ('duo', 'Duo Era', '♡', 'One person took up a huge share of your time.'),
    ('party', 'Party Animal', '♫', 'Clubs, dance floors, events and big crowds.'),
    ('cinema', 'Cinema Buff', '▶', 'Movie worlds and video players everywhere.'),
    ('gamer', 'Gamer', '◆', 'Game worlds: pool, prop hunt, horror and more.'),
    ('cozy', 'Cozy Mode', '☁', 'Rainy, chill, homey worlds to hang out in.'),
    ('lab', 'Avatar Lab', '⚙', 'Testing chambers, mirrors and trying on avatars.'),
    ('sleep', 'Sleep-in-VR', '☽', 'Long overnight stays in one world, probably asleep.'),
    ('weekend', 'Weekend Warrior', '★', 'Your play piled up on Saturdays and Sundays.'),
    ('network', 'Networker', '⊕', 'Your friends list grew fast.'),
    ('public', 'Public Wanderer', '◌', 'More public and group-public instances than usual.'),
    ('private', 'Private Club', '⚿', 'Almost everything in invite or friends-only instances.'),
    ('event', 'Event Hopper', '✦', 'Big crowds of 40+ people at once.'),
]
TYPE_INFO = {t[0]: {'id': t[0], 'name': t[1], 'icon': t[2], 'blurb': t[3]} for t in TYPES}


def trait_scores(f):
    """f: raw features of a period. Returns {type id: 0..100}."""
    c = lambda x: max(0.0, min(100.0, x * 100))
    return {
        'night': c(f['night'] / 0.55), 'day': c((f['day'] - 0.1) / 0.45), 'grind': c((f['per_day'] - 3) / 7),
        'quiet': c((3.5 - f['per_day']) / 3.5), 'explore': c(f['new_per10h'] / 8), 'home': c((f['top3'] - 0.2) / 0.5),
        'butterfly': c(f['people_1h'] / 30), 'circle': c((f['ppl_top3'] - 0.3) / 0.5), 'duo': c((f['ppl_top1'] - 0.15) / 0.4),
        'party': c(f['club'] / 0.25 * 0.7 + f['crowd'] / 0.3 * 0.3), 'cinema': c(f['cinema'] / 0.3 * 0.6 + f['video_rate'] / 10 * 0.4),
        'gamer': c(f['game'] / 0.25), 'cozy': c(f['cozy'] / 0.35), 'lab': c(f['avatar'] / 0.12),
        'sleep': c(f['sleeps_per30'] / 12), 'weekend': c((f['weekend'] - 0.29) / 0.25), 'network': c(f['added_per30'] / 30),
        'public': c(f['public'] / 0.3), 'private': c((f['private'] - 0.6) / 0.38), 'event': c(f['crowd'] / 0.25),
    }


def period_features(visits, ppl_hours, added, video_plays):
    """visits: list of visit dicts; ppl_hours: {key: hours together}; added: friends added; video_plays: count."""
    hours = sum(v['minutes'] for v in visits) / 60 or 1e-9
    days = set()
    night = day = weekend = 0.0
    kw = collections.Counter()
    inst = collections.Counter()
    worlds = collections.Counter()
    crowd = 0.0
    sleeps = 0
    first_day = last_day = None
    for v in visits:
        t = datetime.strptime(v['start'], '%Y-%m-%dT%H:%M')
        hrs = v['minutes'] / 60
        days.add(v['start'][:10])
        first_day = min(first_day or t, t)
        last_day = max(last_day or t, t)
        left, cur = min(v['minutes'], 1440), t
        while left > 0:
            nxt = cur.replace(minute=0) + timedelta(hours=1)
            part = min(left, (nxt - cur).total_seconds() / 60) / 60
            if cur.hour < 6:
                night += part
            if 8 <= cur.hour < 18:
                day += part
            if cur.weekday() >= 5:
                weekend += part
            left -= part * 60
            cur = nxt
        for k, rx in KW_RE.items():
            if rx.search(v['world'] or ''):
                kw[k] += hrs
        inst[v['instance']] += hrs
        worlds[v['world']] += hrs
        if (v.get('peak') or 0) >= 40:
            crowd += hrs
        if v['minutes'] >= 240 and (t.hour >= 22 or t.hour < 6):
            sleeps += 1
    span = max(1, ((last_day - first_day).days + 1) if first_day else 1)
    seen = set(v['world'] for v in visits)
    tot_ppl = sum(ppl_hours.values()) or 1e-9
    top = sorted(ppl_hours.values(), reverse=True)
    return {
        'hours': hours, 'per_day': hours / max(1, len(days)), 'night': night / hours, 'day': day / hours, 'weekend': weekend / hours,
        'top3': sum(h for _, h in worlds.most_common(3)) / hours, 'worlds': len(seen),
        'people_1h': sum(1 for h in ppl_hours.values() if h >= 1) * 30 / max(30, span), 'ppl_top1': (top[0] / tot_ppl) if top else 0, 'ppl_top3': sum(top[:3]) / tot_ppl if top else 0,
        'club': kw['club'] / hours, 'cinema': kw['cinema'] / hours, 'game': kw['game'] / hours, 'cozy': kw['cozy'] / hours, 'avatar': kw['avatar'] / hours,
        'crowd': crowd / hours, 'sleeps_per30': sleeps / span * 30, 'added_per30': added / span * 30,
        'public': (inst['public'] + inst['group public']) / hours, 'private': (inst['invite'] + inst['invite+'] + inst['friends'] + inst['friends+']) / hours,
        'video_rate': video_plays / hours, 'new_per10h': 0.0,
    }


def pick_types(scores, base=None, n=3, avoid=()):
    """Rank types for a period: strong in absolute terms and unusual compared with `base` (lifetime)."""
    rank = []
    for k, s in scores.items():
        d = s - (base or {}).get(k, 0) if base else 0
        rank.append((s * 0.45 + d * 0.55 if base else s, k))
    rank.sort(reverse=True)
    out = [k for _, k in rank if k not in avoid][:n]
    return [dict(TYPE_INFO[k], score=round(scores[k])) for k in out]


# ---------------------------------------------------------------- data straight from the VRCX database
def _video_label(key, url):
    """A readable name for a video that has no title."""
    from urllib.parse import unquote
    if key.startswith('yt:'):
        return ''
    m = re.search(r'youtube\.com/(@[\w.-]+)(/live)?', url)
    if m:
        return m.group(1) + (' (live)' if m.group(2) else '')
    m = re.search(r'twitch\.tv/([\w]+)', url)
    if m:
        return m.group(1) + ' on Twitch'
    path = unquote(url.split('?')[0].rstrip('/').rsplit('/', 1)[-1])
    path = re.sub(r'^y2mate\.(com|is)\s*-\s*', '', path, flags=re.I)
    path = re.sub(r'\.(mp4|mp3|webm|m4a|ogg|wav|mkv|m3u8|flac)$', '', path, flags=re.I)
    path = re.sub(r'[_]+', ' ', path).strip()
    return path[:90] or url[:60]


def vrcx_extras(c, tables, prefix, visits, raw, name_of_uid, key_of, friends_now, together, days_seen, self_id, TL=None):
    X = {}
    TL = {} if TL is None else TL
    world_of_loc = {loc.split(':')[0]: v['world'] for v, (created, loc, tms) in zip(visits, raw) if loc}
    # ---- videos
    if 'gamelog_video_play' in tables:
        plays = []
        names = {}
        for created, url, vname, vid, loc in c.execute('select created_at, video_url, video_name, video_id, location from gamelog_video_play'):
            try:
                t = _local(created)
            except Exception:
                continue
            url = url or ''
            m = re.search(r'(?:youtu\.be/|[?&]v=|shorts/|live/)([\w-]{11})', url)
            if m and re.search(r'youtu', url):
                key, site, link = 'yt:' + m.group(1), 'YouTube', 'https://youtu.be/' + m.group(1)
            else:
                h = re.match(r'^[a-z]+://([^/:?]+)', url)
                host = re.sub(r'^(www|m|music)\.', '', h.group(1).lower()) if h else 'other'
                site = 'Discord file' if 'discord' in host else 'Twitch' if 'twitch' in host else 'VRCDN stream' if 'vrcdn' in host else 'SoundCloud' if 'soundcloud' in host else host
                key = url.split('?')[0][:160]
                link = url if url.startswith('https://') and (site in ('Twitch', 'SoundCloud') or re.search(r'^https://(www\.)?youtube\.com/@', url)) else ''
                site = 'YouTube' if 'youtube' in host else site
            if vname and vname.strip() and not vname.startswith('http'):
                names.setdefault(key, vname.strip())
            plays.append((t, key, site, link, world_of_loc.get((loc or '').split(':')[0], '')))
            if key not in names and not key.startswith('yt:'):
                names[key] = _video_label(key, url)
        cnt = collections.Counter(p[1] for p in plays)
        first, last, site_of, link_of, worlds = {}, {}, {}, {}, collections.defaultdict(collections.Counter)
        monthly, by_world, by_hour, by_site = collections.Counter(), collections.Counter(), [0] * 24, collections.Counter()
        for t, key, site, link, w in plays:
            first[key] = min(first.get(key, t), t)
            last[key] = max(last.get(key, t), t)
            site_of[key], link_of[key] = site, link
            if w:
                worlds[key][w] += 1
                by_world[w] += 1
            monthly[t.strftime('%Y-%m')] += 1
            by_hour[t.hour] += 1
            by_site[site] += 1
        top = []
        for key, n in cnt.most_common(60):
            if site_of[key] == 'VRCDN stream' or n < 2:
                continue
            top.append({'key': key, 'title': names.get(key, ''), 'site': site_of[key], 'url': link_of[key], 'plays': n,
                        'first': first[key].strftime('%Y-%m-%d'), 'last': last[key].strftime('%Y-%m-%d'),
                        'world': worlds[key].most_common(1)[0][0] if worlds[key] else ''})
            if len(top) >= 40:
                break
        errors = 0
        if 'gamelog_event' in tables:
            errors = c.execute("select count(*) from gamelog_event where data like 'VideoError%'").fetchone()[0]
        X['videos'] = {'total': len(plays), 'distinct': len(cnt), 'errors': errors, 'top': top,
                       'monthly': [{'month': m, 'plays': monthly[m]} for m in sorted(monthly)],
                       'by_world': [{'world': w, 'plays': n} for w, n in by_world.most_common(12)],
                       'by_site': [{'site': s, 'plays': n} for s, n in by_site.most_common(8)],
                       'by_hour': by_hour}
        # every play by day, so any date range can be counted: candidates (2+ plays) carry their details
        sites_l = [s for s, _ in by_site.most_common()]
        worlds_l = [w for w, _ in by_world.most_common()]
        cand = [k for k, n in cnt.most_common() if n >= 2 and site_of[k] != 'VRCDN stream'][:150]
        kid = {k: i for i, k in enumerate(cand)}
        for k, _ in cnt.most_common():
            kid.setdefault(k, len(kid))
        sid, wid = {s: i for i, s in enumerate(sites_l)}, {w: i for i, w in enumerate(worlds_l)}
        ps = sorted(plays, key=lambda p_: p_[0])
        X['videos']['plays'] = {'d': tl.deltas([tl.day(p_[0].strftime('%Y-%m-%d')) for p_ in ps]), 'h': [p_[0].hour for p_ in ps],
                                's': [sid[p_[2]] for p_ in ps], 'w': [wid.get(p_[4], -1) for p_ in ps], 'k': [kid[p_[1]] for p_ in ps]}
        X['videos']['sites'], X['videos']['worlds'] = sites_l, worlds_l
        X['videos']['keys'] = [{'key': k, 'title': names.get(k, ''), 'site': site_of[k], 'url': link_of[k]} for k in cand]
        X['_video_months'] = dict(monthly)
        X['_video_days'] = dict(collections.Counter(p_[0].strftime('%Y-%m-%d') for p_ in plays))
    # ---- moderation moments
    if 'gamelog_event' in tables:
        ev = collections.defaultdict(lambda: [0, 0, 0])   # day -> vote kicks, failed joins, video errors
        for created, data in c.execute("select created_at, data from gamelog_event where data like 'A vote kick has been initiated%' or data like 'Failed to join%' or data like 'Joining instance blocked%' or data like 'VideoError%'"):
            try:
                ev[_local(created).strftime('%Y-%m-%d')][0 if data.startswith('A vote kick') else 2 if data.startswith('VideoError') else 1] += 1
            except Exception:
                pass
        TL['events'] = tl.rows_by_day(ev, 3)
        X['votekicks'] = c.execute("select count(*) from gamelog_event where data like 'A vote kick has been initiated%'").fetchone()[0]
        X['failed_joins'] = c.execute("select count(*) from gamelog_event where data like 'Failed to join%' or data like 'Joining instance blocked%'").fetchone()[0]
    # ---- notifications
    nt = f'{prefix}_notifications' if prefix else None
    if nt in tables:
        label = {'invite': 'Invites', 'requestInvite': 'Invite requests', 'boop': 'Boops', 'inviteResponse': 'Invite replies',
                 'requestInviteResponse': 'Request replies', 'message': 'Messages', 'groupChange': 'Group changes', 'friendRequest': 'Friend requests'}
        types, monthly = collections.Counter(), collections.Counter()
        senders = collections.defaultdict(collections.Counter)
        nrows = []
        for created, typ, sid, sname in c.execute(f'select created_at, type, sender_user_id, sender_username from "{nt}"'):
            types[label.get(typ, typ)] += 1
            try:
                t_ = _local(created)
                monthly[(t_.strftime('%Y-%m'), label.get(typ, typ))] += 1
                nrows.append((t_, label.get(typ, typ), sid if typ in ('invite', 'requestInvite', 'boop') else None))
            except Exception:
                pass
            if typ in ('invite', 'requestInvite', 'boop') and sid:
                senders[sid][typ] += 1
                senders[sid]['_name'] = 0
                name_of_uid.setdefault(sid, sname or '?')
        X['notif_types'] = [{'type': t, 'count': n} for t, n in types.most_common()]
        X['notif_monthly'] = [{'month': m, 'type': t, 'count': n} for (m, t), n in sorted(monthly.items())]
        rows = []
        for sid, cn in senders.items():
            tot = cn['invite'] + cn['requestInvite'] + cn['boop']
            rows.append({'name': name_of_uid.get(sid, '?'), 'key': key_of.get(sid, ''), 'friend': 'yes' if sid in friends_now else 'no',
                         'invites': cn['invite'], 'requests': cn['requestInvite'], 'boops': cn['boop'], 'total': tot})
        X['top_senders'] = sorted(rows, key=lambda r: -r['total'])[:40]
        # every notification by day: type, and who sent it (invites, requests and boops)
        tlab = [t for t, _ in types.most_common()]
        su = list(dict.fromkeys(r[2] for r in sorted(nrows, key=lambda r: r[0]) if r[2]))
        six = {u: i for i, u in enumerate(su)}
        nrows.sort(key=lambda r: r[0])
        TL['notif'] = {'types': tlab, 'senders': [[name_of_uid.get(u, '?'), key_of.get(u, ''), 1 if u in friends_now else 0] for u in su],
                       'd': tl.deltas([tl.day(r[0].strftime('%Y-%m-%d')) for r in nrows]), 't': [tlab.index(r[1]) for r in nrows],
                       's': [six[r[2]] if r[2] else -1 for r in nrows]}
    # ---- people you keep seeing who aren't friends
    strangers = [u for u, ms in sorted(together.items(), key=lambda kv: -kv[1]) if u not in friends_now and u != self_id][:30]
    X['strangers'] = [{'name': name_of_uid.get(u, '?'), 'key': key_of.get(u, ''), 'hours': _h(together[u]), 'days': len(days_seen.get(u, ()))} for u in strangers]
    # ---- friends' statuses
    st = f'{prefix}_feed_status' if prefix else None
    if st in tables:
        sc, sday = collections.Counter(), collections.defaultdict(collections.Counter)
        for created, s in c.execute(f'select created_at, status from "{st}"'):
            if s:
                sc[s] += 1
                try:
                    sday[_local(created).strftime('%Y-%m-%d')][s] += 1
                except Exception:
                    pass
        X['friend_statuses'] = [{'status': s, 'changes': n} for s, n in sc.most_common(6)]
        snames = [s for s, _ in sc.most_common(6)]
        TL['status'] = {'names': snames, 'rows': [[tl.day(d)] + [sday[d][s] for s in snames] for d in sorted(sday)]}
    return X


# ---------------------------------------------------------------- stats built from the collected data
def build_extras(data, X):
    V = data.get('visits') or []
    S = data.get('social') or {}
    out = {k: v for k, v in X.items() if not k.startswith('_')}
    if not V:
        return out
    # worlds
    W = {}
    seen = set()
    new_month = collections.Counter()
    for v in sorted(V, key=lambda v: v['start']):
        w = W.setdefault(v['world'], {'world': v['world'], 'visits': 0, 'minutes': 0.0, 'first': v['start'][:10], 'last': v['start'][:10], 'days': set(), 'peak': 0})
        w['visits'] += 1
        w['minutes'] += v['minutes']
        w['last'] = v['start'][:10]
        w['days'].add(v['start'][:10])
        w['peak'] = max(w['peak'], v.get('peak') or 0)
        if v['world'] not in seen:
            seen.add(v['world'])
            new_month[v['start'][:7]] += 1
    out['worlds_table'] = sorted(({'world': w['world'], 'visits': w['visits'], 'hours': round(w['minutes'] / 60, 1), 'avg_min': round(w['minutes'] / w['visits']),
                                   'days': len(w['days']), 'first': w['first'], 'last': w['last'], 'peak': w['peak']} for w in W.values()), key=lambda r: -r['hours'])
    out['worlds_new_monthly'] = [{'month': m, 'new': new_month[m]} for m in sorted(new_month)]
    repeat = sum(1 for w in W.values() if w['visits'] > 1)
    out['world_loyalty'] = {'worlds': len(W), 'once': len(W) - repeat, 'repeat': repeat, 'ten_plus': sum(1 for w in W.values() if w['visits'] >= 10)}
    # stays
    buckets = [(5, 'Under 5 min'), (15, '5–15 min'), (30, '15–30 min'), (60, '30–60 min'), (120, '1–2 h'), (240, '2–4 h'), (480, '4–8 h'), (10 ** 9, '8 h+')]
    hist = collections.OrderedDict((b, [0, 0.0]) for _, b in buckets)
    for v in V:
        for lim, b in buckets:
            if v['minutes'] < lim:
                hist[b][0] += 1
                hist[b][1] += v['minutes'] / 60
                break
    out['stay_hist'] = [{'bucket': b, 'visits': n, 'hours': round(hh)} for b, (n, hh) in hist.items()]
    out['long_stays'] = [{'world': v['world'], 'start': v['start'], 'hours': round(v['minutes'] / 60, 1), 'instance': v['instance'], 'people': v.get('people') or 0}
                         for v in sorted(V, key=lambda v: -v['minutes'])[:20]]
    # instance types by month, weekday totals
    im = collections.Counter()
    wd = [0.0] * 7
    for v in V:
        im[(v['start'][:7], v['instance'])] += v['minutes'] / 60
        wd[datetime.strptime(v['start'][:10], '%Y-%m-%d').weekday()] += v['minutes'] / 60
    out['instance_monthly'] = [{'month': m, 'type': t, 'hours': round(h, 1)} for (m, t), h in sorted(im.items())]
    out['weekday'] = [{'day': d, 'hours': round(h)} for d, h in zip(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], wd)]
    # weekday x hour grid (hours split across clock hours)
    grid = [[0.0] * 24 for _ in range(7)]
    daily = collections.Counter()
    for v in V:
        t = datetime.strptime(v['start'], '%Y-%m-%dT%H:%M')
        left = min(v['minutes'], 1440)
        while left > 0:
            nxt = t.replace(minute=0, second=0) + timedelta(hours=1)
            part = min(left, (nxt - t).total_seconds() / 60)
            grid[t.weekday()][t.hour] += part / 60
            daily[t.strftime('%Y-%m-%d')] += part / 60
            left -= part
            t = nxt
    out['weekday_hour'] = [[round(x, 1) for x in row] for row in grid]
    # cumulative hours by week
    cum, rows, wk = 0.0, [], collections.Counter()
    for d, hh in daily.items():
        dt = datetime.strptime(d, '%Y-%m-%d')
        wk[(dt - timedelta(days=dt.weekday())).strftime('%Y-%m-%d')] += hh
    for w in sorted(wk):
        cum += wk[w]
        rows.append({'week': w, 'hours': round(wk[w], 1), 'total': round(cum)})
    out['cumulative'] = rows
    # visit days for your top 15 worlds
    tops = [r['world'] for r in sorted(W.values(), key=lambda w: -w['minutes'])[:15]]
    wd_hours = collections.defaultdict(collections.Counter)
    for v in V:
        if v['world'] in tops:
            wd_hours[v['world']][v['start'][:10]] += v['minutes'] / 60
    out['world_days'] = [{'world': w, 'days': [{'date': d, 'hours': round(h, 1)} for d, h in sorted(wd_hours[w].items())]} for w in tops]
    # Steam runs
    ss = data.get('sessions') or []
    if ss:
        sb = [(30, 'Under 30 min'), (60, '30–60 min'), (120, '1–2 h'), (240, '2–4 h'), (480, '4–8 h'), (720, '8–12 h'), (1440, '12–24 h'), (10 ** 9, '24 h+')]
        sh = collections.OrderedDict((b, 0) for _, b in sb)
        cm = collections.defaultdict(lambda: [0, 0])
        for s_ in ss:
            for lim, b in sb:
                if s_['minutes'] < lim:
                    sh[b] += 1
                    break
            cm[s_['start'][:7]][0] += 1
            cm[s_['start'][:7]][1] += s_.get('exit') == 'crash'
        out['session_hist'] = [{'bucket': b, 'runs': n} for b, n in sh.items()]
        out['crash_monthly'] = [{'month': m, 'runs': r, 'crashes': k, 'rate': round(k / r * 100) if r else 0} for m, (r, k) in sorted(cm.items())]
        out['runs'] = [{'start': s_['start'][:16], 'hours': round(s_['minutes'] / 60, 2), 'crash': 1 if s_.get('exit') == 'crash' else 0} for s_ in ss]
        out['longest_runs'] = [{'start': s_['start'], 'hours': round(s_['minutes'] / 60, 1), 'exit': s_.get('exit', ''), 'headset': s_.get('headset', '')}
                               for s_ in sorted(ss, key=lambda s_: -s_['minutes'])[:15]]
    # avatars
    av = data.get('avatars') or []
    out['avatars_table'] = [{'avatar': a['avatar'], 'own': 'yes' if a.get('own') else 'no', 'hours': round(a['hours'], 1), 'last_worn': a.get('last', '')} for a in av]
    am = collections.Counter(a.get('last', '')[:7] for a in av if a.get('last'))
    out['avatar_last_monthly'] = [{'month': m, 'avatars': am[m]} for m in sorted(am)]
    own_h = sum(a['hours'] for a in av if a.get('own'))
    out['avatar_own_share'] = {'own_hours': round(own_h), 'other_hours': round(sum(a['hours'] for a in av) - own_h), 'own': sum(1 for a in av if a.get('own')), 'other': sum(1 for a in av if not a.get('own'))}
    # milestones
    ms = []
    days = sorted({v['start'][:10] for v in V})
    ms.append({'date': days[0], 'text': 'First day in the VRCX logs'})
    cum, marks = 0.0, [100, 250, 500, 1000, 1500, 2000, 2500, 3000, 4000, 5000]
    for v in sorted(V, key=lambda v: v['start']):
        cum += v['minutes'] / 60
        while marks and cum >= marks[0]:
            ms.append({'date': v['start'][:10], 'text': f'{marks[0]:,} hours in worlds logged'})
            marks.pop(0)
    wcount, wmarks = 0, [100, 250, 500, 750, 1000, 1500, 2000]
    seen = set()
    for v in sorted(V, key=lambda v: v['start']):
        if v['world'] not in seen:
            seen.add(v['world'])
            wcount += 1
            if wmarks and wcount >= wmarks[0]:
                ms.append({'date': v['start'][:10], 'text': f'{wmarks.pop(0):,}th different world'})
    fg = S.get('friendGrowth') or []
    fmarks = [m for m in (100, 150, 200, 250, 300, 350, 400, 500) if not fg or m > fg[0]['friends']]
    for g in fg:
        while fmarks and g['friends'] >= fmarks[0]:
            ms.append({'date': g['date'], 'text': f'Reached {fmarks.pop(0)} friends'})
    for p in sorted((p for p in S.get('people') or [] if p.get('companion_rank') and p['companion_rank'] <= 5), key=lambda p: p['companion_rank']):
        if p.get('first_together'):
            ms.append({'date': p['first_together'], 'text': f"First time with {p['name']} (now your #{p['companion_rank']})"})
    R = data.get('review') or {}
    if R.get('streak'):
        ms.append({'date': R['streak']['start'], 'text': f"Start of your {R['streak']['days']}-day streak"})
    if R.get('busiest_day'):
        ms.append({'date': R['busiest_day']['date'], 'text': f"Your biggest day: {R['busiest_day']['hours']} h"})
    if R.get('biggest_crowd'):
        ms.append({'date': R['biggest_crowd']['date'], 'text': f"Biggest crowd: {R['biggest_crowd']['people']} people in {R['biggest_crowd']['world']}"})
    out['milestones'] = sorted(ms, key=lambda m: m['date'])
    return out


# ---------------------------------------------------------------- YouTube titles (optional, public oEmbed, cached)
def fill_video_titles(extras, offline=False, log=print):
    V = (extras or {}).get('videos') or {}
    # the all-time top list, plus the other often-played videos a date range can bring to the top
    want = [v for v in (V.get('top') or []) + (V.get('keys') or []) if v['key'].startswith('yt:') and not v['title']]
    if not want:
        return
    base = os.environ.get('LOCALAPPDATA') or os.path.expanduser('~')
    cache_path = os.path.join(base, 'VRCStatsViewer', 'video_titles.json')
    old_cache = os.path.join(base, 'VRChatStatsViewer', 'video_titles.json')  # name used before 1.0
    if not os.path.exists(cache_path) and os.path.exists(old_cache):
        os.makedirs(os.path.dirname(cache_path), exist_ok=True)
        shutil.copy2(old_cache, cache_path)
    try:
        cache = json.load(open(cache_path, encoding='utf-8'))
    except Exception:
        cache = {}
    todo = list({v['key']: v for v in want if v['key'] not in cache}.values())
    if todo and not offline:
        log(f'Looking up titles for {len(todo)} of your most-played YouTube videos (public YouTube page info; use --offline to skip)...')

        def fetch(v):
            vid = v['key'][3:]
            try:
                req = urllib.request.Request('https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=' + vid, headers={'User-Agent': 'VRChatStatsViewer'})
                with urllib.request.urlopen(req, timeout=5) as r:
                    j = json.loads(r.read().decode('utf-8'))
                cache[v['key']] = {'title': j.get('title', ''), 'author': j.get('author_name', '')}
            except Exception:
                cache[v['key']] = {'title': '', 'author': '', 'missing': True}
        threads = [threading.Thread(target=fetch, args=(v,)) for v in todo]
        for i in range(0, len(threads), 8):
            for t in threads[i:i + 8]:
                t.start()
            for t in threads[i:i + 8]:
                t.join()
        try:
            os.makedirs(os.path.dirname(cache_path), exist_ok=True)
            json.dump(cache, open(cache_path, 'w', encoding='utf-8'), ensure_ascii=False)
        except Exception:
            pass
    for v in want:
        info = cache.get(v['key']) or {}
        v['title'] = info.get('title') or ''
        v['channel'] = info.get('author') or ''
        if info.get('missing') or not v['title']:
            v['unavailable'] = True
