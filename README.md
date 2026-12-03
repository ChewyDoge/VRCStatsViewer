# VRCStatsViewer

Your VRChat history as a personal stats page with animated reviews, built from files that are **already on your PC**.
Nothing is uploaded anywhere.

![Overview and eras](docs/screenshots/overview.png)

*Screenshots use the invented demo history from `tools/demo_data.py`. No real players or worlds are shown.*

## What you get

- **Overview**: hours per week, a play-time heatmap, favourite worlds, instance types, headsets, crashes, videos, avatars.
- **Eras**: your history split into chapters wherever who you played with, where you went or how much you played changed the most. Each era says *why* it started (for example "you played 14 h a week before and 36 h after").
- **People**: who you spend the most time with, friend circles, who is getting closer or drifting, invites, the friend explorer.
- **Deep dive**: 20 behaviour types (Night Owl, Explorer, Cinema Buff…), a radar of your type, world lifelines, every game launch, and more.
- **Animated reviews**: lifetime, per year and per month, like a year-in-review story. In the lifetime review you can explore every era or skip ahead.
- **Export**: save the whole report as one HTML file.
- Every section folds away. Reopening it plays its animation again. Animations can be switched off.

| Review | Deep dive |
| --- | --- |
| ![Top worlds in the lifetime review](docs/screenshots/review_worlds.png) | ![Behaviour types](docs/screenshots/deep_dive.png) |
| ![An era slide](docs/screenshots/review_era.png) | |

## Download and run

1. Download `VRCStatsViewer-<version>-windows.zip` from [Releases](../../releases) and unzip it anywhere.
2. Double-click `VRCStatsViewer.exe`.

Windows may warn that the app comes from an unknown publisher, because it isn't code-signed. Choose **More info → Run anyway**,
or [build it yourself](#run-from-source). You can check a download against the `.sha256` file published next to it.

For the full history you need [VRCX](https://vrcx.app) (the free VRChat companion app) installed and running while you play.
VRCStatsViewer reads what VRCX has logged so far. It doesn't need to run while you play.

## Privacy: what it reads and what goes online

| Source | Where | Used for |
| --- | --- | --- |
| VRCX database | `%APPDATA%\VRCX\VRCX.sqlite3` (copied, never changed) | worlds, people, friends, avatars, videos, notifications |
| VRCX picture cache | `%APPDATA%\VRCX\ImageCache` | friend and world pictures |
| Steam | `localconfig.vdf` and `logs\gameprocess_log.txt` | total hours, every game launch, crashes, headset |
| VRChat logs | `%USERPROFILE%\AppData\LocalLow\VRChat\VRChat` | only when VRCX isn't installed (they keep about 2 days) |

- The report is shown by a small web server that only answers this PC (`127.0.0.1`). Each launch gets a random port, a secret token and a Host-header check.
- **The only online lookup** is the titles of YouTube videos you watched (YouTube's public oEmbed endpoint). Titles are cached in `%LOCALAPPDATA%\VRCStatsViewer`. Start with `--offline` to skip it.
- An exported HTML file contains the names of the people and worlds in your history. Keep that in mind before you share one.

## Run from source

Requires Windows and Python 3.10+ (3.11 is what releases are built with).

```
git clone https://github.com/ChewyDoge/VRCStatsViewer
cd VRCStatsViewer
pip install -r requirements.txt
python run.py
```

Command-line options:

| Option | Does |
| --- | --- |
| *(none)* | opens the desktop window (falls back to your browser if Edge WebView2 is missing) |
| `--cli` | command-line mode: saves a copy to `Documents\VRCStatsViewer`, then serves the report in your browser until you close the window |
| `--out FILE` | writes the report to `FILE` and exits (implies `--cli`) |
| `--offline` | skips the YouTube title lookup |
| `--no-open`, `--no-pause` | don't open the browser / don't wait for Enter at the end |

## Development

```
pip install -r requirements-dev.txt
python -m pytest                                   # pipeline, parsers and server tests on demo data
python tools/demo_data.py --render demo/demo.html  # a full report from the invented demo history
cd tests/js && npm ci && node report.test.js ../../demo/demo.html   # walks every review in jsdom
python tools/screenshots.py                        # regenerates docs/screenshots from the demo report
python tools/build.py                              # dist/VRCStatsViewer/ + release zip (+ .sha256)
```

Pushing a tag like `v1.0.0` builds the app on GitHub Actions and attaches the zip to a draft release.

```
src/vrcstatsviewer/
  steam.py, vrcx.py, vrchat_logs.py   read the sources
  eras.py, review.py, extras.py        eras + months + years, review facts, deep dive and behaviour types
  collect.py                           runs every source into one data dict
  report.py, server.py, app.py, cli.py page rendering, local server, desktop window, entry point
  web/                                 template.html + report.js + the shared review / chart modules
tools/   demo_data.py, screenshots.py, build.py
tests/   pytest suite + tests/js (jsdom)
```

Never commit real reports or VRCX databases. `.gitignore` excludes them, and all tests use demo data.

## Disclaimer

VRCStatsViewer is a fan-made tool. It is not made by, endorsed by or affiliated with VRChat Inc. or VRCX.
"VRChat" is a trademark of VRChat Inc.

## License

[MIT](LICENSE)
