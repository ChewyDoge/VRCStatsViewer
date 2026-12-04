"""Make a fake VRChat history (VRCX database + Steam files + pictures) so the report can be shown and tested
without anyone's real data. Every world, person and avatar here is invented.

    python tools/demo_data.py                     # writes demo/ (fake %APPDATA% + fake Steam folder)
    python tools/demo_data.py --render demo.html  # ...and builds the demo report from it

The data is generated from a fixed seed, so the same command always gives the same history.
"""
import argparse
import os
import random
import shutil
import sqlite3
import sys
import uuid
from datetime import datetime, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

ADJ = ['Mint', 'Pixel', 'Velvet', 'Comet', 'Maple', 'Static', 'Lunar', 'Ember', 'Frost', 'Neon', 'Cinder', 'Pocket', 'Hazel',
       'Echo', 'Drift', 'Ginger', 'Indigo', 'Juniper', 'Kiwi', 'Lumen', 'Mocha', 'Nova', 'Opal', 'Pepper', 'Quartz', 'Rusty',
       'Sable', 'Tango', 'Umber', 'Vapor', 'Willow', 'Zephyr', 'Biscuit', 'Clover', 'Dusk', 'Fable', 'Glitch', 'Honey']
ANIMAL = ['fox', 'bun', 'wolf', 'otter', 'moth', 'raven', 'lynx', 'gecko', 'panda', 'stoat', 'koi', 'yeti', 'crow', 'puffin',
          'ferret', 'newt', 'bat', 'deer', 'hare', 'owl', 'seal', 'wren', 'shark', 'dragon', 'sloth', 'kit']
WORLDS = {  # name: kind
    'Lantern Harbor': 'hangout', 'Velvet Screen Cinema': 'cinema', 'Moss & Mortar Tavern': 'hangout', 'Starlit Rooftop': 'chill',
    'Paper Moon Arcade': 'game', 'Sleepy Pines Cabin': 'sleep', 'Cloudline Observatory': 'chill', 'Glowcap Caverns': 'explore',
    'Neon Alley Club': 'party', 'Avatar Fitting Room': 'avatar', 'Rainfall Library': 'sleep', 'Tidepool Lounge': 'hangout',
    'Clockwork Bazaar': 'explore', 'Prism Dance Hall': 'party', 'Pocket Kart Circuit': 'game', 'Mirror Pond Garden': 'chill',
    'Ember Hearth Inn': 'hangout', 'Quiet Snowfield': 'sleep', 'Drift Room Theatre': 'cinema', 'Puzzle Spire': 'game',
    'Hollow Oak Hideout': 'hangout', 'Aurora Ferry': 'explore', 'Bubblegum Bowling': 'game', 'Moonwell Shrine': 'explore',
    'Satellite Diner': 'hangout', 'Lofi Study Loft': 'chill', 'Crystal Mines': 'explore', 'Retro Sofa Den': 'cinema',
    'Skyward Gondola': 'explore', 'Fizzy Pop Plaza': 'party', 'The Quiet Train': 'sleep', 'Coral Reef Dive': 'explore',
    'Shader Test Lab': 'avatar', 'Pinewood Campfire': 'chill', 'Glass Dome Bar': 'party', 'Haunted Hallway': 'game',
}
AVATARS = ['Demo Fox (main)', 'Demo Fox (winter coat)', 'Tiny Bean Fox', 'Robo Pup', 'Moth Wizard', 'Cozy Hoodie Fox',
           'Shark Suit', 'Neon Runner', 'Pajama Fox', 'Test Avatar 7']
HEADSETS = [("'Valve' 'Index'", 0.55), ("'Meta' 'Quest 3'", 0.35), (None, 0.10)]  # None = desktop

# Phases make the eras: who you hang out with, where, how much, and when.
PHASES = [  # (weeks, circle, favourite world kinds, hours/day, play chance, night share, public share)
    (8, 0, ['cinema', 'hangout'], 3.0, 0.70, 0.55, 0.30),
    (10, 0, ['sleep', 'chill'], 6.5, 0.85, 0.85, 0.10),
    (6, 1, ['party', 'hangout'], 4.0, 0.75, 0.60, 0.45),
    (7, 1, ['game', 'explore'], 2.5, 0.55, 0.35, 0.55),
    (4, 2, ['avatar', 'chill'], 1.5, 0.45, 0.40, 0.20),
    (9, 2, ['hangout', 'sleep'], 5.0, 0.80, 0.75, 0.15),
    (6, 3, ['explore', 'party'], 3.5, 0.70, 0.50, 0.65),
    (8, 3, ['cinema', 'sleep'], 5.5, 0.85, 0.80, 0.10),
    (12, 0, ['hangout', 'chill', 'game'], 4.0, 0.75, 0.65, 0.30),
    (21, 1, ['sleep', 'hangout'], 5.0, 0.80, 0.70, 0.20),
]


def make_names(rng, n):
    out = set()
    while len(out) < n:
        nm = rng.choice(ADJ) + rng.choice(ANIMAL)
        if rng.random() < 0.25:
            nm += str(rng.randint(2, 99))
        out.add(nm)
    return sorted(out)


# times below are this PC's local time; VRCX stores UTC, so shift by the local offset when writing
LOCAL_OFFSET = datetime.now().astimezone().utcoffset() or timedelta()


def iso(dt):
    return (dt - LOCAL_OFFSET).strftime('%Y-%m-%dT%H:%M:%S.000Z')


def picture(path, seed, label, world=False):
    """A small square picture, only if Pillow is installed: a face-like badge for people, a little landscape for worlds."""
    try:
        from PIL import Image, ImageDraw
    except ImportError:
        return False
    r = random.Random(seed)
    a = tuple(r.randint(40, 230) for _ in range(3))
    b = tuple(r.randint(40, 230) for _ in range(3))
    im = Image.new('RGB', (128, 128))
    d = ImageDraw.Draw(im)
    for y in range(128):
        t = y / 127
        d.line([(0, y), (127, y)], fill=tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3)))
    if world:  # sky gradient above, two hill layers and a sun
        sun = (r.randint(10, 118), r.randint(14, 50))
        d.ellipse([sun[0] - 12, sun[1] - 12, sun[0] + 12, sun[1] + 12], fill=tuple(min(255, c + 70) for c in b))
        for depth, shade in ((70, 0.55), (92, 0.3)):
            pts = [(0, 128)] + [(x, depth + int(14 * r.random()) - 7) for x in range(0, 129, 16)] + [(128, 128)]
            d.polygon(pts, fill=tuple(int(c * shade) for c in a))
    else:  # a big initial, like a placeholder profile picture
        try:
            from PIL import ImageFont
            font = ImageFont.load_default(size=72)
        except (ImportError, TypeError):
            font = None
        d.text((64, 66), label[:1].upper(), fill=(255, 255, 255), font=font, anchor='mm' if font else None)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path)
    return True


def build(out_dir, seed=7):
    rng = random.Random(seed)
    uid = lambda p: f'{p}_{uuid.UUID(int=rng.getrandbits(128), version=4)}'
    appdata = os.path.join(out_dir, 'appdata')
    vrcx = os.path.join(appdata, 'VRCX')
    steam = os.path.join(out_dir, 'steam')
    shutil.rmtree(out_dir, ignore_errors=True)
    os.makedirs(vrcx)
    os.makedirs(os.path.join(steam, 'logs'))
    os.makedirs(os.path.join(steam, 'userdata', '1', 'config'))

    me_hex = uuid.UUID(int=rng.getrandbits(128), version=4).hex
    me = f'usr_{me_hex[:8]}-{me_hex[8:12]}-{me_hex[12:16]}-{me_hex[16:20]}-{me_hex[20:]}'
    P = 'usr' + me_hex

    names = make_names(rng, 160)
    people = [{'id': uid('usr'), 'name': n} for n in names]
    rng.shuffle(people)  # so friend groups aren't alphabetical
    circles = [people[i * 12:(i + 1) * 12] for i in range(4)]  # 4 friend groups of 12
    strangers = people[48:]
    worlds = {n: {'id': uid('wrld'), 'kind': k, 'file': uid('file')} for n, k in WORLDS.items()}
    by_kind = {}
    for n, w in worlds.items():
        by_kind.setdefault(w['kind'], []).append(n)

    db = sqlite3.connect(os.path.join(vrcx, 'VRCX.sqlite3'))
    q = db.execute
    q('create table gamelog_location (id integer primary key, created_at text, location text, world_id text, world_name text, time integer, group_name text)')
    q('create table gamelog_join_leave (id integer primary key, created_at text, type text, display_name text, location text, user_id text, time integer)')
    q('create table gamelog_video_play (id integer primary key, created_at text, video_url text, video_name text, video_id text, location text, display_name text, user_id text)')
    q('create table gamelog_event (id integer primary key, created_at text, data text)')
    for t in ('cache_world', 'cache_avatar'):
        q(f'create table {t} (id text primary key, added_at text, author_id text, author_name text, created_at text, description text, image_url text, name text, release_status text, thumbnail_image_url text, updated_at text, version integer)')
    q(f'create table "{P}_avatar_history" (avatar_id text primary key, created_at text, time integer)')
    q(f'create table "{P}_friend_log_current" (user_id text primary key, display_name text, trust_level text, friend_number integer)')
    q(f'create table "{P}_friend_log_history" (id integer primary key, created_at text, type text, user_id text, display_name text, previous_display_name text, trust_level text, previous_trust_level text, friend_number integer)')
    q(f'create table "{P}_notifications" (id text primary key, created_at text, type text, sender_user_id text, sender_username text, receiver_user_id text, message text, world_id text, world_name text, image_url text, invite_message text, request_message text, response_message text, expired integer)')
    q(f'create table "{P}_feed_online_offline" (id integer primary key, created_at text, user_id text, display_name text, type text, location text, world_name text, time integer, group_name text)')
    q(f'create table "{P}_feed_status" (id integer primary key, created_at text, user_id text, display_name text, status text, status_description text, previous_status text, previous_status_description text)')
    q(f'create table "{P}_feed_gps" (id integer primary key, created_at text, user_id text, display_name text, location text, world_name text, previous_location text, time integer, group_name text)')
    q(f'create table "{P}_feed_avatar" (id integer primary key, created_at text, user_id text, display_name text, owner_id text, avatar_name text, current_avatar_image_url text, current_avatar_thumbnail_image_url text, previous_current_avatar_image_url text, previous_current_avatar_thumbnail_image_url text)')
    q(f'create table "{P}_mutual_graph_friends" (friend_id text primary key)')
    q(f'create table "{P}_mutual_graph_links" (friend_id text, mutual_id text)')

    start = datetime(2025, 3, 3)
    day, met, friends, steam_lines, total_min = start, {}, {}, [], 0.0
    pid = 4000
    for weeks, circ, kinds, hours, chance, night, public in PHASES:
        crowd = circles[circ]
        fav = [w for k in kinds for w in by_kind[k]]
        for _ in range(weeks * 7):
            if rng.random() > chance:
                day += timedelta(days=1)
                continue
            # session start: mostly late at night for "night" phases
            hour = rng.choice([22, 23, 0, 1, 2, 3]) if rng.random() < night else rng.choice([15, 16, 17, 18, 19, 20])
            t = day.replace(hour=hour, minute=rng.randint(0, 59)) + (timedelta(days=1) if hour < 12 else timedelta())
            length = max(0.4, rng.gauss(hours, hours * 0.35)) * 60
            s_start, end = t, t + timedelta(minutes=length)
            pid += rng.randint(3, 40)
            head = rng.choices([h for h, _ in HEADSETS], [w for _, w in HEADSETS])[0]
            steam_lines.append((s_start, f'AppID 438100 adding PID {pid} as a tracked process'))
            if head:
                steam_lines.append((s_start + timedelta(seconds=4), f'AppID 438100 start in VR mode with {head} 1'))
            while t < end:
                world = rng.choice(fav) if rng.random() < 0.8 else rng.choice(list(worlds))
                w = worlds[world]
                stay = (rng.uniform(150, 420) if w['kind'] == 'sleep' else rng.uniform(8, 110))
                stay = min(stay, (end - t).total_seconds() / 60 + 5)
                inst = rng.randint(10000, 99999)
                r = rng.random()
                if r < public:
                    loc = f'{w["id"]}:{inst}'
                elif r < public + 0.35:
                    loc = f'{w["id"]}:{inst}~hidden({me})~region(us)'
                elif r < public + 0.5:
                    loc = f'{w["id"]}:{inst}~friends({me})~region(us)'
                elif r < public + 0.6:
                    loc = f'{w["id"]}:{inst}~group(grp_{uuid.UUID(int=seed).hex[:8]})~groupAccessType(public)~region(us)'
                else:
                    loc = f'{w["id"]}:{inst}~private({me})~canRequestInvite~region(us)'
                q('insert into gamelog_location (created_at, location, world_id, world_name, time, group_name) values (?,?,?,?,?,?)',
                  (iso(t), loc, w['id'], world, int(stay * 60000), ''))
                q('insert into gamelog_join_leave (created_at, type, display_name, location, user_id, time) values (?,?,?,?,?,?)',
                  (iso(t), 'OnPlayerJoined', 'DemoFox', loc, me, 0))
                present = [p for p in crowd if rng.random() < 0.45]
                if r < public:  # public instances bring strangers
                    present += rng.sample(strangers, rng.randint(2, 14))
                else:
                    present += rng.sample(strangers, rng.randint(0, 2))
                for p in present:
                    off = rng.uniform(0, stay * 0.5)
                    dur = rng.uniform(5, stay - off + 1)
                    jt = t + timedelta(minutes=off)
                    q('insert into gamelog_join_leave (created_at, type, display_name, location, user_id, time) values (?,?,?,?,?,?)',
                      (iso(jt), 'OnPlayerJoined', p['name'], loc, p['id'], 0))
                    q('insert into gamelog_join_leave (created_at, type, display_name, location, user_id, time) values (?,?,?,?,?,?)',
                      (iso(jt + timedelta(minutes=dur)), 'OnPlayerLeft', p['name'], loc, p['id'], int(dur * 60000)))
                    met.setdefault(p['id'], (jt, p))
                if w['kind'] == 'cinema':
                    for k in range(rng.randint(1, 4)):
                        vid = ''.join(rng.choice('abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ0123456789_-') for _ in range(11))
                        url = rng.choice([f'https://www.youtube.com/watch?v={vid}', f'https://youtu.be/{vid}', f'https://vimeo.com/{rng.randint(10**7, 10**8)}'])
                        q('insert into gamelog_video_play (created_at, video_url, video_name, video_id, location, display_name, user_id) values (?,?,?,?,?,?,?)',
                          (iso(t + timedelta(minutes=k * 20)), url, '', '', loc, 'DemoFox', me))
                    if rng.random() < 0.3:
                        q('insert into gamelog_event (created_at, data) values (?,?)', (iso(t), 'VideoError: Loading failed.  File not found'))
                if rng.random() < 0.01:
                    q('insert into gamelog_event (created_at, data) values (?,?)', (iso(t), 'A vote kick has been initiated against someone, do you agree?'))
                t += timedelta(minutes=stay + rng.uniform(0.3, 2))
            code = rng.choices([-1, 0, -1073741819, 1073807364], [0.8, 0.08, 0.07, 0.05])[0]
            steam_lines.append((t, f'AppID 438100 no longer tracking PID {pid}, exit code {code}'))
            total_min += (t - s_start).total_seconds() / 60
            day += timedelta(days=1)
            # befriend circle members a little after meeting them
            for p in crowd:
                if p['id'] in met and p['id'] not in friends and rng.random() < 0.08:
                    friends[p['id']] = (t, p)
    now = day

    # friends list + history (a few unfriends and one name change)
    for n, (ft, p) in enumerate(sorted(friends.values(), key=lambda x: x[0])):
        q(f'insert into "{P}_friend_log_history" (created_at, type, user_id, display_name, previous_display_name, trust_level, previous_trust_level, friend_number) values (?,?,?,?,?,?,?,?)',
          (iso(ft), 'Friend', p['id'], p['name'], '', 'Trusted User', '', n + 1))
    gone = set(rng.sample(sorted(friends), 4))
    for fid in sorted(gone):
        ft, p = friends[fid]
        q(f'insert into "{P}_friend_log_history" (created_at, type, user_id, display_name, previous_display_name, trust_level, previous_trust_level, friend_number) values (?,?,?,?,?,?,?,?)',
          (iso(ft + timedelta(days=rng.randint(20, 90))), 'Unfriend', fid, p['name'], '', 'Trusted User', '', 0))
    for n, fid in enumerate(sorted(set(friends) - gone)):
        _, p = friends[fid]
        q(f'insert into "{P}_friend_log_current" values (?,?,?,?)', (fid, p['name'], rng.choice(['Trusted User'] * 8 + ['Known User', 'User']), n + 1))
    fl = [friends[f][1] for f in sorted(set(friends) - gone)]

    # friends' activity feeds, notifications, pictures and the mutual-friends graph
    cache = os.path.join(vrcx, 'ImageCache')
    for i, p in enumerate(fl):
        for k in range(rng.randint(20, 60)):
            on = start + timedelta(days=rng.uniform(0, (now - start).days), hours=rng.uniform(0, 24))
            dur = rng.uniform(0.5, 6) * 3600000
            q(f'insert into "{P}_feed_online_offline" (created_at, user_id, display_name, type, location, world_name, time, group_name) values (?,?,?,?,?,?,?,?)',
              (iso(on), p['id'], p['name'], 'Online', '', '', 0, ''))
            q(f'insert into "{P}_feed_online_offline" (created_at, user_id, display_name, type, location, world_name, time, group_name) values (?,?,?,?,?,?,?,?)',
              (iso(on + timedelta(milliseconds=dur)), p['id'], p['name'], 'Offline', '', '', int(dur), ''))
            q(f'insert into "{P}_feed_status" (created_at, user_id, display_name, status, status_description, previous_status, previous_status_description) values (?,?,?,?,?,?,?)',
              (iso(on), p['id'], p['name'], rng.choice(['active', 'active', 'ask me', 'ask me', 'join me', 'busy']), '', '', ''))
            wn = rng.choice(list(worlds))
            q(f'insert into "{P}_feed_gps" (created_at, user_id, display_name, location, world_name, previous_location, time, group_name) values (?,?,?,?,?,?,?,?)',
              (iso(on), p['id'], p['name'], worlds[wn]['id'] + ':1', wn, '', 0, ''))
        for k in range(rng.randint(2, 30)):
            q(f'insert into "{P}_notifications" (id, created_at, type, sender_user_id, sender_username, receiver_user_id, message, world_id, world_name, image_url, invite_message, request_message, response_message, expired) values (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
              (uid('not'), iso(start + timedelta(days=rng.uniform(0, (now - start).days))), rng.choice(['invite', 'invite', 'requestInvite', 'requestInvite', 'boop']),
               p['id'], p['name'], me, '', '', '', '', '', '', '', 0))
        f_id = uid('file')
        if picture(os.path.join(cache, f_id, '1.png'), i, p['name']):
            q(f'insert into "{P}_feed_avatar" (created_at, user_id, display_name, owner_id, avatar_name, current_avatar_image_url, current_avatar_thumbnail_image_url, previous_current_avatar_image_url, previous_current_avatar_thumbnail_image_url) values (?,?,?,?,?,?,?,?,?)',
              (iso(now), p['id'], p['name'], '', rng.choice(AVATARS[2:]), '', f'https://api.vrchat.cloud/api/1/image/{f_id}/1/256', '', ''))
        q(f'insert into "{P}_mutual_graph_friends" values (?)', (p['id'],))
    fset = {p['id'] for p in fl}
    for c in circles:
        ids = [p['id'] for p in c if p['id'] in fset]
        for a in ids:
            for b in ids:
                if a < b and rng.random() < 0.7:
                    q(f'insert into "{P}_mutual_graph_links" values (?,?)', (a, b))
    for _ in range(15):
        a, b = rng.sample(sorted(fset), 2)
        q(f'insert into "{P}_mutual_graph_links" values (?,?)', (a, b))
    for n, w in worlds.items():
        if picture(os.path.join(cache, w['file'], '1.png'), n, n, world=True):
            q('insert into cache_world (id, name, thumbnail_image_url, image_url) values (?,?,?,?)',
              (w['id'], n, f'https://api.vrchat.cloud/api/1/image/{w["file"]}/1/256', ''))

    # own avatars: created_at in avatar_history is the LAST time worn (that's how VRCX stores it)
    for i, a in enumerate(AVATARS):
        aid = uid('avtr')
        q('insert into cache_avatar (id, name, author_id) values (?,?,?)', (aid, a, me if i < 7 else uid('usr')))
        last = now - timedelta(days=int((i / len(AVATARS)) * (now - start).days * rng.uniform(0.5, 1)))
        q(f'insert into "{P}_avatar_history" values (?,?,?)', (aid, iso(last), int(total_min * 60000 * (0.5 ** (i + 1)))))
    # VRCX logs join/leave events as they happen, so ids run in time order; rewrite ours the same way
    cols = 'created_at, type, display_name, location, user_id, time'
    rows = list(db.execute(f'select {cols} from gamelog_join_leave order by created_at, type desc'))
    q('delete from gamelog_join_leave')
    db.executemany(f'insert into gamelog_join_leave ({cols}) values (?,?,?,?,?,?)', rows)
    db.commit()
    db.close()

    # Steam: playtime counter (a bit more than in-world time: menus, loading) and the process log
    open(os.path.join(steam, 'userdata', '1', 'config', 'localconfig.vdf'), 'w', encoding='utf-8').write(
        '"UserLocalConfigStore"\n{\n\t"Software"\n\t{\n\t\t"Valve"\n\t\t{\n\t\t\t"Steam"\n\t\t\t{\n\t\t\t\t"apps"\n\t\t\t\t{\n'
        f'\t\t\t\t\t"438100"\n\t\t\t\t\t{{\n\t\t\t\t\t\t"LastPlayed"\t\t"{int(now.timestamp())}"\n'
        f'\t\t\t\t\t\t"Playtime2wks"\t\t"{rng.randint(1500, 3000)}"\n\t\t\t\t\t\t"Playtime"\t\t"{int(total_min * 1.1)}"\n'
        '\t\t\t\t\t}\n\t\t\t\t}\n\t\t\t}\n\t\t}\n\t}\n}\n')
    with open(os.path.join(steam, 'logs', 'gameprocess_log.txt'), 'w', encoding='utf-8') as f:
        for t, msg in sorted(steam_lines):
            f.write(f'[{t:%Y-%m-%d %H:%M:%S}] {msg}\n')
    return appdata, steam


def render(appdata, steam, out_html):
    """Run the real pipeline on the fake files and write the report."""
    sys.path.insert(0, os.path.join(ROOT, 'src'))
    os.environ['APPDATA'] = appdata
    if '--offline' not in sys.argv:
        sys.argv.append('--offline')
    from vrcstatsviewer import collect as C
    from vrcstatsviewer.report import render_html
    C.steam_path = lambda: steam  # the demo never looks at this PC's real Steam folder
    C.vrchat_log_data = lambda: None  # ...or its real VRChat logs
    data = C.collect()
    open(out_html, 'w', encoding='utf-8').write(render_html(data))
    return data


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', default=os.path.join(ROOT, 'demo'), help='folder for the fake files (default: demo/)')
    ap.add_argument('--render', metavar='HTML', help='also build the demo report into this file')
    ap.add_argument('--offline', action='store_true', help=argparse.SUPPRESS)
    a = ap.parse_args()
    appdata, steam = build(a.out)
    print('fake data written to', a.out)
    if a.render:
        d = render(appdata, steam, a.render)
        print(f'demo report: {a.render} ({len(d["visits"])} visits, {len(d["review"].get("eras", []))} eras)')
