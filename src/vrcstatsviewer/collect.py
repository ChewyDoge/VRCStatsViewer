"""Reads every source into the one data dict the report is drawn from."""
import sys
import traceback
from datetime import datetime

from . import extras as vx
from .util import log
from .steam import steam_path, steam_playtime, steam_sessions
from .vrcx import vrcx_data
from .vrchat_logs import vrchat_log_data
from .review import review_facts


def collect():
    """Read Steam + VRCX (or VRChat's logs) into one data dict. Returns None when nothing was found."""
    data = {'generated': datetime.now().strftime('%Y-%m-%d %H:%M'), 'steam': None, 'sessions': []}
    sp = steam_path()
    if sp:
        log(f'Steam found: {sp}')
        try:
            data['steam'] = steam_playtime(sp)
        except Exception:
            traceback.print_exc()
        try:
            data['sessions'] = steam_sessions(sp)
        except Exception:
            traceback.print_exc()
        log(f'  playtime counter: {"found" if data["steam"] else "not found"}; game runs in process log: {len(data["sessions"])}')
    else:
        log('Steam not found; skipping Steam playtime.')

    game = None
    log('Reading your world history (VRCX)...')
    try:
        game = vrcx_data()
        if game:
            log(f'VRCX database found: {len(game["visits"])} world visits.')
    except Exception:
        traceback.print_exc()
        log('Could not read the VRCX database (is it locked? try closing VRCX).')
    if not game or not game['visits']:
        log('Using VRChat\'s own logs instead (these only keep the last few days).')
        try:
            game = vrchat_log_data()
        except Exception:
            traceback.print_exc()
    if not game:
        game = {'source': 'none', 'visits': [], 'people': [], 'peopleTotal': 0, 'friends': None, 'avatars': [], 'video': [], 'name': None}
    data.update(game)
    log('Working out your eras, years and reviews...')
    try:
        data['review'] = review_facts(data)
    except Exception:
        traceback.print_exc()
    social = data.get('social') or {}
    log('Building the deep dive...')
    try:
        data['extras'] = vx.build_extras(data, social.get('_extras') or {})
        vx.fill_video_titles(data['extras'], offline='--offline' in sys.argv, log=log)
        if data.get('review') and data['extras'].get('videos'):
            data['review']['top_videos'] = [{'title': v['title'] or ('A YouTube video that is no longer available' if v.get('unavailable') else v['key']), 'plays': v['plays'], 'channel': v.get('channel', '')} for v in data['extras']['videos']['top'][:5]]
    except Exception:
        traceback.print_exc()
    social.pop('_extras', None)
    if not data['visits'] and not data['steam']:
        return None
    return data
