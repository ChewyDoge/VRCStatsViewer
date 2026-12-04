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
          "document.querySelectorAll('.vxa-wait').forEach(e=>e.classList.remove('vxa-wait'));"
          # still mode is only for the capture; show the toggle as people normally see it
          "document.querySelectorAll('.vr-motion').forEach(b=>{b.textContent='✨ Animations on'})};")
IM = "imgs:__D.social.images.people,wimgs:__D.social.images.worlds"
OPEN = {'lifetime': "VRReview.open(R,{years:R.years,eras:R.eras,months:R.months,"+IM+"})",
        'year': "VRReview.openYear(R.years[R.years.length-1],{years:R.years,eras:R.eras,"+IM+"})",
        'month': "VRReview.openMonth(R.months[R.months.length-2],{months:R.months,"+IM+"})"}
REVIEW = ("setTimeout(()=>{const R=__D.review;const p=%s;"
          "for(let i=0;i<p.count;i++){p.show(i);if(%s)break}"
          "document.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true}));" + FINISH + "setTimeout(f,2500);setTimeout(f,4000)},1200)")
KICK = "/%s/.test((document.querySelector('.vrr-slide:not(.vrr-out) .vrr-kick')||{}).textContent||'')"
# show one page card on its own: hide its siblings at every level up to <body>
ONLY = ("setTimeout(()=>{const h=[...document.querySelectorAll('h2')].find(x=>x.textContent.trim().startsWith(%r));"
        "let n=h.closest('.card,section');while(n&&n!==document.body){[...n.parentElement.children].forEach(c=>{if(c!==n&&c.tagName!=='SCRIPT')c.style.display='none'});n=n.parentElement}"
        "window.scrollTo(0,0);" + FINISH + "f()},1500)")


def review(mode, test):
    return STILL + REVIEW % (OPEN[mode], test)


SHOTS = {  # name: (script, trim to content?)
    'overview': (STILL + "setTimeout(()=>{" + FINISH + "f()},1500)", False),
    'review_intro': (review('lifetime', KICK % '^You have spent'), False),
    'review_worlds': (review('lifetime', "document.querySelector('.vrr-slide:not(.vrr-out) .vrr-race')"), False),
    'review_clock': (review('lifetime', KICK % '^Your clock$'), False),
    'review_era': (review('lifetime', KICK % '^Era 2 '), False),
    'year_calendar': (review('year', "document.querySelector('.vrr-slide:not(.vrr-out) .vrr-cal')"), False),
    'month_people': (review('month', KICK % '^Your people this month'), False),
    'companions': (STILL + ONLY % 'Your top 30 companions', True),
    'circles': (STILL + ONLY % 'Your friend circles', True),
    'heatmap': (STILL + ONLY % 'When you play', True),
    'deep_dive': (STILL + "setTimeout(()=>{const x=document.getElementById('extrasBox');for(const c of [...x.parentElement.children]){if(c===x)break;"
                          "if(c.tagName!=='SCRIPT')c.style.display='none'}window.scrollTo(0,0);" + FINISH + "f()},1500)", False),
}


def trim(png):
    """Crop away the empty page background around a lone card (needs Pillow)."""
    try:
        from PIL import Image, ImageChops
    except ImportError:
        return
    im = Image.open(png).convert('RGB')
    bg = Image.new('RGB', im.size, im.getpixel((2, im.height - 3)))
    box = ImageChops.difference(im, bg).convert('L').point(lambda v: 255 if v > 12 else 0).getbbox()
    if box:
        pad = 16
        im.crop((max(0, box[0] - pad), max(0, box[1] - pad), min(im.width, box[2] + pad), min(im.height, box[3] + pad))).save(png)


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
        for name, (js, crop) in SHOTS.items():
            html = os.path.join(tmp, name + '.html')
            # still mode from the first line, so count-up numbers start at their final value
            open(html, 'w', encoding='utf-8').write(page.replace('<head>', '<head><script>' + STILL + '</script>', 1).replace('</body>', f'<script>window.__D={data};</script><script>{js}</script></body>'))
            png = os.path.join(out, name + '.png')
            subprocess.run([chrome, '--headless=new', '--disable-gpu', '--hide-scrollbars', f'--user-data-dir={os.path.join(tmp, "profile")}',
                            '--window-size=1280,800' if not crop else '--window-size=1280,1400', '--virtual-time-budget=8000', f'--screenshot={png}', 'file:///' + html.replace(os.sep, '/')],
                           check=True, capture_output=True)
            if crop:
                trim(png)
            print(png)


if __name__ == '__main__':
    main()
