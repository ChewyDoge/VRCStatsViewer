"""End-to-end and unit tests. Everything runs on the invented demo history (tools/demo_data.py), never on real data."""
import http.client
import json
import os
import sys
import urllib.parse

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'src'))
sys.path.insert(0, os.path.join(ROOT, 'tools'))

import demo_data  # noqa: E402
from vrcstatsviewer import eras, report, server, steam, util  # noqa: E402


def data_of(html):
    a = html.index('const DATA = ') + len('const DATA = ')
    return json.loads(html[a:html.index('\n', a)].strip().rstrip(';'))


@pytest.fixture(scope='session')
def demo(tmp_path_factory):
    out = tmp_path_factory.mktemp('demo')
    appdata, steam_dir = demo_data.build(str(out / 'files'))
    html_path = out / 'demo.html'
    data = demo_data.render(appdata, steam_dir, str(html_path))
    return data, html_path.read_text(encoding='utf-8')


# ---------------------------------------------------------------- whole pipeline

def test_reads_every_source(demo):
    data, _ = demo
    assert data['source'] == 'VRCX'
    assert data['name'] == 'DemoFox'
    assert len(data['visits']) > 1000
    assert data['steam']['minTotal'] > 0
    assert len(data['sessions']) > 100
    assert {s['exit'] for s in data['sessions']} >= {'clean', 'crash'}
    assert data['friends'] > 10


def test_review_has_years_months_and_eras(demo):
    R = demo[0]['review']
    assert [y['year'] for y in R['years']] == ['2025', '2026']
    assert len(R['months']) >= 20
    assert 5 <= len(R['eras']) <= 2 * eras.ERAS_PER_YEAR
    for e in R['eras'][1:]:
        assert e.get('why'), 'every era after the first says why it started'
    per_year = {}
    for e in R['eras']:
        per_year[e['start'][:4]] = per_year.get(e['start'][:4], 0) + 1
    assert max(per_year.values()) <= eras.ERAS_PER_YEAR


def test_deep_dive_and_social(demo):
    data = demo[0]
    for key in ('worlds_table', 'runs', 'videos', 'milestones', 'notif_types'):
        assert data['extras'].get(key), key
    for key in ('companions', 'network', 'invites', 'peopleHours'):
        assert data['social'].get(key), key


def test_day_by_day_data_for_date_ranges(demo):
    """The compact columns the page uses to count any date range add up to the report's own totals."""
    data = demo[0]
    T, S = data['social']['timeline'], data['social']
    pd = T['pd']
    assert len(pd['u']) == len(pd['d']) == len(pd['m']) > 1000
    # decode: one entry per person per day; everyone's days add up to the days they were seen
    days, u, d = {}, 0, 0
    for i, du in enumerate(pd['u']):
        u += du
        d = pd['d'][i] if i == 0 or du else d + pd['d'][i]
        days.setdefault(u, []).append(d)
    assert all(ds == sorted(set(ds)) for ds in days.values()), 'days are unique and in order per person'
    for p in S['people']:
        if p.get('uix', -1) >= 0:
            assert len(days.get(p['uix'], [])) == p['days_together'], p['name']
    assert sum(r[1 + i] for r in T['hang'] for i in range(7)) == sum(h['encounters'] for h in S['hangouts'])
    v = data['extras']['videos']
    assert len(v['plays']['d']) == v['total'] and sum(1 for x in v['plays']['k'] if x < len(v['keys'])) <= v['total']
    assert len(T['notif']['d']) == sum(t['count'] for t in data['extras']['notif_types'])
    assert sum(sum(r[1:]) for r in T['status']['rows']) == sum(s['changes'] for s in data['extras']['friend_statuses'])
    from vrcstatsviewer import timeline
    assert timeline.day(T['base']) == 0 and timeline.day('2017-01-31') == 30


def test_report_page(demo):
    data, html = demo
    assert '<title>VRCStatsViewer</title>' in html
    assert '/*__' not in html, 'every template placeholder is filled'
    assert html.count('window.VRReview = {') == 1 and 'window.VROverview = {' in html
    assert data_of(html)['name'] == 'DemoFox'
    assert 'const LIVE = null;' in html  # a saved/exported page has no link back to the local server


def test_demo_is_deterministic(tmp_path):
    a = demo_data.build(str(tmp_path / 'a'))
    b = demo_data.build(str(tmp_path / 'b'))
    da = demo_data.render(*a, str(tmp_path / 'a.html'))
    db = demo_data.render(*b, str(tmp_path / 'b.html'))
    da['generated'] = db['generated'] = ''
    assert json.dumps(da, sort_keys=True) == json.dumps(db, sort_keys=True)


# ---------------------------------------------------------------- local server

def get(url, path=None, host=None):
    u = urllib.parse.urlsplit(url)
    c = http.client.HTTPConnection(u.hostname, u.port, timeout=10)
    c.putrequest('GET', path or (u.path + '?' + u.query), skip_host=True)
    c.putheader('Host', host or u.netloc)
    c.endheaders()
    r = c.getresponse()
    body = r.read()
    return r.status, dict(r.getheaders()), body


def test_server_only_answers_with_token_and_local_host(demo):
    url = server.start_server(demo[0])
    token = urllib.parse.parse_qs(urllib.parse.urlsplit(url).query)['t'][0]
    status, headers, body = get(url)
    assert status == 200 and b'DemoFox' in body
    assert get(url, path='/?t=wrong')[0] == 404
    assert get(url, path='/')[0] == 404
    assert get(url, host='evil.example')[0] == 404, 'DNS-rebinding guard'
    status, headers, body = get(url, path='/export?t=' + token)
    assert status == 200 and 'attachment' in headers['Content-Disposition'] and 'VRCStatsViewer' in headers['Content-Disposition']
    assert b'const LIVE = null;' in body and token.encode() not in body, 'the export carries no server token'


# ---------------------------------------------------------------- parsers

@pytest.mark.parametrize('loc,kind', [
    ('wrld_x:1', 'public'),
    ('wrld_x:1~hidden(usr_a)~region(us)', 'friends+'),
    ('wrld_x:1~friends(usr_a)', 'friends'),
    ('wrld_x:1~private(usr_a)~canRequestInvite', 'invite+'),
    ('wrld_x:1~private(usr_a)', 'invite'),
    ('wrld_x:1~group(grp_a)~groupAccessType(public)', 'group public'),
    ('wrld_x:1~group(grp_a)~groupAccessType(plus)', 'group+'),
    ('wrld_x:1~group(grp_a)~groupAccessType(members)', 'group'),
])
def test_instance_type(loc, kind):
    assert util.instance_type(loc) == kind


def test_steam_runs_and_exit_codes(tmp_path):
    (tmp_path / 'logs').mkdir()
    (tmp_path / 'logs' / 'gameprocess_log.txt').write_text('\n'.join([
        '[2026-01-01 22:00:00] AppID 438100 adding PID 10 as a tracked process',
        "[2026-01-01 22:00:05] AppID 438100 start in VR mode with 'Valve' 'Index' 1",
        '[2026-01-01 23:00:00] AppID 438100 adding PID 11 as a tracked process \"C:\\launch.exe\"',  # helper process: ignored
        '[2026-01-02 01:00:00] AppID 438100 no longer tracking PID 10, exit code -1073741819',
        '[2026-01-03 20:00:00] AppID 438100 adding PID 20 as a tracked process',
        '[2026-01-03 21:30:00] AppID 438100 no longer tracking PID 20, exit code -1',
        '[2026-01-04 20:00:00] AppID 438100 adding PID 30 as a tracked process',
        '[2026-01-04 20:45:00] AppID 438100 no longer tracking PID 30, exit code 1073807364',
    ]) + '\n')
    runs = steam.steam_sessions(str(tmp_path))
    assert [(r['minutes'], r['exit'], r['headset']) for r in runs] == [
        (180.0, 'crash', 'Valve Index'), (90.0, 'clean', 'Desktop'), (45.0, 'killed', 'Desktop')]


def test_steam_playtime(tmp_path):
    cfg = tmp_path / 'userdata' / '5' / 'config'
    cfg.mkdir(parents=True)
    (cfg / 'localconfig.vdf').write_text('"x"{"apps"{"438100"{"LastPlayed" "1700000000" "Playtime2wks" "120" "Playtime" "6000"}}}')
    assert steam.steam_playtime(str(tmp_path)) == {'minTotal': 6000, 'min2wk': 120, 'lastPlayed': 1700000000}


def test_render_escapes_script_breakouts():
    html = report.render_html({'generated': 'x', 'evil': '</script><script>alert(1)</script>'})
    assert '</script><script>alert(1)' not in html
