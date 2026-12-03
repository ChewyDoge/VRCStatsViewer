"""Regenerate the README screenshots from the demo report (never from real data).

    python tools/demo_data.py --render demo/demo.html
    python tools/screenshots.py            # writes docs/screenshots/*.png (needs Google Chrome or Edge)
"""
import os
import shutil
import subprocess
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CANDIDATES = [os.environ.get('CHROME', ''), r'C:\Program Files\Google\Chrome\Application\chrome.exe',
              r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', shutil.which('chrome') or '', shutil.which('google-chrome') or '']

STILL = "document.documentElement.classList.add('vr-still');"
FINISH = ("const f=()=>{document.querySelectorAll('.vrr-out').forEach(e=>e.remove());"
          "document.querySelectorAll('svg path').forEach(p=>{p.style.transition='none';p.style.transform='none'});"
          "document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}});"
          "document.querySelectorAll('.vxa-wait').forEach(e=>e.classList.remove('vxa-wait'))};")
REVIEW = ("setTimeout(()=>{const R=__D.review;const p=VRReview.open(R,{years:R.years,eras:R.eras,months:R.months});"
          "for(let i=0;i<p.count;i++){p.show(i);if(%s)break}"
          "document.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true}));" + FINISH + "setTimeout(f,2500);setTimeout(f,4000)},1200)")
KICK = "/%s/.test((document.querySelector('.vrr-slide:not(.vrr-out) .vrr-kick')||{}).textContent||'')"
SHOTS = {
    'overview': STILL + "setTimeout(()=>{" + FINISH + "f()},1500)",
    'review_worlds': STILL + REVIEW % "document.querySelector('.vrr-slide:not(.vrr-out) .vrr-race')",
    'review_era': STILL + REVIEW % (KICK % '^Era 2 '),
    'deep_dive': STILL + "setTimeout(()=>{const x=document.getElementById('extrasBox');for(const c of [...x.parentElement.children]){if(c===x)break;"
                         "if(c.tagName!=='SCRIPT')c.style.display='none'}window.scrollTo(0,0);" + FINISH + "f()},1500)",
}


def main():
    chrome = next((c for c in CANDIDATES if c and os.path.exists(c)), None)
    if not chrome:
        raise SystemExit('Chrome or Edge not found; set CHROME to its path.')
    page = open(os.path.join(ROOT, 'demo', 'demo.html'), encoding='utf-8').read()
    a = page.index('const DATA = ') + len('const DATA = ')
    data = page[a:page.index('\n', a)].strip().rstrip(';')
    out = os.path.join(ROOT, 'docs', 'screenshots')
    os.makedirs(out, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for name, js in SHOTS.items():
            html = os.path.join(tmp, name + '.html')
            open(html, 'w', encoding='utf-8').write(page.replace('</body>', f'<script>window.__D={data};</script><script>{js}</script></body>'))
            png = os.path.join(out, name + '.png')
            subprocess.run([chrome, '--headless=new', '--disable-gpu', '--hide-scrollbars', f'--user-data-dir={os.path.join(tmp, "profile")}',
                            '--window-size=1280,800', '--virtual-time-budget=8000', f'--screenshot={png}', 'file:///' + html.replace(os.sep, '/')],
                           check=True, capture_output=True)
            print(png)


if __name__ == '__main__':
    main()
