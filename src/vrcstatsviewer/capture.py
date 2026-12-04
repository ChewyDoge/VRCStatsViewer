"""Save a picture of this app's own window (used to save review slides as images). Windows only."""
import ctypes
import os
import re
from ctypes import wintypes

TITLE = 'VRCStatsViewer'


def safe_name(text, limit=60):
    """A file-name-safe version of a slide or review title."""
    s = re.sub(r'[\\/:*?"<>|\x00-\x1f]+', ' ', str(text or ''))
    s = re.sub(r'\s+', ' ', s).strip(' .')
    return s[:limit].rstrip(' .')


def find_window(title=TITLE, pid=None):
    """The visible top-level window with this title that belongs to this process (or to `pid`)."""
    user32 = ctypes.windll.user32
    pid, found = pid or os.getpid(), []
    proc = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)

    def each(hwnd, _):
        p = wintypes.DWORD()
        user32.GetWindowThreadProcessId(hwnd, ctypes.byref(p))
        if p.value == pid and user32.IsWindowVisible(hwnd):
            buf = ctypes.create_unicode_buffer(256)
            user32.GetWindowTextW(hwnd, buf, 256)
            if buf.value == title:
                found.append(hwnd)
                return False
        return True

    user32.EnumWindows(proc(each), 0)
    return found[0] if found else None


class _BIH(ctypes.Structure):
    _fields_ = [('biSize', wintypes.DWORD), ('biWidth', wintypes.LONG), ('biHeight', wintypes.LONG), ('biPlanes', wintypes.WORD),
                ('biBitCount', wintypes.WORD), ('biCompression', wintypes.DWORD), ('biSizeImage', wintypes.DWORD),
                ('biXPelsPerMeter', wintypes.LONG), ('biYPelsPerMeter', wintypes.LONG), ('biClrUsed', wintypes.DWORD), ('biClrImportant', wintypes.DWORD)]


def _api():
    u, g = ctypes.windll.user32, ctypes.windll.gdi32
    H = ctypes.c_void_p
    u.GetDC.argtypes, u.GetDC.restype = [wintypes.HWND], H
    u.ReleaseDC.argtypes = [wintypes.HWND, H]
    u.GetClientRect.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.RECT)]
    u.ClientToScreen.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.POINT)]
    u.PrintWindow.argtypes, u.PrintWindow.restype = [wintypes.HWND, H, wintypes.UINT], wintypes.BOOL
    g.CreateCompatibleDC.argtypes, g.CreateCompatibleDC.restype = [H], H
    g.CreateCompatibleBitmap.argtypes, g.CreateCompatibleBitmap.restype = [H, ctypes.c_int, ctypes.c_int], H
    g.SelectObject.argtypes, g.SelectObject.restype = [H, H], H
    g.DeleteObject.argtypes = [H]
    g.DeleteDC.argtypes = [H]
    g.GetDIBits.argtypes = [H, H, wintypes.UINT, wintypes.UINT, ctypes.c_void_p, ctypes.POINTER(_BIH), wintypes.UINT]
    return u, g


def grab(hwnd):
    """The window's client area as a PIL image, or None."""
    from PIL import Image
    u, g = _api()
    r = wintypes.RECT()
    u.GetClientRect(hwnd, ctypes.byref(r))
    w, h = r.right - r.left, r.bottom - r.top
    if w <= 0 or h <= 0:
        return None
    hdc = u.GetDC(hwnd)
    mdc = g.CreateCompatibleDC(hdc)
    bmp = g.CreateCompatibleBitmap(hdc, w, h)
    old = g.SelectObject(mdc, bmp)
    img = None
    try:
        # 1 = client area only, 2 = full content (needed for the WebView2 page)
        if u.PrintWindow(hwnd, mdc, 3):
            bi = _BIH(ctypes.sizeof(_BIH), w, -h, 1, 32, 0, 0, 0, 0, 0, 0)
            buf = ctypes.create_string_buffer(w * h * 4)
            if g.GetDIBits(mdc, bmp, 0, h, buf, ctypes.byref(bi), 0):
                img = Image.frombuffer('RGB', (w, h), buf, 'raw', 'BGRX', 0, 1)
    finally:
        g.SelectObject(mdc, old)
        g.DeleteObject(bmp)
        g.DeleteDC(mdc)
        u.ReleaseDC(hwnd, hdc)
    if img is None or not img.getbbox():
        # PrintWindow came back empty: copy the window from the screen instead (it is in front while saving)
        try:
            from PIL import ImageGrab
            p = wintypes.POINT(0, 0)
            u.ClientToScreen(hwnd, ctypes.byref(p))
            img = ImageGrab.grab(bbox=(p.x, p.y, p.x + w, p.y + h), all_screens=True)
        except Exception:
            return None
    return img
