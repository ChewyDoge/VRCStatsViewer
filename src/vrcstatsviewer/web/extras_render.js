/* VRChat stats: deep-dive charts and tables. window.VRExtras.render(box, extras, review, opts) */
(function () {
  if (window.VRExtras) return;
  const CSS = `
.vx-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,440px),1fr));gap:16px}
.vx-span{grid-column:1/-1}
.vx-chips{display:flex;flex-wrap:wrap;gap:10px;margin:4px 0 14px}
.vx-chip{background:var(--vx-bg);border:1px solid var(--vx-line);border-radius:10px;padding:8px 12px;min-width:110px}
.vx-chip b{display:block;font-size:20px;font-variant-numeric:tabular-nums;color:var(--vx-ink)}
.vx-chip span{font-size:12px;color:var(--vx-muted)}
.vx-bars{display:grid;gap:6px}
.vx-bar{display:grid;grid-template-columns:minmax(90px,38%) 1fr auto;gap:8px;align-items:center;font-size:13px;min-height:24px}
.vx-bar .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--vx-ink)}
.vx-bar .t{height:14px;display:flex;gap:2px}
.vx-bar .t i{display:block;height:100%;border-radius:0;min-width:2px}
.vx-bar .t i:last-child{border-radius:0 4px 4px 0}
.vx-bar .v{font-variant-numeric:tabular-nums;color:var(--vx-muted);min-width:3.5em;text-align:right}
.vx-bar[data-key]{cursor:pointer}
.vx-fig{position:relative}
.vx-fig svg{display:block;width:100%;overflow:visible;touch-action:pan-y}
.vx-fig text{fill:var(--vx-muted);font-size:11px}
.vx-fig text.ink{fill:var(--vx-ink)}
.vx-tip{position:absolute;pointer-events:none;background:var(--vx-ink);color:var(--vx-bg);font-size:12px;line-height:1.4;padding:6px 9px;border-radius:6px;max-width:280px;white-space:pre-line;z-index:5;box-shadow:0 4px 14px rgba(0,0,0,.2)}
.vx-key{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--vx-muted);margin:8px 0 0;align-items:center}
.vx-key i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;vertical-align:-1px}
.vx-key .grad{width:90px;height:8px;border-radius:4px;margin:0 6px}
.vx-ctl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}
.vx-in,.vx-sel{font:inherit;font-size:16px;padding:7px 10px;min-height:40px;border:1px solid var(--vx-line);border-radius:8px;background:var(--vx-bg);color:var(--vx-ink)}
.vx-in{flex:1 1 180px;max-width:300px}
.vx-tw{max-height:440px;overflow:auto;border:1px solid var(--vx-line);border-radius:8px;margin-top:12px}
.vx-t{width:100%;border-collapse:collapse;font-size:13px}
.vx-t th{position:sticky;top:0;background:var(--vx-panel);text-align:left;font-weight:600;padding:7px 9px;border-bottom:1px solid var(--vx-line);white-space:nowrap;cursor:pointer;z-index:1}
.vx-t th[aria-sort]::after{content:" ↓";color:var(--vx-muted)}
.vx-t th[aria-sort=ascending]::after{content:" ↑"}
.vx-t td{padding:6px 9px;border-bottom:1px solid var(--vx-line);white-space:nowrap;color:var(--vx-ink)}
.vx-t td.w{white-space:normal;min-width:10em;max-width:26em}
.vx-t .num{text-align:right;font-variant-numeric:tabular-nums}
.vx-t td.bar{background-repeat:no-repeat;background-position:left center}
.vx-t tbody tr[data-key]{cursor:pointer}
.vx-t tbody tr:hover{background:color-mix(in srgb,var(--vx-ink) 5%,transparent)}
.vx-t a{color:inherit}
.vx-more{font:inherit;font-size:13px;margin-top:8px;padding:8px 12px;min-height:40px;border:1px solid var(--vx-line);border-radius:8px;background:var(--vx-panel);color:var(--vx-ink);cursor:pointer}
.vx-types{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin:0 0 14px}
.vx-type{display:flex;gap:10px;align-items:center;border:1px solid var(--vx-line);border-radius:12px;padding:10px 14px;background:var(--vx-bg)}
.vx-type .ic{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-size:18px;color:#fff;flex:none}
.vx-type b{display:block;color:var(--vx-ink)}
.vx-type span{font-size:12px;color:var(--vx-muted)}
.vx-type.hero{grid-column:1/-1;padding:16px 18px}
.vx-type.hero .ic{width:56px;height:56px;font-size:26px}
.vx-type.hero b{font-size:22px}
.vx-sm{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}
.vx-sm>div{border:1px solid var(--vx-line);border-radius:10px;padding:10px 12px 6px;background:var(--vx-bg);min-width:0}
.vx-sm .l{font-size:12px;color:var(--vx-muted)}
.vx-sm .n{font-size:20px;font-variant-numeric:tabular-nums;color:var(--vx-ink)}
.vx-sm .n small{font-size:12px;color:var(--vx-muted);margin-left:6px}
.vx-seg{display:flex;gap:2px;height:44px;margin:6px 0 4px}
.vx-seg>div{display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600;color:#fff;overflow:hidden;white-space:nowrap;min-width:3px}
.vx-seg>div:first-child{border-radius:6px 0 0 6px}
.vx-seg>div:last-child{border-radius:0 6px 6px 0}
.vx-ms{list-style:none;margin:10px 0 0;padding:0;border-left:2px solid var(--vx-line);max-height:300px;overflow:auto}
.vx-ms li{position:relative;padding:5px 0 5px 16px;font-size:13px;color:var(--vx-ink)}
.vx-ms li::before{content:"";position:absolute;left:-6px;top:10px;width:10px;height:10px;border-radius:50%;background:var(--vx-s1)}
.vx-ms time{color:var(--vx-muted);margin-right:8px;font-variant-numeric:tabular-nums}
.vx-empty{color:var(--vx-muted);font-size:13px}
details>summary{cursor:pointer;font-size:13px;color:var(--vx-muted);min-height:24px;padding:3px 0}
.vxa{animation-duration:.75s;animation-fill-mode:backwards;animation-timing-function:cubic-bezier(.2,.8,.2,1)}
.vxa-wait .vxa,.vxa-wait.vxa-hb i,.vxa-wait.vxa-sg>div{animation-play-state:paused!important}
.vxa-up{transform-box:fill-box;transform-origin:50% 100%;animation-name:vxa-up}
@keyframes vxa-up{from{scale:1 0}}
.vxa-right{transform-box:fill-box;transform-origin:0 50%;animation-name:vxa-right}
@keyframes vxa-right{from{scale:0 1}}
.vxa-pop{transform-box:fill-box;transform-origin:center;animation-name:vxa-pop;animation-timing-function:cubic-bezier(.3,1.6,.5,1)}
@keyframes vxa-pop{from{scale:0;opacity:0}}
.vxa-draw{stroke-dasharray:1;animation-name:vxa-draw;animation-duration:1.5s;animation-timing-function:cubic-bezier(.45,.05,.3,1)}
@keyframes vxa-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.vxa-fade{transform-box:fill-box;transform-origin:50% 100%;animation-name:vxa-fade;animation-duration:1s}
@keyframes vxa-fade{from{opacity:0;scale:1 .6}}
.vxa-txt{animation-name:vxa-txt;animation-duration:.6s}
@keyframes vxa-txt{from{opacity:0;translate:0 5px}}
.vxa-hb .t i{transform-origin:0 50%;animation:vxa-sx .9s cubic-bezier(.2,.8,.2,1) backwards}
.vxa-sg>div{transform-origin:0 50%;animation:vxa-sx .9s cubic-bezier(.2,.8,.2,1) backwards}
@keyframes vxa-sx{from{transform:scaleX(0)}}
.vx-fig svg rect:not([fill=transparent]),.vx-fig svg circle{transition:filter .15s ease}
.vx-fig svg rect:not([fill=transparent]):hover,.vx-fig svg circle:hover{filter:brightness(1.12) drop-shadow(0 2px 4px rgba(0,0,0,.18))}
.vr-still .vxa,.vr-still .vxa-hb .t i,.vr-still .vxa-sg>div{animation:none!important}
.vr-motion{font:inherit;font-size:13px;padding:6px 12px;min-height:36px;border:1px solid var(--vx-line,rgba(128,128,128,.4));border-radius:999px;background:transparent;color:inherit;cursor:pointer}
.vx-coll{cursor:pointer;position:relative;padding-right:34px;user-select:none;-webkit-user-select:none}
.vx-coll::after{content:"";position:absolute;right:8px;top:50%;width:9px;height:9px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:translateY(-75%) rotate(45deg);opacity:.45;transition:transform .3s cubic-bezier(.2,.8,.2,1),opacity .15s}
.vx-coll[aria-expanded=false]::after{transform:translateY(-50%) rotate(-45deg)}
.vx-coll:hover::after{opacity:.9}
.vx-coll:focus-visible{outline:2px solid currentColor;outline-offset:4px;border-radius:6px}
.vx-coll[aria-expanded=false]{opacity:.75}
.vx-shut{display:none!important}
.vx-reveal{animation:vx-reveal .45s cubic-bezier(.2,.8,.2,1) backwards}
@keyframes vx-reveal{from{opacity:0;translate:0 -6px}}
.vr-still .vx-reveal{animation:none}
`;
  // reference categorical palette (light / dark), fixed order
  const REF = {light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'], dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263']};
  const CRIT = {light: '#c62828', dark: '#ff6b6b'};
  let PAL = REF.light, CRASH = CRIT.light;
  const nf = (v, d = 0) => Number(v || 0).toLocaleString(undefined, {maximumFractionDigits: d, minimumFractionDigits: d});
  const D = (s) => new Date(s.slice(0, 10) + 'T12:00');
  const dl = (s) => s ? D(s).toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'}) : '';
  const ml = (s) => new Date(s.slice(0, 7) + '-15T12:00').toLocaleDateString(undefined, {month: 'short', year: '2-digit'});
  const hr12 = (i) => i === 0 ? '12a' : i === 12 ? '12p' : i < 12 ? i + 'a' : (i - 12) + 'p';
  const h = (tag, cls, t) => { const e = document.createElement(tag); if (cls) e.className = cls; if (t != null) e.textContent = t; return e; };
  const S = (tag, at, style) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) e.setAttribute(k, at[k]); if (style) Object.assign(e.style, style); return e; };
  const txt = (svg, x, y, t, anchor, cls, extra) => { const e = S('text', {x, y, 'text-anchor': anchor || 'start', ...(extra || {})}); if (cls) e.setAttribute('class', cls); e.textContent = t; svg.append(e); return e; };
  const shade = (c, pct) => `color-mix(in oklab, ${c} ${Math.round(pct)}%, var(--vx-bg))`;
  const tipOf = (box) => { let t = box.querySelector(':scope > .vx-tip'); if (!t) { t = h('div', 'vx-tip'); t.hidden = true; box.append(t); } return t; };
  const place = (box, ev, text) => {
    const tip = tipOf(box); tip.textContent = text; tip.hidden = false;
    const r = box.getBoundingClientRect(); let x = ev.clientX - r.left + 14; const y = ev.clientY - r.top - 12 - tip.offsetHeight;
    if (x + tip.offsetWidth > box.clientWidth) x = Math.max(0, ev.clientX - r.left - tip.offsetWidth - 14);
    tip.style.left = x + 'px'; tip.style.top = Math.max(-8, y) + 'px';
  };
  const hide = (box) => { const t = box.querySelector(':scope > .vx-tip'); if (t) t.hidden = true; };
  const hover = (box, el, text) => { el.addEventListener('pointermove', (ev) => place(box, ev, typeof text === 'function' ? text() : text)); el.addEventListener('pointerleave', () => hide(box)); };
  const key = (items) => { const k = h('div', 'vx-key'); items.forEach(([c, label, shape]) => { const sp = h('span'), sw = h('i'); sw.style.background = c; if (shape === 'dot') sw.style.borderRadius = '50%'; if (shape === 'diamond') sw.style.transform = 'rotate(45deg) scale(.85)'; sp.append(sw, document.createTextNode(label)); k.append(sp); }); return k; };
  const gradKey = (lo, hi, c) => { const k = h('div', 'vx-key'), g = h('i', 'grad'); g.style.background = `linear-gradient(90deg, ${shade(c, 8)}, ${c})`; k.append(document.createTextNode(lo), g, document.createTextNode(hi)); return k; };
  const monthTicks = (svg, t0, t1, X, W, y, gap) => {
    const months = []; const d0 = new Date(t0);
    for (let d = new Date(d0.getFullYear(), d0.getMonth() + 1, 1); d.getTime() <= t1; d.setMonth(d.getMonth() + 1)) months.push(new Date(d));
    const step = Math.max(1, Math.ceil(months.length / Math.max(1, Math.floor(W / (gap || 60)))));
    months.forEach((d, i) => { if (i % step) return; const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; txt(svg, X(iso), y, ml(iso), 'middle'); });
  };
  // ---------- motion: run once, the first time something scrolls into view ----------
  const REDUCE = () => document.documentElement.classList.contains('vr-still');
  // animations are on unless the viewer switched them off here (remembered on this device)
  try { if (localStorage.getItem('vrstats-motion') === 'off') document.documentElement.classList.add('vr-still'); } catch (e) {}
  function motionToggle() {
    const b = h('button', 'vr-motion'); b.type = 'button';
    const paint = () => { const on = !REDUCE(); b.textContent = on ? '✨ Animations on' : '◻ Animations off'; b.setAttribute('aria-pressed', String(on)); };
    b.addEventListener('click', () => { const off = !REDUCE(); document.documentElement.classList.toggle('vr-still', off); try { localStorage.setItem('vrstats-motion', off ? 'off' : 'on'); } catch (e) {} paint(); });
    paint(); return b;
  }
  function seen(el, fn) {
    if (el._vxIO) return; // one watcher per element
    if (!window.IntersectionObserver) { fn(); return; }
    el._vxIO = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { el._vxIO.disconnect(); fn(); } }, {threshold: 0.12});
    el._vxIO.observe(el);
  }
  const num = (v) => parseFloat(v) || 0;
  // tag every mark in a fresh chart with an entrance animation, staggered left to right
  function prime(svg, W, H) {
    const els = svg.querySelectorAll('rect,circle,ellipse,image,path,line,polyline,polygon,text');
    if (els.length > 1800) { svg.style.animation = 'vxa-txt .8s ease backwards'; return; }
    const at = (e, k) => e.getAttribute(k), sty = (e, k) => e.style[k] || at(e, k) || '';
    els.forEach((e) => {
      const t = e.tagName.toLowerCase(), fill = sty(e, 'fill'), stroke = sty(e, 'stroke');
      if (fill === 'transparent' && (!stroke || stroke === 'none')) return; // hit areas
      if (e.closest('defs,clipPath,mask,pattern')) return;
      let cls = '', d = 0;
      if (t === 'rect') {
        const x = num(at(e, 'x')), y = num(at(e, 'y')), w = num(at(e, 'width')), hh = num(at(e, 'height'));
        if (w >= W * 0.9 && hh >= H * 0.5) return; // backgrounds
        cls = hh >= w * 1.2 ? 'vxa-up' : w >= hh * 2 ? 'vxa-right' : 'vxa-pop';
        d = cls === 'vxa-right' ? 0.05 + (y / H) * 0.5 : 0.05 + (x / W) * 0.7 + (cls === 'vxa-pop' ? (y / H) * 0.25 : 0);
      } else if (t === 'circle' || t === 'ellipse' || t === 'image') {
        cls = 'vxa-pop'; d = 0.15 + (num(at(e, 'cx') || at(e, 'x')) / W) * 0.8;
      } else if (t === 'text') {
        cls = 'vxa-txt'; d = 0.25 + (num(at(e, 'x')) / W) * 0.4;
      } else {
        const dashed = sty(e, 'strokeDasharray') || at(e, 'stroke-dasharray'), sw = num(sty(e, 'strokeWidth') || at(e, 'stroke-width') || 1);
        const open = t !== 'polygon' && (!fill || fill === 'none');
        if (open && stroke && stroke !== 'none' && !dashed && sw >= 1.5 && t !== 'line') { cls = 'vxa-draw'; e.setAttribute('pathLength', '1'); d = 0.2; }
        else if (t === 'line' || dashed) { cls = 'vxa-txt'; d = 0.05; }
        else { cls = 'vxa-fade'; d = 0.1; }
      }
      e.classList.add('vxa', cls); e.style.animationDelay = d.toFixed(3) + 's';
    });
  }
  // count a number up from zero, keeping any text around it ("1,234 h")
  function countUp(el) {
    const m = /^([^\d-]*)(-?[\d,.]+)(.*)$/.exec((el.textContent || '').trim()); if (!m || REDUCE()) return;
    const to = parseFloat(m[2].replace(/,/g, '')), dec = (m[2].split('.')[1] || '').length; if (!isFinite(to) || to === 0) return;
    const t0 = performance.now(), dur = 1200;
    const step = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / dur)), v = to * (1 - Math.pow(1 - k, 3)); el.textContent = m[1] + nf(v, dec) + m[3]; if (k < 1) requestAnimationFrame(step); else el.textContent = m[1] + m[2] + m[3]; };
    requestAnimationFrame(step);
  }
  function animateIn(el, kind) {
    if (REDUCE()) return el;
    if (kind === 'bars') { el.classList.add('vxa-hb', 'vxa-wait'); el.querySelectorAll('.t').forEach((t, i) => t.querySelectorAll('i').forEach((f, k) => { f.style.animationDelay = (i * 0.045 + k * 0.12) + 's'; })); }
    if (kind === 'seg') { el.classList.add('vxa-sg', 'vxa-wait'); [...el.children].forEach((c, i) => { c.style.animationDelay = (i * 0.12) + 's'; }); }
    seen(el, () => { el.classList.remove('vxa-wait'); if (kind === 'chips') el.querySelectorAll('b,.n').forEach(countUp); });
    return el;
  }
  // ---------- collapsible cards and section bands: open by default; reopening replays the animations ----------
  const COLL = new Map(); // heading text -> closed, for this visit (survives re-renders)
  function replay(els) {
    els.forEach((el) => {
      const figs = [...(el.matches && el.matches('.vx-fig') ? [el] : []), ...el.querySelectorAll('.vx-fig')];
      figs.forEach((f) => { if (!f._draw) return; if (f._vxIO) { f._vxIO.disconnect(); f._vxIO = null; } f._vxSeen = false; try { f._draw(); } catch (e) {} });
      if (!REDUCE()) { el.classList.add('vx-reveal'); setTimeout(() => el.classList.remove('vx-reveal'), 600); el.querySelectorAll('.vx-chip b,.vx-chip .n').forEach(countUp); }
    });
  }
  function collapsible(root, o) {
    o = o || {};
    const cardSel = o.card || '.card', bandSel = o.band || '.band';
    const setup = (head, part, key) => {
      head._vxColl = true; head.classList.add('vx-coll'); head.tabIndex = 0; head.setAttribute('role', 'button');
      const set = (closed, anim) => {
        head.setAttribute('aria-expanded', String(!closed)); head.title = closed ? 'Show this section' : 'Hide this section';
        const els = part(); els.forEach((x) => x.classList.toggle('vx-shut', closed));
        if (!closed && anim) replay(els);
      };
      const flip = (ev) => { if (ev.target !== head && ev.target.closest('a,button,select,input,label')) return; const c = head.getAttribute('aria-expanded') === 'true'; COLL.set(key, c); set(c, true); };
      head.addEventListener('click', flip);
      head.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); flip(ev); } });
      set(!!COLL.get(key), false);
    };
    const enhance = () => {
      root.querySelectorAll(bandSel).forEach((b) => {
        if (b._vxColl) return;
        setup(b, () => { const out = []; for (let n = b.nextElementSibling; n && !n.matches(bandSel) && !n.querySelector(bandSel) && !/^(FOOTER|SCRIPT|STYLE)$/.test(n.tagName); n = n.nextElementSibling) out.push(n); return out; }, 'band:' + b.textContent.trim());
      });
      root.querySelectorAll(cardSel).forEach((c) => {
        const hd = c.firstElementChild;
        if (!hd || hd._vxColl || hd.tagName !== 'H2' || hd.matches(bandSel) || hd.id || !hd.textContent.trim()) return;
        setup(hd, () => [...c.children].filter((x) => x !== hd), 'card:' + hd.textContent.trim());
      });
    };
    enhance();
    let q = 0;
    new MutationObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; enhance(); }); }).observe(root, {childList: true, subtree: true});
  }
  // a responsive figure: draw(svg, W, box) returns its height
  function fig(aria, draw) {
    const box = h('div', 'vx-fig');
    box._draw = () => {
      box.querySelectorAll(':scope > svg').forEach((s) => s.remove());
      const W = Math.max(280, box.clientWidth || 600);
      const svg = S('svg', {role: 'img', 'aria-label': aria});
      const H = draw(svg, W, box);
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H);
      box.prepend(svg);
      // animate only the first time the chart is seen, not on every resize
      if (!box._vxSeen && !REDUCE()) { prime(svg, W, H); svg.classList.add('vxa-wait'); seen(box, () => { box._vxSeen = true; box.querySelectorAll(':scope > svg').forEach((x) => x.classList.remove('vxa-wait')); }); }
    };
    return box;
  }
  // nearest-point hover for dense marks (no pinpoint targets)
  function nearestHover(box, svg, pts, fmt, ringR) {
    const ring = S('circle', {r: ringR || 7, fill: 'none', 'stroke-width': 2}, {stroke: 'var(--vx-ink)', display: 'none', pointerEvents: 'none'}); svg.append(ring);
    svg.addEventListener('pointermove', (ev) => {
      const r = svg.getBoundingClientRect(), vb = svg.viewBox && svg.viewBox.baseVal, sx = vb && vb.width && r.width ? vb.width / r.width : 1;
      const x = (ev.clientX - r.left) * sx, y = (ev.clientY - r.top) * sx;
      let best = null, bd = 30 * 30;
      for (const p of pts) { const d = (p.x - x) ** 2 + (p.y - y) ** 2 - (p.r || 0) ** 2; if (d < bd) { bd = d; best = p; } }
      if (!best) { ring.style.display = 'none'; hide(box); return; }
      ring.setAttribute('cx', best.x); ring.setAttribute('cy', best.y); ring.setAttribute('r', (best.r || 4) + 4); ring.style.display = '';
      place(box, ev, fmt(best));
    });
    svg.addEventListener('pointerleave', () => { ring.style.display = 'none'; hide(box); });
  }
  const chips = (items) => { const row = h('div', 'vx-chips'); items.filter((x) => x && x[0] != null).forEach(([v, l]) => { const c = h('div', 'vx-chip'); c.append(h('b', null, v), h('span', null, l)); row.append(c); }); return animateIn(row, 'chips'); };

  // ---------- ranked bars (optionally stacked via parts) ----------
  function bars(rows, opts) {
    opts = opts || {};
    const wrap = h('div'), box = h('div', 'vx-bars'); wrap.append(box);
    if (!rows.length) { box.append(h('p', 'vx-empty', 'Nothing logged yet.')); return wrap; }
    const tot = (r) => r.parts ? r.parts.reduce((a, b) => a + b, 0) : r.value;
    const mx = Math.max(...rows.map(tot)) || 1;
    rows.forEach((r) => {
      const row = h('div', 'vx-bar'), t = h('span', 't');
      (r.parts || [r.value]).forEach((v, k) => { if (!v) return; const f = h('i'); f.style.width = `${v / mx * 100}%`; f.style.background = r.parts ? PAL[k] : (r.color || PAL[0]); t.append(f); });
      row.append(h('span', 'n', r.label), t, h('span', 'v', r.text != null ? r.text : nf(tot(r))));
      row.title = r.title || r.label;
      if (r.key && opts.onPick) { row.dataset.key = r.key; row.tabIndex = 0; row.setAttribute('role', 'button'); row.onclick = () => opts.onPick(r.key); row.onkeydown = (e) => { if (e.key === 'Enter') opts.onPick(r.key); }; }
      box.append(row);
    });
    if (opts.series) wrap.append(key(opts.series.map((s, i) => [PAL[i], s])));
    animateIn(box, 'bars');
    return wrap;
  }
  // ---------- columns (single or stacked) ----------
  function columns(data, opts) {
    opts = opts || {};
    const f = fig(opts.aria || 'Chart', (svg, W, box) => {
      if (!data.length) { txt(svg, 0, 20, 'Nothing logged yet.'); return 30; }
      const H = opts.height || 200, m = {t: 10, r: 6, b: 22, l: 40}, series = opts.series;
      const tot = (d) => series ? series.reduce((a, s) => a + (d.parts[s] || 0), 0) : d.value;
      const mx = Math.max(...data.map(tot)) || 1, bw = (W - m.l - m.r) / data.length, y = (v) => m.t + (H - m.t - m.b) * (1 - v / mx);
      [0, mx / 2, mx].forEach((v) => { svg.append(S('line', {x1: m.l, x2: W - m.r, y1: y(v), y2: y(v)}, {stroke: 'var(--vx-line)'})); txt(svg, m.l - 6, y(v) + 4, nf(v) + (opts.unit || ''), 'end'); });
      const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(W / (opts.tickWidth || 56)))));
      data.forEach((d, i) => {
        const gap = Math.min(2, bw * 0.15), x = m.l + bw * i + gap, w = Math.max(1, bw - gap * 2);
        if (series) { let acc = 0; series.forEach((s, k) => { const v = d.parts[s] || 0; if (!v) return; const top = y(acc + v), bot = y(acc) - (acc ? 2 : 0); svg.append(S('rect', {x, width: w, y: top, height: Math.max(0.5, bot - top), rx: 2}, {fill: (opts.colors || PAL)[k]})); acc += v; }); }
        else svg.append(S('rect', {x, width: w, y: y(d.value), height: Math.max(0.5, y(0) - y(d.value)), rx: Math.min(4, w / 2)}, {fill: d.color || PAL[0]}));
        const hit = S('rect', {x: m.l + bw * i, width: bw, y: m.t, height: H - m.t - m.b, fill: 'transparent'});
        hover(box, hit, d.tip || `${d.label}: ${nf(tot(d))}${opts.unit || ''}`); svg.append(hit);
        if (i % every === 0) txt(svg, m.l + bw * i + bw / 2, H - 6, d.tick != null ? d.tick : d.label, 'middle');
      });
      return H;
    });
    if (!opts.series) return f;
    const wrap = h('div'); wrap.append(f, key(opts.series.map((s, i) => [(opts.colors || PAL)[i], s]))); wrap._draw = f._draw; return wrap;
  }
  // ---------- area over time with milestone markers ----------
  function area(points, opts) {
    opts = opts || {};
    return fig(opts.aria || 'Trend', (svg, W, box) => {
      const H = opts.height || 230, m = {t: 14, r: 10, b: 30, l: 52};
      if (points.length < 2) { txt(svg, 0, 20, 'Not enough history yet.'); return 30; }
      const t0 = D(points[0].date).getTime(), t1 = Math.max(t0 + 1, D(points[points.length - 1].date).getTime());
      const mx = Math.max(...points.map((p) => p.value)) || 1;
      const x = (d) => m.l + (D(d).getTime() - t0) / (t1 - t0) * (W - m.l - m.r), y = (v) => m.t + (H - m.t - m.b) * (1 - v / mx);
      [0, mx / 2, mx].forEach((v) => { svg.append(S('line', {x1: m.l, x2: W - m.r, y1: y(v), y2: y(v)}, {stroke: 'var(--vx-line)'})); txt(svg, m.l - 6, y(v) + 4, nf(v) + (opts.unit || ''), 'end'); });
      const line = points.map((p, i) => (i ? 'L' : 'M') + x(p.date).toFixed(1) + ',' + y(p.value).toFixed(1)).join('');
      svg.append(S('path', {d: line + `L${x(points[points.length - 1].date)},${y(0)}L${x(points[0].date)},${y(0)}Z`}, {fill: shade(PAL[0], 22)}));
      svg.append(S('path', {d: line, fill: 'none', 'stroke-width': 2, 'stroke-linejoin': 'round'}, {stroke: PAL[0]}));
      monthTicks(svg, t0, t1, x, W - m.l, H - 6);
      const pts = points.map((p) => ({...p, x: x(p.date), y: y(p.value), r: 3}));
      (opts.markers || []).forEach((mk) => {
        const tm = D(mk.date).getTime(); let p = pts[0];
        for (const q of pts) if (Math.abs(D(q.date).getTime() - tm) < Math.abs(D(p.date).getTime() - tm)) p = q;
        if (!p.marks) svg.append(S('circle', {cx: p.x, cy: p.y, r: 5, 'stroke-width': 2}, {fill: PAL[1], stroke: 'var(--vx-panel)'}));
        (p.marks = p.marks || []).push(`${dl(mk.date)}: ${mk.text}`); p.r = 5;
      });
      nearestHover(box, svg, pts, (p) => (opts.fmt ? opts.fmt(p) : `${dl(p.date)}: ${nf(p.value)}`) + (p.marks ? '\n★ ' + p.marks.join('\n★ ') : ''));
      return H;
    });
  }
  // ---------- small multiples of sparklines ----------
  function sparks(metrics) {
    const grid = h('div', 'vx-sm'), draws = [];
    metrics.forEach((mt) => {
      const c = h('div'), vals = mt.points.map((p) => p.value), peak = Math.max(...vals), full = mt.points.filter((p) => !p.partial), lp = full[full.length - 1] || mt.points[mt.points.length - 1];
      const n = h('div', 'n', mt.fmt(lp.value)); n.append(h('small', null, `${lp.short || 'latest'} · peak ${mt.fmt(peak)}`));
      c.append(h('div', 'l', mt.label), n);
      const f = fig(mt.label + ' per month', (svg, W, box) => {
        const H = 54, x = (i) => 4 + i / Math.max(1, vals.length - 1) * (W - 8), y = (v) => 5 + (H - 10) * (1 - v / (peak || 1));
        const d = vals.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(v).toFixed(1)).join('');
        svg.append(S('path', {d: d + `L${x(vals.length - 1)},${H}L${x(0)},${H}Z`}, {fill: shade(PAL[0], 18)}));
        svg.append(S('path', {d, fill: 'none', 'stroke-width': 2, 'stroke-linejoin': 'round'}, {stroke: PAL[0]}));
        const pi = vals.indexOf(peak); svg.append(S('circle', {cx: x(pi), cy: y(peak), r: 4}, {fill: PAL[0]}));
        nearestHover(box, svg, mt.points.map((p, i) => ({...p, x: x(i), y: y(p.value), r: 2})), (p) => `${p.label}: ${mt.fmt(p.value)}`, 3);
        return H;
      });
      c.append(f); draws.push(f._draw); grid.append(c);
    });
    grid._draw = () => draws.forEach((d) => d());
    return grid;
  }
  // ---------- heatmap (single hue, more = darker) ----------
  function heatmap(rows, cols, val, opts) {
    opts = opts || {};
    const f = fig(opts.aria || 'Heatmap', (svg, W, box) => {
      const lw = opts.labelWidth || 110, cw = (W - lw) / cols.length, ch = opts.cell || Math.max(16, Math.min(28, cw * 0.9)), top = 18;
      const H = top + rows.length * ch + 4;
      let mx = 0; rows.forEach((r, i) => cols.forEach((c, j) => { mx = Math.max(mx, val(i, j)); }));
      const every = Math.max(1, Math.ceil(cols.length / Math.max(1, Math.floor((W - lw) / (opts.tickWidth || 40)))));
      cols.forEach((c, j) => { if (j % every === 0 && (c.tick == null || c.tick !== '')) txt(svg, lw + cw * j + cw / 2, 12, c.tick != null ? c.tick : c.label, 'middle'); });
      rows.forEach((r, i) => {
        txt(svg, lw - 8, top + i * ch + ch / 2 + 4, r.label, 'end', 'ink');
        cols.forEach((c, j) => {
          const v = val(i, j), cell = S('rect', {x: lw + cw * j + 1, y: top + i * ch + 1, width: Math.max(1, cw - 2), height: ch - 2, rx: 2}, {fill: v > 0 ? shade(opts.color || PAL[0], 8 + 92 * v / (mx || 1)) : 'color-mix(in srgb, var(--vx-ink) 4%, transparent)'});
          hover(box, cell, opts.tip ? opts.tip(r, c, v) : `${r.label}, ${c.label}: ${nf(v, 1)}`); svg.append(cell);
        });
      });
      return H;
    });
    const wrap = h('div'); wrap.append(f, gradKey(opts.lo || 'less', opts.hi || 'more', opts.color || PAL[0])); wrap._draw = f._draw; return wrap;
  }
  // ---------- radar of all trait scores, optional era overlay ----------
  function radar(traits, overlays) {
    const box = h('div'); let ov = null;
    const kk = h('div');
    const setKey = () => kk.replaceChildren(key([[PAL[0], 'Lifetime'], ...(ov ? [[PAL[1], ov.label + ' (dashed)']] : [])]));
    const f = fig('Behaviour type radar', (svg, W, b) => {
      const size = Math.min(W, 600), H = Math.round(size * 0.84 + 20), cx = W / 2, cy = H / 2, R = size * 0.29, n = traits.length;
      const ang = (i) => -Math.PI / 2 + i / n * Math.PI * 2, pt = (i, v) => [cx + Math.cos(ang(i)) * R * v / 100, cy + Math.sin(ang(i)) * R * v / 100];
      [25, 50, 75, 100].forEach((v) => svg.append(S('polygon', {points: traits.map((_, i) => pt(i, v).join(',')).join(' '), fill: 'none'}, {stroke: 'var(--vx-line)'})));
      traits.forEach((t, i) => {
        const [x, y] = pt(i, 100); svg.append(S('line', {x1: cx, y1: cy, x2: x, y2: y}, {stroke: 'var(--vx-line)'}));
        const [lx, ly] = pt(i, 112), c = Math.cos(ang(i));
        txt(svg, lx, ly + 4, size < 440 ? t.icon : `${t.icon} ${t.name}`, Math.abs(c) < 0.2 ? 'middle' : c > 0 ? 'start' : 'end', t.score >= 60 ? 'ink' : null, t.score >= 60 ? {'font-weight': 600} : {});
      });
      const poly = (vals, color, dash) => svg.append(S('polygon', {points: vals.map((v, i) => pt(i, Math.max(3, v)).join(',')).join(' '), 'stroke-width': 2, 'stroke-linejoin': 'round', ...(dash ? {'stroke-dasharray': '6 4'} : {})}, {fill: dash ? 'none' : shade(color, 30), stroke: color}));
      poly(traits.map((t) => t.score), PAL[0]);
      if (ov) poly(traits.map((t) => ov.traits[t.id] || 0), PAL[1], true);
      const pts = traits.map((t, i) => { const [x, y] = pt(i, Math.max(3, t.score)); return {x, y, r: 3, t}; });
      pts.forEach((p) => svg.append(S('circle', {cx: p.x, cy: p.y, r: 3.5}, {fill: PAL[0]})));
      nearestHover(b, svg, pts, (p) => `${p.t.icon} ${p.t.name}: ${p.t.score}/100 lifetime` + (ov ? `\n${ov.label}: ${ov.traits[p.t.id] || 0}/100` : '') + (p.t.blurb ? '\n' + p.t.blurb : ''));
      return H;
    });
    if (overlays.length) {
      const ctl = h('div', 'vx-ctl'), sel = h('select', 'vx-sel'); sel.setAttribute('aria-label', 'Compare with an era');
      sel.append(new Option('Lifetime only', ''));
      overlays.forEach((o, i) => sel.append(new Option(`Compare with ${o.label}`, String(i))));
      sel.onchange = () => { ov = sel.value === '' ? null : overlays[+sel.value]; f._draw(); setKey(); };
      ctl.append(sel); box.append(ctl);
    }
    setKey(); box.append(f, kk); box._draw = f._draw; return box;
  }
  // ---------- era strip: month columns coloured by era, vibe icon on top ----------
  function eraStrip(weeks, eras) {
    const idx = {}; eras.forEach((e, i) => { idx[e.n] = i; });
    // colour follows the type, so a type that comes back keeps its colour; neighbours always differ
    const tcol = {}, col = [];
    eras.forEach((e, i) => {
      const t = e.type ? e.type.id : 'e' + e.n;
      if (!(t in tcol)) {
        const used = new Set(Object.values(tcol)), nb = new Set([col[i - 1]]);
        let c = PAL.findIndex((_, j) => !used.has(j));
        if (c < 0) c = PAL.findIndex((_, j) => !nb.has(j) && j !== tcol[eras[i + 1] && eras[i + 1].type ? eras[i + 1].type.id : ''] );
        tcol[t] = c;
      }
      col.push(tcol[t]);
    });
    const ec = (k) => PAL[col[k] % PAL.length];
    const f = fig('Every week, coloured by era', (svg, W, box) => {
      const H = 240, m = {t: 34, b: 44, l: 4, r: 4}, bw = (W - m.l - m.r) / weeks.length, mx = Math.max(...weeks.map((x) => x.hours)) || 1;
      const y = (v) => m.t + (H - m.t - m.b) * (1 - v / mx), base = y(0);
      let lastTick = -1e9;
      weeks.forEach((wk, i) => {
        const x = m.l + bw * i, c = ec(idx[wk.era] || 0), w = Math.max(1, bw - (bw > 5 ? 1.5 : 0.5));
        if (wk.hours > 0) svg.append(S('rect', {x, width: w, y: y(wk.hours), height: Math.max(1, base - y(wk.hours)), rx: Math.min(3, w / 3)}, {fill: c}));
        if (Number(wk.week.slice(8, 10)) <= 7 && x - lastTick > 44) { lastTick = x; txt(svg, x, base + 14, ml(wk.week.slice(0, 7)), 'start'); }
        const e = eras[idx[wk.era]];
        const hit = S('rect', {x, width: bw, y: 0, height: base, fill: 'transparent'});
        hover(box, hit, `Week of ${wk.week}: ${nf(wk.hours, 1)} h\n${e ? e.title + ' (' + e.label + ')' : ''}`); svg.append(hit);
      });
      let lastLabelEnd = -1e9;
      eras.forEach((e, k) => {
        const first = weeks.findIndex((wk) => wk.era === e.n); if (first < 0) return;
        let last = first; while (last + 1 < weeks.length && weeks[last + 1].era === e.n) last++;
        const x1 = m.l + bw * first + 1, x2 = m.l + bw * (last + 1) - 2, c = ec(k);
        svg.append(S('line', {x1, x2, y1: H - 22, y2: H - 22, 'stroke-width': 4, 'stroke-linecap': 'round'}, {stroke: c}));
        const peak = Math.max(...weeks.slice(first, last + 1).map((wk) => wk.hours));
        if (e.type) txt(svg, (x1 + x2) / 2, y(peak) - 8, e.type.icon, 'middle', 'ink', {'font-size': Math.max(11, Math.min(18, (x2 - x1) * 0.6))});
        const roman = (e.title.match(/ ([IVX]+)$/) || ['', ''])[0];
        const label = e.type ? e.type.name + roman : e.title, lw = label.length * 6.2, cx = (x1 + x2) / 2;
        if (x2 - x1 > lw * 0.75 && cx - lw / 2 > lastLabelEnd + 6) { txt(svg, cx, H - 6, label, 'middle', 'ink'); lastLabelEnd = cx + lw / 2; }
      });
      return H;
    });
    const wrap = h('div'); wrap.append(f, key(eras.map((e, k) => [ec(k), `${e.type ? e.type.icon + ' ' : ''}${e.title} · ${e.label}${e.weeks ? ' (' + e.weeks + ' wk)' : ''}`]))); wrap._draw = f._draw; return wrap;
  }
  // ---------- 24-hour radial clock ----------
  function clock(values, opts) {
    opts = opts || {};
    return fig(opts.aria || '24-hour clock', (svg, W, box) => {
      const size = Math.min(W, 340), H = size, cx = W / 2, cy = H / 2, R = size / 2 - 24, r0 = R * 0.32, mx = Math.max(...values) || 1;
      [0.5, 1].forEach((k) => svg.append(S('circle', {cx, cy, r: r0 + (R - r0) * k, fill: 'none'}, {stroke: 'var(--vx-line)'})));
      const peak = values.indexOf(mx), p = (a, r) => `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
      values.forEach((v, i) => {
        const a0 = (i / 24) * Math.PI * 2 - Math.PI / 2 + 0.025, a1 = ((i + 1) / 24) * Math.PI * 2 - Math.PI / 2 - 0.025, r1 = r0 + Math.max(1, (R - r0) * (v / mx));
        svg.append(S('path', {d: `M${p(a0, r0)}L${p(a0, r1)}A${r1},${r1} 0 0 1 ${p(a1, r1)}L${p(a1, r0)}A${r0},${r0} 0 0 0 ${p(a0, r0)}Z`}, {fill: shade(PAL[0], 25 + 75 * v / mx)}));
        const hit = S('path', {d: `M${p(a0 - 0.02, r0 * 0.8)}L${p(a0 - 0.02, R + 6)}A${R + 6},${R + 6} 0 0 1 ${p(a1 + 0.02, R + 6)}L${p(a1 + 0.02, r0 * 0.8)}Z`, fill: 'transparent'});
        hover(box, hit, `${hr12(i)}–${hr12((i + 1) % 24)}: ${nf(v, opts.digits || 0)}${opts.unit || ''}`); svg.append(hit);
      });
      [0, 6, 12, 18].forEach((i) => { const a = (i / 24) * Math.PI * 2 - Math.PI / 2; txt(svg, cx + Math.cos(a) * (R + 13), cy + Math.sin(a) * (R + 13) + 4, hr12(i), 'middle'); });
      txt(svg, cx, cy + 2, hr12(peak), 'middle', 'ink', {'font-size': 18, 'font-weight': 600});
      txt(svg, cx, cy + 17, 'busiest', 'middle');
      return H;
    });
  }
  // ---------- tall segmented bar (part-to-whole, <= 6 parts) ----------
  const OTHER = 'color-mix(in srgb, var(--vx-ink) 30%, transparent)';
  function segBar(parts) {
    const tot = parts.reduce((a, p) => a + p.value, 0) || 1, wrap = h('div'), bar = h('div', 'vx-seg');
    parts.forEach((p, i) => { const s = h('div'); s.style.flex = String(p.value); s.style.background = p.color || (p.other ? OTHER : PAL[i]); const pct = p.value / tot * 100; if (pct >= 7) s.textContent = Math.round(pct) + '%'; s.title = `${p.label}: ${nf(p.value)} (${Math.round(pct)}%)`; bar.append(s); });
    wrap.append(bar, key(parts.map((p, i) => [p.color || (p.other ? OTHER : PAL[i]), `${p.label} · ${p.text || nf(p.value)}`, p.shape])));
    animateIn(bar, 'seg');
    return wrap;
  }
  const foldParts = (rows0, n) => { const rows = rows0.filter((r) => !/^other$/i.test(r.label)), extra = rows0.filter((r) => /^other$/i.test(r.label)).reduce((a, r) => a + r.value, 0); const top = rows.slice(0, n), rest = rows.slice(n).reduce((a, r) => a + r.value, 0) + extra; return rest ? [...top, {label: 'Other', value: rest, other: true}] : top; };
  // ---------- log-log bubble map of worlds ----------
  function bubbles(rows) {
    return fig('Worlds by visits and average stay', (svg, W, box) => {
      const H = Math.round(Math.min(480, Math.max(330, W * 0.6))), m = {t: 22, r: 16, b: 34, l: 50};
      const lg = (v) => Math.log10(Math.max(1, v));
      const x1 = Math.max(...rows.map((r) => lg(r.visits))) * 1.06 || 1, ys = rows.map((r) => lg(r.avg_min)), y0 = Math.min(...ys) - 0.1, y1 = Math.max(...ys) + 0.15;
      const X = (v) => m.l + lg(v) / x1 * (W - m.l - m.r), Y = (v) => m.t + (1 - (lg(v) - y0) / (y1 - y0 || 1)) * (H - m.t - m.b);
      const hmx = Math.max(...rows.map((r) => r.hours)) || 1, rad = (hh) => 3 + Math.sqrt(hh / hmx) * Math.min(24, W / 26);
      [1, 3, 10, 30, 100, 300, 1000].filter((v) => lg(v) <= x1).forEach((v) => { svg.append(S('line', {x1: X(v), x2: X(v), y1: m.t, y2: H - m.b}, {stroke: 'var(--vx-line)'})); txt(svg, X(v), H - m.b + 14, String(v), 'middle'); });
      [5, 15, 30, 60, 120, 240, 480].filter((v) => lg(v) >= y0 && lg(v) <= y1).forEach((v) => { svg.append(S('line', {x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v)}, {stroke: 'var(--vx-line)'})); txt(svg, m.l - 6, Y(v) + 4, v >= 60 ? v / 60 + ' h' : v + 'm', 'end'); });
      txt(svg, (W + m.l) / 2, H - 4, 'Visits (log scale) →', 'middle');
      txt(svg, m.l - 6, 10, '↑ Average stay', 'start');
      const med = (a) => { const s = [...a].sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };
      const mv = med(rows.map((r) => r.visits)), ms = med(rows.map((r) => r.avg_min));
      svg.append(S('line', {x1: X(mv), x2: X(mv), y1: m.t, y2: H - m.b, 'stroke-dasharray': '4 4'}, {stroke: 'var(--vx-muted)', opacity: 0.6}));
      svg.append(S('line', {x1: m.l, x2: W - m.r, y1: Y(ms), y2: Y(ms), 'stroke-dasharray': '4 4'}, {stroke: 'var(--vx-muted)', opacity: 0.6}));
      const sorted = [...rows].sort((a, b) => b.hours - a.hours), pts = [];
      [...sorted].reverse().forEach((r) => { const p = {x: X(r.visits), y: Y(r.avg_min), r: rad(r.hours), row: r}; svg.append(S('circle', {cx: p.x, cy: p.y, r: p.r, 'stroke-width': 1.5}, {fill: PAL[0], fillOpacity: 0.28, stroke: PAL[0]})); pts.push(p); });
      const halo = (e) => { Object.assign(e.style, {stroke: 'var(--vx-panel)', strokeWidth: '4px', paintOrder: 'stroke', strokeLinejoin: 'round'}); return e; };
      const placed = [];
      sorted.slice(0, 12).forEach((r) => {
        const p = pts.find((z) => z.row === r), label = r.world.length > 22 ? r.world.slice(0, 21) + '…' : r.world, w = label.length * 6.3;
        let lx = p.x + p.r + 4, anchor = 'start'; if (lx + w > W - m.r) { lx = p.x - p.r - 4; anchor = 'end'; }
        const bb = {x: anchor === 'start' ? lx : lx - w, y: p.y - 9, w, h: 15};
        if (placed.some((z) => bb.x < z.x + z.w && bb.x + bb.w > z.x && bb.y < z.y + z.h && bb.y + bb.h > z.y)) return;
        placed.push(bb); halo(txt(svg, lx, p.y + 4, label, anchor, 'ink'));
      });
      const hitsBubble = (b) => pts.some((p) => p.x + p.r > b.x && p.x - p.r < b.x + b.w && p.y + p.r > b.y && p.y - p.r < b.y + b.h);
      const q = (x, y, t, a) => { const w = t.length * 6.8, b = {x: a === 'end' ? x - w : x, y: y - 11, w, h: 15}; if (placed.some((z) => b.x < z.x + z.w && b.x + b.w > z.x && b.y < z.y + z.h && b.y + b.h > z.y) || hitsBubble(b)) return false; placed.push(b); halo(txt(svg, x, y, t, a, null, {'font-weight': 600, 'font-size': 12})); return true; };
      q(W - m.r - 4, m.t + 12, 'Homes: often and long', 'end'); q(m.l + 6, m.t + 12, 'Marathon one-offs', 'start');
      if (!q(W - m.r - 4, H - m.b - 8, 'Pit stops: often, brief', 'end')) q(W - m.r - 4, H - m.b - 56, 'Pit stops: often, brief', 'end');
      q(m.l + 6, H - m.b - 8, 'Passing through', 'start');
      nearestHover(box, svg, pts, (p) => `${p.row.world}\n${nf(p.row.visits)} visits · ${nf(p.row.hours, 1)} h · avg ${p.row.avg_min >= 60 ? nf(p.row.avg_min / 60, 1) + ' h' : p.row.avg_min + ' min'}\nFirst ${dl(p.row.first)} · last ${dl(p.row.last)}`);
      return H;
    });
  }
  // ---------- lifelines: visit days of top worlds on one time axis ----------
  function lifelines(list) {
    return fig('Visit days for your top worlds', (svg, W, box) => {
      const all = list.flatMap((w) => w.days.map((d) => d.date)).sort(); if (!all.length) return 20;
      const lw = Math.min(180, W * 0.32), rh = 22, top = 4, H = top + list.length * rh + 22;
      const t0 = D(all[0]).getTime(), t1 = D(all[all.length - 1]).getTime() + 864e5, X = (d) => lw + (D(d).getTime() - t0) / (t1 - t0) * (W - lw - 6);
      const dw = Math.max(2, (W - lw - 6) / ((t1 - t0) / 864e5) - 0.4), mxh = Math.max(...list.flatMap((w) => w.days.map((d) => d.hours))) || 1;
      list.forEach((w, i) => {
        const y = top + i * rh, nm = w.world.length > 26 ? w.world.slice(0, 25) + '…' : w.world, hrs = w.days.reduce((a, d) => a + d.hours, 0);
        txt(svg, lw - 8, y + rh / 2 + 4, nm, 'end', 'ink');
        svg.append(S('line', {x1: X(w.days[0].date), x2: X(w.days[w.days.length - 1].date) + dw, y1: y + rh / 2, y2: y + rh / 2, 'stroke-width': 2}, {stroke: 'var(--vx-line)'}));
        w.days.forEach((d) => svg.append(S('rect', {x: X(d.date), y: y + 4, width: dw, height: rh - 8, rx: 1}, {fill: shade(PAL[0], 30 + 70 * Math.min(1, d.hours / (mxh * 0.5)))})));
        const hit = S('rect', {x: 0, y, width: W, height: rh, fill: 'transparent'});
        hit.addEventListener('pointermove', (ev) => {
          const r = svg.getBoundingClientRect(), sx = r.width ? W / r.width : 1, t = t0 + ((ev.clientX - r.left) * sx - lw) / (W - lw - 6) * (t1 - t0);
          let best = null; for (const d of w.days) { const dd = Math.abs(D(d.date).getTime() - t); if (!best || dd < best.dd) best = {d, dd}; }
          place(box, ev, `${w.world}\n${w.days.length} days · ${nf(hrs)} h · ${dl(w.days[0].date)} → ${dl(w.days[w.days.length - 1].date)}` + (best && best.dd < 4 * 864e5 ? `\n${dl(best.d.date)}: ${nf(best.d.hours, 1)} h` : ''));
        });
        hit.addEventListener('pointerleave', () => hide(box)); svg.append(hit);
      });
      monthTicks(svg, t0, t1, X, W - lw, H - 4, 54);
      return H;
    });
  }
  // ---------- time scatter (every run / every avatar) ----------
  function timeScatter(points, opts) {
    return fig(opts.aria, (svg, W, box) => {
      const H = opts.height || 260, m = {t: 12, r: 12, b: 24, l: 46};
      if (!points.length) return 20;
      const ts = points.map((p) => D(p.date).getTime()), t0 = Math.min(...ts), t1 = Math.max(...ts) + 864e5;
      const vmax = opts.cap || Math.max(...points.map((p) => p.value)), lo = opts.log ? 0.1 : 0;
      const tv = (v) => opts.log ? (Math.log10(Math.max(lo, v)) - Math.log10(lo)) / (Math.log10(vmax) - Math.log10(lo)) : Math.min(v, vmax) / vmax;
      const X = (d) => m.l + (D(d).getTime() - t0) / (t1 - t0) * (W - m.l - m.r), Y = (v) => m.t + (1 - tv(v)) * (H - m.t - m.b);
      (opts.ticks || []).forEach((v) => { svg.append(S('line', {x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v)}, {stroke: 'var(--vx-line)'})); txt(svg, m.l - 6, Y(v) + 4, v + (opts.unit || ''), 'end'); });
      monthTicks(svg, t0, t1, X, W - m.l, H - 6);
      const pts = points.map((p) => ({...p, x: X(p.date), y: Y(p.value), r: 3.5}));
      pts.filter((p) => p.shape !== 'diamond').forEach((p) => svg.append(S('circle', {cx: p.x, cy: p.y, r: p.r, 'stroke-width': 1}, {fill: p.color || PAL[0], stroke: 'var(--vx-panel)', fillOpacity: 0.8})));
      pts.filter((p) => p.shape === 'diamond').forEach((p) => svg.append(S('rect', {x: p.x - 4.5, y: p.y - 4.5, width: 9, height: 9, transform: `rotate(45 ${p.x} ${p.y})`, 'stroke-width': 1.5}, {fill: p.color, stroke: 'var(--vx-panel)'})));
      nearestHover(box, svg, pts, opts.fmt);
      return H;
    });
  }
  // ---------- squarified treemap ----------
  function treemap(items, opts) {
    return fig(opts.aria || 'Treemap', (svg, W, box) => {
      const H = Math.round(Math.min(440, Math.max(280, W * 0.5))), tot = items.reduce((a, b) => a + b.value, 0) || 1;
      const out = []; let rect = {x: 0, y: 0, w: W, h: H}, row = [];
      const rest = items.map((it) => ({...it, area: it.value / tot * W * H}));
      const worst = (r, side) => { const s = r.reduce((a, b) => a + b.area, 0), mx = Math.max(...r.map((x) => x.area)), mn = Math.min(...r.map((x) => x.area)); return Math.max(side * side * mx / (s * s), (s * s) / (side * side * mn)); };
      const layout = (r) => {
        const s = r.reduce((a, b) => a + b.area, 0);
        if (rect.w >= rect.h) { const w = s / rect.h; let y = rect.y; r.forEach((n) => { const hh = n.area / w; out.push({...n, x: rect.x, y, w, h: hh}); y += hh; }); rect = {x: rect.x + w, y: rect.y, w: rect.w - w, h: rect.h}; }
        else { const hh = s / rect.w; let x = rect.x; r.forEach((n) => { const w = n.area / hh; out.push({...n, x, y: rect.y, w, h: hh}); x += w; }); rect = {x: rect.x, y: rect.y + hh, w: rect.w, h: rect.h - hh}; }
      };
      while (rest.length) { const n = rest[0], side = Math.min(rect.w, rect.h); if (!row.length || worst([...row, n], side) <= worst(row, side)) { row.push(n); rest.shift(); } else { layout(row); row = []; } }
      if (row.length) layout(row);
      out.forEach((n) => {
        const r = S('rect', {x: n.x + 1, y: n.y + 1, width: Math.max(0, n.w - 2), height: Math.max(0, n.h - 2), rx: 4}, {fill: n.color});
        hover(box, r, n.tip); svg.append(r);
        if (n.w > 56 && n.h > 26) {
          const fs = Math.max(11, Math.min(15, n.w / 9)), max = Math.floor((n.w - 12) / (fs * 0.58)), lab = n.label.length > max ? n.label.slice(0, Math.max(3, max - 1)) + '…' : n.label;
          const a = txt(svg, n.x + 7, n.y + fs + 5, lab, 'start', null, {'font-size': fs, 'font-weight': 600}); a.style.fill = '#fff'; a.style.pointerEvents = 'none';
          if (n.h > 48) { const b = txt(svg, n.x + 7, n.y + fs + 21, n.sub, 'start'); b.style.fill = 'rgba(255,255,255,.88)'; b.style.pointerEvents = 'none'; }
        }
      });
      return H;
    });
  }
  // ---------- sortable table with in-cell bars ----------
  function table(cols, rows, opts) {
    opts = opts || {};
    const wrap = h('div'), first = cols.find((c) => c.key === (opts.sort || cols[0].key)) || cols[0];
    const st = {q: '', sort: opts.sort || first.key, dir: opts.dir || (first.num ? -1 : 1), limit: opts.limit || 50};
    const maxes = {}; cols.forEach((c) => { if (c.bar) maxes[c.key] = Math.max(...rows.map((r) => +r[c.key] || 0)) || 1; });
    let input = null;
    if (opts.search) { const ctl = h('div', 'vx-ctl'); ctl.style.marginTop = '10px'; input = h('input', 'vx-in'); input.type = 'search'; input.placeholder = opts.placeholder || 'Search'; input.setAttribute('aria-label', opts.placeholder || 'Search'); ctl.append(input, h('span', 'vx-empty', `${nf(rows.length)} rows`)); wrap.append(ctl); }
    const tw = h('div', 'vx-tw'), t = h('table', 'vx-t'), thead = h('thead'), tr0 = h('tr'), tb = h('tbody');
    cols.forEach((c) => { const th = h('th', c.num ? 'num' : null, c.label); th.tabIndex = 0; th.onclick = th.onkeydown = (e) => { if (e.type === 'keydown' && e.key !== 'Enter') return; if (st.sort === c.key) st.dir = -st.dir; else { st.sort = c.key; st.dir = c.num ? -1 : 1; } draw(); }; th.dataset.k = c.key; tr0.append(th); });
    thead.append(tr0); t.append(thead, tb); tw.append(t); wrap.append(tw);
    const more = h('button', 'vx-more'); more.type = 'button'; more.onclick = () => { st.limit += 100; draw(); }; wrap.append(more);
    function draw() {
      const q = st.q.toLowerCase();
      const list = q ? rows.filter((r) => (opts.search || []).some((k) => String(r[k] || '').toLowerCase().includes(q))) : rows.slice();
      const c0 = cols.find((x) => x.key === st.sort);
      list.sort((a, b) => { const x = a[st.sort], y = b[st.sort]; return (c0 && c0.num ? (x || 0) - (y || 0) : String(x || '').localeCompare(String(y || ''))) * st.dir; });
      tr0.querySelectorAll('th').forEach((th) => { if (th.dataset.k === st.sort) th.setAttribute('aria-sort', st.dir > 0 ? 'ascending' : 'descending'); else th.removeAttribute('aria-sort'); });
      tb.replaceChildren(...list.slice(0, st.limit).map((r, i) => {
        const tr = h('tr');
        cols.forEach((c) => {
          const td = h('td', (c.num ? 'num' : '') + (c.wide ? ' w' : '') + (c.bar ? ' vxbar' : ''));
          const v = c.fmt ? c.fmt(r[c.key], r, i) : r[c.key];
          const url = c.link && c.link(r);
          if (url && /^https:\/\//.test(url)) { const a = h('a', null, v); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; td.append(a); } else td.textContent = v == null ? '' : v;
          if (c.bar) { const pc = Math.max(0, Math.min(100, (+r[c.key] || 0) / maxes[c.key] * 100)); td.style.backgroundImage = `linear-gradient(90deg, ${shade(PAL[0], 28)}, ${shade(PAL[0], 28)})`; td.style.backgroundSize = `${pc}% 70%`; td.style.backgroundRepeat = 'no-repeat'; td.style.backgroundPosition = 'left center'; }
          tr.append(td);
        });
        if (opts.onPick && r.key) { tr.dataset.key = r.key; tr.tabIndex = 0; tr.onclick = (e) => { if (e.target.tagName !== 'A') opts.onPick(r.key); }; tr.onkeydown = (e) => { if (e.key === 'Enter') opts.onPick(r.key); }; }
        return tr;
      }));
      if (!list.length) { const tr = h('tr'), td = h('td', null, 'Nothing matches.'); td.colSpan = cols.length; tr.append(td); tb.append(tr); }
      more.hidden = list.length <= st.limit; more.textContent = `Show more (${nf(list.length - st.limit)} left)`;
    }
    if (input) { let tm = 0; input.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { st.q = input.value.trim(); st.limit = opts.limit || 50; draw(); }, 150); }; }
    draw();
    return wrap;
  }
  const details = (label, kid) => { const d = h('details'); d.style.marginTop = '12px'; d.append(h('summary', null, label), kid); return d; };
  const typeCard = (t, i, hero) => { const d = h('div', 'vx-type' + (hero ? ' hero' : '')), ic = h('span', 'ic', t.icon); ic.style.background = PAL[i % PAL.length]; ic.setAttribute('aria-hidden', 'true'); const tx = h('div'); tx.append(h('b', null, hero ? `You’re a ${t.name}` : t.name), h('span', null, (t.blurb || '') + (t.score != null ? ` Score ${t.score}/100.` : ''))); d.append(ic, tx); return d; };

  function render(root, X, R, opts) {
    opts = opts || {};
    if (!document.getElementById('vx-css')) { const s = document.createElement('style'); s.id = 'vx-css'; s.textContent = CSS; document.head.append(s); }
    const dark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    PAL = opts.palette && opts.palette.length >= 3 ? opts.palette : REF[dark ? 'dark' : 'light']; CRASH = CRIT[dark ? 'dark' : 'light'];
    root.style.setProperty('--vx-s1', PAL[0]);
    const C = opts.classes || {band: 'band', card: 'card', sub: 'sub'}, pick = opts.onPick;
    root.replaceChildren();
    const draws = [];
    const band = (t) => root.append(h('h2', C.band, t));
    const grid = () => { const g = h('div', 'vx-grid'); root.append(g); return g; };
    const card = (parent, title, sub, ...kids) => { const s = h('section', C.card); s.append(h('h2', null, title)); if (sub) s.append(h('p', C.sub, sub)); kids.filter(Boolean).forEach((k) => { s.append(k); if (k._draw) draws.push(k._draw); }); parent.append(s); if (s.querySelector('table th:nth-child(5)')) s.classList.add('vx-span'); return s; };
    const wide = (s) => { s.classList.add('vx-span'); return s; };
    X = X || {}; R = R || {};
    const MO = R.months || [], ER = R.eras || [];

    // ---- your type
    if ((R.traits || []).length) {
      band('Your VRChat type');
      const g = grid();
      const tc = h('div', 'vx-types'); (R.personality || []).slice(0, 5).forEach((t, i) => tc.append(typeCard(t, i, i === 0)));
      const blurbs = {}; (R.personality || []).forEach((t) => { blurbs[t.id] = t.blurb; });
      card(g, 'Your strongest traits', 'The top five of 20 behaviour types, each scored 0–100 from everything you did.', tc);
      card(g, 'Your type, shaped', 'All 20 types on one radar, grouped clockwise: when you play, where you go, who with, and what you do. The further a point reaches, the more that’s you. Pick an era to lay its shape over your lifetime.',
        radar(['night', 'day', 'weekend', 'grind', 'quiet', 'sleep', 'explore', 'home', 'public', 'private', 'event', 'butterfly', 'circle', 'duo', 'network', 'party', 'cinema', 'gamer', 'cozy', 'lab'].map((id) => R.traits.find((t) => t.id === id)).filter(Boolean).map((t) => ({...t, blurb: blurbs[t.id] || ''})), ER.filter((e) => e.traits).map((e) => ({label: `Era ${e.n}, ${e.title.replace(/^The /, '')}`, traits: e.traits}))));
      if (MO.length > 1 && MO[0].traits) {
        wide(card(g, 'How your types shifted, month by month', 'Darker means that type came through more strongly that month. Rows are in order of your lifetime score.',
          heatmap(R.traits.map((t) => ({label: `${t.icon} ${t.name}`, id: t.id})), MO.map((m) => ({label: m.label, tick: ml(m.month)})), (i, j) => MO[j].traits[R.traits[i].id] || 0,
            {aria: 'Behaviour type scores by month', labelWidth: 150, cell: 20, lo: '0', hi: '100', tip: (r, c, v) => `${r.label}\n${c.label}: ${v}/100`})));
      }
      if (ER.length && (R.weeks || []).length) wide(card(g, ER.length === 1 ? 'Your era, week by week' : `Your ${ER.length} eras, week by week`, 'Each bar is one week of play. Colour is the era’s type, so a colour that comes back is a type returning. Eras are found from the weeks themselves, so one can last a fortnight or half a year. Point at a week for details.', eraStrip(R.weeks, ER)));
    }
    // ---- month by month
    if (MO.length) {
      band('Month by month');
      const g = grid();
      const pts = (f) => MO.map((m) => ({label: m.label + (m.partial ? ' (so far)' : ''), short: ml(m.month), partial: !!m.partial, value: f(m) || 0}));
      if (MO.length > 1) wide(card(g, 'Every number, every month', 'Small multiples: each tile is one measure across all your months, with its peak marked. Point along a line for any month.', sparks([
        {label: 'Hours in worlds', points: pts((m) => m.hours), fmt: (v) => nf(v) + ' h'},
        {label: 'Days played', points: pts((m) => m.days_played), fmt: (v) => nf(v)},
        {label: 'Hours per day played', points: pts((m) => m.per_day), fmt: (v) => nf(v, 1) + ' h'},
        {label: 'Different worlds', points: pts((m) => m.worlds_count), fmt: (v) => nf(v)},
        {label: 'New worlds found', points: pts((m) => m.new_worlds), fmt: (v) => nf(v)},
        {label: 'People seen', points: pts((m) => m.people_seen), fmt: (v) => nf(v)},
        {label: 'New people met', points: pts((m) => m.people_new), fmt: (v) => nf(v)},
        {label: 'Friends added', points: pts((m) => (m.added || []).length), fmt: (v) => nf(v)},
      ])));
      if ((X.cumulative || []).length) card(g, 'The road so far', 'Total hours in worlds, adding up week by week. Orange dots are milestones; point at one to read it.',
        area(X.cumulative.map((c) => ({date: c.week, value: c.total, week: c.hours})), {aria: 'Cumulative hours with milestones', unit: ' h', markers: X.milestones || [], fmt: (p) => `Week of ${dl(p.date)}: ${nf(p.week, 1)} h (${nf(p.value)} h total)`}),
        (X.milestones || []).length ? details(`All ${X.milestones.length} milestones`, (() => { const ul = h('ul', 'vx-ms'); X.milestones.forEach((m) => { const li = h('li'); li.append(h('time', null, dl(m.date)), document.createTextNode(m.text)); ul.append(li); }); return ul; })()) : null);
      card(g, 'The month table', 'Sortable. Shaded bars compare each month with the biggest one.', table([
        {key: 'label', label: 'Month'}, {key: 'vibe1', label: 'Vibe'}, {key: 'hours', label: 'Hours', num: true, bar: true, fmt: (v) => nf(v)}, {key: 'days_played', label: 'Days', num: true},
        {key: 'worlds_count', label: 'Worlds', num: true}, {key: 'new_worlds', label: 'New', num: true, bar: true}, {key: 'people_seen', label: 'People', num: true, fmt: (v) => nf(v)},
        {key: 'added_n', label: 'Friends +', num: true}, {key: 'top_world', label: 'Top world', wide: true}, {key: 'top_person', label: 'Most-seen'}],
      MO.map((m) => ({...m, vibe1: m.vibe && m.vibe[0] ? `${m.vibe[0].icon} ${m.vibe[0].name}` : '', added_n: (m.added || []).length, top_world: ((m.top_worlds || [])[0] || {}).name || '', top_person: ((m.top_people || [])[0] || {}).name || ''})), {sort: 'month', dir: -1}));
    }
    // ---- videos
    const VD = X.videos;
    if (VD && VD.total) {
      band('Videos');
      const g = grid();
      const top = VD.top || [], vt = (v) => v.title || (v.unavailable ? 'Unavailable video' : v.key.replace(/^yt:/, 'YouTube '));
      card(g, 'Most played videos', 'How many times a video player in your instance loaded each one, all time. Titles come from YouTube where the video is still up.',
        chips([[nf(VD.total), 'plays'], [nf(VD.distinct), 'different videos'], [nf(VD.errors), 'failed to load']]),
        bars(top.slice(0, 12).map((v) => ({label: vt(v), value: v.plays, title: `${vt(v)}${v.channel ? ' · ' + v.channel : ''} · mostly in ${v.world || '?'}`}))),
        details('All 40 as a table, with links', table([{key: 'rank', label: '#', num: true}, {key: 'title', label: 'Video', wide: true, fmt: (v, r) => vt(r), link: (r) => r.url},
          {key: 'channel', label: 'Channel'}, {key: 'plays', label: 'Plays', num: true, bar: true}, {key: 'world', label: 'Mostly in', wide: true}, {key: 'last', label: 'Last played', fmt: dl}],
        top.map((v, i) => ({...v, rank: i + 1})), {sort: 'plays', limit: 40, search: ['title', 'channel', 'world'], placeholder: 'Search videos'})));
      card(g, 'Video o’clock', 'When videos got played, around the 24-hour clock. Longer, darker wedges mean more plays.', clock(VD.by_hour || [], {aria: 'Video plays by hour of day', unit: ' plays'}));
      card(g, 'Where the videos come from', 'Share of all plays by site.', segBar(foldParts((VD.by_site || []).map((s) => ({label: s.site, value: s.plays})), 5)),
        h('p', C.sub, 'Worlds with the most video loads:'), bars((VD.by_world || []).slice(0, 8).map((w) => ({label: w.world, value: w.plays}))));
      card(g, 'Video plays per month', null, columns((VD.monthly || []).map((m) => ({label: m.month, tick: ml(m.month), value: m.plays, tip: `${ml(m.month)}: ${nf(m.plays)} plays`})), {aria: 'Video plays per month'}));
    }
    // ---- worlds
    if ((X.worlds_table || []).length) {
      band('Worlds in depth');
      const g = grid();
      const L = X.world_loyalty || {};
      wide(card(g, 'Your world map', 'Your 80 most-played worlds. Further right is more visits, higher is longer stays, bigger is more total hours. Dashed lines are your medians.',
        chips([[nf(L.worlds), 'worlds'], [nf(L.once), 'visited only once'], [nf(L.repeat), 'went back to'], [nf(L.ten_plus), 'visited 10+ times']]),
        bubbles(X.worlds_table.slice(0, 80))));
      if ((X.world_days || []).length) wide(card(g, 'World lifelines', 'Every day you spent in each of your top 15 worlds. Darker marks are longer days; gaps show when a world fell out of rotation.', lifelines(X.world_days)));
      card(g, 'Every world you’ve been to', 'Search or sort any column.', table([{key: 'world', label: 'World', wide: true}, {key: 'hours', label: 'Hours', num: true, bar: true, fmt: (v) => nf(v, 1)}, {key: 'visits', label: 'Visits', num: true}, {key: 'days', label: 'Days', num: true},
        {key: 'avg_min', label: 'Avg stay', num: true, fmt: (v) => v >= 60 ? nf(v / 60, 1) + ' h' : v + ' min'}, {key: 'peak', label: 'Biggest crowd', num: true}, {key: 'first', label: 'First visit', fmt: dl}, {key: 'last', label: 'Last visit', fmt: dl}],
      X.worlds_table, {sort: 'hours', search: ['world'], placeholder: 'Search worlds'}));
      card(g, 'How long you stay', 'Visits by length of stay; point at a bar for the hours it adds up to.', columns((X.stay_hist || []).map((b) => ({label: b.bucket, value: b.visits, tip: `${b.bucket}: ${nf(b.visits)} visits, ${nf(b.hours)} h`})), {aria: 'Visits by length of stay', tickWidth: 80}),
        h('p', C.sub, 'Longest single stays:'), bars((X.long_stays || []).slice(0, 8).map((s) => ({label: s.world, value: s.hours, text: nf(s.hours, 1) + ' h', title: `${s.world}, ${dl(s.start)} ${s.start.slice(11, 16)}, ${s.instance}`}))));
      const tsum = {}; (X.instance_monthly || []).forEach((r) => { tsum[r.type] = (tsum[r.type] || 0) + r.hours; });
      const types = Object.keys(tsum).sort((a, b) => tsum[b] - tsum[a]), top5 = types.slice(0, 5), byM = {};
      (X.instance_monthly || []).forEach((r) => { const t = top5.includes(r.type) ? r.type : 'other'; const o = (byM[r.month] = byM[r.month] || {}); o[t] = (o[t] || 0) + r.hours; });
      const ser = types.length > 5 ? [...top5, 'other'] : top5;
      card(g, 'Instance types over time', 'Hours per month by instance type.', columns(Object.keys(byM).sort().map((m) => ({label: m, tick: ml(m), parts: byM[m], tip: `${ml(m)}\n` + ser.filter((t) => byM[m][t]).map((t) => `${t}: ${nf(byM[m][t])} h`).join('\n')})), {series: ser, unit: 'h', aria: 'Hours by instance type per month'}));
      card(g, 'New worlds discovered per month', null, columns((X.worlds_new_monthly || []).map((m) => ({label: m.month, tick: ml(m.month), value: m.new, tip: `${ml(m.month)}: ${m.new} new worlds`})), {aria: 'New worlds per month'}));
    }
    // ---- sessions
    if ((X.runs || []).length) {
      band('Game sessions');
      const g = grid();
      const crashes = X.runs.filter((r) => r.crash).length;
      wide(card(g, 'Every launch of VRChat', 'One mark per run of the game: when it started and how long it stayed open (capped at 24 h). Diamonds are crashes.',
        chips([[nf(X.runs.length), 'launches'], [nf(crashes), 'crashes'], [Math.round(crashes / X.runs.length * 100) + '%', 'crash rate']]),
        timeScatter(X.runs.map((r) => ({date: r.start, value: r.hours, color: r.crash ? CRASH : PAL[0], shape: r.crash ? 'diamond' : 'dot', run: r})), {aria: 'Every game run by date and length', cap: 24, ticks: [0, 6, 12, 18, 24], unit: ' h',
          fmt: (p) => `${dl(p.run.start)} ${p.run.start.slice(11, 16)}\nOpen ${nf(p.run.hours, 1)} h${p.run.crash ? ' · crashed' : ''}`}),
        key([[PAL[0], 'Closed normally', 'dot'], [CRASH, 'Crashed', 'diamond']])));
      if ((X.session_hist || []).length) card(g, 'How long VRChat stays open', null, columns(X.session_hist.map((b) => ({label: b.bucket, value: b.runs})), {aria: 'Game runs by length', tickWidth: 80}));
      if ((X.crash_monthly || []).length) card(g, 'Clean runs and crashes by month', null, columns(X.crash_monthly.map((m) => ({label: m.month, tick: ml(m.month), parts: {'Clean': m.runs - m.crashes, 'Crashed': m.crashes}, tip: `${ml(m.month)}: ${m.runs} runs, ${m.crashes} crashed (${m.rate}%)`})), {series: ['Clean', 'Crashed'], colors: [PAL[0], CRASH], aria: 'Runs per month split by crash'}));
    }
    // ---- avatars
    if ((X.avatars_table || []).length) {
      band('Avatars in depth');
      const g = grid();
      const A = X.avatar_own_share || {}, av = X.avatars_table.filter((a) => a.hours > 0);
      const lastAll = av.map((a) => a.last_worn).filter(Boolean).sort(), tA = lastAll.length ? D(lastAll[0]).getTime() : 0, tB = lastAll.length ? D(lastAll[lastAll.length - 1]).getTime() : 1;
      const recency = (d) => d ? Math.max(0, Math.min(1, (D(d).getTime() - tA) / Math.max(1, tB - tA))) : 0;
      wide(card(g, 'Your wardrobe', 'Your 40 most-worn avatars, sized by hours worn. Your own uploads are shaded by how recently you wore them, so the bright ones are your current rotation.',
        chips([[nf(A.own), 'your uploads'], [nf(A.other), 'other people’s'], [nf(A.own_hours) + ' h', 'in your own'], [nf(A.other_hours) + ' h', 'in others’']]),
        treemap(av.slice(0, 40).map((a) => ({label: a.avatar, value: a.hours, color: a.own === 'yes' ? shade(PAL[0], 35 + 65 * recency(a.last_worn)) : PAL[1], sub: nf(a.hours) + ' h', tip: `${a.avatar}\n${nf(a.hours, 1)} h${a.own === 'yes' ? ' · your upload' : ''}\nLast worn ${dl(a.last_worn)}`})), {aria: 'Avatars by hours worn'}),
        gradKey('your uploads, last worn long ago', 'worn recently', PAL[0]), key([[PAL[1], 'Other people’s avatars']])));
      const vmax = Math.max(...av.map((a) => a.hours));
      card(g, 'When each avatar was last worn', 'Each avatar sits at the last day you wore it; height is total hours (log scale). The cluster on the right is your current rotation.',
        timeScatter(av.filter((a) => a.last_worn).map((a) => ({date: a.last_worn, value: Math.max(0.1, a.hours), color: a.own === 'yes' ? PAL[0] : PAL[1], a})), {aria: 'Avatars by last worn date and hours', log: true, cap: vmax, ticks: [1, 10, 100].filter((v) => v <= vmax), unit: ' h',
          fmt: (p) => `${p.a.avatar}\n${nf(p.a.hours, 1)} h · last worn ${dl(p.a.last_worn)}`}),
        key([[PAL[0], 'Your uploads', 'dot'], [PAL[1], 'Other people’s', 'dot']]));
      card(g, 'Every avatar you’ve worn', null, table([{key: 'avatar', label: 'Avatar', wide: true}, {key: 'hours', label: 'Hours', num: true, bar: true, fmt: (v) => nf(v, 1)}, {key: 'own', label: 'Yours?'}, {key: 'last_worn', label: 'Last worn', fmt: dl}],
        X.avatars_table, {sort: 'hours', search: ['avatar'], placeholder: 'Search avatars'}));
    }
    // ---- social
    if ((X.notif_types || []).length || (X.strangers || []).length) {
      band('More social');
      const g = grid();
      if ((X.top_senders || []).length) card(g, 'Who reaches out most', 'Invites, invite requests and boops each person sent you. Click a name to open them.',
        bars(X.top_senders.slice(0, 12).map((s) => ({label: s.name, key: s.key, parts: [s.invites, s.requests, s.boops], text: nf(s.total), title: `${s.name}: ${s.invites} invites, ${s.requests} requests, ${s.boops} boops`})), {onPick: pick, series: ['Invites', 'Requests', 'Boops']}),
        details('Full list', table([{key: 'name', label: 'Name', wide: true}, {key: 'total', label: 'Total', num: true, bar: true}, {key: 'invites', label: 'Invites', num: true}, {key: 'requests', label: 'Requests', num: true}, {key: 'boops', label: 'Boops', num: true}, {key: 'friend', label: 'Friend?'}],
          X.top_senders, {sort: 'total', onPick: pick, search: ['name'], placeholder: 'Search names'})));
      if ((X.strangers || []).length) card(g, 'Familiar faces who aren’t friends', 'People you share instances with a lot but haven’t added. Bars are hours together.',
        bars(X.strangers.slice(0, 15).map((s) => ({label: s.name, key: s.key, value: s.hours, text: `${nf(s.hours)} h · ${s.days} days`})), {onPick: pick}));
      const nTypes = ['Invites', 'Invite requests', 'Boops'].filter((t) => (X.notif_monthly || []).some((r) => r.type === t));
      const nm = {}; (X.notif_monthly || []).forEach((r) => { if (nTypes.includes(r.type)) (nm[r.month] = nm[r.month] || {})[r.type] = r.count; });
      if (nTypes.length) card(g, 'Invites and requests per month', null, columns(Object.keys(nm).sort().map((m) => ({label: m, tick: ml(m), parts: nm[m], tip: `${ml(m)}\n` + nTypes.map((t) => `${t}: ${nm[m][t] || 0}`).join('\n')})), {series: nTypes, aria: 'Notifications per month'}));
      if ((X.notif_types || []).length) card(g, 'Notifications by type', null, chips([[nf(X.votekicks), 'vote kicks seen'], [nf(X.failed_joins), 'failed joins']]), bars(X.notif_types.map((t) => ({label: t.type, value: t.count}))));
      if ((X.friend_statuses || []).length) {
        // VRChat's own status colours (as VRChat and VRCX show them)
        const SC = {'join me': ['Join Me', '#00b8ff'], active: ['Online', '#2ed319'], online: ['Online', '#2ed319'], 'ask me': ['Ask Me', '#e97c03'], busy: ['Do Not Disturb', '#c80928'], offline: ['Offline', '#737f8d']};
        const order = ['join me', 'active', 'online', 'ask me', 'busy', 'offline'];
        const parts = X.friend_statuses.slice().sort((p, q) => (order.indexOf(p.status) + 1 || 99) - (order.indexOf(q.status) + 1 || 99))
          .map((st) => ({label: (SC[st.status] || [st.status])[0], value: st.changes, color: (SC[st.status] || [])[1] || OTHER, shape: 'dot'}));
        card(g, 'Your friends’ statuses', 'Share of all the times friends switched to each status, in VRChat’s own status colours.', segBar(parts));
      }
    }
    const redraw = () => draws.forEach((d) => { try { d(); } catch (e) { console.error(e); } });
    queueMicrotask(redraw);
    root._vxRedraw = redraw;
    if (!root._vxRO && window.ResizeObserver) { let w = root.clientWidth; root._vxRO = new ResizeObserver(() => { if (Math.abs(root.clientWidth - w) > 20) { w = root.clientWidth; (root._vxRedraw || (() => {}))(); } }); root._vxRO.observe(root); }
  }
  function init(opts) {
    opts = opts || {};
    if (!document.getElementById('vx-css')) { const s = document.createElement('style'); s.id = 'vx-css'; s.textContent = CSS; document.head.append(s); }
    const dark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    PAL = opts.palette && opts.palette.length >= 3 ? opts.palette : REF[dark ? 'dark' : 'light']; CRASH = CRIT[dark ? 'dark' : 'light'];
  }
  const kit = {init, fig, animateIn, countUp, seen, motionToggle, collapsible, replay, S, txt, h, hover, place, hide, nearestHover, key, gradKey, shade, nf, dl, ml, hr12, columns, bars, heatmap, clock, segBar, foldParts, treemap, timeScatter, area, monthTicks,
    pal: () => PAL, crash: () => CRASH, OTHER};
  window.VRExtras = {render, kit};
})();
