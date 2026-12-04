"""Fallback when VRCX is not installed: VRChat's own output logs (they only keep about two days)."""
import collections
import glob
import os
import re
from datetime import datetime

from .util import instance_type, site_of


def vrchat_log_data():
    folder = os.path.join(os.path.expanduser('~'), 'AppData', 'LocalLow', 'VRChat', 'VRChat')
    files = sorted(glob.glob(os.path.join(folder, 'output_log_*.txt')))
    if not files:
        return None
    ts = re.compile(r'^(\d{4}\.\d\d\.\d\d \d\d:\d\d:\d\d)')
    visits, avatars, sites, seen, name = [], collections.defaultdict(float), collections.Counter(), {}, None
    for fn in files:
        cur, pending_loc, last, av = None, '', None, None
        lines = open(fn, encoding='utf-8', errors='ignore').read().splitlines()
        # the local player's name is logged a moment after their first avatar switch,
        # so find it before parsing
        for ln in lines:
            mm = re.search(r'Initialized PlayerAPI "(.+)" is local', ln) or re.search(r'User Authenticated: (.+?) \(usr_', ln)
            if mm:
                name = mm.group(1)
                break
        for ln in lines:
            m = ts.match(ln)
            if not m:
                continue
            t = datetime.strptime(m.group(1), '%Y.%m.%d %H:%M:%S')
            last = t
            if '[Behaviour] Joining wrld_' in ln:
                pending_loc = ln.split('Joining ', 1)[1]
                # "Joining" is logged right after "Entering Room" for the same instance
                if cur and (t - cur['_t']).total_seconds() <= 10:
                    cur['instance'] = instance_type(pending_loc)
            elif '[Behaviour] Entering Room: ' in ln:
                if cur:
                    cur['minutes'] = round((t - cur['_t']).total_seconds() / 60, 1)
                    visits.append(cur)
                cur = {'_t': t, 'start': t.strftime('%Y-%m-%dT%H:%M'), 'world': ln.split('Entering Room: ', 1)[1].strip(),
                       'minutes': 0, 'instance': instance_type(pending_loc)}
            elif 'OnPlayerJoined' in ln and '[Behaviour]' in ln:
                who = ln.split('OnPlayerJoined', 1)[1].strip(' :\n')
                who = re.sub(r'\s*\(usr_[^)]*\)\s*$', '', who)
                if who and who != name:
                    seen.setdefault(who, t.strftime('%Y-%m'))
            elif name and f'Switching {name} to avatar ' in ln:
                if av:
                    avatars[av[0]] += (t - av[1]).total_seconds() / 3600
                av = (ln.split(' to avatar ', 1)[1].strip(), t)
            elif 'Attempting to resolve URL' in ln:
                mm = re.search(r"URL '([^']+)'", ln)
                if mm:
                    sites[site_of(mm.group(1))] += 1
        if cur and last:
            cur['minutes'] = round((last - cur['_t']).total_seconds() / 60, 1)
            visits.append(cur)
        if av and last:
            avatars[av[0]] += (last - av[1]).total_seconds() / 3600
    for v in visits:
        v.pop('_t', None)
    months = collections.Counter(seen.values())
    return {
        'source': 'VRChat logs', 'name': name, 'visits': visits,
        'people': [{'month': m, 'seen': n, 'new': n} for m, n in sorted(months.items())],
        'peopleTotal': len(seen), 'friends': None,
        'avatars': [{'avatar': a, 'own': False, 'hours': round(h, 2)} for a, h in sorted(avatars.items(), key=lambda x: -x[1])],
        'video': sites.most_common(),
    }
