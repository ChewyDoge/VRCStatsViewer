"""Shared helpers: logging (also feeds the app's loading screen) and small parsers."""
import re
import sys
from datetime import datetime, timezone


LOG_HOOKS = []  # the desktop app listens here to show progress on its loading screen


def log(msg):
    try:
        if sys.stdout:
            print(msg, flush=True)
    except Exception:
        pass
    for f in LOG_HOOKS:
        try:
            f(str(msg))
        except Exception:
            pass


def instance_type(loc):
    loc = loc or ''
    if '~groupAccessType(public)' in loc:
        return 'group public'
    if '~groupAccessType(plus)' in loc:
        return 'group+'
    if '~group' in loc:
        return 'group'
    if '~private' in loc:
        return 'invite+' if '~canRequestInvite' in loc else 'invite'
    if '~friends' in loc:
        return 'friends'
    if '~hidden' in loc:
        return 'friends+'
    return 'public'


def site_of(url):
    m = re.match(r'^[a-z]+://([^/:?]+)', (url or '').strip(), re.I)
    h = m.group(1).lower() if m else 'other'
    h = re.sub(r'^(www|m|music)\.', '', h)
    for key, name in [('youtu', 'youtube'), ('twitch', 'twitch'), ('vrcdn', 'vrcdn (streams)'), ('soundcloud', 'soundcloud')]:
        if key in h:
            return name
    return h


def utc_to_local(s):
    return datetime.strptime(s[:19], '%Y-%m-%dT%H:%M:%S').replace(tzinfo=timezone.utc).astimezone().replace(tzinfo=None)


def _parse_utc(s):
    return datetime.strptime(s[:19], '%Y-%m-%dT%H:%M:%S').replace(tzinfo=timezone.utc)
