"""Build the Windows app and the release zip.

    pip install -r requirements-dev.txt
    python tools/build.py              # dist/VRCStatsViewer/ (folder build) + dist/VRCStatsViewer-<version>-windows.zip
    python tools/build.py --onefile    # one VRCStatsViewer.exe instead of a folder

The folder build starts faster and is flagged less often by antivirus heuristics than a one-file exe.
A .sha256 file is written next to the zip so downloads can be checked.
"""
import argparse
import hashlib
import os
import shutil
import subprocess
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'src'))
from vrcstatsviewer import VERSION  # noqa: E402

NAME = 'VRCStatsViewer'
USER_README = f"""VRCStatsViewer {VERSION}
==========================

Double-click {NAME}.exe. It reads VRChat's history from files already on this PC and shows your stats.
Nothing is uploaded. The only thing it looks up online is the titles of YouTube videos you watched.

Where it reads from:
  - VRCX's database (%APPDATA%\\VRCX\\VRCX.sqlite3). Install VRCX (https://vrcx.app) for the full history.
  - Steam's playtime counter and process log (for total hours, game launches and crashes).
  - Without VRCX it falls back to VRChat's own logs, which only keep the last couple of days.

Export (top right) saves the report as one HTML file you can keep or share. Be aware it contains
the names of the people and worlds in your history.

Windows may warn that the app is from an unknown publisher (it isn't code-signed).
Choose "More info" -> "Run anyway", or build it yourself from the source code.

Source code, help and updates: https://github.com/ChewyDoge/VRCStatsViewer
VRCStatsViewer is a fan-made tool. It is not made by or affiliated with VRChat Inc.
"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--onefile', action='store_true', help='build one exe instead of a folder')
    a = ap.parse_args()
    build, dist = os.path.join(ROOT, 'build'), os.path.join(ROOT, 'dist')
    shutil.rmtree(build, ignore_errors=True)
    shutil.rmtree(dist, ignore_errors=True)
    web = os.path.join(ROOT, 'src', 'vrcstatsviewer', 'web')
    cmd = [sys.executable, '-m', 'PyInstaller', '--noconfirm', '--windowed', '--onefile' if a.onefile else '--onedir',
           '--name', NAME, '--icon', os.path.join(ROOT, 'assets', 'app.ico'),
           '--add-data', f'{web}{os.pathsep}vrcstatsviewer/web',
           '--paths', os.path.join(ROOT, 'src'), '--collect-submodules', 'vrcstatsviewer', '--collect-all', 'webview',
           '--specpath', build, '--workpath', os.path.join(build, 'work'), '--distpath', dist,
           os.path.join(ROOT, 'run.py')]
    print(' '.join(cmd))
    subprocess.run(cmd, check=True, cwd=ROOT)

    # release zip: VRCStatsViewer/ (app + README.txt + LICENSE.txt)
    app_dir = os.path.join(dist, NAME)
    if a.onefile:
        os.makedirs(app_dir, exist_ok=True)
        shutil.move(os.path.join(dist, NAME + '.exe'), os.path.join(app_dir, NAME + '.exe'))
    open(os.path.join(app_dir, 'README.txt'), 'w', encoding='utf-8').write(USER_README)
    shutil.copy(os.path.join(ROOT, 'LICENSE'), os.path.join(app_dir, 'LICENSE.txt'))
    zpath = os.path.join(dist, f'{NAME}-{VERSION}-windows.zip')
    with zipfile.ZipFile(zpath, 'w', zipfile.ZIP_DEFLATED) as z:
        for base, _, files in os.walk(app_dir):
            for f in files:
                p = os.path.join(base, f)
                z.write(p, os.path.relpath(p, dist))
    h = hashlib.sha256(open(zpath, 'rb').read()).hexdigest()
    open(zpath + '.sha256', 'w').write(f'{h}  {os.path.basename(zpath)}\n')
    print(f'\n{zpath}\nsha256 {h}')


if __name__ == '__main__':
    main()
