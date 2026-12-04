"""VRCStatsViewer desktop window: an animated loading screen while the data is read, then the live report in the same window.

Uses the Edge WebView2 engine that ships with Windows 10/11 (through pywebview). If that isn't available it falls back to
opening the report in the default browser.
"""
import json
import os
import sys
import threading
import time
import traceback
import webbrowser

from . import VERSION
from .collect import collect
from .report import render_html
from .server import start_server
from .util import LOG_HOOKS

SPLASH = r"""<!doctype html><html><head><meta charset="utf-8"><title>VRCStatsViewer</title><style>
*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;background:#0b0a14;color:#fff;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;user-select:none}
.bg{position:fixed;inset:-20%;background:linear-gradient(135deg,#7b2ff7,#f107a3);opacity:.9;filter:saturate(1.1);animation:hue 14s linear infinite}
@keyframes hue{to{filter:hue-rotate(360deg) saturate(1.1)}}
.bg::after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 50% 110%,rgba(11,10,20,.85),rgba(11,10,20,.35) 60%,rgba(11,10,20,.6))}
.orb{position:fixed;border-radius:50%;filter:blur(70px);opacity:.5;animation:drift 16s ease-in-out infinite alternate}
@keyframes drift{to{transform:translate(9vw,-7vh) scale(1.3)}}
main{position:relative;z-index:2;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center}
.logo{display:flex;align-items:flex-end;gap:7px;height:76px;margin-bottom:22px}
.logo i{width:16px;border-radius:6px 6px 3px 3px;background:#fff;box-shadow:0 0 24px rgba(255,255,255,.5);animation:bar 1.3s ease-in-out infinite}
.logo i:nth-child(1){height:40%;animation-delay:0s}.logo i:nth-child(2){height:75%;animation-delay:.15s}.logo i:nth-child(3){height:55%;animation-delay:.3s}.logo i:nth-child(4){height:100%;animation-delay:.45s}.logo i:nth-child(5){height:65%;animation-delay:.6s}
@keyframes bar{50%{transform:scaleY(.45);opacity:.7}}
.logo i{transform-origin:bottom}
h1{font-size:clamp(34px,6vw,58px);font-weight:850;letter-spacing:-.03em;margin:0}
.sub{opacity:.8;margin:8px 0 30px;font-size:16px}
ol{list-style:none;padding:0;margin:0;width:min(420px,90vw);text-align:left}
li{display:flex;align-items:center;gap:12px;padding:9px 14px;margin:6px 0;border-radius:12px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);opacity:.45;transform:translateX(-8px);transition:all .45s cubic-bezier(.2,.8,.2,1);font-size:15px}
li.on{opacity:1;transform:none;background:rgba(255,255,255,.16)}
li.done{opacity:.85;transform:none}
li b{width:22px;height:22px;flex:none;border-radius:50%;border:2px solid rgba(255,255,255,.5);display:grid;place-items:center;font-size:12px}
li.on b{border-color:#fff;border-top-color:transparent;animation:spin .8s linear infinite}
li.done b{background:#fff;color:#7b2ff7;border-color:#fff;animation:pop .4s cubic-bezier(.3,1.8,.5,1)}
@keyframes spin{to{transform:rotate(360deg)}}@keyframes pop{from{transform:scale(.3)}}
.msg{margin-top:18px;font-size:13px;opacity:.7;min-height:1.4em;max-width:560px}
.priv{position:fixed;bottom:16px;left:0;right:0;text-align:center;font-size:12px;opacity:.6;z-index:2}
.card{background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);border-radius:18px;padding:22px 26px;max-width:560px;line-height:1.5;text-align:left}
.card h2{margin:0 0 8px}
button{font:inherit;font-weight:700;color:#111;background:#fff;border:0;border-radius:999px;padding:10px 20px;margin-top:14px;cursor:pointer}
</style></head><body>
<div class="bg"></div><div class="orb" style="width:50vmax;height:50vmax;left:-12%;top:-15%;background:#f107a3"></div><div class="orb" style="width:42vmax;height:42vmax;right:-10%;bottom:-12%;background:#0061ff;animation-duration:21s"></div>
<main id="main">
  <div class="logo" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
  <h1>VRCStatsViewer</h1>
  <p class="sub">Putting your VRChat story together…</p>
  <ol id="steps">
    <li data-k="steam"><b></b>Steam playtime</li>
    <li data-k="world"><b></b>Your world history and people</li>
    <li data-k="eras"><b></b>Eras, years and reviews</li>
    <li data-k="deep"><b></b>The deep dive</li>
    <li data-k="draw"><b></b>Drawing your charts</li>
  </ol>
  <p class="msg" id="msg" role="status"></p>
</main>
<p class="priv">Everything is read from this PC and stays on it.</p>
<script>
const order = ['steam', 'world', 'eras', 'deep', 'draw'];
function step(k) {
  const i = order.indexOf(k); if (i < 0) return;
  document.querySelectorAll('#steps li').forEach((li, j) => { li.classList.toggle('done', j < i); li.classList.toggle('on', j === i); li.querySelector('b').textContent = j < i ? '✓' : ''; });
}
window.vrStatus = (m) => {
  const t = String(m || '').trim(); if (!t) return;
  if (/^Steam|playtime/i.test(t)) step('steam');
  else if (/world history|VRCX|VRChat's own logs/i.test(t)) step('world');
  else if (/eras, years/i.test(t)) step('eras');
  else if (/deep dive|YouTube/i.test(t)) step('deep');
  else if (/Drawing/i.test(t)) step('draw');
  if (!/^\s*Traceback|File "/.test(t)) document.getElementById('msg').textContent = t.length > 140 ? t.slice(0, 137) + '…' : t;
};
function card(title, body, button) {
  const m = document.getElementById('main'); m.replaceChildren();
  const c = document.createElement('div'); c.className = 'card';
  const h = document.createElement('h2'); h.textContent = title; c.append(h);
  body.forEach((p) => { const e = document.createElement('p'); e.textContent = p; c.append(e); });
  if (button) { const b = document.createElement('button'); b.textContent = button[0]; b.onclick = button[1]; c.append(b); }
  m.append(c);
}
window.vrEmpty = () => card('No VRChat data found on this PC', [
  'VRCStatsViewer reads VRChat’s history from VRCX (the free VRChat companion app) and from Steam.',
  'Install VRCX from vrcx.app, leave it running while you play for a while, then open VRCStatsViewer again. Without VRCX it can only see the last few days from VRChat’s own logs.'],
  ['Try again', () => window.pywebview && pywebview.api.retry()]);
window.vrError = (log) => card('Something went wrong', [
  'Sorry, VRCStatsViewer hit a problem while reading your data. Closing VRCX and trying again often helps.',
  'Details were saved to: ' + log], ['Try again', () => window.pywebview && pywebview.api.retry()]);
step('steam');
</script></body></html>"""


def _log_path():
    d = os.path.join(os.environ.get('LOCALAPPDATA') or os.path.expanduser('~'), 'VRCStatsViewer')
    os.makedirs(d, exist_ok=True)
    return os.path.join(d, 'last_run.log')


class Api:
    """Functions the page may call. Kept small on purpose."""

    def __init__(self, retry):
        self._retry = retry
        self._data = None  # set once the report is ready
        self._window = None
        self._shots = None  # folder for the review pictures being saved

    def open_external(self, url):
        if isinstance(url, str) and url.startswith('https://'):
            webbrowser.open(url)
            return True
        return False

    def export_html(self):
        """Ask where to save, then write the report as one standalone HTML file. Returns the path, or None if cancelled."""
        import webview
        if not self._data or not self._window:
            return None
        name = f'VRCStatsViewer {self._data["generated"][:10]}.html'
        start = os.path.join(os.path.expanduser('~'), 'Documents')
        kind = getattr(getattr(webview, 'FileDialog', None), 'SAVE', None) or webview.SAVE_DIALOG
        got = self._window.create_file_dialog(kind, directory=start if os.path.isdir(start) else '', save_filename=name,
                                             file_types=('Web page (*.html)',))
        if not got:
            return None
        path = got if isinstance(got, str) else got[0]
        if not path.lower().endswith(('.html', '.htm')):
            path += '.html'
        with open(path, 'w', encoding='utf-8') as f:
            f.write(render_html(self._data))
        return path

    # ---- saving review slides as pictures: begin -> one capture per slide -> done
    def slides_begin(self, title):
        """Make a new folder for this batch of review pictures. Returns its path."""
        from .capture import safe_name
        from .report import report_dir
        d = os.path.join(report_dir(), f'{safe_name(title) or "Review"} {time.strftime("%Y-%m-%d %H%M%S")}')
        os.makedirs(d, exist_ok=True)
        self._shots = d
        return d

    def slide_capture(self, n, label):
        """Save the window as it looks now as picture number `n`. Returns True when saved."""
        from .capture import find_window, grab, safe_name
        d = getattr(self, '_shots', None)
        if not d:
            return False
        hwnd = find_window()
        img = grab(hwnd) if hwnd else None
        if img is None:
            return False
        img.save(os.path.join(d, f'{int(n):02d} {safe_name(label) or "slide"}.png'))
        return True

    def slides_done(self):
        """Finish the batch and show the folder. Returns its path, or None if nothing was saved."""
        d, self._shots = getattr(self, '_shots', None), None
        if not d or not os.path.isdir(d):
            return None
        if not os.listdir(d):
            os.rmdir(d)
            return None
        try:
            os.startfile(d)
        except Exception:
            pass
        return d

    def retry(self):
        threading.Thread(target=self._retry, daemon=True).start()


def run():
    # with no console window there is nowhere to print: keep a log file instead
    log_file = _log_path()
    try:
        f = open(log_file, 'w', encoding='utf-8', buffering=1)
        if sys.stdout is None or getattr(sys, 'frozen', False):
            sys.stdout = f
        if sys.stderr is None or getattr(sys, 'frozen', False):
            sys.stderr = f
    except Exception:
        pass
    print(f'VRCStatsViewer {VERSION}  {time.strftime("%Y-%m-%d %H:%M")}')
    try:
        import webview
    except Exception:
        traceback.print_exc()
        return _browser_fallback()

    win = None

    def push(msg):
        try:
            win.evaluate_js('window.vrStatus && vrStatus(%s)' % json.dumps(msg))
        except Exception:
            pass

    def work():
        time.sleep(0.4)  # let the loading screen paint
        try:
            data = collect()
        except Exception:
            traceback.print_exc()
            win.evaluate_js('vrError(%s)' % json.dumps(log_file))
            return
        if not data:
            win.evaluate_js('vrEmpty()')
            return
        push('Drawing your charts...')
        api._data = data
        try:
            url = start_server(data, app=True)
        except Exception:
            traceback.print_exc()
            win.evaluate_js('vrError(%s)' % json.dumps(log_file))
            return
        win.load_url(url)

    def retry():
        win.load_html(SPLASH)
        work()

    LOG_HOOKS.append(push)
    api = Api(retry)
    # opens maximized (fills the screen, keeps the title bar); 1320x880 is the size it restores to
    win = webview.create_window('VRCStatsViewer', html=SPLASH, width=1320, height=880, min_size=(900, 620), maximized=True,
                                background_color='#0b0a14', js_api=api, text_select=True)
    api._window = win
    storage = os.path.join(os.path.dirname(log_file), 'webview')
    try:
        webview.start(work, gui='edgechromium', private_mode=False, storage_path=storage)
    except Exception:
        traceback.print_exc()
        LOG_HOOKS.remove(push)
        _browser_fallback()


def _box(text, flags=0x40):
    try:
        import ctypes
        return ctypes.windll.user32.MessageBoxW(0, text, 'VRCStatsViewer', flags)
    except Exception:
        return 0


def _browser_fallback():
    """No WebView2: read the data, open the live report in the default browser, keep serving until the user clicks OK."""
    try:
        data = collect()
    except Exception:
        traceback.print_exc()
        data = None
    if not data:
        _box('No VRChat data found on this PC.\n\nVRCStatsViewer reads VRChat’s history from VRCX (vrcx.app) and Steam. '
             'Install VRCX, play for a while with it running, then try again.')
        return
    webbrowser.open(start_server(data, app=False))
    _box('Your VRChat stats are open in your web browser.\n\nLeave this box open while you look at them (the Export button needs it). Click OK when you are done.')
