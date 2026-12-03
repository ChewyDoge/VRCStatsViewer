"""Start VRCStatsViewer from a source checkout:  python run.py  (add --cli for command-line mode).
Also the entry script PyInstaller builds the exe from."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'src'))

from vrcstatsviewer.cli import entry  # noqa: E402

entry()
