"""Command-line mode (--cli) and the entry point that picks app or command line."""
import sys
import traceback
import webbrowser

from . import VERSION
from .util import log
from .collect import collect
from .report import render_html, save_report
from .server import serve


def main():
    log(f'VRCStatsViewer {VERSION}\nReading files on this PC only. Nothing is uploaded.\n')
    data = collect()
    if not data:
        log('\nNo VRChat data found on this PC.')
        input('Press Enter to close.')
        return
    out = save_report(render_html(data))
    log(f'\nReport saved to:\n  {out}')
    if '--out' not in sys.argv and '--no-serve' not in sys.argv:
        serve(data)
        return
    if '--no-open' not in sys.argv:
        log('Opening it in your browser...')
        webbrowser.open('file:///' + out.replace('\\', '/'))
    if '--no-pause' not in sys.argv:
        input('\nDone. Press Enter to close this window.')


CLI_FLAGS = ('--cli', '--out', '--no-serve', '--no-open', '--no-pause')


def entry():
    """Double-clicked (no flags): the desktop window. With --cli/--out/...: command-line mode."""
    if not any(f in sys.argv for f in CLI_FLAGS):
        from . import app
        app.run()
        return
    try:
        main()
    except Exception:
        traceback.print_exc()
        input('\nSomething went wrong (details above). Press Enter to close.')
