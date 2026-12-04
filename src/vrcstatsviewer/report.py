"""Turns the data dict into the report page."""
import json
import os
import sys
from datetime import datetime


WEB_MODULES = ('name_rain.js', 'review_player.js', 'extras_render.js', 'overview.js', 'ranged.js')  # shared with the claude.ai dashboard copy


def render_html(data, live=None):
    """The page: template.html with the JS files from web/ put in, then the data. Works the same from source and in the exe."""
    web = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'web')
    read = lambda f: open(os.path.join(web, f), encoding='utf-8').read().rstrip()
    tpl = read('template.html') + '\n'
    tpl = tpl.replace('/*__MODULES__*/', '\n'.join(read(f) for f in WEB_MODULES)).replace('/*__REPORT__*/', read('report.js'))
    esc = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    return tpl.replace('/*__DATA__*/null', esc(data)).replace('/*__LIVE__*/null', esc(live))


def report_dir():
    d = os.path.join(os.path.expanduser('~'), 'Documents', 'VRCStatsViewer')
    os.makedirs(d, exist_ok=True)
    return d


def save_report(html):
    if '--out' in sys.argv:
        out = os.path.abspath(sys.argv[sys.argv.index('--out') + 1])
    else:
        out = os.path.join(report_dir(), f'vrcstats_{datetime.now():%Y-%m-%d}.html')
    open(out, 'w', encoding='utf-8').write(html)
    return out
