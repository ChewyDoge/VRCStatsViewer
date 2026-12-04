# Development notes

Technical details for running VRCStatsViewer from source, testing it and building releases.
For what the app does and how to use it, see the [README](../README.md).

## Run from source

Windows, Python 3.10+ (releases are built with 3.11).

```
git clone https://github.com/ChewyDoge/VRCStatsViewer
cd VRCStatsViewer
pip install -r requirements.txt
python run.py
```

| Option | Does |
| --- | --- |
| *(none)* | opens the desktop window (falls back to your browser if Edge WebView2 is missing) |
| `--cli` | command-line mode: saves a copy to `Documents\VRCStatsViewer`, then serves the report in your browser until you close the window |
| `--out FILE` | writes the report to `FILE` and exits |
| `--offline` | skips the YouTube title lookup |
| `--no-open`, `--no-pause` | don't open the browser / don't wait for Enter at the end |

The packaged exe accepts the same options.

## What it reads

| Source | Where | Used for |
| --- | --- | --- |
| VRCX database | `%APPDATA%\VRCX\VRCX.sqlite3` (a temporary copy is read; the original is never changed) | worlds, people, friends, avatars, videos, notifications |
| VRCX picture cache | `%APPDATA%\VRCX\ImageCache` | friend and world pictures |
| Steam | `localconfig.vdf`, `logs\gameprocess_log.txt` | total hours, every game launch, crashes, headset |
| VRChat logs | `%USERPROFILE%\AppData\LocalLow\VRChat\VRChat` | only when VRCX isn't installed (they keep about 2 days) |

The report is served by a small web server bound to `127.0.0.1`. It uses a random port, a per-launch secret token
and a Host-header check against DNS rebinding. The only network request is YouTube's public oEmbed endpoint for
video titles, cached in `%LOCALAPPDATA%\VRCStatsViewer\video_titles.json`.

## Tests, demo data and screenshots

Everything runs on an invented history, so no real players or worlds are needed or committed.

```
pip install -r requirements-dev.txt
python -m pytest                                   # pipeline, parsers and local-server tests
python tools/demo_data.py --render demo/demo.html  # fake VRCX database + Steam files -> full report
cd tests/js && npm ci && node report.test.js ../../demo/demo.html   # walks every review in jsdom
node tests/js/rain.test.js                         # name-rain physics: 12-2,000 plates land, settle, never overlap
node tests/js/range.test.js demo/demo.html        # date ranges: the whole span counts exactly what the report counts
python tools/screenshots.py                        # regenerates docs/screenshots (needs Chrome or Edge)
python tools/rain_check.py                         # name rain in a real WebView2 window: frame rate, overlaps, clean-up
```

GitHub Actions runs the same lint and tests on every push (`.github/workflows/ci.yml`).

## Building a release

```
python tools/build.py              # dist/VRCStatsViewer/ + VRCStatsViewer-<version>-windows.zip + .sha256
python tools/build.py --onefile    # a single exe instead of a folder
```

Pushing a tag such as `v1.0.0` builds the zip on GitHub Actions and attaches it to a **draft** release
(`.github/workflows/release.yml`). Check the draft, then publish it.

## Project layout

```
run.py                         entry point (source runs and the PyInstaller build)
src/vrcstatsviewer/
  steam.py, vrcx.py, vrchat_logs.py   read the sources
  eras.py, review.py, extras.py        eras/months/years, review facts, deep dive and behaviour types
  timeline.py                          compact day-by-day columns so the page can recount any date range
  collect.py                           runs every source into one data dict
  report.py                            joins web/ into the page and fills in the data
  server.py, app.py, cli.py            local server, desktop window, command line
  web/                                 template.html, report.js, name_rain.js, review_player.js, extras_render.js, overview.js, ranged.js (date ranges + picker)
tools/   demo_data.py, screenshots.py, rain_check.py, build.py
tests/   pytest suite, tests/js (jsdom page test, name-rain physics test, date-range test)
```

Never commit real reports or VRCX databases. `.gitignore` excludes them.
