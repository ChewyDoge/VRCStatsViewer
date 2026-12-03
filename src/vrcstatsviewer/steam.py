"""Steam: VRChat's playtime counter and every game launch from Steam's process log."""
import glob
import os
import re
from datetime import datetime


APP_ID = '438100'


def steam_path():
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r'Software\Valve\Steam') as k:
            p = winreg.QueryValueEx(k, 'SteamPath')[0]
            if p and os.path.isdir(p):
                return os.path.normpath(p)
    except Exception:
        pass
    for p in [r'C:\Program Files (x86)\Steam', r'C:\Program Files\Steam']:
        if os.path.isdir(p):
            return p
    return None


def vdf_block(text, key):
    """Return the text inside the first {...} that follows "key"."""
    m = re.search(r'"%s"\s*\{' % re.escape(key), text)
    if not m:
        return None
    depth, i = 1, m.end()
    while i < len(text) and depth:
        if text[i] == '{':
            depth += 1
        elif text[i] == '}':
            depth -= 1
        i += 1
    return text[m.end():i - 1]


def steam_playtime(sp):
    best = None
    for cfg in glob.glob(os.path.join(sp, 'userdata', '*', 'config', 'localconfig.vdf')):
        try:
            text = open(cfg, encoding='utf-8', errors='ignore').read()
        except OSError:
            continue
        apps = vdf_block(text, 'apps') or text
        # the apps section can hold several "438100" keys; find the one with Playtime
        for m in re.finditer(r'"%s"\s*\{' % APP_ID, apps):
            blk = vdf_block(apps[m.start():], APP_ID) or ''
            pt = re.search(r'"Playtime"\s*"(\d+)"', blk)
            if not pt:
                continue
            row = {
                'minTotal': int(pt.group(1)),
                'min2wk': int((re.search(r'"Playtime2wks"\s*"(\d+)"', blk) or [0, 0])[1]),
                'lastPlayed': int((re.search(r'"LastPlayed"\s*"(\d+)"', blk) or [0, 0])[1]),
            }
            if not best or row['minTotal'] > best['minTotal']:
                best = row
    return best


def steam_sessions(sp):
    ts_re = re.compile(r'^\[(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)\] (.*)')
    lines = []
    for fn in ['gameprocess_log.previous.txt', 'gameprocess_log.txt']:
        p = os.path.join(sp, 'logs', fn)
        if not os.path.exists(p):
            continue
        for ln in open(p, encoding='utf-8', errors='ignore'):
            if APP_ID in ln:
                m = ts_re.match(ln)
                if m:
                    lines.append((datetime.strptime(m.group(1), '%Y-%m-%d %H:%M:%S'), m.group(2)))
    # A run is the bare game process ("adding PID N as a tracked process" with no
    # command line) until its own exit. Runs that never log an exit (Steam or the PC
    # went down) are closed at the last log line before the next run.
    procs, order, last_t = {}, [], None
    for t, msg in lines:
        m = re.search(r'adding PID (\d+) as a tracked process$', msg)
        if m:
            for p in order:
                if procs[p]['end'] is None:
                    procs[p]['end'] = last_t
            pid = m.group(1)
            procs[pid] = {'start': t, 'end': None, 'code': None, 'vr': None}
            order.append(pid)
        m = re.search(r'no longer tracking PID (\d+), exit code (-?\d+)', msg)
        if m and m.group(1) in procs and procs[m.group(1)]['end'] is None:
            procs[m.group(1)]['end'] = t
            procs[m.group(1)]['code'] = int(m.group(2))
        if 'start in VR mode' in msg and order and procs[order[-1]]['vr'] is None:
            m2 = re.search(r"with '([^']*)' '([^']*)'", msg)
            procs[order[-1]]['vr'] = ('%s %s' % (m2.group(1), m2.group(2))) if m2 else 'VR'
        last_t = t
    out = []
    for p in order:
        s = procs[p]
        end = s['end'] or last_t
        mins = (end - s['start']).total_seconds() / 60
        if mins < 0.5:
            continue
        c = s['code']
        if c is None:
            kind = 'unknown'
        elif c in (0, 1, -1):
            kind = 'clean'
        elif c < -100000000:
            kind = 'crash'
        elif c == 1073807364:
            kind = 'killed'
        else:
            kind = 'other'
        vr = s['vr'] or 'Desktop'
        if 'unknown' in vr.lower():
            vr = 'VR (unknown headset)'
        out.append({'start': s['start'].strftime('%Y-%m-%dT%H:%M'), 'minutes': round(mins, 1), 'headset': vr, 'exit': kind})
    return out
