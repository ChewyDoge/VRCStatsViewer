/* VRChat lifetime review: full-screen animated story. window.VRReview.open(facts, {onPick(key)}) */
(function () {
  if (window.VRReview) return;
  const CSS = `
.vrr{position:fixed;inset:0;z-index:2147483000;background:#0b0a14;color:#fff;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;overflow:hidden;user-select:none;-webkit-user-select:none}
.vrr *{box-sizing:border-box}
.vrr-bg{position:absolute;inset:-20%;transition:background 1.2s ease;filter:saturate(1.15)}
.vrr-bg::after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 50% 120%,rgba(0,0,0,.55),transparent 60%)}
.vrr-orb{position:absolute;border-radius:50%;filter:blur(60px);opacity:.55;animation:vrr-drift 18s ease-in-out infinite alternate}
@keyframes vrr-drift{from{transform:translate(0,0) scale(1)}to{transform:translate(8vw,-6vh) scale(1.25)}}
.vrr-bars{position:absolute;top:12px;left:12px;right:12px;display:flex;gap:4px;z-index:3}
.vrr-bars i{flex:1;height:4px;border-radius:2px;background:rgba(255,255,255,.25);overflow:hidden}
.vrr-bars i b{display:block;height:100%;width:0;background:#fff}
.vrr-top{position:absolute;top:24px;left:16px;right:16px;display:flex;justify-content:space-between;align-items:center;z-index:4;font-size:13px;opacity:.85;pointer-events:none}.vrr-top>*,.vrr-foot>*{pointer-events:auto}
.vrr-btn{font:inherit;font-size:14px;color:#fff;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.25);border-radius:999px;padding:8px 14px;min-height:40px;min-width:40px;cursor:pointer;backdrop-filter:blur(6px)}
.vrr-btn:hover{background:rgba(255,255,255,.24)}
.vrr-btn:focus-visible{outline:2px solid #fff;outline-offset:2px}
.vrr-stage{position:absolute;inset:72px 0 64px;display:flex;align-items:center;justify-content:center;z-index:3;padding:0 6vw;pointer-events:none}
/* the slide sits above the tap-to-skip zones, but only its controls take clicks; taps on empty space or text still skip */
.vrr-stage :is(button,a,input,select,label,summary,[role=button],[role=tab],[tabindex],[title],svg,.vrr-pick){pointer-events:auto}
.vrr-slide{width:min(980px,100%);max-height:100%;text-align:center}
.vrr-nav{position:absolute;top:72px;bottom:64px;width:30%;z-index:2;cursor:pointer}
.vrr-nav.l{left:0}.vrr-nav.r{right:0}
.vrr-foot{position:absolute;bottom:14px;left:0;right:0;display:flex;justify-content:center;gap:10px;z-index:4;pointer-events:none}
.vrr-kick{font-size:clamp(13px,1.6vw,16px);letter-spacing:.14em;text-transform:uppercase;opacity:.8;margin:0 0 10px}
.vrr-big{font-size:clamp(56px,11vw,148px);font-weight:800;line-height:1.05;letter-spacing:-.03em;margin:.06em 0 .1em;font-variant-numeric:tabular-nums}
.vrr-h{font-size:clamp(28px,4.6vw,56px);font-weight:750;line-height:1.08;letter-spacing:-.02em;margin:0 0 8px}
.vrr-p{font-size:clamp(16px,2.1vw,22px);line-height:1.4;opacity:.9;margin:12px auto 0;max-width:40em}
.vrr-small{font-size:14px;opacity:.75;margin-top:14px}
.vrr-in{opacity:0;transform:translateY(24px) scale(.98);transition:opacity .7s ease,transform .7s cubic-bezier(.2,.8,.2,1)}
.vrr-on .vrr-in{opacity:1;transform:none}
.vrr-d1{transition-delay:.25s}.vrr-d2{transition-delay:.6s}.vrr-d3{transition-delay:1s}.vrr-d4{transition-delay:1.5s}.vrr-d5{transition-delay:2.1s}
.vrr-row{display:flex;flex-wrap:wrap;gap:14px;justify-content:center;margin-top:22px}
.vrr-chip{background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:12px 16px;min-width:130px}
.vrr-chip b{display:block;font-size:clamp(22px,3vw,32px);font-variant-numeric:tabular-nums}
.vrr-chip>span{font-size:13.5px;opacity:.85}
.vrr-dots{display:grid;grid-template-columns:repeat(auto-fill,minmax(12px,1fr));gap:4px;max-width:760px;margin:22px auto 0}
.vrr-dots i{aspect-ratio:1;border-radius:3px;background:rgba(255,255,255,.12);transition:background .3s ease,transform .3s ease}
.vrr-dots i.on{background:#fff;transform:scale(1.05)}
.vrr-race{max-width:760px;margin:22px auto 0;text-align:left}
.vrr-race div{display:grid;grid-template-columns:28px 1fr auto;gap:10px;align-items:center;margin:10px 0}
.vrr-race em{font-style:normal;font-weight:800;opacity:.7}
.vrr-race .bar{position:relative;height:44px;border-radius:10px;overflow:hidden;background:rgba(255,255,255,.08)}
.vrr-race .fill{position:absolute;inset:0 auto 0 0;width:0;border-radius:10px;transition:width 1.4s cubic-bezier(.2,.8,.2,1)}
.vrr-race .lbl{position:absolute;left:12px;top:50%;transform:translateY(-50%);font-weight:650;white-space:nowrap;text-shadow:0 1px 4px rgba(0,0,0,.5);max-width:calc(100% - 24px);overflow:hidden;text-overflow:ellipsis}
.vrr-race strong{font-variant-numeric:tabular-nums;min-width:4.5em;text-align:right}
.vrr-cards{display:flex;flex-wrap:wrap;gap:16px;justify-content:center;margin-top:24px}
.vrr-card{width:150px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2);border-radius:18px;padding:14px 10px;cursor:pointer;transition:opacity .6s ease,transform .6s cubic-bezier(.2,.8,.2,1),background .2s}
.vrr-card[role=button]:hover,.vrr-card[role=button]:focus-visible{background:rgba(255,255,255,.18)}.vrr-card:not([role=button]){cursor:default}
.vrr-card .nm{font-weight:700;margin-top:10px;overflow-wrap:anywhere}
.vrr-card .hr{font-size:26px;font-weight:800;font-variant-numeric:tabular-nums}
.vrr-card .sm{font-size:13.5px;opacity:.8}
.vrr-av{width:96px;height:96px;border-radius:50%;margin:0 auto;display:grid;place-items:center;font-size:38px;font-weight:800;background-size:cover;background-position:center;border:3px solid rgba(255,255,255,.85);box-shadow:0 8px 30px rgba(0,0,0,.35)}
.vrr-av.xl{width:min(36vw,200px);height:min(36vw,200px);font-size:72px;border-width:4px}
.vrr-av.sm{width:56px;height:56px;font-size:22px;border-width:2px}
.vrr-rank{display:inline-block;background:#fff;color:#111;border-radius:999px;font-weight:800;padding:2px 10px;font-size:13.5px;margin-top:-14px;position:relative}
.vrr-two{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:20px;text-align:left}
.vrr-two h3{margin:0 0 10px;font-size:18px}
.vrr-mv{display:flex;align-items:center;gap:12px;margin:10px 0;cursor:pointer}
.vrr-mv b{display:block}
.vrr-mv span{font-size:14px;opacity:.85}
.vrr-bub{position:relative;height:min(46vh,420px);margin-top:10px}
.vrr-bub div{position:absolute;border-radius:50%;display:grid;place-items:center;text-align:center;padding:8px;transition:transform 1s cubic-bezier(.3,1.4,.5,1),opacity .6s ease;transform:scale(0);font-size:13px;line-height:1.25;border:1px solid rgba(255,255,255,.35)}
.vrr-on .vrr-bub div{transform:scale(1)}
.vrr-bub b{display:block;font-size:20px}
.vrr svg text{fill:#fff}
.vrr-eras{display:flex;align-items:flex-end;gap:6px;height:min(34vh,260px);margin:26px auto 0;max-width:900px}
.vrr-eras>div{flex:1;display:flex;flex-direction:column;justify-content:flex-end;min-width:0;align-self:stretch}
.vrr-eras .area{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:flex-end}
.vrr-eras .blk{flex:none;border-radius:12px 12px 4px 4px;transform-origin:bottom;transform:scaleY(0);transition:transform 1s cubic-bezier(.2,.8,.2,1);box-shadow:0 6px 20px rgba(0,0,0,.25)}
.vrr-eras .cap{font-size:12px;margin-top:8px;line-height:1.3;text-align:left;overflow-wrap:anywhere}
.vrr-eras .cap b{display:block;font-size:14px}
.vrr-changes{list-style:none;padding:0;margin:20px auto 0;max-width:720px;text-align:left}
.vrr-changes li{display:flex;gap:12px;align-items:flex-start;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.16);border-radius:12px;padding:10px 14px;margin:8px 0;font-size:clamp(14px,1.8vw,18px);line-height:1.35}
.vrr-changes li.why{background:rgba(255,255,255,.2);border-color:rgba(255,255,255,.34)}.vrr-changes li.why b{font-weight:800}
.vrr-choice{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:22px}.vrr-choice .vrr-btn{font-size:16px;padding:12px 22px;font-weight:700}.vrr-choice .vrr-btn.go{background:#fff;color:#1a1030;border-color:#fff}
.vrr-slide.vrr-scroll{overflow-y:auto;align-self:stretch;pointer-events:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.45) transparent}
.vrr-skip{position:absolute;right:18px;bottom:-52px;z-index:3;font-size:14px!important;opacity:.9}.vrr-scroll .vrr-skip{position:static;display:block;margin:16px auto 0}
.vrr-changes.tight{margin-top:10px}.vrr-changes.tight li{font-size:clamp(13px,1.5vw,16px);padding:7px 12px;margin:5px 0}
.vrr-changes i{font-style:normal;font-weight:800;width:1.4em;flex:none;text-align:center}
.vrr-badge{display:inline-block;background:rgba(255,255,255,.92);color:#111;border-radius:999px;font-weight:800;font-size:13.5px;padding:3px 10px;margin-left:6px;vertical-align:middle;letter-spacing:.02em}
.vrr-people{display:flex;flex-wrap:wrap;gap:16px;justify-content:center;margin-top:16px}
.vrr-people>div{width:100px;font-size:13.5px;overflow-wrap:anywhere}
.vrr-people .vrr-av{margin-bottom:6px}
.vrr-names{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:14px;max-width:820px;margin-left:auto;margin-right:auto}
.vrr-names span{background:rgba(255,255,255,.14);border-radius:999px;padding:4px 10px;font-size:13px}
.vrr-mv-badge{display:inline-block;font-size:13.5px;font-weight:800;border-radius:999px;padding:1px 7px;margin-top:4px;background:rgba(255,255,255,.2)}
@media (max-width:700px){.vrr-skip{position:static;display:block;margin:16px auto 0}}
@media (max-width:640px){.vrr-eras .cap{font-size:11px}.vrr-eras .cap b{font-size:13px}.vrr-two{grid-template-columns:1fr}.vrr-card{width:132px}.vrr-av{width:80px;height:80px}}
.vrr-fx{position:absolute;inset:0;z-index:1;pointer-events:none;width:100%;height:100%}
.vrr-w{display:inline-block;opacity:0;transform:translateY(.45em) rotate(4deg);filter:blur(8px);transition:opacity .5s ease,transform .7s cubic-bezier(.2,.9,.25,1.25),filter .5s ease}
.vrr-on .vrr-w{opacity:1;transform:none;filter:none}
.vrr-slide.vrr-out{position:absolute;pointer-events:none;transition:opacity .5s ease,transform .5s cubic-bezier(.5,0,.8,.4),filter .5s ease;opacity:0;transform:scale(1.08) translateY(-16px);filter:blur(10px)}
.vrr-chip.vrr-in,.vrr-card.vrr-in{transform:translateY(30px) scale(.82);transition-property:opacity,transform,background;transition-duration:.6s,.9s,.2s;transition-timing-function:ease,cubic-bezier(.3,1.5,.5,1),ease}
.vrr-on .vrr-chip.vrr-in,.vrr-on .vrr-card.vrr-in{transform:none}
.vrr-card{will-change:transform}
.vrr-big{background:linear-gradient(100deg,#fff 0%,#fff 42%,rgba(255,255,255,.55) 50%,#fff 58%,#fff 100%);background-size:250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:vrr-shine 4s ease-in-out 1.2s infinite}
@keyframes vrr-shine{from{background-position:100% 0}to{background-position:-150% 0}}
.vrr-year{font-size:clamp(90px,20vw,240px);font-weight:900;letter-spacing:-.05em;line-height:.9;margin:0;font-variant-numeric:tabular-nums}
.vrr-year span{display:inline-block;transition:transform .5s cubic-bezier(.3,1.6,.5,1)}
.vrr-cal{width:100%;max-width:980px;margin:18px auto 0;display:block}
.vrr-cal.mo{max-width:min(440px,92vw)}.vrr-cal.mo text{fill:#fff}
.vrr-year.mo{font-size:clamp(54px,11vw,130px);letter-spacing:-.03em}
.vrr-ranks{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 16px;margin-top:10px;font-size:14px}.vrr-ranks i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}
.vrr-rain{position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none}
.vrr-over{background:rgba(10,8,20,.3);border-radius:24px;padding:16px 26px 20px;backdrop-filter:blur(8px)}
.vrr-pick{position:absolute;z-index:10;left:50%;top:50%;transform:translate(-50%,-50%);width:min(660px,92vw);max-height:82vh;display:flex;flex-direction:column;background:#15121f;box-shadow:0 24px 60px rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.18);border-radius:18px;padding:18px 20px;box-shadow:0 20px 60px rgba(0,0,0,.5);text-align:left}
.vrr-pick h3{margin:0 0 4px;font-size:20px}.vrr-pick .hd p{margin:0 0 12px;font-size:13px;opacity:.75}
.vrr-pick .ls{overflow:auto;flex:1;display:flex;flex-direction:column;gap:2px;padding-right:6px}
.vrr-pick label{display:grid;grid-template-columns:22px auto 1fr;gap:10px;align-items:center;padding:7px 8px;border-radius:10px;cursor:pointer;font-size:14px}
.vrr-pick label:hover{background:rgba(255,255,255,.07)}
.vrr-pick label span{opacity:.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px}
.vrr-pick input{width:18px;height:18px;margin:0;accent-color:#a78bfa}
.vrr-pick .ft{display:flex;gap:8px;align-items:center;margin-top:12px}.vrr-pick .sp{flex:1}
.vrr-btn:disabled{opacity:.45;cursor:default}
.vrr-mark{display:none}
.vrr-shooting .vrr-top,.vrr-shooting .vrr-foot,.vrr-shooting .vrr-nav,.vrr-shooting .vrr-bars,.vrr-shooting .vrr-fx,.vrr-shooting .vrr-slide .vrr-btn,.vrr-shooting .vrr-choice,.vrr-shooting .vrr-saved{display:none!important}
.vrr-shooting{cursor:none}
.vrr-shooting .vrr-mark{display:block;position:absolute;left:0;right:0;top:24px;text-align:center;font-size:14px;font-weight:600;letter-spacing:.04em;opacity:.7;z-index:3}
.vrr-cals{max-width:980px;margin:14px auto 0;text-align:left}.vrr-cals>div{display:grid;grid-template-columns:48px 1fr;align-items:center;gap:8px}.vrr-cals b{font-size:15px;opacity:.85}.vrr-cals .vrr-cal{margin:4px 0}
.vrr-cal rect{transform-box:fill-box;transform-origin:center;transform:scale(0);transition:transform .5s cubic-bezier(.3,1.6,.5,1)}
.vrr-cal.go rect{transform:scale(1)}
.vrr-cal rect.hot{animation:vrr-pulse 1.4s ease-in-out 3s infinite}
@keyframes vrr-pulse{50%{stroke-width:4;filter:drop-shadow(0 0 6px #fff)}}
.vrr-mbars{display:flex;align-items:flex-end;gap:8px;height:min(36vh,280px);max-width:860px;margin:26px auto 0}
.vrr-mbars>div{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;min-width:0;position:relative}
.vrr-mbars i{display:block;flex:none;width:100%;border-radius:10px 10px 3px 3px;background:rgba(255,255,255,.5);transform-origin:bottom;transform:scaleY(0);transition:transform 1s cubic-bezier(.3,1.4,.5,1)}
.vrr-mbars i.best{background:#fff;box-shadow:0 0 30px rgba(255,255,255,.6)}
.vrr-mbars span{white-space:nowrap;font-size:12px;line-height:18px;height:24px;padding-top:6px;opacity:.85;flex:none}
.vrr-mbars em{position:absolute;left:0;right:0;text-align:center;font-style:normal;font-size:20px;line-height:1;opacity:0;transform:translateY(10px) scale(.4);transition:all .6s cubic-bezier(.3,1.8,.5,1) 1.8s}
.vrr-on .vrr-mbars em{opacity:1;transform:none}
.vrr-fly{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;max-width:860px;margin:16px auto 0}
.vrr-fly span{background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.22);border-radius:999px;padding:4px 11px;font-size:13px;opacity:0;transform:translate(var(--fx),var(--fy)) scale(.3);transition:opacity .5s ease,transform .9s cubic-bezier(.2,1.3,.4,1)}
.vrr-on .vrr-fly span{opacity:1;transform:none}
.vrr-ring{font-size:clamp(40px,7vw,80px);font-weight:800;font-variant-numeric:tabular-nums}
.vr-still .vrr *{transition:none!important;animation:none!important}.vr-still .vrr-cal rect,.vr-still .vrr-mbars i{transform:none!important}.vr-still .vrr-w,.vr-still .vrr-fly span{opacity:1!important;transform:none!important;filter:none!important}
`;
  const nf = (v, d = 0) => Number(v || 0).toLocaleString(undefined, {maximumFractionDigits: d, minimumFractionDigits: d});
  const dl = (s) => s ? new Date(s + 'T12:00').toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'}) : '';
  const ml = (s) => new Date(s + '-15T12:00').toLocaleDateString(undefined, {month: 'short', year: '2-digit'});
  const hl = (h) => h === 0 ? '12 am' : h === 12 ? '12 pm' : h < 12 ? h + ' am' : (h - 12) + ' pm';
  const reduce = () => document.documentElement.classList.contains('vr-still');
  const HUES = [['#7b2ff7', '#f107a3'], ['#0061ff', '#60efff'], ['#ff512f', '#dd2476'], ['#11998e', '#38ef7d'], ['#fc466b', '#3f5efb'], ['#f7971e', '#ffd200'], ['#8e2de2', '#4a00e0'], ['#00c6ff', '#0072ff'], ['#ee0979', '#ff6a00'], ['#43cea2', '#185a9d']];
  const grad = (i) => HUES[i % HUES.length];
  let IMGS = {}, WIMGS = {};
  const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const hue = (s) => { let x = 0; for (const ch of String(s)) x = (x * 31 + ch.codePointAt(0)) % 360; return x; };
  const avatar = (p, size) => {
    const a = h('div', 'vrr-av' + (size ? ' ' + size : ''));
    const img = p.img || IMGS[p.key];
    if (img) a.style.backgroundImage = `url("${img}")`;
    else { const c = hue(p.name); a.style.background = `linear-gradient(135deg,hsl(${c} 70% 55%),hsl(${(c + 50) % 360} 70% 40%))`; a.textContent = (Array.from(String(p.name || '?').trim())[0] || '?').toUpperCase(); }
    a.setAttribute('role', 'img'); a.setAttribute('aria-label', (p.name || '') + (img ? ' avatar picture' : ''));
    return a;
  };
  // numbers that count up when the slide shows
  const count = (to, fmt, cls) => { const e = h('span', cls); e.dataset.to = to; e.dataset.fmt = fmt || '0'; e.textContent = fmtN(0, e.dataset.fmt); return e; };
  function fmtN(v, f) { return f === '1' ? nf(v, 1) : nf(Math.round(v)); }
  function runCounts(root, dur) {
    const els = [...root.querySelectorAll('[data-to]')];
    if (reduce()) { els.forEach((e) => { e.textContent = fmtN(+e.dataset.to, e.dataset.fmt); }); return; }
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / dur)), ease = 1 - Math.pow(1 - k, 3);
      els.forEach((e) => { e.textContent = fmtN(+e.dataset.to * ease, e.dataset.fmt); });
      if (k < 1 && root.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const svgN = (tag, at) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) e.setAttribute(k, at[k]); return e; };

  function slides(R, ctx) {
    const S = [];
    const add = (colors, build, ms) => S.push({colors, build, ms: ms || 7000});
    const span = R.first_date ? `${dl(R.first_date)} → ${dl(R.last_date)}` : '';
    add(grad(0), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Lifetime review'), h('h1', 'vrr-h vrr-in vrr-d1', (R.name ? R.name + '’s' : 'Your') + ' VRChat, all of it'));
      el.append(h('p', 'vrr-p vrr-in vrr-d2', span ? `Everything logged from ${span}. Sit back.` : 'Everything on this PC. Sit back.'));
      el.append(h('p', 'vrr-small vrr-in vrr-d3', 'Tap the right side or press → to skip ahead, ← to go back, Space to pause.'));
      el._fx = 'confetti';
    }, 5500);
    if (R.steam_hours || R.inworld_hours) add(grad(1), (el) => {
      const hrs = R.steam_hours || R.inworld_hours;
      el.append(h('p', 'vrr-kick vrr-in', 'You have spent'));
      const b = h('p', 'vrr-big vrr-in vrr-d1'); b.append(count(hrs), document.createTextNode(' h')); el.append(b);
      el.append(h('p', 'vrr-p vrr-in vrr-d2', `in VRChat${R.steam_hours ? ' (Steam’s counter, all time)' : ''}. That’s ${nf(hrs / 24)} full days, or ${nf(hrs / (24 * 7), 1)} weeks without sleeping.`));
      if (R.steam_hours && R.inworld_hours) el.append(h('p', 'vrr-small vrr-in vrr-d3', `${nf(R.inworld_hours)} h of it were spent inside worlds since VRCX started logging; the rest is menus, loading and time before the log.`));
    });
    if (R.days_played) add(grad(2), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Showing up'));
      const t = h('h2', 'vrr-h vrr-in vrr-d1'); t.append(document.createTextNode('You logged in on '), count(R.days_played), document.createTextNode(` of ${nf(R.span_days)} days`)); el.append(t);
      const yrs = (ctx.years || []).filter((y) => y.daily && Object.keys(y.daily).length);
      if (yrs.length) {
        const all = {}; yrs.forEach((y) => Object.assign(all, y.daily));
        const mx = Math.max(...Object.values(all)) || 1, wrap = h('div', 'vrr-cals vrr-in vrr-d2'), svgs = [];
        yrs.slice(-4).forEach((y) => {
          const row = h('div'); row.append(h('b', null, y.year));
          const sv = yearCal(y.year, y.daily, R.streak, R.busiest_day, R.first_date, mx); row.append(sv); wrap.append(row); svgs.push(sv);
        });
        el.append(wrap);
        el.append(h('p', 'vrr-p vrr-in vrr-d3', `${Math.round(R.days_played / R.span_days * 100)}% of days. Longest streak: ${nf(R.streak?.days)} days in a row, ${dl(R.streak?.start)} → ${dl(R.streak?.end)} (gold outline).`));
        if (R.busiest_day) el.append(h('p', 'vrr-small vrr-in vrr-d4', `Biggest day: ${dl(R.busiest_day.date)}, ${nf(R.busiest_day.hours, 1)} h (the glowing square). Brighter = more hours.`));
        el._after = () => svgs.forEach((sv) => sv.classList.add('go'));
      } else {
      const grid = h('div', 'vrr-dots vrr-in vrr-d2'), played = new Set(ctx.days || []);
        const start = new Date(R.first_date + 'T12:00');
        const cells = [];
        for (let i = 0; i < R.span_days; i++) { const d = new Date(start); d.setDate(d.getDate() + i); const k = d.toISOString().slice(0, 10); const c = h('i'); c.title = dl(k); cells.push([c, played.size ? played.has(k) : i < R.days_played]); grid.append(c); }
        el.append(grid);
        el.append(h('p', 'vrr-p vrr-in vrr-d3', `${Math.round(R.days_played / R.span_days * 100)}% of days. Your longest run without missing a day: ${nf(R.streak?.days)} days, ${dl(R.streak?.start)} to ${dl(R.streak?.end)}.`));
        el._after = () => { const on = cells.filter((c) => c[1]); const per = reduce() ? on.length : Math.ceil(on.length / 60); let i = 0; const tick = () => { for (let k = 0; k < per && i < on.length; k++, i++) on[i][0].classList.add('on'); if (i < on.length && el.isConnected) setTimeout(tick, 30); }; setTimeout(tick, 900); };
      }
    }, 8500);
    if (R.hours_by_hour && R.hours_by_hour.some((x) => x)) add(grad(6), (el) => {
      const H = R.hours_by_hour, peak = H.indexOf(Math.max(...H)), tot = H.reduce((a, b) => a + b, 0) || 1;
      const night = (H.slice(0, 6).reduce((a, b) => a + b, 0) / tot) * 100;
      el.append(h('p', 'vrr-kick vrr-in', 'Your clock'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', night > 40 ? 'A certified night owl' : peak >= 17 ? 'An evening regular' : 'A daytime explorer'));
      const svg = clockSvg(H, 340); el.append(svg);
      el.append(h('p', 'vrr-p vrr-in vrr-d3', `Your busiest hour is ${hl(peak)}. ${Math.round(night)}% of your time in worlds happens between midnight and 6 am.`));
      el._after = svg._go;
    }, 8000);
    if (R.monthly && R.monthly.length > 1) add(grad(7), (el) => {
      const M = R.monthly, best = M.reduce((a, b) => b.hours > a.hours ? b : a);
      el.append(h('p', 'vrr-kick vrr-in', 'Month by month'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', `${new Date(best.month + '-15T12:00').toLocaleDateString(undefined, {month: 'long', year: 'numeric'})} was your biggest month: ${nf(best.hours)} h`));
      el._after = monthBars(el, M, best.month, (m) => ml(m.month));
    });
    if ((R.personality || []).length) add(grad(5), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Your VRChat type'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', `You’re a ${R.personality[0].name}`));
      el.append(h('p', 'vrr-p vrr-in vrr-d1', R.personality[0].blurb));
      const row = h('div', 'vrr-row');
      R.personality.slice(1, 5).forEach((t, i) => { const c = h('div', 'vrr-chip vrr-in vrr-d' + (i + 2)); c.append(h('b', null, `${t.icon} ${t.name}`), h('span', null, t.blurb)); row.append(c); });
      el.append(row);
      el.append(h('p', 'vrr-small vrr-in vrr-d5', 'Picked from 20 behaviour types scored on your hours, times of day, worlds, people, instances and videos.'));
    }, 9000);
    eraSlides(R, add, ctx, S);
    if (R.busiest_day || R.longest_run) add(grad(8), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Marathons'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', 'Your longest stretches'));
      const row = h('div', 'vrr-row');
      const chip = (val, fmt, unit, label, d) => { const c = h('div', 'vrr-chip vrr-in ' + d), b = h('b'); b.append(count(val, fmt), document.createTextNode(unit)); c.append(b, h('span', null, label)); row.append(c); };
      if (R.busiest_day) chip(R.busiest_day.hours, '1', ' h', 'in worlds on ' + dl(R.busiest_day.date), 'vrr-d2');
      if (R.longest_run) chip(R.longest_run.hours, '1', ' h', 'one VRChat session without closing, ' + dl(R.longest_run.date), 'vrr-d3');
      if (R.streak) chip(R.streak.days, '0', ' days', 'in a row', 'vrr-d4');
      el.append(row);
    });
    if (R.top_worlds && R.top_worlds.length) add(grad(3), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Worlds'));
      const t = h('h2', 'vrr-h vrr-in vrr-d1'); t.append(count(R.worlds_count), document.createTextNode(' different worlds')); el.append(t);
      el.append(h('p', 'vrr-p vrr-in vrr-d1', `across ${nf(R.visits_count)} visits. These are the ones you kept coming back to:`));
      el._after = race(el, R.top_worlds, '0', 700, R.world_images);
    }, 8500);
    if (R.instances && R.instances.length) add(grad(9), (el) => {
      const top = R.instances[0];
      el.append(h('p', 'vrr-kick vrr-in', 'Where you hang out'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', `${top.share}% of your time is in ${top.type} instances`));
      const W = 280, C = W / 2, r = 100, svg = svgN('svg', {viewBox: `0 0 ${W} ${W}`, width: 260, class: 'vrr-in vrr-d2', role: 'img', 'aria-label': 'Share of time by instance type'});
      let acc = 0; const arcs = [];
      R.instances.filter((x) => x.share > 0).forEach((x, i) => {
        const c = svgN('circle', {cx: C, cy: C, r, fill: 'none', stroke: grad(i)[0], 'stroke-width': 46, transform: `rotate(-90 ${C} ${C})`});
        const L = 2 * Math.PI * r; c.style.strokeDasharray = `0 ${L}`; c.style.strokeDashoffset = -acc / 100 * L; c.style.transition = `stroke-dasharray 1s ease ${0.7 + i * 0.25}s`;
        arcs.push([c, `${x.share / 100 * L} ${L}`]); acc += x.share; svg.append(c);
      });
      el.append(svg);
      const leg = h('div', 'vrr-row vrr-in vrr-d3');
      R.instances.filter((x) => x.share > 0).forEach((x, i) => { const s = h('span', 'vrr-small'); s.style.marginTop = 0; s.innerHTML = ''; const sw = h('i'); sw.style.cssText = `display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px;background:${grad(i)[0]}`; s.append(sw, document.createTextNode(`${x.type} ${x.share}%`)); leg.append(s); });
      el.append(leg);
      el._after = () => arcs.forEach(([c, v]) => { c.style.strokeDasharray = v; });
    });
    if (R.avatars_count) add(grad(4), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Avatars'));
      const t = h('h2', 'vrr-h vrr-in vrr-d1'); t.append(document.createTextNode('You wore '), count(R.avatars_count), document.createTextNode(' avatars')); el.append(t);
      if (R.own_avatars) el.append(h('p', 'vrr-p vrr-in vrr-d1', `${nf(R.own_avatars)} of them were uploaded by you.`));
      const row = h('div', 'vrr-cards');
      (R.top_avatars || []).forEach((a, i) => { const c = h('div', 'vrr-card vrr-in vrr-d' + (i + 2)); c.style.cursor = 'default'; c.append(h('div', 'sm', ['Most worn', 'Second', 'Third'][i]), h('div', 'nm', a.name)); const hr = h('div', 'hr'); hr.append(count(a.hours), document.createTextNode(' h')); c.append(hr); row.append(c); });
      el.append(row);
    });
    if (R.people_met) add(grad(5), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'People'));
      const t = h('p', 'vrr-big vrr-in vrr-d1'); t.append(count(R.people_met)); el.append(t);
      el.append(h('p', 'vrr-p vrr-in vrr-d2', 'different people shared an instance with you.'));
      if (R.biggest_crowd) el.append(h('p', 'vrr-p vrr-in vrr-d3', `Your biggest crowd: ${nf(R.biggest_crowd.people)} people at once in ${R.biggest_crowd.world} on ${dl(R.biggest_crowd.date)}.`));
    });
    if (R.friends_now) add(grad(0), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Friends'));
      const t = h('h2', 'vrr-h vrr-in vrr-d1');
      if (R.friends_start != null) t.append(document.createTextNode(`From ${nf(R.friends_start)} to `), count(R.friends_now), document.createTextNode(' friends'));
      else t.append(count(R.friends_now), document.createTextNode(' friends'));
      el.append(t);
      const G = R.friend_growth || [];
      if (G.length > 1) {
        const W = 860, H = 220, m = 20, t0 = +new Date(G[0].date), t1 = +new Date(G[G.length - 1].date) || t0 + 1, lo = Math.min(...G.map((g) => g.friends)), hi = Math.max(...G.map((g) => g.friends));
        const x = (d) => m + ((+new Date(d) - t0) / (t1 - t0 || 1)) * (W - 2 * m), y = (v) => H - m - ((v - lo) / ((hi - lo) || 1)) * (H - 2 * m);
        const svg = svgN('svg', {viewBox: `0 0 ${W} ${H}`, style: 'width:100%;max-width:860px', class: 'vrr-in vrr-d2', role: 'img', 'aria-label': 'Friend count over time'});
        const line = svgN('path', {d: G.map((g, i) => (i ? 'L' : 'M') + x(g.date) + ',' + y(g.friends)).join(''), fill: 'none', stroke: '#fff', 'stroke-width': 4, 'stroke-linejoin': 'round'});
        svg.append(line); el.append(svg);
        el._after = () => { if (reduce() || !line.getTotalLength) return; const L = line.getTotalLength(); line.style.strokeDasharray = L; line.style.strokeDashoffset = L; line.getBoundingClientRect(); line.style.transition = 'stroke-dashoffset 2.2s ease .6s'; line.style.strokeDashoffset = 0; };
      }
      if (R.friends_added != null) el.append(h('p', 'vrr-p vrr-in vrr-d3', `${nf(R.friends_added)} friends added and ${nf(R.friends_removed)} removed since VRCX started watching.`));
    });
    if ((ctx.friends || []).length) add(grad(3), (el) => {
      const F = ctx.friends, ranks = {};
      el.append(h('p', 'vrr-kick vrr-in', 'Everyone'));
      const t = h('h2', 'vrr-h vrr-in vrr-d1'); t.append(document.createTextNode('All '), count(F.length), document.createTextNode(` of your friend${F.length === 1 ? '' : 's'}`)); el.append(t);
      F.forEach((f) => { ranks[f.t || 'Unknown'] = (ranks[f.t || 'Unknown'] || 0) + 1; });
      const leg = h('div', 'vrr-ranks vrr-in vrr-d2');
      Object.keys(TRUST).concat(['Unknown']).filter((k) => ranks[k]).forEach((k) => { const sp = h('span'), dot = h('i'); dot.style.background = TRUST[k] || '#9aa0b4'; sp.append(dot, document.createTextNode(`${nf(ranks[k])} ${k === 'Unknown' ? 'rank unknown' : k}`)); leg.append(sp); });
      el.append(leg);
      el.append(h('p', 'vrr-small vrr-in vrr-d3', 'Every name on your friends list right now, coloured by trust rank. Push them around.'));
      el._after = nameRain(el, F); el.style.alignSelf = 'flex-start'; el.classList.add('vrr-over');
    }, 12000);
    const TF = R.top_friends || [];
    if (TF.length) add(grad(2), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Your people'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', 'The ones you spent the most time with'));
      const row = h('div', 'vrr-cards');
      TF.forEach((p, i) => {
        const c = h('div', 'vrr-card vrr-in vrr-d' + Math.min(5, i + 1)); c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', `Open ${p.name}`);
        c.append(avatar(p), h('div', 'vrr-rank', '#' + (i + 1)), h('div', 'nm', p.name));
        const hr = h('div', 'hr'); hr.append(count(p.hours), document.createTextNode(' h')); c.append(hr, h('div', 'sm', `${nf(p.days)} days together`));
        c.onclick = (ev) => { ev.stopPropagation(); ctx.pick(p.key); }; c.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.stopPropagation(); ctx.pick(p.key); } };
        row.append(c);
      });
      el.append(row); el._fx = 'confetti';
      el.append(h('p', 'vrr-small vrr-in vrr-d5', 'Click anyone to jump to their page in the friend explorer.'));
    }, 9000);
    if (TF.length) numberOne(add, grad(1), 'Your number one', TF[0], ` hours together over ${nf(TF[0].days)} days${TF[0].first ? ', starting ' + dl(TF[0].first) : ''}.`);
    if ((R.closer && R.closer.length) || (R.drifting && R.drifting.length)) add(grad(3), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'The last 90 days'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', 'Who you got closer to, and who you miss'));
      const two = h('div', 'vrr-two');
      const col = (title, list, d) => {
        const c = h('div', 'vrr-in ' + d); c.append(h('h3', null, title));
        list.forEach((p) => { const r = h('div', 'vrr-mv'); r.tabIndex = 0; r.setAttribute('role', 'button'); const tx = h('div'); tx.append(h('b', null, p.name), h('span', null, `${nf(p.before)} h → ${nf(p.after)} h together`)); r.append(avatar(p, 'sm'), tx); r.onclick = (ev) => { ev.stopPropagation(); ctx.pick(p.key); }; c.append(r); });
        if (!list.length) c.append(h('p', 'vrr-small', 'No one this time.'));
        two.append(c);
      };
      col('Growing closer', R.closer || [], 'vrr-d2'); col('Drifting apart', R.drifting || [], 'vrr-d3');
      el.append(two);
      el.append(h('p', 'vrr-small vrr-in vrr-d4', 'Compared with the 90 days before. Maybe send someone an invite.'));
    }, 9000);
    if (R.circles && R.circles.length) add(grad(6), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Your circles'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', `Your friends fall into ${R.circles.length} circles of people who know each other`));
      const box = h('div', 'vrr-bub vrr-in vrr-d1'); el.append(box);
      el._after = () => {
        const W = box.clientWidth || 800, H = box.clientHeight || 380, C = R.circles.slice(0, 8), mx = Math.max(...C.map((c) => c.size));
        // shrink the bubbles until every circle fits
        let scale = 0.3, placed = [];
        for (let tries = 0; tries < 14; tries++, scale *= 0.88) {
          placed = [];
          for (const c of C) {
            const r = Math.max(34, Math.sqrt(c.size / mx) * Math.min(W, H) * scale); let best = null;
            for (let k = 0; k < 900 && !best; k++) {
              const ang = k * 0.5, dist = k * 1.2, x = W / 2 + Math.cos(ang) * dist, y = H / 2 + Math.sin(ang) * dist * 0.7;
              if (x - r < 0 || x + r > W || y - r < 0 || y + r > H) continue;
              if (placed.every((p) => Math.hypot(p.x - x, p.y - y) > p.r + r + 6)) best = {x, y, r};
            }
            if (!best) break; placed.push(best);
          }
          if (placed.length === C.length) break;
        }
        C.forEach((c, i) => {
          const best = placed[i]; if (!best) return; const r = best.r;
          const b = h('div'), [g1, g2] = grad(i);
          b.style.cssText = `left:${best.x - r}px;top:${best.y - r}px;width:${2 * r}px;height:${2 * r}px;background:linear-gradient(135deg,${g1},${g2});transition-delay:${0.2 + i * 0.18}s`;
          const inner = h('div'); inner.style.cssText = 'position:static;transform:none;border:0;padding:0'; inner.append(h('b', null, nf(c.size)));
          if (r > 60) inner.append(document.createTextNode((c.names || []).slice(0, r > 90 ? 3 : 1).join(', ')));
          b.append(inner); b.title = `${c.circle}: ${c.size} friends, including ${(c.names || []).join(', ')}`;
          box.append(b);
        });
      };
    }, 8000);
    const inv = R.invites || {};
    if (Object.keys(inv).length) add(grad(5), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Wanted'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', 'People kept asking for you'));
      const row = h('div', 'vrr-row'); let d = 2;
      [['Invites received', 'invites to join someone'], ['Invite requests', 'people asking to join you'], ['Boops', 'boops']].forEach(([k, label]) => {
        if (inv[k] == null) return; const c = h('div', 'vrr-chip vrr-in vrr-d' + d++), b = h('b'); b.append(count(inv[k])); c.append(b, h('span', null, label)); row.append(c);
      });
      el.append(row);
    });
    if ((R.top_videos || []).length) add(grad(6), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'On the big screen'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', 'Your most played videos'));
      const ol = h('ol', 'vrr-p vrr-in vrr-d2'); ol.style.cssText = 'text-align:left;max-width:640px;margin:10px auto;line-height:1.6';
      R.top_videos.forEach((v) => { const li = h('li', null, `${v.title.startsWith('yt:') ? 'YouTube video ' + v.title.slice(3) : v.title}${v.channel ? ' · ' + v.channel : ''} `); const b = h('b', null, `${nf(v.plays)} plays`); li.append(b); ol.append(li); });
      el.append(ol);
    }, 8000);
    if (R.runs || R.videos) add(grad(8), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Behind the scenes'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', 'The less glamorous numbers'));
      const row = h('div', 'vrr-row'); let d = 2;
      const chip = (v, label) => { const c = h('div', 'vrr-chip vrr-in vrr-d' + d++), b = h('b'); b.append(count(v)); c.append(b, h('span', null, label)); row.append(c); };
      if (R.runs) { chip(R.runs, 'times you launched VRChat (Steam log)'); chip(R.crashes, `crashes, ${Math.round((R.crashes || 0) / R.runs * 100)}% of runs`); }
      if (R.videos) chip(R.videos, `videos played in worlds${R.top_video_site ? ', mostly ' + R.top_video_site : ''}`);
      el.append(row);
    });
    add(grad(0), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'That’s a wrap'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', (R.name ? R.name + ', h' : 'H') + 'ere’s your VRChat in one card'));
      const row = h('div', 'vrr-row');
      const add2 = (v, label, i) => { const c = h('div', 'vrr-chip vrr-in vrr-d' + Math.min(5, 1 + Math.floor(i / 2))); c.append(h('b', null, v), h('span', null, label)); row.append(c); };
      const items = [[nf(R.steam_hours || R.inworld_hours) + ' h', 'in VRChat'], [nf(R.days_played), 'days played'], [nf(R.worlds_count), 'worlds'], [nf(R.avatars_count), 'avatars worn'], [nf(R.people_met), 'people met'], [nf(R.friends_now), 'friends'], [TF[0] ? TF[0].name : '', 'your number one'], [nf(R.streak?.days) + ' days', 'longest streak']];
      items.filter((x) => x[0] && x[0] !== '0').forEach((x, i) => add2(x[0], x[1], i));
      el.append(row);
      const btns = h('div', 'vrr-row vrr-in vrr-d5');
      const again = h('button', 'vrr-btn', 'Watch again'); again.onclick = (ev) => { ev.stopPropagation(); ctx.go(0); };
      const done = h('button', 'vrr-btn', 'Back to the stats'); done.onclick = (ev) => { ev.stopPropagation(); ctx.close(); };
      btns.append(again, done);
      if (ctx.shots) { const sv = h('button', 'vrr-btn go', '📸 Save slides as pictures'); sv.onclick = (ev) => { ev.stopPropagation(); ctx.save(); }; btns.append(sv); }
      el.append(btns); el._fx = 'confetti';
    }, 600000);
    return S;
  }


  const ARW = {up: '▲', down: '▼', swap: '⇄'};
  const changeList = (items, startDelay) => {
    const ul = h('ul', 'vrr-changes');
    (items || []).forEach((c, i) => { const li = h('li', 'vrr-in'); li.style.transitionDelay = (startDelay + i * 0.35) + 's'; const sp = h('span'), m = c.why && /^(Main reason|Also): ([\s\S]*)$/.exec(c.text); if (m) { li.classList.add('why'); sp.append(h('b', null, m[1] + ': '), document.createTextNode(m[2])); } else sp.textContent = c.text; li.append(h('i', null, ARW[c.dir] || '•'), sp); ul.append(li); });
    return ul;
  };
  const peopleRow = (list, cls) => {
    const row = h('div', 'vrr-people ' + (cls || ''));
    (list || []).forEach((p) => { const d = h('div'); d.append(avatar(p, 'sm'), h('div', null, p.name), h('div', 'sm', nf(p.hours) + ' h')); row.append(d); });
    return row;
  };
  function eraBlocks(el, eras) {
    const wrap = h('div', 'vrr-eras vrr-in vrr-d1'), rate = (e) => e.per_week != null ? e.per_week : e.per_day * 7, mx = Math.max(...eras.map(rate)) || 1, blocks = [];
    // narrow screens get the compact captions too (icon + number); the line under the chart names every era
    const many = eras.length > 7 || window.innerWidth < 640, step = Math.min(0.3, 2.5 / eras.length);
    if (many) wrap.style.gap = '3px';
    eras.forEach((e, i) => {
      const col = h('div'); col.style.flex = String(Math.max(1, e.weeks || (e.months || 1) * 4.3));
      const b = h('div', 'blk'), [g1, g2] = grad(i + 2);
      b.style.cssText = `height:${30 + 70 * (rate(e) / mx)}%;background:linear-gradient(180deg,${g1},${g2});transition-delay:${0.5 + i * step}s${many ? ';border-radius:6px 6px 2px 2px' : ''}`;
      b.title = `${e.title}: ${e.label}, ${Math.round(rate(e))} h a week`;
      const cap = h('div', 'cap');
      if (many) { cap.style.textAlign = 'center'; cap.append(h('b', null, e.type ? e.type.icon : String(e.n))); }
      else cap.append(h('b', null, `${e.n}. ${e.title.replace(/^The /, '').replace(/ era( [IVX]+)?$/, '$1')}`), document.createTextNode(e.label));
      const area = h('div', 'area'); area.append(b);
      col.append(area, cap); wrap.append(col); blocks.push(b);
    });
    el.append(wrap);
    return () => blocks.forEach((b) => { b.style.transform = 'scaleY(1)'; });
  }
  function eraSlides(R, add, ctx, S) {
    const E = R.eras || [];
    if (E.length < 2) return;
    let after = 0; // index of the first slide past the eras, set once they are all added
    const skip = () => ctx && ctx.go(after);
    add(grad(4), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Your eras'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', `Your VRChat life so far, in ${E.length} eras`));
      el.append(h('p', 'vrr-p vrr-in vrr-d1', `Found week by week: a new era starts wherever who you played with, where, when or how much shifted and stayed shifted. Wider blocks lasted longer, taller ones mean more hours a week.${E.length > 7 ? ' Shortest: ' + Math.min(...E.map((e) => e.weeks || 0)) + ' weeks. Longest: ' + Math.max(...E.map((e) => e.weeks || 0)) + ' weeks.' : ''}`));
      el._after = eraBlocks(el, E);
      if (ctx) {
        // a long history makes a long review: let them choose
        const row = h('div', 'vrr-choice vrr-in vrr-d3');
        const a = h('button', 'vrr-btn go', `Explore all ${E.length} eras`), b = h('button', 'vrr-btn', 'Skip to the rest of the review →');
        a.onclick = (ev) => { ev.stopPropagation(); ctx.go(ctx.idx() + 1); };
        b.onclick = (ev) => { ev.stopPropagation(); skip(); };
        row.append(a, b); el.append(row);
      }
    }, ctx ? 600000 : 8000);
    E.forEach((e, i) => add(grad(i + 2), (el) => {
      const k = h('p', 'vrr-kick vrr-in', `Era ${e.n} of ${E.length} · ${e.label}`); el.append(k);
      const t = h('h2', 'vrr-h vrr-in vrr-d1', (e.type ? e.type.icon + ' ' : '') + e.title); if (e.tag) t.append(h('span', 'vrr-badge', e.tag)); el.append(t);
      if (e.type) el.append(h('p', 'vrr-p vrr-in vrr-d1', `${e.type.blurb}${(e.types || []).length > 1 ? ' Also: ' + e.types.slice(1).map((x) => x.name).join(', ') + '.' : ''}${e.world_short ? ' Hangout: ' + e.world_short + '.' : ''}`));
      const row = h('div', 'vrr-row');
      [[e.hours, ' h', 'in worlds'], [e.per_day, ' h', 'a day played', '1'], [e.new_worlds, '', 'new worlds found'], [e.added, '', 'friends added']].forEach(([v, u, l, f], j) => {
        const c = h('div', 'vrr-chip vrr-in vrr-d' + (j < 2 ? 1 : 2)), b = h('b'); b.append(count(v, f), document.createTextNode(u)); c.append(b, h('span', null, l)); row.append(c);
      });
      el.append(row);
      if (e.people.length) { const pr = peopleRow(e.people.slice(0, 5)); pr.classList.add('vrr-in', 'vrr-d2'); el.append(pr); }
      if (e.retired && e.retired.length && i < E.length - 1) el.append(h('p', 'vrr-small vrr-in vrr-d2', 'Avatars you last wore in this era: ' + e.retired.map((d) => `${d.name} (${nf(d.hours)} h)`).join(', ')));
      if (e.changes && e.changes.length && i > 0) { el.append(h('p', 'vrr-small vrr-in vrr-d3', (e.why || []).length ? 'Why a new era started here:' : 'What changed:')); const cl = changeList(e.changes.slice(0, Math.min(4, (e.why || []).length + 1) || 4), 1.2); cl.classList.add('tight'); el.append(cl); }
      if (ctx && i < E.length - 1) { const sk = h('button', 'vrr-btn vrr-skip', E.length - 2 === i ? 'Skip the last era →' : `Skip the other ${E.length - 1 - i} eras →`); sk.onclick = (ev) => { ev.stopPropagation(); skip(); }; el.append(sk); }
    }, i > 0 ? 13000 : 8000));
    after = S ? S.length : 0;
  }
  // compact eras strip for the stats page: one row of blocks, one detail panel, reasons on demand
  function erasTimeline(box, eras, opts) {
    opts = opts || {};
    box.replaceChildren();
    if (!eras || !eras.length) { box.textContent = 'Not enough history yet.'; return; }
    const rate = (e) => e.per_week != null ? e.per_week : e.per_day * 7, mx = Math.max(...eras.map(rate)) || 1;
    const el = (tag, css, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; };
    const head = el('div', 'display:flex;align-items:center;gap:10px;margin-bottom:8px;font-size:13px;color:var(--muted)');
    const info = el('span', 'flex:1', eras.length === 1 ? '1 era in these dates.' : `${eras.length} eras. Click a block, or use ← → to step through them.`);
    const nav = (txt, lbl, d) => { const b = el('button', 'border:1px solid var(--line);background:var(--panel);color:var(--ink);border-radius:8px;width:30px;height:28px;cursor:pointer;font:inherit', txt); b.type = 'button'; b.setAttribute('aria-label', lbl); b.onclick = () => pick(cur + d, true); return b; };
    const prevB = nav('‹', 'Previous era', -1), nextB = nav('›', 'Next era', 1);
    head.append(info, prevB, nextB);
    const strip = el('div', `display:flex;gap:${eras.length > 10 ? 3 : 5}px;align-items:flex-end;height:60px;padding-top:4px;overflow:auto hidden;scrollbar-width:thin`);   // blocks keep a tappable width; many eras scroll sideways
    strip.setAttribute('role', 'tablist'); strip.setAttribute('aria-label', 'Eras');
    const axis = el('div', 'display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin-top:4px');
    axis.append(el('span', null, eras[0].label.split(/\s*[–→-]\s*/)[0]), el('span', null, eras[eras.length - 1].label.split(/\s*[–→-]\s*/).pop()));
    const panel = el('div', 'margin-top:12px;padding:10px 0 2px 14px;border-left:4px solid;font-size:13px;line-height:1.5');
    panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-live', 'polite');
    const blocks = eras.map((e, i) => {
      const [g1, g2] = grad(i + 2), b = el('button', `flex:${Math.max(1, e.weeks || (e.months || 1) * 4.3)};min-width:24px;flex-shrink:0;flex-basis:0;height:${45 + 55 * rate(e) / mx}%;border:0;padding:0;border-radius:6px 6px 2px 2px;cursor:pointer;color:#fff;font-size:14px;overflow:hidden;background:linear-gradient(180deg,${g1},${g2});transition:opacity .2s,transform .2s;transform-origin:bottom`);
      b.type = 'button'; b.setAttribute('role', 'tab'); b.title = `${e.n}. ${e.title}: ${e.label}, ${Math.round(rate(e))} h a week`;
      b.textContent = e.type ? e.type.icon : String(e.n);
      b.onclick = () => pick(i, false);
      b.onkeydown = (ev) => { if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { ev.preventDefault(); pick(cur + (ev.key === 'ArrowRight' ? 1 : -1), true); } };
      strip.append(b); return b;
    });
    let cur = eras.length - 1;
    function pick(i, focus) {
      cur = Math.max(0, Math.min(eras.length - 1, i));
      const e = eras[cur], [g1] = grad(cur + 2);
      blocks.forEach((b, k) => { const on = k === cur; b.style.opacity = on ? '1' : '.45'; b.style.transform = on ? 'scaleY(1.06)' : 'none'; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
      if (focus) blocks[cur].focus();
      prevB.disabled = cur === 0; nextB.disabled = cur === eras.length - 1;
      panel.style.borderLeftColor = g1; panel.replaceChildren();
      const t = el('div', 'font-size:16px;font-weight:700;color:var(--ink)', `${e.type ? e.type.icon + ' ' : ''}${e.n}. ${e.title}`);
      if (e.tag) t.append(el('span', 'margin-left:8px;font-size:11px;font-weight:600;padding:2px 8px;border-radius:99px;border:1px solid var(--line);color:var(--muted);vertical-align:2px', e.tag));
      const meta = el('div', 'color:var(--muted)', [e.label, e.weeks ? e.weeks + ' weeks' : '', nf(e.hours) + ' h in worlds', nf(e.per_day, 1) + ' h a day played', e.new_worlds ? nf(e.new_worlds) + ' new worlds' : '', e.added ? '+' + nf(e.added) + ' friends' : ''].filter(Boolean).join(' · '));
      panel.append(t, meta);
      if (e.type && e.type.blurb) panel.append(el('div', 'color:var(--ink)', e.type.blurb));
      const who = el('div', 'color:var(--ink)');
      const ppl = (e.people || []).slice(0, 4);
      who.append(document.createTextNode(ppl.length ? 'With ' : 'Mostly solo'));
      ppl.forEach((p, k) => {
        if (k) who.append(document.createTextNode(k === ppl.length - 1 ? ' and ' : ', '));
        if (opts.onPick && p.key) { const a = el('button', 'border:0;background:none;padding:2px 0;min-height:24px;color:var(--accent);font:inherit;cursor:pointer;text-decoration:underline dotted', p.name); a.type = 'button'; a.title = `Open ${p.name} in the friend explorer`; a.onclick = () => opts.onPick(p.key); who.append(a); }
        else who.append(document.createTextNode(p.name));
      });
      if (e.world_short || e.world) who.append(document.createTextNode(` · hangout: ${e.world_short || e.world}`));
      panel.append(who);
      const why = cur > 0 ? (e.changes || []).slice(0, Math.max(1, (e.why || []).length + 1)) : [];
      if (why.length) {
        const d = el('details', 'margin-top:6px'), sm = el('summary', 'cursor:pointer;color:var(--accent);font-weight:600', `Why this era started (${why.length} reason${why.length === 1 ? '' : 's'})`);
        d.append(sm);
        why.forEach((x) => { const r = el('div', `margin:3px 0 0 4px;color:var(--ink);opacity:${x.why ? 1 : 0.75}`, (ARW[x.dir] || '•') + ' ' + x.text.replace(/^(Main reason|Also): /, '')); d.append(r); });
        panel.append(d);
      } else if (cur === 0) panel.append(el('div', 'margin-top:6px;color:var(--muted)', 'Where your logs begin.'));
    }
    box.append(head, strip, axis, panel);
    pick(cur, false);
  }

  function monthSlides(M, ctx) {
    const S = [], add = (colors, build, ms) => S.push({colors, build, ms: ms || 7000});
    const hue0 = Number(M.month.slice(5, 7)) - 1;
    add(grad(hue0), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Monthly review'));
      el.append(h('p', 'vrr-year mo vrr-in vrr-d1', M.label));
      if ((M.vibe || []).length) el.append(h('p', 'vrr-p vrr-in vrr-d2', `This month’s vibe: ${M.vibe[0].icon} ${M.vibe[0].name}${M.vibe[1] ? ', with a bit of ' + M.vibe[1].name : ''}. ${M.vibe[0].blurb}`));
      if ((M.eras_in || []).length > 1) el.append(h('p', 'vrr-small vrr-in vrr-d3', `This month spanned ${M.eras_in.length} eras: ${M.eras_in.map((x) => x.icon + ' ' + x.title).join(', ')}.`));
      else if (M.era_title) el.append(h('p', 'vrr-small vrr-in vrr-d3', `Part of era ${M.era}: ${M.era_title}.`));
      if (M.partial) el.append(h('p', 'vrr-small vrr-in vrr-d3', 'This month is still going, so it only counts the days logged so far.'));
      el._fx = 'confetti';
    }, 5000);
    add(grad(hue0 + 1), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Time in worlds'));
      const b = h('p', 'vrr-big vrr-in vrr-d1'); b.append(count(M.hours), document.createTextNode(' h')); el.append(b);
      el.append(h('p', 'vrr-p vrr-in vrr-d2', `on ${M.days_played} of ${M.days_in_month} days, about ${nf(M.per_day, 1)} h each day you played.`));
      const d = (M.changes || []).find((c) => /time in worlds/.test(c.text));
      if (d) { const ul = changeList([d], 1.2); el.append(ul); }
    });
    if (M.daily && M.daily.some((x) => x)) add(grad(hue0 + 2), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Day by day'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', M.busiest_day ? `Biggest day: ${dl(M.busiest_day.date)}, ${nf(M.busiest_day.hours, 1)} h` : 'Your days'));
      const svg = monthCal(M), st = svg._streak; el.append(svg);
      const off = M.days_in_month - M.days_played, bits = [`${M.days_played} of ${M.days_in_month} days played, ${off} day${off === 1 ? '' : 's'} off.`];
      if (st[0] > 1) bits.push(`Longest streak: ${st[0]} days (gold outline).`);
      if (M.busiest_day) bits.push('Biggest day glows.');
      el.append(h('p', 'vrr-small vrr-in vrr-d4', bits.join(' ') + ' Brighter = more hours.'));
      el._after = () => svg.classList.add('go');
    }, 7500);
    if (M.clock && M.clock.some((x) => x)) add(grad(6), (el) => {
      const H = M.clock, peak = H.indexOf(Math.max(...H)), tot = H.reduce((a, b) => a + b, 0) || 1, night = H.slice(0, 6).reduce((a, b) => a + b, 0) / tot * 100;
      el.append(h('p', 'vrr-kick vrr-in', 'Your clock this month'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', `Peak hour: ${hl(peak)}`));
      const svg = clockSvg(H, 320);
      el.append(svg, h('p', 'vrr-p vrr-in vrr-d3', `${Math.round(night)}% of it between midnight and 6 am.`));
      el._after = svg._go;
    });
    if (M.top_worlds && M.top_worlds.length) add(grad(3), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Worlds'));
      const t = h('h2', 'vrr-h vrr-in vrr-d1'); t.append(count(M.worlds_count), document.createTextNode(' worlds')); if (M.new_worlds) t.append(document.createTextNode(', '), count(M.new_worlds), document.createTextNode(' of them new')); el.append(t);
      const go = race(el, M.top_worlds, '1', 700);
      if (M.top_new_world) el.append(h('p', 'vrr-small vrr-in vrr-d4', `Best new find: ${M.top_new_world}.`));
      el._after = go;
    }, 8000);
    if (M.people_seen) add(grad(5), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'People'));
      const b = h('p', 'vrr-big vrr-in vrr-d1'); b.append(count(M.people_seen)); el.append(b);
      el.append(h('p', 'vrr-p vrr-in vrr-d2', M.people_new ? `people shared an instance with you, ${nf(M.people_new)} of them for the first time ever.` : 'people shared an instance with you, all of them people you’d met before.'));
      if (M.biggest_crowd) el.append(h('p', 'vrr-p vrr-in vrr-d3', `Biggest crowd: ${nf(M.biggest_crowd.people)} at once in ${M.biggest_crowd.world}, ${dl(M.biggest_crowd.date)}.`));
    });
    if (M.top_people && M.top_people.length) add(grad(2), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Your people this month'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', `${M.top_people[0].name} was your most-seen person`));
      const row = h('div', 'vrr-cards');
      M.top_people.forEach((p, i) => {
        const c = h('div', 'vrr-card vrr-in vrr-d' + Math.min(5, i + 1)); c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', `Open ${p.name}`);
        c.append(avatar(p), h('div', 'vrr-rank', '#' + (i + 1)), h('div', 'nm', p.name));
        const hr = h('div', 'hr'); hr.append(count(p.hours, '1'), document.createTextNode(' h')); c.append(hr);
        const mv = p.move === 'new' ? 'NEW' : p.move > 0 ? '▲ ' + p.move : p.move < 0 ? '▼ ' + Math.abs(p.move) : p.move === 0 ? '= same spot' : '';
        if (mv) c.append(h('div', 'vrr-mv-badge', mv));
        c.onclick = (ev) => { ev.stopPropagation(); ctx.pick(p.key); }; c.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.stopPropagation(); ctx.pick(p.key); } };
        row.append(c);
      });
      el.append(row); el._fx = 'confetti';
    }, 9000);
    if ((M.top_people || []).length) numberOne(add, grad(1), 'Your number one this month', M.top_people[0], ` hours together in ${M.label.split(' ')[0]}.`);
    if ((M.added && M.added.length) || (M.removed && M.removed.length)) add(grad(0), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Friends list'));
      const t = h('h2', 'vrr-h vrr-in vrr-d1'); t.append(document.createTextNode('+'), count(M.added.length), document.createTextNode(' new friends')); el.append(t);
      el._after = nameRain(el, M.added.map((n) => ({n, t: ctx.trust[n] || ''}))); el.style.alignSelf = 'flex-start'; el.classList.add('vrr-over');
      if (M.removed.length) el.append(h('p', 'vrr-small vrr-in vrr-d3', `${M.removed.length} removed: ${M.removed.slice(0, 8).join(', ')}${M.removed.length > 8 ? '…' : ''}`));
      if (M.friends_end != null) el.append(h('p', 'vrr-p vrr-in vrr-d4', `You ended the month with ${nf(M.friends_end)} friends.`));
    });
    if (M.last_worn_count) add(grad(4), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', M.partial ? 'Current rotation' : 'Put down'));
      const t = h('h2', 'vrr-h vrr-in vrr-d1'); t.append(count(M.last_worn_count), document.createTextNode(M.partial ? ` avatar${M.last_worn_count === 1 ? '' : 's'} worn lately` : ` avatar${M.last_worn_count === 1 ? '' : 's'} worn for the last time (so far)`)); el.append(t);
      const row = h('div', 'vrr-cards');
      (M.last_worn || []).forEach((a, i) => { const c = h('div', 'vrr-card vrr-in vrr-d' + (i + 2)); c.style.cursor = 'default'; c.append(h('div', 'nm', a.name)); const hr = h('div', 'hr'); hr.append(count(a.hours), document.createTextNode(' h')); c.append(hr, h('div', 'sm', 'worn in total, all time')); row.append(c); });
      el.append(row);
    });
    if (M.changes && M.changes.length) add(grad(7), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'What changed'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', 'Compared with the month before'));
      el.append(changeList(M.changes, 0.6));
    }, 9000);
    add(grad(hue0), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'That was'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', M.label));
      const row = h('div', 'vrr-row');
      [[nf(M.hours) + ' h', 'in worlds'], [M.days_played + ' / ' + M.days_in_month, 'days played'], [nf(M.worlds_count), 'worlds'], [nf(M.people_seen), 'people'], [M.top_people[0] ? M.top_people[0].name : '', 'most-seen'], ['+' + (M.added || []).length, 'friends']]
        .filter((x) => x[0]).forEach((x, i) => { const c = h('div', 'vrr-chip vrr-in vrr-d' + Math.min(4, 1 + Math.floor(i / 2))); c.append(h('b', null, x[0]), h('span', null, x[1])); row.append(c); });
      el.append(row);
      const btns = h('div', 'vrr-row vrr-in vrr-d5'), ms = ctx.months.map((m) => m.month), i = ms.indexOf(M.month);
      const mk = (txt, fn) => { const b = h('button', 'vrr-btn', txt); b.onclick = (ev) => { ev.stopPropagation(); fn(); }; btns.append(b); };
      if (i > 0) mk('← ' + ctx.months[i - 1].label, () => ctx.month(ms[i - 1]));
      mk('Watch again', () => ctx.go(0));
      if (i >= 0 && i < ms.length - 1) mk(ctx.months[i + 1].label + ' →', () => ctx.month(ms[i + 1]));
      mk('Back to the stats', () => ctx.close());
      if (ctx.shots) { mk('📸 Save slides as pictures', () => ctx.save()); btns.lastChild.classList.add('go'); }
      el.append(btns); el._fx = 'confetti';
    }, 600000);
    return S;
  }

  // ---------- motion layer: drifting particles that follow the pointer, warp on slide change, confetti ----------
  function fxLayer(root) {
    const cv = h('canvas', 'vrr-fx'), g = cv.getContext && cv.getContext('2d');
    const api = {el: cv, warp() {}, burst() {}, tint() {}};
    if (!g || reduce()) return api;
    let W = 0, H = 0, dpr = 1, warp = 0, mx = 0.5, my = 0.5, tint = '#ffffff';
    const stars = [], bits = [];
    const size = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = root.clientWidth; H = root.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
    size(); window.addEventListener('resize', size);
    for (let i = 0; i < 110; i++) stars.push({x: Math.random(), y: Math.random(), z: 0.2 + Math.random() * 0.8, tw: Math.random() * 6.28});
    root.addEventListener('pointermove', (ev) => { mx = ev.clientX / Math.max(1, W); my = ev.clientY / Math.max(1, H); });
    const frame = () => {
      if (!root.isConnected) { window.removeEventListener('resize', size); return; }
      // the layer is built before the overlay joins the page (size 0), so match it to the overlay every frame
      if (root.clientWidth !== W || root.clientHeight !== H) size();
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      warp *= 0.94;
      const cx = W / 2, cy = H / 2, sp = 0.00012 + warp * 0.02;
      for (const s of stars) {
        // drift outward from the centre; warp turns them into streaks
        const dx = s.x - 0.5, dy = s.y - 0.5;
        s.x += dx * sp * s.z * 60 + 0.00004; s.y += dy * sp * s.z * 60 - 0.00008 * s.z; s.tw += 0.03;
        if (s.x < -0.05 || s.x > 1.05 || s.y < -0.05 || s.y > 1.05) { s.x = 0.5 + (Math.random() - 0.5) * 0.3; s.y = 0.5 + (Math.random() - 0.5) * 0.3; }
        const px = s.x * W + (mx - 0.5) * -40 * s.z, py = s.y * H + (my - 0.5) * -40 * s.z, a = (0.25 + 0.5 * s.z) * (0.75 + 0.25 * Math.sin(s.tw));
        g.globalAlpha = a; g.strokeStyle = g.fillStyle = tint;
        if (warp > 0.05) { g.lineWidth = 1 + s.z * 1.5; g.beginPath(); g.moveTo(px, py); g.lineTo(px - (px - cx) * warp * 0.25 * s.z, py - (py - cy) * warp * 0.25 * s.z); g.stroke(); }
        else { g.beginPath(); g.arc(px, py, 0.6 + s.z * 1.6, 0, 6.283); g.fill(); }
      }
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]; b.vy += 0.16; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.r += b.vr; b.life -= 1;
        if (b.life <= 0 || b.y > H + 20) { bits.splice(i, 1); continue; }
        g.globalAlpha = Math.min(1, b.life / 40); g.fillStyle = b.c; g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, Math.cos(b.r * 1.7)); g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.restore();
      }
      g.globalAlpha = 1;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    api.warp = (k) => { warp = Math.min(1, warp + (k || 0.9)); };
    api.tint = (c) => { tint = c || '#fff'; };
    api.burst = (colors, n) => {
      const cs = (colors || []).concat(['#ffffff', '#ffe066', '#ff6b9d', '#6bd3ff']);
      for (let k = 0; k < 2; k++) {
        const ox = k ? W * 0.85 : W * 0.15;
        for (let i = 0; i < (n || 70); i++) { const ang = -Math.PI / 2 + (k ? -1 : 1) * (0.2 + Math.random() * 0.7); const v = 7 + Math.random() * 9; bits.push({x: ox, y: H + 10, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v * 1.25, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, w: 6 + Math.random() * 6, h: 9 + Math.random() * 8, c: cs[Math.floor(Math.random() * cs.length)], life: 140 + Math.random() * 60}); }
      }
    };
    return api;
  }
  // split headline text into words that rise in one after another
  function wordify(node) {
    if (reduce()) return;
    const base = parseFloat(getComputedStyle(node).transitionDelay) || 0;
    let i = 0;
    [...node.childNodes].forEach((c) => {
      if (c.nodeType === 3) {
        const parts = c.textContent.split(/(\s+)/), frag = document.createDocumentFragment();
        parts.forEach((w) => { if (!w) return; if (/^\s+$/.test(w)) { frag.append(document.createTextNode(w)); return; } const sp = h('span', 'vrr-w', w); sp.style.transitionDelay = (base + 0.15 + i++ * 0.07) + 's'; frag.append(sp); });
        c.replaceWith(frag);
      } else if (c.nodeType === 1 && !c.classList.contains('vrr-badge')) { c.classList.add('vrr-w'); c.style.transitionDelay = (base + 0.15 + i++ * 0.07) + 's'; }
    });
  }
  // cards lean toward the pointer
  function tilt(el) {
    if (reduce()) return;
    el.querySelectorAll('.vrr-card,.vrr-chip').forEach((c) => {
      c.addEventListener('pointermove', (ev) => { const r = c.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5; c.style.transition = 'transform .12s ease-out,background .2s'; c.style.transform = `perspective(700px) rotateY(${x * 16}deg) rotateX(${-y * 16}deg) translateY(-4px) scale(1.04)`; });
      c.addEventListener('pointerleave', () => { c.style.transition = 'transform .5s cubic-bezier(.3,1.5,.5,1),background .2s'; c.style.transform = ''; });
    });
  }
  const clockSvg = (Hrs, W) => {
    const C = W / 2, r0 = W * 0.15, r1 = C - 22, mx = Math.max(...Hrs) || 1, peak = Hrs.indexOf(Math.max(...Hrs));
    const svg = svgN('svg', {viewBox: `0 0 ${W} ${W}`, width: Math.min(W, window.innerWidth - 60), class: 'vrr-in vrr-d2', role: 'img', 'aria-label': `Hours by hour of day; peak at ${hl(peak)}`});
    svg.append(svgN('circle', {cx: C, cy: C, r: r0 - 6, fill: 'rgba(255,255,255,.08)'}));
    Hrs.forEach((v, i) => {
      const a = (i / 24) * 2 * Math.PI - Math.PI / 2, a2 = a + (2 * Math.PI / 24) * 0.8, rr = r0 + (r1 - r0) * (v / mx), pt = (rad, ang) => `${C + rad * Math.cos(ang)},${C + rad * Math.sin(ang)}`;
      const path = svgN('path', {d: `M${pt(r0, a)} L${pt(rr, a)} A${rr},${rr} 0 0 1 ${pt(rr, a2)} L${pt(r0, a2)} A${r0},${r0} 0 0 0 ${pt(r0, a)}Z`, fill: i === peak ? '#fff' : 'rgba(255,255,255,.55)'});
      path.style.transformOrigin = `${C}px ${C}px`; path.style.transition = `transform .9s cubic-bezier(.3,1.5,.5,1) ${0.6 + i * 0.05}s`; path.style.transform = 'scale(.15) rotate(-30deg)'; svg.append(path);
      if (i % 6 === 0) { const t = svgN('text', {x: C + (r0 - 20) * Math.cos(a + 0.13), y: C + (r0 - 20) * Math.sin(a + 0.13) + 4, 'text-anchor': 'middle', 'font-size': 10}); t.textContent = hl(i); svg.append(t); }
    });
    svg._go = () => svg.querySelectorAll('path').forEach((p) => { p.style.transform = 'none'; });
    return svg;
  };
  const race = (el, list, fmt, delay, imgs) => {
    const box = h('div', 'vrr-race vrr-in vrr-d2'), mx = (list[0] && list[0].hours) || 1, fills = [];
    list.forEach((w, i) => {
      const row = h('div'), bar = h('div', 'bar'), f = h('div', 'fill'), [a, b] = grad(i + 3), img = (imgs || WIMGS)[w.name] || WIMGS[w.name];
      f.style.background = img && /^(https:|data:image\/)/.test(img) ? `linear-gradient(90deg,rgba(0,0,0,.45),rgba(0,0,0,.1)),url("${img.replace(/"/g, '%22')}") center/cover` : `linear-gradient(90deg,${a},${b})`; bar.append(f, h('span', 'lbl', w.name));
      const st = h('strong'); st.append(count(w.hours, fmt), document.createTextNode(' h')); row.append(h('em', null, '#' + (i + 1)), bar, st); box.append(row); fills.push([f, w.hours / mx]);
    });
    el.append(box);
    return () => fills.forEach(([f, k], i) => setTimeout(() => { f.style.width = Math.max(8, k * 100) + '%'; }, (delay || 600) + i * 200));
  };

  // the name rain lives in name_rain.js (window.VRRain)
  const TRUST = window.VRRain ? window.VRRain.TRUST : {};
  const nameRain = (el, items) => (window.VRRain ? window.VRRain.mount(el, items) : () => {});

  // monthly hours as rising bars, the best month crowned (year and lifetime reviews)
  function monthBars(el, list, bestKey, label) {
    const wrap = h('div', 'vrr-mbars vrr-in vrr-d1'), mx = Math.max(...list.map((m) => m.hours)) || 1, bars = [], every = Math.ceil(list.length / 12);
    if (list.length > 16) wrap.style.gap = '3px';
    list.forEach((m, i) => {
      const col = h('div'), crown = h('em', null, m.month === bestKey ? '👑' : ''), b = h('i');
      const pct = Math.max(1, m.hours / mx * 82); b.style.height = `calc((100% - 24px) * ${pct / 100})`; crown.style.bottom = `calc((100% - 24px) * ${pct / 100} + 30px)`; if (!m.hours) b.style.opacity = '.15'; if (m.month === bestKey) b.className = 'best';
      if (list.length > 16) b.style.borderRadius = '6px 6px 2px 2px';
      b.style.transitionDelay = (0.4 + i * Math.min(0.09, 1.6 / list.length)) + 's'; b.title = `${m.month}: ${nf(m.hours)} h`;
      col.append(crown, b, h('span', null, i % every === 0 || m.month === bestKey ? label(m, i) : '')); wrap.append(col); bars.push(b);
    });
    el.append(wrap);
    return () => bars.forEach((b) => { b.style.transform = 'scaleY(1)'; });
  }
  // one month as a calendar page: same look as the year calendar, with that month's streak and biggest day
  function monthCal(M) {
    const first = new Date(M.month + '-01T12:00'), off = (first.getDay() + 6) % 7, D = M.daily, mx = Math.max(...D) || 1;
    let best = [0, 0, 0], run = 0;
    D.forEach((v, i) => { run = v ? run + 1 : 0; if (run > best[0]) best = [run, i - run + 1, i]; });
    const cs = 46, rows = Math.ceil((off + D.length) / 7), W = 7 * cs, Hh = rows * cs + 22;
    const svg = svgN('svg', {viewBox: `0 0 ${W} ${Hh}`, class: 'vrr-cal mo vrr-in vrr-d1', role: 'img', 'aria-label': `Hours in VRChat on each day of ${M.label}`});
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((d, i) => { const t = svgN('text', {x: i * cs + cs / 2, y: 13, 'text-anchor': 'middle', 'font-size': 11}); t.textContent = d; svg.append(t); });
    const hot = M.busiest_day ? Number(M.busiest_day.date.slice(8)) - 1 : -1;
    D.forEach((v, i) => {
      const col = (off + i) % 7, row = Math.floor((off + i) / 7), x = col * cs + 2, y = 22 + row * cs + 2;
      const r = svgN('rect', {x, y, width: cs - 5, height: cs - 5, rx: 8, fill: v ? `rgba(255,255,255,${0.22 + 0.78 * Math.sqrt(v / mx)})` : 'rgba(255,255,255,.09)'});
      if (best[0] > 1 && i >= best[1] && i <= best[2]) { r.setAttribute('stroke', '#ffe066'); r.setAttribute('stroke-width', '2'); }
      if (i === hot) { r.setAttribute('class', 'hot'); r.setAttribute('stroke', '#fff'); r.setAttribute('stroke-width', '3'); }
      r.style.transitionDelay = (0.3 + row * 0.12 + col * 0.04) + 's';
      const tt = svgN('title', {}); tt.textContent = `${dl(M.month + '-' + String(i + 1).padStart(2, '0'))}: ${nf(v, 1)} h`; r.append(tt); svg.append(r);
      const n = svgN('text', {x: x + 6, y: y + 14, 'font-size': 10, 'font-weight': 700, 'pointer-events': 'none'}); n.style.fill = (i === hot || (v && 0.22 + 0.78 * Math.sqrt(v / mx) > 0.55)) ? 'rgba(0,0,0,.6)' : 'rgba(255,255,255,.8)'; n.textContent = i + 1; svg.append(n);
    });
    svg._streak = best;
    return svg;
  }
  // the spotlight slide for the person you spent the most time with
  function numberOne(add, colors, kick, p, line) {
    add(colors, (el) => {
      el.append(h('p', 'vrr-kick vrr-in', kick));
      const a = avatar(p, 'xl'); a.classList.add('vrr-in', 'vrr-d1'); el.append(a);
      el.append(h('h2', 'vrr-h vrr-in vrr-d2', p.name));
      const b = h('p', 'vrr-p vrr-in vrr-d3'); b.append(count(p.hours, p.hours < 20 ? '1' : '0'), document.createTextNode(line)); el.append(b);
      if (p.world) el.append(h('p', 'vrr-p vrr-in vrr-d4', `Your spot: ${p.world}.${p.avatar ? ' Last seen wearing ' + p.avatar + '.' : ''}`));
      el._fx = 'confetti';
    }, 8000);
  }
  // one year as a GitHub-style calendar: brighter = more hours, gold = streak, glowing = biggest day
  function yearCal(year, daily, streak, busiest, firstDay, maxH) {
    const start = new Date(year + '-01-01T12:00'), off = start.getDay(), last = new Date(year + '-12-31T12:00'), nDays = Math.round((last - start) / 864e5) + 1;
    const cs = 14, W = 54 * cs, Hh = 7 * cs + 22, vals = Object.values(daily), mx = maxH || Math.max(...vals) || 1, today = new Date().toISOString().slice(0, 10);
    const svg = svgN('svg', {viewBox: `0 0 ${W} ${Hh}`, class: 'vrr-cal vrr-in vrr-d1', role: 'img', 'aria-label': `Hours in VRChat on each day of ${year}`});
    const inStreak = (k) => streak && k >= streak.start && k <= streak.end;
    for (let i = 0; i < nDays; i++) {
      const dt = new Date(start); dt.setDate(dt.getDate() + i); const k = dt.toISOString().slice(0, 10); if (k > today) break;
      const col = Math.floor((i + off) / 7), row = (i + off) % 7, v = daily[k] || 0, pre = firstDay && k < firstDay;
      const r = svgN('rect', {x: col * cs + 1, y: 20 + row * cs + 1, width: cs - 2.5, height: cs - 2.5, rx: 3, fill: v ? `rgba(255,255,255,${0.22 + 0.78 * Math.sqrt(v / mx)})` : pre ? 'rgba(255,255,255,.03)' : 'rgba(255,255,255,.09)'});
      if (inStreak(k)) { r.setAttribute('stroke', '#ffe066'); r.setAttribute('stroke-width', '1.2'); }
      if (busiest && k === busiest.date) { r.setAttribute('class', 'hot'); r.setAttribute('stroke', '#fff'); r.setAttribute('stroke-width', '2'); }
      r.style.transitionDelay = (0.3 + col * 0.045 + row * 0.015) + 's';
      const t = svgN('title', {}); t.textContent = `${dl(k)}: ${nf(v, 1)} h`; r.append(t); svg.append(r);
      if (dt.getDate() === 1) { const tx = svgN('text', {x: col * cs + 1, y: 12, 'font-size': 11}); tx.textContent = dt.toLocaleDateString(undefined, {month: 'short'}); svg.append(tx); }
    }
    return svg;
  }
  function yearSlides(Y, ctx) {
    const S = [], add = (colors, build, ms) => S.push({colors, build, ms: ms || 7000});
    const hue0 = Number(Y.year) % HUES.length, MN = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
    add(grad(hue0), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Year review'));
      const big = h('p', 'vrr-year vrr-in vrr-d1'), digits = String(Y.year).split('').map((d) => { const sp = h('span', null, d); big.append(sp); return sp; });
      el.append(big);
      if ((Y.vibe || []).length) el.append(h('p', 'vrr-p vrr-in vrr-d3', `The year of the ${Y.vibe[0].icon} ${Y.vibe[0].name}. ${Y.vibe[0].blurb}`));
      if (Y.partial) el.append(h('p', 'vrr-small vrr-in vrr-d4', 'This year is still going, so it counts the days logged so far.'));
      el._fx = 'confetti';
      el._after = () => {
        if (reduce()) return;
        digits.forEach((sp, i) => { let n = 0; const real = sp.textContent; const t = setInterval(() => { sp.textContent = String(Math.floor(Math.random() * 10)); sp.style.transform = `translateY(${(Math.random() - 0.5) * 12}px)`; if (++n > 10 + i * 6) { clearInterval(t); sp.textContent = real; sp.style.transform = 'none'; } }, 55); });
      };
    }, 5500);
    add(grad(hue0 + 1), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Time in worlds'));
      const b = h('p', 'vrr-big vrr-in vrr-d1'); b.append(count(Y.hours), document.createTextNode(' h')); el.append(b);
      el.append(h('p', 'vrr-p vrr-in vrr-d2', `across ${Y.days_played} of ${Y.days_in_year} days${Y.first_day && Y.first_day.slice(5) !== '01-01' ? ' since your logs began on ' + dl(Y.first_day) : ''}. That’s ${nf(Y.hours / 24, 1)} full days, about ${nf(Y.per_day, 1)} h on each day you played.`));
      const d = (Y.changes || []).find((c) => /time in worlds/.test(c.text)); if (d) el.append(changeList([d], 1.4));
    });
    if (Y.daily && Object.keys(Y.daily).length) add(grad(hue0 + 2), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Every day of ' + Y.year));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', Y.streak && Y.streak.days > 1 ? `Longest streak: ${Y.streak.days} days in a row` : `${Y.days_played} days in VRChat`));
      const svg = yearCal(Y.year, Y.daily, Y.streak, Y.busiest_day, Y.first_day);
      el.append(svg);
      const bits = []; if (Y.busiest_day) bits.push(`Biggest day: ${dl(Y.busiest_day.date)}, ${nf(Y.busiest_day.hours, 1)} h (the glowing square).`); if (Y.streak && Y.streak.days > 1) bits.push(`Streak (gold outline): ${dl(Y.streak.start)} → ${dl(Y.streak.end)}.`);
      el.append(h('p', 'vrr-small vrr-in vrr-d4', bits.join(' ') + ' Brighter = more hours.'));
      el._after = () => svg.classList.add('go');
    }, 9500);
    if ((Y.months || []).some((m) => m.hours)) add(grad(7), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Month by month'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', `${Y.best_month.label.split(' ')[0]} was your biggest month: ${nf(Y.best_month.hours)} h`));
      el._after = monthBars(el, Y.months, Y.best_month.month, (m, i) => MN[i]);
    }, 7500);
    if (Y.clock && Y.clock.some((x) => x)) add(grad(6), (el) => {
      const H = Y.clock, peak = H.indexOf(Math.max(...H)), tot = H.reduce((a, b) => a + b, 0) || 1, night = H.slice(0, 6).reduce((a, b) => a + b, 0) / tot * 100;
      el.append(h('p', 'vrr-kick vrr-in', 'Your clock in ' + Y.year));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', night > 40 ? 'Night owl, all year long' : `Peak hour: ${hl(peak)}`));
      const svg = clockSvg(H, 320); el.append(svg, h('p', 'vrr-p vrr-in vrr-d3', `${Math.round(night)}% of your time in worlds was between midnight and 6 am.`));
      el._after = svg._go;
    });
    if ((Y.top_worlds || []).length) add(grad(3), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Worlds'));
      const t = h('h2', 'vrr-h vrr-in vrr-d1'); t.append(count(Y.worlds_count), document.createTextNode(' worlds')); if (Y.new_worlds) t.append(document.createTextNode(', '), count(Y.new_worlds), document.createTextNode(' of them new')); el.append(t);
      el._after = race(el, Y.top_worlds, '1', 700);
      if (Y.top_new_world) el.append(h('p', 'vrr-small vrr-in vrr-d4', `Best new find: ${Y.top_new_world}.`));
    }, 8500);
    if ((Y.top_people || []).length) add(grad(2), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Your people of ' + Y.year));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', `${Y.top_people[0].name} was your number one`));
      const row = h('div', 'vrr-cards');
      Y.top_people.forEach((p, i) => {
        const c = h('div', 'vrr-card vrr-in vrr-d' + Math.min(5, i + 1)); c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', `Open ${p.name}`);
        c.append(avatar(p), h('div', 'vrr-rank', '#' + (i + 1)), h('div', 'nm', p.name));
        const hr = h('div', 'hr'); hr.append(count(p.hours), document.createTextNode(' h')); c.append(hr);
        const mv = p.move === 'new' ? (ctx.years.length > 1 && Y !== ctx.years[0] ? 'NEW' : '') : p.move > 0 ? '▲ ' + p.move : p.move < 0 ? '▼ ' + Math.abs(p.move) : p.move === 0 ? '= same spot' : '';
        if (mv) c.append(h('div', 'vrr-mv-badge', mv));
        c.onclick = (ev) => { ev.stopPropagation(); ctx.pick(p.key); }; c.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.stopPropagation(); ctx.pick(p.key); } };
        row.append(c);
      });
      el.append(row); el._fx = 'confetti';
    }, 9500);
    if ((Y.top_people || []).length) numberOne(add, grad(1), 'Your number one of ' + Y.year, Y.top_people[0], ` hours together in ${Y.year}.`);
    if (Y.people_new || Y.biggest_crowd) add(grad(5), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'New faces'));
      const b = h('p', 'vrr-big vrr-in vrr-d1'); b.append(count(Y.people_new)); el.append(b);
      el.append(h('p', 'vrr-p vrr-in vrr-d2', 'people shared an instance with you for the first time ever.'));
      if (Y.biggest_crowd) el.append(h('p', 'vrr-p vrr-in vrr-d3', `Biggest crowd: ${nf(Y.biggest_crowd.people)} people at once in ${Y.biggest_crowd.world}, ${dl(Y.biggest_crowd.date)}.`));
    });
    if ((Y.added || []).length || (Y.removed || []).length) add(grad(0), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Friends list'));
      const t = h('h2', 'vrr-h vrr-in vrr-d1'); t.append(document.createTextNode('+'), count(Y.added.length), document.createTextNode(' new friends')); el.append(t);
      if (Y.friends_end != null) { const r = h('p', 'vrr-p vrr-in vrr-d1'); r.append(document.createTextNode(Y.friends_start != null ? `${nf(Y.friends_start)} → ` : 'You ended the year with '), count(Y.friends_end), document.createTextNode(' friends')); el.append(r); }
      el._after = nameRain(el, Y.added.map((n) => ({n, t: ctx.trust[n] || ''}))); el.style.alignSelf = 'flex-start'; el.classList.add('vrr-over');
      if (Y.removed.length) el.append(h('p', 'vrr-small vrr-in vrr-d5', `${Y.removed.length} removed along the way.`));
    }, 9000);
    const yE = (ctx.eras || []).filter((e) => (Y.eras_in || []).some((x) => x.n === e.n));
    if (yE.length) add(grad(4), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Eras'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', yE.length === 1 ? `${Y.year} was one long era: ${yE[0].title}` : `${Y.year} had ${yE.length} eras`));
      el._after = eraBlocks(el, yE);
      if (yE.length > 1) el.append(h('p', 'vrr-small vrr-in vrr-d3', yE.map((e) => (e.type ? e.type.icon + ' ' : '') + e.title.replace(/^The /, '')).join(' → ')));
    }, 8500);
    if ((Y.vibe || []).length) add(grad(5), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'Your ' + Y.year + ' type'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', `${Y.vibe[0].icon} ${Y.vibe[0].name}`));
      el.append(h('p', 'vrr-p vrr-in vrr-d1', Y.vibe[0].blurb));
      const row = h('div', 'vrr-row'); Y.vibe.slice(1).forEach((t, i) => { const c = h('div', 'vrr-chip vrr-in vrr-d' + (i + 2)); c.append(h('b', null, `${t.icon} ${t.name}`), h('span', null, t.blurb)); row.append(c); }); el.append(row);
      el.append(h('p', 'vrr-small vrr-in vrr-d4', 'Compared with your lifetime: what stood out about this year.'));
    }, 8000);
    if ((Y.changes || []).length > 1) add(grad(7), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'What changed'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', `${Y.year} compared with ${Number(Y.year) - 1}`));
      el.append(changeList(Y.changes, 0.6));
    }, 9000);
    add(grad(hue0), (el) => {
      el.append(h('p', 'vrr-kick vrr-in', 'That was'));
      el.append(h('h2', 'vrr-h vrr-in vrr-d1', Y.year + (Y.partial ? ', so far' : '')));
      const row = h('div', 'vrr-row');
      [[nf(Y.hours) + ' h', 'in worlds'], [Y.days_played + ' days', 'played'], [Y.streak ? Y.streak.days + ' days' : '', 'best streak'], [nf(Y.worlds_count), 'worlds'], [Y.top_people[0] ? Y.top_people[0].name : '', 'number one'], ['+' + (Y.added || []).length, 'friends'], [Y.vibe && Y.vibe[0] ? Y.vibe[0].icon + ' ' + Y.vibe[0].name : '', 'vibe']]
        .filter((x) => x[0]).forEach((x, i) => { const c = h('div', 'vrr-chip vrr-in vrr-d' + Math.min(4, 1 + Math.floor(i / 2))); c.append(h('b', null, x[0]), h('span', null, x[1])); row.append(c); });
      el.append(row); el._fx = 'confetti';
      const btns = h('div', 'vrr-row vrr-in vrr-d5'), ys = ctx.years.map((y) => y.year), i = ys.indexOf(Y.year);
      const mk = (txt, fn) => { const b = h('button', 'vrr-btn', txt); b.onclick = (ev) => { ev.stopPropagation(); fn(); }; btns.append(b); };
      if (i > 0) mk('← ' + ys[i - 1], () => ctx.year(ys[i - 1]));
      mk('Watch again', () => ctx.go(0));
      if (i >= 0 && i < ys.length - 1) mk(ys[i + 1] + ' →', () => ctx.year(ys[i + 1]));
      mk('Back to the stats', () => ctx.close());
      if (ctx.shots) { mk('📸 Save slides as pictures', () => ctx.save()); btns.lastChild.classList.add('go'); }
      el.append(btns);
    }, 600000);
    return S;
  }

  function play(R, opts, build, title) {
    opts = opts || {};
    if (!R) return;
    IMGS = opts.imgs || {}; WIMGS = opts.wimgs || {};
    if (!document.getElementById('vrr-css')) { const st = document.createElement('style'); st.id = 'vrr-css'; st.textContent = CSS; document.head.append(st); }
    const prevFocus = document.activeElement, prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const root = h('div', 'vrr'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', title);
    const bg = h('div', 'vrr-bg'), orbs = [h('div', 'vrr-orb'), h('div', 'vrr-orb'), h('div', 'vrr-orb')];
    orbs.forEach((o, i) => { o.style.cssText = `width:${40 + i * 12}vmax;height:${40 + i * 12}vmax;left:${[-10, 50, 20][i]}%;top:${[-10, 30, 60][i]}%;animation-duration:${14 + i * 5}s`; bg.append(o); });
    const bars = h('div', 'vrr-bars'), top = h('div', 'vrr-top'), stage = h('div', 'vrr-stage'), foot = h('div', 'vrr-foot');
    const label = h('span', null, ''), closeB = h('button', 'vrr-btn', '✕ Close'); closeB.setAttribute('aria-label', 'Close the ' + title.toLowerCase());
    top.append(label, closeB);
    const prevB = h('button', 'vrr-btn', '←'), pauseB = h('button', 'vrr-btn', 'Pause'), nextB = h('button', 'vrr-btn', '→');
    prevB.setAttribute('aria-label', 'Previous'); nextB.setAttribute('aria-label', 'Next');
    foot.append(prevB, pauseB, nextB);
    const navL = h('div', 'vrr-nav l'), navR = h('div', 'vrr-nav r');
    const live = h('div'); live.setAttribute('aria-live', 'polite'); live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';
    const fx = fxLayer(root);
    root.append(bg, fx.el, bars, top, stage, navL, navR, foot, live);
    document.body.append(root);
    let idx = 0, t0 = 0, elapsed = 0, paused = false, raf = 0, list = [];
    const ctx = {days: opts.days || R.played_days, months: opts.months || [], pick: (k) => { close(); if (opts.onPick) opts.onPick(k); }, go: (i) => show(i), idx: () => idx, close: () => close(),
      month: (m) => { close(); if (opts.onMonth) opts.onMonth(m); }, years: opts.years || [], eras: opts.eras || [],
      year: (y) => { close(); if (opts.onYear) opts.onYear(y); }};
    ctx.shots = opts.shots || null; ctx.save = () => picker();
    ctx.friends = opts.friends || []; ctx.trust = {}; ctx.friends.forEach((f) => { ctx.trust[f.n] = f.t; });
    list = build(R, ctx);
    list.forEach(() => { const i = h('i'); i.append(h('b')); bars.append(i); });
    // shrink a slide that doesn't fit the window (small windows, long era reasons) instead of letting it run under the buttons
    function fit(el) {
      el.style.zoom = ''; el.classList.remove('vrr-scroll');
      const availH = stage.clientHeight - 12, availW = stage.clientWidth - 8, r = el.getBoundingClientRect();
      const k = Math.min(1, availH / Math.max(1, el.scrollHeight, r.height), availW / Math.max(1, el.scrollWidth, r.width));
      // phones: never shrink text below 85%; a slide that still doesn't fit scrolls instead (saved pictures always fit)
      const floor = root.classList.contains('vrr-shooting') ? 0.55 : window.innerWidth < 700 ? 0.85 : 0.8;
      el.style.maxHeight = '';
      if (k < 0.995) el.style.zoom = String(Math.max(floor, Math.floor(k * 100) / 100));
      // zoom scales a %-height too, so the scroll box gets its height in pixels
      if (k < floor) { el.classList.add('vrr-scroll'); el.style.maxHeight = Math.floor(availH / floor) + 'px'; }
    }
    const refit = () => { const el = stage.querySelector('.vrr-slide:not(.vrr-out)'); if (el) fit(el); };
    window.addEventListener('resize', refit);
    function paintBars(frac) { [...bars.children].forEach((b, i) => { b.firstChild.style.width = (i < idx ? 100 : i > idx ? 0 : frac * 100) + '%'; }); }
    function show(i) {
      idx = Math.max(0, Math.min(list.length - 1, i)); elapsed = 0; t0 = performance.now();
      const s = list[idx];
      bg.style.background = `linear-gradient(135deg,${s.colors[0]},${s.colors[1]})`;
      orbs.forEach((o, k) => { o.style.background = k === 1 ? s.colors[0] : s.colors[1]; });
      const el = h('div', 'vrr-slide'); s.build(el);
      stage.classList.remove('vrr-on');
      // the old slide blurs away while the new one rises in
      const old = stage.querySelector('.vrr-slide:not(.vrr-out)');
      stage.querySelectorAll('.vrr-out').forEach((o) => o.remove());
      if (old && !reduce()) { old.classList.add('vrr-out'); setTimeout(() => old.remove(), 520); stage.append(el); } else stage.replaceChildren(el);
      fit(el); el.querySelectorAll('.vrr-h,.vrr-kick').forEach(wordify);
      tilt(el); fx.warp(0.9);
      label.textContent = `${idx + 1} / ${list.length}`;
      setTimeout(() => { if (!el.isConnected) return; fit(el); stage.classList.add('vrr-on'); runCounts(el, 1800); if (el._after) el._after(); }, 60);
      if (el._fx === 'confetti' || el.querySelector('.vrr-big') || idx === list.length - 1) setTimeout(() => { if (el.isConnected) fx.burst(s.colors, idx === list.length - 1 ? 110 : 60); }, 900);
      live.textContent = (el.querySelector('.vrr-kick')?.textContent || '') + ': ' + (el.querySelector('.vrr-h,.vrr-big')?.textContent || '');
      paintBars(0);
    }
    function loop(t) {
      if (!root.isConnected) return;
      if (!paused) {
        const dur = list[idx].ms, frac = Math.min(1, (elapsed + t - t0) / dur);
        paintBars(frac);
        if (frac >= 1 && idx < list.length - 1) {
          // a slide that is still busy (names still landing) gets up to 15 more seconds before moving on
          const cur = stage.querySelector('.vrr-slide:not(.vrr-out)');
          if (!(cur && cur._busy && cur._busy() && elapsed + t - t0 < dur + 15000)) show(idx + 1);
        }
      }
      raf = requestAnimationFrame(loop);
    }
    function setPaused(p) { if (p === paused) return; if (p) elapsed += performance.now() - t0; else t0 = performance.now(); paused = p; pauseB.textContent = p ? 'Play' : 'Pause'; }
    function close() { window.removeEventListener('resize', refit); cancelAnimationFrame(raf); document.removeEventListener('keydown', key, true); root.remove(); document.body.style.overflow = prevOverflow; if (prevFocus && prevFocus.focus) prevFocus.focus(); }
    // ---- save chosen slides as pictures (desktop app): pick them, then each one is shown full-window and captured
    let busy = null;
    // what a slide says once it has finished animating: counters at their final number, badges set apart,
    // and a lone big number explained by the line under it ("160 different people shared an instance with you.")
    function describe(d, i) {
      d.querySelectorAll('[data-to]').forEach((e) => { e.textContent = fmtN(+e.dataset.to, e.dataset.fmt); });
      const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
      const k = d.querySelector('.vrr-kick'), t = d.querySelector('.vrr-h,.vrr-big,.vrr-year');
      let text = '';
      if (t) {
        const c = t.cloneNode(true), badges = [...c.querySelectorAll('.vrr-badge')].map((b) => { b.remove(); return clean(b.textContent); });
        text = [clean(c.textContent)].concat(badges).filter(Boolean).join(' · ');
        const next = t.nextElementSibling;
        if (t.classList.contains('vrr-big') && !/\p{L}/u.test(text) && next && next.classList.contains('vrr-p')) text += ' ' + clean(next.textContent);
      }
      return {kick: k ? clean(k.textContent) : 'Slide ' + (i + 1), text};
    }
    function picker() {
      if (!ctx.shots || busy) return;
      setPaused(true);
      const info = list.slice(0, -1).map((s, i) => {
        const d = h('div');
        try { s.build(d); } catch (e) { /* a slide that can't be built off-screen just gets a plain name */ }
        return {i, ...describe(d, i)};
      });
      const pk = h('div', 'vrr-pick'); pk.setAttribute('role', 'dialog'); pk.setAttribute('aria-modal', 'true'); pk.setAttribute('aria-label', 'Save slides as pictures');
      pk.onclick = (ev) => ev.stopPropagation();
      const head = h('div', 'hd');
      head.append(h('h3', null, 'Save slides as pictures'), h('p', null, 'Tick the slides you want. Each one is saved as a full-window picture in Documents\\VRCStatsViewer, ready to share.'));
      const ls = h('div', 'ls'), boxes = [];
      const all = h('button', 'vrr-btn', 'All'), none = h('button', 'vrr-btn', 'None'), cancel = h('button', 'vrr-btn', 'Cancel'), go = h('button', 'vrr-btn go', '');
      const upd = () => { const n = boxes.filter(([c]) => c.checked).length; go.textContent = n ? `Save ${n} picture${n === 1 ? '' : 's'}` : 'Pick some slides'; go.disabled = !n; };
      info.forEach((x) => {
        const lab = h('label'), cb = h('input'); cb.type = 'checkbox'; cb.checked = !/^Era \d+ of /.test(x.kick); cb.onchange = upd;
        lab.append(cb, h('b', null, `${x.i + 1}. ${x.kick}`), h('span', null, x.text)); ls.append(lab); boxes.push([cb, x]);
      });
      const shut = () => { pk.remove(); busy = null; closeB.focus(); };
      all.onclick = () => { boxes.forEach(([c]) => { c.checked = true; }); upd(); };
      none.onclick = () => { boxes.forEach(([c]) => { c.checked = false; }); upd(); };
      cancel.onclick = shut;
      go.onclick = () => { const pick = boxes.filter(([c]) => c.checked).map(([, x]) => x); pk.remove(); busy = null; shoot(pick); };
      const ft = h('div', 'ft'); ft.append(all, none, h('span', 'sp'), cancel, go);
      pk.append(head, ls, ft); root.append(pk); upd();
      busy = {cancel: shut};
      (boxes.length ? boxes[0][0] : go).focus();
    }
    async function shoot(pick) {
      const de = document.documentElement, still = de.classList.contains('vr-still'), mark = h('div', 'vrr-mark', 'VRCStatsViewer · ' + title);
      let stop = false, saved = 0, err = '', where = null;
      busy = {cancel: () => { stop = true; }};
      de.classList.add('vr-still'); root.classList.add('vrr-shooting'); root.append(mark);
      try {
        await ctx.shots.begin(title);
        for (const x of pick) {
          if (stop || !root.isConnected) break;
          show(x.i);
          await new Promise((r) => setTimeout(r, 550)); // let pictures load and the slide settle
          if (await ctx.shots.take(saved + 1, x.kick)) saved++;
        }
      } catch (e) { err = 'Couldn’t save the pictures.'; }
      if (!still) de.classList.remove('vr-still');
      root.classList.remove('vrr-shooting'); mark.remove(); busy = null;
      try { where = await ctx.shots.done(); } catch (e) { /* nothing saved */ }
      if (!root.isConnected) return;
      show(list.length - 1);
      const cur = stage.querySelector('.vrr-slide:not(.vrr-out)');
      if (cur) cur.append(h('p', 'vrr-small vrr-saved', err || (saved ? `Saved ${saved} picture${saved === 1 ? '' : 's'}${where ? ' to ' + where : ''}.` : 'Nothing was saved.')));
    }
    function key(ev) {
      if (busy) { if (ev.key === 'Escape') { ev.preventDefault(); busy.cancel(); } return; }
      if (ev.key === 'Escape') { ev.preventDefault(); close(); }
      else if (ev.key === 'ArrowRight') { ev.preventDefault(); show(idx + 1); }
      else if (ev.key === 'ArrowLeft') { ev.preventDefault(); show(idx - 1); }
      else if (ev.key === ' ' && !(ev.target && ev.target.tagName === 'BUTTON')) { ev.preventDefault(); setPaused(!paused); }
      else if (ev.key === 'Tab') { const f = [...root.querySelectorAll('button,[tabindex="0"]')]; if (!f.length) return; const a = f.indexOf(document.activeElement); if (ev.shiftKey && a <= 0) { ev.preventDefault(); f[f.length - 1].focus(); } else if (!ev.shiftKey && a === f.length - 1) { ev.preventDefault(); f[0].focus(); } }
    }
    document.addEventListener('keydown', key, true);
    closeB.onclick = close; prevB.onclick = () => show(idx - 1); nextB.onclick = () => show(idx + 1); pauseB.onclick = () => setPaused(!paused);
    navL.onclick = () => show(idx - 1); navR.onclick = () => show(idx + 1);
    show(0); closeB.focus(); raf = requestAnimationFrame(loop);
    return {close, show, get index() { return idx; }, get count() { return list.length; }};
  }
  function open(R, opts) { return play(R, opts, slides, 'Lifetime review'); }
  function openMonth(M, opts) { return play(M, opts, monthSlides, (M && M.label ? M.label : 'Monthly') + ' review'); }
  function openYear(Y, opts) { return play(Y, opts, yearSlides, (Y && Y.year ? Y.year : 'Year') + ' review'); }
  window.VRReview = {open, openMonth, openYear, erasTimeline};
})();
