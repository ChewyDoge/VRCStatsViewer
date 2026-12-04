"""Watch the name rain in a real WebView2 window (the engine the desktop app uses) and report on it.

    python tools/rain_check.py                 # 150 and 2000 names
    python tools/rain_check.py 600 --shots out # one size, and save pictures of it falling / settled / leaving

Opens the demo report's lifetime review on the "Everyone" slide with N invented friends, then prints the
frame rate while the names fall and once they have settled, how many plates overlap, how long the pile
took to settle, and whether the rain is cleaned up after moving to the next slide.
Needs the demo report (python tools/demo_data.py --render demo/demo.html) and Windows (pywebview + Edge WebView2).
Exits 1 if plates overlap, the pile never settles, or the rain is left behind.
"""
import argparse
import os
import sys
import tempfile
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'src'))

FAKE = ("const RK=['Trusted User','Trusted User','Trusted User','Known User','User','New User','Visitor'];"
        "const fake=n=>Array.from({length:n},(_,i)=>({n:['Luna','Pixel','Nova','Ash','Kiwi','Maple','Echo','Zed','Orbit','Moss','Sable','Quartz'][i%12]"
        "+(['fox','cat','bun','wolf','deer','moth','yeti'][i%7])+(i>11?i:''),t:RK[(i*3+(i>>2))%RK.length]}));")
OPEN = ("setTimeout(()=>{VRRain.debug=true;" + FAKE + "const R=__D.review;"
        "const p=VRReview.open(R,{years:R.years,eras:R.eras,months:R.months,friends:fake(__N__)});"
        "for(let i=0;i<p.count;i++){p.show(i);const k=document.querySelector('.vrr-slide:not(.vrr-out) .vrr-kick');if(k&&k.textContent==='Everyone')break}"
        "document.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true}));window.__t0=performance.now()},600)")
RAIN = "document.querySelector('.vrr-rain')&&document.querySelector('.vrr-rain')._rain"


def check(n, shots):
    import webview
    from vrcstatsviewer.capture import find_window, grab
    page = open(os.path.join(ROOT, 'demo', 'demo.html'), encoding='utf-8').read()
    a = page.index('const DATA = ') + 13
    data = page[a:page.index('\n', a)].strip().rstrip(';')
    html = os.path.join(tempfile.mkdtemp(), 'rain.html')
    js = OPEN.replace('__N__', str(n))
    open(html, 'w', encoding='utf-8').write(page.replace('</body>', f'<script>window.__D={data};</script><script>{js}</script></body>'))
    title = f'Rain check {n}'
    w = webview.create_window(title, url='file:///' + html.replace(os.sep, '/'), width=1600, height=950)
    out = {}

    def fps():
        w.evaluate_js("window.__n=0;window.__go=true;(function f(){if(!window.__go)return;window.__n++;requestAnimationFrame(f)})()")
        time.sleep(2)
        return w.evaluate_js("window.__go=false;Math.round(window.__n/2)")

    def shot(name):
        if shots:
            h = find_window(title)
            img = grab(h) if h else None
            if img:
                img.save(os.path.join(shots, f'rain{n}_{name}.png'))

    def run():
        try:
            time.sleep(1.6)
            out['fps falling'] = fps()
            shot('falling')
            t = time.time()
            while time.time() - t < 25 and not w.evaluate_js(f"!!({RAIN}&&{RAIN}.settled())"):
                time.sleep(0.25)
            out['settled after (s)'] = w.evaluate_js(f"({RAIN}&&{RAIN}.settled())?Math.round((performance.now()-window.__t0)/100)/10:null")
            out['fps settled'] = fps()
            shot('settled')
            out['overlapping pairs'] = w.evaluate_js(f"{RAIN}?{RAIN}.overlaps().pairs:-1")
            w.evaluate_js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))")
            time.sleep(0.7)
            shot('leaving')
            time.sleep(4)
            out['rain left after next slide'] = w.evaluate_js("document.querySelectorAll('.vrr-rain').length")
        finally:
            w.destroy()

    webview.start(run, gui='edgechromium', private_mode=True)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('names', nargs='*', type=int, default=[150, 2000], help='how many friends to rain (default: 150 2000)')
    ap.add_argument('--shots', help='folder to save pictures of each run into')
    args = ap.parse_args()
    if not os.path.exists(os.path.join(ROOT, 'demo', 'demo.html')):
        sys.exit('No demo report yet: run  python tools/demo_data.py --render demo/demo.html  first.')
    if args.shots:
        os.makedirs(args.shots, exist_ok=True)
    bad = False
    for n in args.names:
        r = check(n, args.shots)
        print(f'{n} names: ' + ', '.join(f'{k} {v}' for k, v in r.items()))
        bad |= r.get('overlapping pairs') != 0 or r.get('settled after (s)') is None or r.get('rain left after next slide') != 0
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
