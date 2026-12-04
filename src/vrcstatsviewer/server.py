"""Serves the report on this PC only (127.0.0.1, random port, secret token, Host check)."""
import sys
import webbrowser

from .util import log
from .report import render_html


def start_server(data, app=False):
    """Serve the report on this PC only (127.0.0.1) in a background thread. /export hands back the same report as a standalone file. Returns its URL."""
    import http.server, secrets, threading
    token = secrets.token_urlsafe(24)
    state = {'data': data, 'lock': threading.Lock()}

    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def _host_ok(self):
            # refuse requests that arrive under another host name (DNS rebinding) or without the session token
            host = (self.headers.get('Host') or '').lower()
            return host in (f'127.0.0.1:{port}', f'localhost:{port}')

        def _send(self, code, body, ctype):
            b = body.encode('utf-8')
            self.send_response(code)
            self.send_header('Content-Type', ctype)
            self.send_header('Content-Length', str(len(b)))
            self.send_header('Cache-Control', 'no-store')
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.end_headers()
            self.wfile.write(b)

        def do_GET(self):
            path = self.path.split('?')[0]
            if not self._host_ok() or path not in ('/', '/export') or f't={token}' not in self.path:
                return self._send(404, 'Not found', 'text/plain')
            if path == '/export':
                # a standalone copy: no server link inside, opens from any folder
                name = f'VRCStatsViewer {state["data"]["generated"][:10]}.html'
                b = render_html(state['data']).encode('utf-8')
                self.send_response(200)
                self.send_header('Content-Type', 'text/html; charset=utf-8')
                self.send_header('Content-Disposition', f'attachment; filename="{name}"')
                self.send_header('Content-Length', str(len(b)))
                self.send_header('X-Content-Type-Options', 'nosniff')
                self.end_headers()
                self.wfile.write(b)
                return
            self._send(200, render_html(state['data'], {'token': token, 'app': app}), 'text/html; charset=utf-8')

    httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{port}/?t={token}'


def serve(data):
    """Command-line mode: keep the live report running until this window is closed."""
    import time
    url = start_server(data)
    log('\nLive report running on this PC only (nothing is reachable from outside it).')
    log('Keep this window open while you look at it (the Export button needs it). Close it when you are done.')
    if '--no-open' not in sys.argv:
        webbrowser.open(url)
    else:
        log(url)
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        pass
