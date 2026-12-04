{
const DATA = /*__DATA__*/null;
const LIVE = /*__LIVE__*/null;
const $ = (id) => document.getElementById(id);

const picFor = (p, size, imgs) => {
  const e = document.createElement('span'); e.className = 'pic';
  e.style.width = e.style.height = size + 'px'; e.style.fontSize = Math.round(size * 0.42) + 'px';
  const img = imgs && imgs[p.key];
  if (img) { e.style.backgroundImage = `url("${img}")`; e.setAttribute('role', 'img'); e.setAttribute('aria-label', (p.name || '') + ' avatar picture'); }
  else { let x = 0; for (const ch of String(p.name || '?')) x = (x * 31 + ch.codePointAt(0)) % 360; e.style.background = `linear-gradient(135deg,hsl(${x} 65% 55%),hsl(${(x + 50) % 360} 65% 40%))`; e.textContent = (Array.from(String(p.name || '?').trim())[0] || '?').toUpperCase(); e.setAttribute('aria-hidden', 'true'); }
  return e;
};
const IMGS = (DATA && DATA.social && DATA.social.images && DATA.social.images.people) || {};
const WIMGS = (DATA && DATA.social && DATA.social.images && DATA.social.images.worlds) || {};
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const nf0 = new Intl.NumberFormat(undefined, {maximumFractionDigits: 0});
const nf1 = new Intl.NumberFormat(undefined, {minimumFractionDigits: 1, maximumFractionDigits: 1});
const f0 = (n) => nf0.format(n), f1 = (n) => nf1.format(n), pct = (n) => Math.round(n * 100) + '%';
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const day = (d) => iso(d).slice(0, 10);
const parse = (s) => new Date(s.length === 10 ? s + 'T12:00' : s);
const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
const groupSum = (a, k, f) => { const m = new Map(); for (const x of a) m.set(k(x), (m.get(k(x)) || 0) + f(x)); return [...m]; };
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
// the dates on show: null is all time, else {from, to, preset}
let RANGE = null, VIEW = null;
const ENGINE = (DATA && window.VRRange) ? VRRange.make(DATA) : null;
const ranged = () => !!(VIEW && VIEW.range);
// how a caption names the dates: "all time" or "5 Sep – 3 Dec 2026"
const scopeWords = () => {
  if (!ranged()) return 'all time';
  const f = parse(VIEW.range.from), t = parse(VIEW.range.to), y = f.getFullYear() === t.getFullYear();
  return f.toLocaleDateString(undefined, y ? {day: 'numeric', month: 'short'} : {day: 'numeric', month: 'short', year: 'numeric'}) + ' – ' + t.toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'});
};
// cards that can't be split by date say so while a range is on
function markAllTime(root) {
  (root || document).querySelectorAll('h2[data-alltime]').forEach((h) => {
    let tag = h.querySelector('.alltime');
    if (ranged() && !tag) { tag = el('span', 'alltime', 'All time'); tag.title = 'VRCX only keeps lifetime totals for this, so it can’t be split by date.'; h.append(tag); }
    if (!ranged() && tag) tag.remove();
  });
}
// walk a visit across the clock hours it covers
const eachHour = (v, fn) => {
  let t = parse(v.start), rem = +v.minutes;
  while (rem > 0) {
    const next = new Date(t); next.setMinutes(0, 0, 0); next.setHours(next.getHours() + 1);
    const chunk = Math.min(rem, (next - t) / 6e4); fn(t, chunk); rem -= chunk; t = next;
  }
};

function bars(box, rows) {
  box.replaceChildren();
  if (!rows.length) { box.append(el('p', 'empty', 'Nothing to show for this period.')); return; }
  const max = Math.max(...rows.map((r) => r.value), 1e-9);
  for (const r of rows) {
    const row = el('div', 'bar'), n = el('span', 'n', r.label), t = el('span', 't'), v = el('span', 'v', r.text);
    if (r.key) { row.dataset.key = r.key; row.style.cursor = 'pointer'; }
    n.title = r.label;
    if (r.under != null) { const u = el('span', 'f'); u.style.width = (100 * r.under / max) + '%'; u.style.background = 'var(--quiet)'; t.append(u); }
    const f = el('span', 'f'); f.style.width = (100 * r.value / max) + '%'; f.style.background = r.color || 'var(--accent)';
    if (r.under != null) f.style.width = (100 * r.inner / max) + '%';
    t.append(f); row.append(n, t, v); box.append(row);
  }
}

function tipFor(box) { const tip = el('div', 'tip'); tip.hidden = true; box.append(tip); return tip; }
function place(box, tip, ev, text) {
  tip.textContent = text; tip.hidden = false;
  const b = box.getBoundingClientRect();
  tip.style.left = Math.max(0, Math.min(ev.clientX - b.left + 12, b.width - tip.offsetWidth - 4)) + 'px';
  tip.style.top = Math.max(0, ev.clientY - b.top - 36) + 'px';
}
const svgEl = (tag, attrs) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

function weekly(box, visits) {
  if (!visits.length) { box.replaceChildren(el('p', 'empty', 'No world visits in this period.')); return; }
  const monday = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
  const sums = new Map(groupSum(visits, (v) => day(monday(parse(v.start))), (v) => v.minutes / 60));
  const starts = visits.map((v) => v.start).sort(), weeks = [];
  for (let d = monday(parse(starts[0])); d <= parse(starts[starts.length - 1]); d.setDate(d.getDate() + 7)) weeks.push({week: day(d), hours: sums.get(day(d)) || 0});
  VROverview.weekly(box, weeks);
}

function heat(box, visits) {
  const grid = new Array(168).fill(0);
  for (const v of visits) eachHour(v, (t, c) => { grid[((t.getDay() + 6) % 7) * 24 + t.getHours()] += c / 60; });
  VROverview.heat(box, grid);
}

function kpi(label, value, small) {
  const c = el('div', 'card k'); c.append(el('span', null, label), el('b', null, value));
  if (small) c.append(el('small', null, small));
  return c;
}

const CIRCLE_COLORS = (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'] : ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const circleColor = (n) => n.circle === 'Loose ties' ? css('--quiet') : CIRCLE_COLORS[n.group % CIRCLE_COLORS.length];
const mlabel = (m) => parse(m + '-01').toLocaleDateString(undefined, {month: 'short', year: '2-digit'});
const dlabel = (d) => parse(d).toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'});
const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0; };
const axisText = (svg, x, y, t, anchor) => { const e = svgEl('text', {x, y, 'text-anchor': anchor || 'start'}); e.textContent = t; svg.append(e); };
const niceTop = (max) => { const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find((s) => max / s <= 5) || 2000; return [Math.max(step, Math.ceil(max / step) * step), step]; };
const hourLabel = (h) => h === 0 ? '12a' : h === 12 ? '12p' : h < 12 ? h + 'a' : (h - 12) + 'p';

function calendar(box, visits) {
  box.replaceChildren();
  if (!visits.length) return;
  const sums = new Map(groupSum(visits, (v) => v.start.slice(0, 10), (v) => v.minutes / 60));
  const starts = visits.map((v) => v.start).sort(), days = [];
  for (let d = parse(starts[0].slice(0, 10)); d <= parse(starts[starts.length - 1].slice(0, 10)); d.setDate(d.getDate() + 1)) days.push({date: day(d), hours: sums.get(day(d)) || 0});
  let run = 0, best = 0, bestEnd = '', gap = 0, worst = 0, played = 0;
  for (const d of days) { if (d.hours > 0) { run++; gap = 0; played++; if (run > best) { best = run; bestEnd = d.date; } } else { gap++; run = 0; worst = Math.max(worst, gap); } }
  $('calSub').textContent = `One square per day, darker for more hours in-world, ${scopeWords()}. Longest streak: ${best} day${best === 1 ? '' : 's'} in a row, ending ${dlabel(bestEnd)}. Longest break: ${worst} day${worst === 1 ? '' : 's'}. You played on ${pct(played / days.length)} of days.`;
  const monday = (d) => { const x = parse(d); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
  const first = monday(days[0].date), wk = (d) => Math.round((monday(d) - first) / 6048e5);
  const W = box.clientWidth, m = {t: 18, l: 30, r: 4, b: 4}, weeks = wk(days[days.length - 1].date) + 1;
  const cs = Math.max(4, Math.min(weeks <= 26 ? 30 : 16, (W - m.l - m.r) / weeks)), H = m.t + cs * 7 + m.b;   // short ranges get bigger squares
  const hrs = days.map((d) => d.hours).filter((h) => h > 0).sort((a, b) => a - b), max = hrs[Math.floor(hrs.length * 0.95)] || 1;
  const svg = svgEl('svg', {height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Calendar of in-world hours per day'});
  ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].forEach((t, i) => t && axisText(svg, m.l - 4, m.t + cs * i + cs * 0.8, t, 'end'));
  days.filter((d) => d.date.endsWith('-01')).forEach((d, i) => { if (W >= 520 || i % 3 === 0) axisText(svg, m.l + cs * wk(d.date), 12, mlabel(d.date.slice(0, 7))); });
  const tip = tipFor(box), accent = css('--accent'), grid = css('--grid');
  for (const d of days) {
    const r = svgEl('rect', {x: m.l + cs * wk(d.date) + 1, y: m.t + cs * ((parse(d.date).getDay() + 6) % 7) + 1, width: cs - 2, height: cs - 2, rx: 2,
      fill: d.hours ? accent : grid, 'fill-opacity': d.hours ? 0.15 + 0.85 * Math.min(1, d.hours / max) : 1});
    const label = dlabel(d.date) + ': ' + f1(d.hours) + ' h';
    r.addEventListener('pointermove', (ev) => place(box, tip, ev, label)); r.addEventListener('pointerleave', () => { tip.hidden = true; });
    svg.append(r);
  }
  box.prepend(svg);
}

function columns(box, data, opts) {
  box.replaceChildren();
  if (!data.length) { box.append(el('p', 'empty', 'Nothing to show.')); return; }
  const W = box.clientWidth, rot = opts.rotate && W >= 560, m = {t: 14, r: opts.right || 4, b: rot ? 96 : 30, l: 44}, H = (opts.height || 220) + (rot ? 74 : 0);
  const [top, step] = niceTop(Math.max(...data.map((d) => d.value)) || 1);
  const y = (v) => m.t + (H - m.t - m.b) * (1 - v / top), bw = (W - m.l - m.r) / data.length;
  const svg = svgEl('svg', {height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': opts.aria});
  for (let v = 0; v <= top; v += step) { svg.append(svgEl('line', {x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: css('--grid')})); axisText(svg, m.l - 6, y(v) + 4, f0(v) + (opts.unit || ''), 'end'); }
  const tip = tipFor(box);
  data.forEach((d, i) => {
    if (rot && d.name) {
      const t = svgEl('text', {transform: `translate(${m.l + bw * i + bw / 2},${H - m.b + 12}) rotate(-45)`, 'text-anchor': 'end'});
      t.textContent = d.name.length > 14 ? d.name.slice(0, 13) + '…' : d.name; svg.append(t);
    } else if (d.tick) axisText(svg, m.l + bw * i + bw / 2, H - 6, d.tick, 'middle');
    const r = svgEl('rect', {x: m.l + bw * i + bw * 0.1, width: Math.max(1, bw * 0.8), y: y(d.value), height: y(0) - y(d.value), rx: 2, fill: d.color || css('--accent')});
    r.addEventListener('pointermove', (ev) => place(box, tip, ev, d.tip)); r.addEventListener('pointerleave', () => { tip.hidden = true; });
    if (d.key) { r.style.cursor = 'pointer'; r.addEventListener('click', () => pickFriend(d.key)); }
    svg.append(r);
  });
  if (opts.after) opts.after(svg, {W, H, m, bw});
  box.prepend(svg);
}

function growth(box, rows) {
  box.replaceChildren();
  if (!rows.length) { box.append(el('p', 'empty', 'No friend changes logged.')); return; }
  const W = box.clientWidth, H = 260, m = {t: 12, r: 10, b: 24, l: 40}, band = 40;
  const t0 = parse(rows[0].date).getTime(), t1 = parse(rows[rows.length - 1].date).getTime();
  const x = (d) => m.l + (W - m.l - m.r) * (parse(d).getTime() - t0) / Math.max(1, t1 - t0);
  const lo = Math.min(...rows.map((r) => r.friends)), hi = Math.max(...rows.map((r) => r.friends));
  const span = Math.max(10, hi - lo), base = Math.floor((lo - span * 0.1) / 10) * 10, top = Math.ceil((hi + span * 0.1) / 10) * 10;
  const y = (v) => m.t + (H - m.b - band - m.t) * (1 - (v - base) / (top - base));
  const svg = svgEl('svg', {height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Friend count over time'});
  const step = (top - base) / 4;
  for (let v = base; v <= top + 0.1; v += step) { svg.append(svgEl('line', {x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: css('--grid')})); axisText(svg, m.l - 6, y(v) + 4, f0(v), 'end'); }
  const mid = H - m.b - band / 2, maxCh = Math.max(1, ...rows.map((r) => Math.max(r.added, r.removed)));
  svg.append(svgEl('line', {x1: m.l, x2: W - m.r, y1: mid, y2: mid, stroke: css('--grid')}));
  for (const r of rows) {
    if (r.added) svg.append(svgEl('rect', {x: x(r.date) - 1, width: 2, y: mid - (band / 2 - 2) * r.added / maxCh, height: (band / 2 - 2) * r.added / maxCh, fill: css('--accent')}));
    if (r.removed) svg.append(svgEl('rect', {x: x(r.date) - 1, width: 2, y: mid, height: (band / 2 - 2) * r.removed / maxCh, fill: css('--bad')}));
  }
  let dpath = '';
  rows.forEach((r, i) => { dpath += (i ? `H${x(r.date)}V${y(r.friends)}` : `M${x(r.date)},${y(r.friends)}`); });
  svg.append(svgEl('path', {d: dpath, fill: 'none', stroke: css('--accent'), 'stroke-width': 2}));
  const months = []; let pm = '';
  rows.forEach((r) => { if (r.date.slice(0, 7) !== pm) { pm = r.date.slice(0, 7); months.push(r.date); } });
  const every = Math.ceil(months.length / (W < 520 ? 4 : 7));
  months.filter((_, i) => i % every === 0).forEach((d) => axisText(svg, x(d), H - 6, mlabel(d.slice(0, 7)), 'middle'));
  const tip = tipFor(box), hit = svgEl('rect', {x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent'});
  hit.addEventListener('pointermove', (ev) => {
    const px = ev.clientX - box.getBoundingClientRect().left;
    const r = rows.reduce((b, r) => (Math.abs(x(r.date) - px) < Math.abs(x(b.date) - px) ? r : b), rows[0]);
    place(box, tip, ev, `${dlabel(r.date)}: ${f0(r.friends)} friends (+${r.added} / −${r.removed})`);
  });
  hit.addEventListener('pointerleave', () => { tip.hidden = true; });
  svg.append(hit); box.prepend(svg);
}

// friend circles as cards of faces: hover or focus a friend to light up everyone they know
const FC_HINT = 'Point at a friend to light up the friends they know, in every circle. Click to open them.';
function circlesView(box, net) {
  box.replaceChildren();
  if (!net || !net.nodes.length) return;
  const adj = new Map(net.nodes.map((n) => [n.id, new Set()]));
  for (const l of net.links) { if (adj.has(l.source) && adj.has(l.target)) { adj.get(l.source).add(l.target); adj.get(l.target).add(l.source); } }
  const groups = new Map();
  for (const n of net.nodes) { if (!groups.has(n.circle)) groups.set(n.circle, {circle: n.circle, group: n.group, members: [], hours: 0}); const g = groups.get(n.circle); g.members.push(n); g.hours += n.hours_together || 0; }
  const gl = [...groups.values()].sort((a, b) => (a.circle === 'Loose ties') - (b.circle === 'Loose ties') || b.hours - a.hours);
  const total = gl.reduce((s, g) => s + g.hours, 0) || 1, mxH = Math.max(...net.nodes.map((n) => n.hours_together || 0)) || 1;
  const byId = new Map(net.nodes.map((n) => [n.id, n]));
  const bar = el('div', 'fc-share');
  const status = el('p', 'fc-status', FC_HINT); status.setAttribute('aria-live', 'polite');
  const grid = el('div', 'fc-grid'), faces = new Map(), tiles = [];
  gl.forEach((g) => {
    const color = circleColor(g), share = g.hours / total;
    // share bar segment: click to jump to the circle
    const seg = el('button', 'fc-seg'); seg.type = 'button'; seg.style.flex = String(Math.max(0.02, share)); seg.style.background = color;
    seg.title = `${g.circle}: ${f0(g.members.length)} friends, ${f0(g.hours)} h together (${pct(share)} of your time with friends)`;
    seg.setAttribute('aria-label', seg.title);
    const tile = el('section', 'fc-tile'); tile.style.setProperty('--c', color); tiles.push(tile);
    seg.onclick = () => { tile.scrollIntoView({behavior: 'smooth', block: 'nearest'}); tile.classList.remove('flash'); void tile.offsetWidth; tile.classList.add('flash'); };
    bar.append(seg);
    const ms = g.members.slice().sort((a, b) => (b.hours_together || 0) - (a.hours_together || 0));
    // the other circle this one shares the most friendships with
    const cross = new Map();
    for (const m of ms) for (const o of adj.get(m.id)) { const c = byId.get(o).circle; if (c !== g.circle) cross.set(c, (cross.get(c) || 0) + 1); }
    const top = [...cross.entries()].sort((a, b) => b[1] - a[1])[0];
    const head = el('div', 'fc-head');
    head.append(el('i', 'fc-dot'), el('b', null, g.circle), el('span', 'fc-meta', `${f0(ms.length)} friends · ${f0(g.hours)} h together · ${pct(share)}`));
    tile.append(head);
    tile.append(el('p', 'fc-sub', g.circle === 'Loose ties' ? 'Friends who share few or no mutual friends with the rest.'
      : `Around ${ms.slice(0, 3).map((m) => m.name).join(', ')}.${top ? ` Most linked to ${top[0]} (${f0(top[1])} mutual friendships).` : ''}`));
    const wrap = el('div', 'fc-faces'), LIM = 24;
    ms.forEach((m, i) => {
      const s = Math.round(30 + 26 * Math.sqrt((m.hours_together || 0) / mxH));
      const f = el('button', 'fc-face' + (i >= LIM ? ' more' : '')); f.type = 'button';
      f.style.width = f.style.height = s + 'px';
      const img = IMGS[m.key];
      if (img && /^(https:|data:image\/)/.test(img)) f.style.backgroundImage = `url("${img.replace(/"/g, '%22')}")`;
      else { f.textContent = (Array.from(String(m.name || '?').trim())[0] || '?').toUpperCase(); f.style.fontSize = Math.round(s * 0.42) + 'px'; }
      if (m.top_companion && m.top_companion <= 10) f.classList.add('top');
      const lbl = `${m.name || '?'}: ${f1(m.hours_together || 0)} h together, knows ${f0(adj.get(m.id).size)} of your friends${m.top_companion ? ', companion #' + m.top_companion : ''}`;
      f.title = lbl; f.setAttribute('aria-label', lbl);
      const on = () => light(m), off = () => light(null);
      f.addEventListener('pointerenter', on); f.addEventListener('pointerleave', off); f.addEventListener('focus', on); f.addEventListener('blur', off);
      if (m.key) f.onclick = () => pickFriend(m.key);
      faces.set(m.id, f); wrap.append(f);
    });
    tile.append(wrap);
    if (ms.length > LIM) {
      const more = el('button', 'fc-more', `Show all ${f0(ms.length)}`); more.type = 'button';
      more.onclick = () => { const open = tile.classList.toggle('open'); more.textContent = open ? 'Show fewer' : `Show all ${f0(ms.length)}`; };
      tile.append(more);
    }
    grid.append(tile);
  });
  function light(m) {
    box.classList.toggle('lit', !!m);
    if (!m) { faces.forEach((f) => f.classList.remove('hl', 'me')); tiles.forEach((t) => t.classList.remove('has')); status.textContent = FC_HINT; return; }
    const know = adj.get(m.id), per = new Map();
    faces.forEach((f, id) => { f.classList.toggle('me', id === m.id); f.classList.toggle('hl', know.has(id)); });
    for (const id of know) { const c = byId.get(id).circle; per.set(c, (per.get(c) || 0) + 1); }
    tiles.forEach((t, i) => t.classList.toggle('has', per.has(gl[i].circle) || gl[i].circle === m.circle));
    const parts = [...per.entries()].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${f0(n)} in ${c}`);
    status.textContent = `${m.name || '?'} knows ${f0(know.size)} of your friends${parts.length ? ': ' + parts.join(', ') : ''}. Click to open them.`;
  }
  box.append(bar, status, grid);
}

function sittingsOf(visits) {
  const s = [], sorted = visits.slice().sort((a, b) => (a.start < b.start ? -1 : 1));
  let cur = null;
  for (const v of sorted) {
    const t = parse(v.start).getTime(), end = t + v.minutes * 6e4;
    if (!cur || t - cur.end > 45 * 6e4) { cur = {end, worlds: new Set(), minutes: 0}; s.push(cur); }
    cur.end = Math.max(cur.end, end); cur.worlds.add(v.world); cur.minutes += +v.minutes;
  }
  return s;
}

function renderExtras(D, visits) {
  const S = D.social || {};
  calendar($('calendar'), visits);
  if (!visits.length) $('calSub').textContent = 'No days in worlds in these dates.';
  $('socialBlock').hidden = !S.regulars;
  if (S.regulars) {
    const withPeople = visits.filter((v) => v.minutes >= 1 && v.people != null);
    const byMonth = new Map();
    for (const v of withPeople) { const k = v.start.slice(0, 7); if (!byMonth.has(k)) byMonth.set(k, []); byMonth.get(k).push(v); }
    const biggest = withPeople.reduce((b, v) => (v.peak > (b ? b.peak : -1) ? v : b), null);
    $('crowdSub').textContent = 'Median number of other people per world visit, by month, selected period.' + (biggest ? ` Biggest crowd at once: ${f0(biggest.peak)} people in ${biggest.world}.` : '');
    VROverview.crowds($('crowds'), [...byMonth].sort().map(([m, g]) => ({month: m, median: median(g.map((v) => v.people)), peak: Math.max(...g.map((v) => v.peak))})));
    VROverview.butterfly($('regulars'), S.regulars.map((r) => ({label: r.group.replace(/^Seen on /, ''), left: r.people, right: r.hours_together, tip: `${r.group}\n${f0(r.people)} people · ${f0(r.hours_together)} h together, added up`})),
      {aria: 'People and hours together by how often you have seen them', leftLabel: 'People', rightLabel: 'Hours together', leftFmt: f0, rightFmt: (v) => f0(v) + ' h',
        note: (() => { const t = S.regulars.reduce((a, r) => a + r.people, 0), last = S.regulars.filter((r) => r.people).pop(); return last ? `${pct(last.people / (t || 1))} of the people you've met are regulars (${last.group.toLowerCase()}), yet they hold ${pct(last.hours_together / (S.regulars.reduce((a, r) => a + r.hours_together, 0) || 1))} of your time together.` : ''; })()});
    VROverview.cols($('hangouts'), S.hangouts.map((r) => ({label: r.length, tick: r.length.replace(' min', 'm').replace('Under ', '<').replace(' or more', '+'), value: r.encounters, tip: `${r.length}: ${f0(r.encounters)} encounters, ${f0(r.hours || 0)} h`})), {aria: 'Encounters by how long they lasted', tickWidth: 40});
    const c1 = (S.companions || [])[0];
    $('compText').textContent = !c1 ? 'No one shared an instance with you in these dates.' : `Sized by hours in the same instance, ${scopeWords()}. Click a face to open that person. Your number one, ${c1.name || ''}: ${f0(c1.hours)} hours over ${f0(c1.days)} different days.`;
    VROverview.faces($('companions'), (S.companions || []).map((c) => ({...c, img: IMGS[c.key] || ''})), {onPick: pickFriend});
    $('netBlock').hidden = !S.network;
    if (S.network) {
      circlesView($('network'), S.network);
    }
    const fg = S.friendGrowth || [];
    if (fg.length) $('growthSub').textContent = `Friends on your list, from ${f0(fg[0].friends)} to ${f0(fg[fg.length - 1].friends)}: ${f0(sum(fg, (r) => r.added))} added and ${f0(sum(fg, (r) => r.removed))} removed along the way.`;
    growth($('growth'), fg);
    const fo = S.friendsOnline || [], mine = new Array(24).fill(0);
    for (const v of visits) eachHour(v, (t, c) => { mine[t.getHours()] += c / 60; });
    const fh = Array.from({length: 24}, (_, h) => { const r = fo.filter((x) => x.hour === h); return r.length ? sum(r, (x) => x.avg_online) / r.length : 0; });
    VROverview.dials($('overlap'), mine, fh);
    VROverview.friendWorlds($('fworlds'), (S.friendWorlds || []).slice(0, 25));
    const inv = new Map();
    for (const r of S.invites || []) { if (!inv.has(r.month)) inv.set(r.month, {i: 0, q: 0}); if (r.kind === 'Invites received') inv.get(r.month).i = r.count; if (r.kind === 'Invite requests') inv.get(r.month).q = r.count; }
    VROverview.stacked($('invites'), [...inv].sort().map(([m, v]) => ({label: mlabel(m), tick: mlabel(m), parts: {'Invites you received': v.i, 'Requests for an invite': v.q}, tip: `${mlabel(m)}: ${f0(v.i)} invites, ${f0(v.q)} requests`})), {series: ['Invites you received', 'Requests for an invite'], aria: 'Invites and requests per month'});
  }
  const seen = new Set(), months = new Map();
  const inView = new Set(visits), fresh = new Map();
  // months in the range; a world counts as new only if you had never been there before, in all your history
  for (const v of (DATA.visits || [])) {
    const k = v.start.slice(0, 7), isNew = !seen.has(v.world); seen.add(v.world);
    if (!inView.has(v)) continue;
    if (!months.has(k)) { months.set(k, new Set()); fresh.set(k, new Set()); }
    months.get(k).add(v.world); if (isNew) fresh.get(k).add(v.world);
  }
  VROverview.stacked($('novelty'), [...months].sort().map(([m, ws]) => { const nNew = fresh.get(m).size; return {label: mlabel(m), tick: mlabel(m), parts: {'New to you': nNew, 'Been before': ws.size - nNew}, tip: `${mlabel(m)}: ${f0(ws.size)} worlds, ${f0(nNew)} new to you`}; }), {series: ['New to you', 'Been before'], aria: 'Worlds per month, new and returning'});
  const sit = sittingsOf(visits);
  $('sitSub').textContent = 'Sittings split wherever you were out of worlds for 45 minutes or more, selected period.' + (sit.length ? ` Median sitting: ${f1(median(sit.map((s) => s.minutes)) / 60)} h across ${f0(median(sit.map((s) => s.worlds.size)))} worlds.` : '');
  renderExplorer(visits);
  VROverview.cols($('sittings'), [[1, 1, '1'], [2, 2, '2'], [3, 3, '3'], [4, 5, '4–5'], [6, 9, '6–9'], [10, 1e9, '10+']]
    .map(([lo, hi, label]) => { const n = sit.filter((s) => s.worlds.size >= lo && s.worlds.size <= hi).length; return {label, value: n, tip: `${label} world${label === '1' ? '' : 's'}: ${f0(n)} sittings`}; }), {aria: 'Sittings by how many worlds you visited', tickWidth: 36});
}

// ---------------- friend explorer
const FX = {sel: '', search: '', sort: 'together', only: true, ev: ''};
const fdate = (s) => s ? dlabel(s) : '';
const signed = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + f1(Math.abs(v)) + ' h';
const changeOf = (x) => Math.round(((x._now != null ? x._now : x.hours_last_90d) - x.hours_prev_90d) * 10) / 10;
function pickFriend(k) {
  if (!k) return;
  FX.sel = k; renderExplorer(lastVisits);
  const d = $('friendDetail'); if (d && d.scrollIntoView) d.scrollIntoView({behavior: 'smooth', block: 'start'});
}
let lastVisits = [];

function renderExplorer(visits) {
  lastVisits = visits;
  const S = (VIEW && VIEW.social) || (DATA && DATA.social) || {}, people0 = (DATA && DATA.social && DATA.social.people) || [];
  // in a range: time together, days and the change are counted for those dates (change: vs the same number of days just before)
  const R_ = ranged() && VIEW.person && VIEW.hasPeople ? VIEW.range : null;
  const people = R_ ? people0.map((x) => { const y = VIEW.person(x); return {...x, hours_together: y.hours, days_together: y.days, hours_last_90d: y.prev, hours_prev_90d: y.prev, last_together: y.last || '', _now: y.hours}; }) : people0;
  const W = R_ ? R_.days : 90;
  $('fxSub').textContent = R_ ? `Search, sort, and click a name to open their detail below. Together, Days and Change count ${scopeWords()}; Change compares them with the ${f0(W)} days just before.`
    : 'Search, sort, and click a name to open their detail below. Change compares hours together in the last 90 days with the 90 days before.';
  $('fThRecent').textContent = R_ ? `${f0(W)} d before` : 'Last 90 d';
  $('fSortRecent').textContent = R_ ? `Most time, the ${f0(W)} days before` : 'Most time, last 90 days';
  $('closerSub').textContent = R_ ? `Friends with the biggest rise in hours together, ${scopeWords()} vs the ${f0(W)} days before. Click a name to open it.` : 'Friends with the biggest rise in hours together, last 90 days vs the 90 before. Click a name to open it.';
  $('explorerBlock').hidden = !people.length;
  if (!people.length) return;
  const q = FX.search.toLowerCase();
  const by = {
    together: (a, b) => b.hours_together - a.hours_together, recent: (a, b) => b.hours_last_90d - a.hours_last_90d,
    rise: (a, b) => changeOf(b) - changeOf(a), drop: (a, b) => changeOf(a) - changeOf(b),
    invites: (a, b) => (b.invites_from + b.requests_from) - (a.invites_from + a.requests_from), online: (a, b) => b.online_hours - a.online_hours,
    newest: (a, b) => String(b.friend_since).localeCompare(String(a.friend_since)),
    stale: (a, b) => String(a.last_together || '9999').localeCompare(String(b.last_together || '9999')),
  };
  const rows = people.filter((x) => (!FX.only || x.friend === 'yes') && (!q || String(x.name).toLowerCase().includes(q))).sort(by[FX.sort] || by.together);
  const sel = people.find((x) => x.key === FX.sel) || people[0];
  const tb = $('fRows'); tb.replaceChildren();
  for (const x of rows) {
    const tr = el('tr'); tr.dataset.key = x.key; tr.tabIndex = 0; tr.setAttribute('aria-selected', String(x.key === sel.key));
    const ch = changeOf(x);
    [x.name, f1(x.hours_together), f0(x.days_together), f1(x.hours_last_90d), signed(ch), fdate(x.last_together),
     x.friend === 'yes' ? (x.friend_since ? fdate(x.friend_since) : 'before VRCX log') : 'not a friend', x.circle || ''].forEach((c, i) => {
      const td = el('td', i >= 1 && i <= 4 ? 'num' : null, c);
      if (i === 0) { td.textContent = ''; const w = el('span', 'namecell'); w.append(picFor(x, 28, IMGS), document.createTextNode(c)); td.append(w); }
      if (i === 4) td.style.color = ch > 0.05 ? 'var(--ok)' : ch < -0.05 ? 'var(--bad)' : '';
      tr.append(td);
    });
    tr.onclick = () => pickFriend(x.key); tr.onkeydown = (ev) => { if (ev.key === 'Enter') pickFriend(x.key); };
    tb.append(tr);
  }
  markAllTime($('explorerBlock'));
  if (!rows.length) { const tr = el('tr'), td = el('td', null, 'No one matches that search.'); td.colSpan = 8; tr.append(td); tb.append(tr); }

  // detail
  const ch = changeOf(sel);
  $('fdName').replaceChildren(picFor(sel, 64, IMGS), document.createTextNode(sel.name)); $('fdName').style.display = 'flex'; $('fdName').style.alignItems = 'center';
  $('fdLine').textContent = [sel.friend === 'yes' ? 'On your friends list' : 'Not on your friends list', sel.circle || 'Not in the mutual-friend map',
    f0(sel.mutual_friends) + ' mutual friends', 'trust rank ' + (sel.trust || 'unknown')].concat(sel.avatar ? ['last seen as ' + sel.avatar] : []).join(' · ');
  const mini = [
    ['Hours together' + (R_ ? ', these dates' : ''), f0(sel.hours_together) + ' h'], ['Days together' + (R_ ? ', these dates' : ''), f0(sel.days_together)],
    [R_ ? `The ${f0(W)} days before` : 'Last 90 days', f1(sel.hours_last_90d) + ' h'],
    [R_ ? `Change vs the ${f0(W)} days before` : 'Change vs 90 days before', signed(ch), ch > 0.05 ? 'var(--ok)' : ch < -0.05 ? 'var(--bad)' : ''],
    ['First together', fdate(sel.first_together) || 'never'], ['Last together', fdate(sel.last_together) || 'never'],
    ['Friend since', sel.friend !== 'yes' ? 'not a friend' : sel.friend_since ? fdate(sel.friend_since) : 'before VRCX log'],
    ['Companion rank' + (R_ ? ', all time' : ''), sel.companion_rank ? '#' + sel.companion_rank : 'outside top 30'], ['Their time online', f0(sel.online_hours) + ' h'],
    ['Invites they sent you', f0(sel.invites_from)], ['Invite requests from them', f0(sel.requests_from)], ['Boops', f0(sel.boops_from)],
    ['Their most-visited world', sel.top_world_theirs || 'not logged', '', true],
  ];
  $('fdMini').replaceChildren(...mini.map(([k, v, color, small]) => { const d = el('div'); const b = el('b', small ? 'small' : null, v); if (color) b.style.color = color; d.append(el('span', null, k), b); return d; }));

  const weeksAll = S.peopleWeekly || [], mineW = new Map(weeksAll.filter((w) => w.key === sel.key).map((w) => [w.week, w.hours]));
  const allWeeks = [...new Set(weeksAll.map((w) => w.week))].sort();
  const wk = [];
  if (R_) { const m0 = parse(R_.from); m0.setDate(m0.getDate() - (m0.getDay() + 6) % 7); for (let d = m0; day(d) <= R_.to; d.setDate(d.getDate() + 7)) wk.push(day(d)); }
  else if (allWeeks.length) for (let d = parse(allWeeks[0]); d <= parse(allWeeks[allWeeks.length - 1]); d.setDate(d.getDate() + 7)) wk.push(day(d));
  columns($('fdWeekly'), wk.map((w, i) => ({value: mineW.get(w) || 0, tick: parse(w).getDate() <= 7 && parse(w).getMonth() % ($('fdWeekly').clientWidth < 520 ? 3 : 2) === 0 ? mlabel(w.slice(0, 7)) : '', tip: 'Week of ' + dlabel(w) + ': ' + f1(mineW.get(w) || 0) + ' h'})),
    {aria: 'Hours together with the selected friend per week', unit: 'h', height: 220});
  bars($('fdWorlds'), (S.peopleWorlds || []).filter((w) => w.key === sel.key).map((w) => ({label: w.world, value: w.hours, text: f1(w.hours) + ' h'})));
  const hr = (S.peopleHours || []).find((h) => h.key === sel.key), mine = new Array(24).fill(0);
  for (const v of visits) eachHour(v, (t, c) => { mine[t.getHours()] += c / 60; });
  if (!hr) { $('fdHours').replaceChildren(el('p', 'empty', 'VRCX has no online times logged for this person.')); }
  else {
    const th = Array.from({length: 24}, (_, h) => hr['h' + h] || 0), tmax = Math.max(...th, 1), narrow = $('fdHours').clientWidth < 520;
    VROverview.dials($('fdHours'), mine, th, {titles: ['When you play', 'When they’re online'], units: [' h', ' h online'], who: 'they’re usually', whose: 'they’re usually on'});
  }

  // trends
  const tr = people.filter((x) => x.friend === 'yes' && (x._now != null ? x._now : x.hours_last_90d) + x.hours_prev_90d >= 3).map((x) => ({...x, ch: changeOf(x)}));
  const trendRows = (list, color) => list.map((x) => ({label: x.name, value: Math.abs(x.ch), text: `${signed(x.ch)} (${f0(x.hours_prev_90d)} → ${f0(x.hours_last_90d)} h)`, color, key: x.key}));
  const slopeRows = (list) => list.map((x) => ({key: x.key, name: x.name, prev: x.hours_prev_90d, recent: x._now != null ? x._now : x.hours_last_90d, change: x.ch}));
  { const P = VRExtras.kit.pal(), slopeLabels = R_ ? [`The ${f0(W)} days before`, 'These dates'] : null;
    VROverview.slope($('closer'), slopeRows(tr.filter((x) => x.ch > 0).sort((a, b) => b.ch - a.ch).slice(0, 10)), {color: P[2], onPick: pickFriend, aria: 'Friends you spent more time with recently', labels: slopeLabels});
    VROverview.slope($('drifting'), slopeRows(tr.filter((x) => x.ch < 0).sort((a, b) => a.ch - b.ch).slice(0, 10)), {color: P[1], onPick: pickFriend, aria: 'Friends you spent less time with recently', labels: slopeLabels}); }

  // change log
  const eb = $('evRows'); eb.replaceChildren();
  for (const e of (S.friendEvents || []).filter((e) => !FX.ev || e.change === FX.ev)) {
    const row = el('tr');
    [fdate(e.date), e.change, e.name, e.detail].forEach((c, i) => { const td = el('td', null, c || ''); if (i === 1) td.style.color = e.change === 'Added' ? 'var(--ok)' : e.change === 'Removed' ? 'var(--bad)' : ''; row.append(td); });
    if (e.key) { row.onclick = () => pickFriend(e.key); } else row.style.cursor = 'default';
    eb.append(row);
  }
  if (!eb.children.length) { const row = el('tr'), td = el('td', null, R_ ? 'No friend list changes in these dates.' : 'No friend list changes logged.'); td.colSpan = 4; row.append(td); eb.append(row); }
}

let searchTimer = 0;
$('fSearch').addEventListener('input', (ev) => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { FX.search = ev.target.value.trim(); renderExplorer(lastVisits); }, 150); });
$('fSort').addEventListener('change', (ev) => { FX.sort = ev.target.value; renderExplorer(lastVisits); });
$('fOnly').addEventListener('change', (ev) => { FX.only = ev.target.checked; renderExplorer(lastVisits); });
$('evKind').addEventListener('change', (ev) => { FX.ev = ev.target.value; renderExplorer(lastVisits); });
// clicks on bar rows that carry a person key (trend lists)


if (window.VRExtras) $('motionSlot').replaceWith(VRExtras.kit.motionToggle());
if (DATA && DATA.review) {
  const RV = DATA.review, onPick = (k) => { FX.only = false; $('fOnly').checked = false; pickFriend(k); };
  const months = (RV.months || []).map((m) => ({month: m.month, label: m.label}));
  // desktop app only: save review slides as pictures (a browser can't capture its own window)
  // everyone on the friends list, for the name rain (with VRChat trust rank for the nameplate colour)
  const friends = ((DATA.social && DATA.social.people) || []).filter((p) => p.friend === 'yes').map((p) => ({n: p.name, t: p.trust || ''}));
  const shots = (LIVE && LIVE.app) ? {begin: (t) => pywebview.api.slides_begin(t), take: (n, l) => pywebview.api.slide_capture(n, l), done: () => pywebview.api.slides_done()} : null;
  $('reviewBtn').hidden = false;
  $('reviewBtn').addEventListener('click', () => VRReview.open(RV, {imgs: IMGS, wimgs: WIMGS, shots, friends, onPick, years: RV.years || [], eras: RV.eras || [], months}));
  const openM = (m) => { const M = (RV.months || []).find((x) => x.month === m); if (!M) return; $('monthSel').value = m; VRReview.openMonth(M, {imgs: IMGS, wimgs: WIMGS, shots, friends, months, onPick, onMonth: openM}); };
  if (months.length) {
    $('monthTools').hidden = false;
    $('monthSel').replaceChildren(...months.slice().reverse().map((m) => { const o = document.createElement('option'); o.value = m.month; o.textContent = m.label; return o; }));
    $('monthBtn').addEventListener('click', () => openM($('monthSel').value));
    const full = (RV.months || []).filter((m) => !m.partial); if (full.length) $('monthSel').value = full[full.length - 1].month;
  }
  const years = RV.years || [];
  const openY = (y) => { const Y = years.find((x) => x.year === y); if (!Y) return; $('yearSel').value = y; VRReview.openYear(Y, {imgs: IMGS, wimgs: WIMGS, shots, friends, years, eras: RV.eras || [], onPick, onYear: openY}); };
  if (years.length) {
    $('yearTools').hidden = false;
    $('yearSel').replaceChildren(...years.slice().reverse().map((y) => { const o = document.createElement('option'); o.value = y.year; o.textContent = y.year + (y.partial ? ' (so far)' : ''); return o; }));
    $('yearBtn').addEventListener('click', () => openY($('yearSel').value));
  }
}
const pickFromCard = (k) => { FX.only = false; $('fOnly').checked = false; pickFriend(k); };
function renderEras() {
  const all = ((DATA && DATA.review) || {}).eras || [], E = ((VIEW && VIEW.review) || {}).eras || all;
  $('erasCard').hidden = all.length < 2 || !E.length;
  if (!$('erasCard').hidden) VRReview.erasTimeline($('erasBox'), E, {onPick: pickFromCard});
}
// deep-dive cards that keep their lifetime numbers (avatar totals, and the type scores worked out from everything)
const MONTHLY = ['Every number, every month', 'The month table', 'How your types shifted, month by month'];
const DEEP_ALL_TIME = ['Your strongest traits', 'Your type, shaped', 'Your wardrobe', 'When each avatar was last worn', 'Every avatar you’ve worn'];
function renderDeep() {
  if (!(DATA && (DATA.extras || DATA.review))) return;
  const xb = $('extrasBox'); xb.hidden = false;
  try {
    VRExtras.render(xb, (VIEW && VIEW.extras) || DATA.extras || {}, (VIEW && VIEW.review) || DATA.review || {}, {onPick: pickFromCard});
    xb.querySelectorAll('h2').forEach((h) => { if (DEEP_ALL_TIME.includes(h.firstChild && h.firstChild.textContent)) h.dataset.alltime = ''; });
    if (ranged()) xb.querySelectorAll('p').forEach((p) => { if (p.textContent.includes(', all time.')) p.textContent = p.textContent.replace(', all time.', ', ' + scopeWords() + '.'); });
    // month-by-month cards only know whole months: say so
    if (ranged()) xb.querySelectorAll('h2').forEach((h) => { if (MONTHLY.includes(h.firstChild && h.firstChild.textContent)) { const sub = h.parentElement.querySelector('p'); if (sub) sub.textContent += ' Whole months that overlap these dates.'; } });
    markAllTime(xb);
  } catch (e) { console.error(e); xb.hidden = true; }
}
function render() {
  VIEW = ENGINE ? ENGINE.derive(RANGE) : {range: null, visits: DATA.visits || [], sessions: DATA.sessions || [], social: DATA.social || {}, extras: DATA.extras || {}, review: DATA.review || {}, people: DATA.people || [], peopleTotal: DATA.peopleTotal || 0, video: DATA.video || []};
  const key = !RANGE ? 'all' : RANGE.preset || 'custom';
  document.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.p === key)));
  $('rangeLbl').textContent = key === 'custom' ? scopeWords() : 'Dates';
  const note = $('rangeNote'); note.hidden = !RANGE; note.replaceChildren();
  if (RANGE) {
    const all = el('button', null, 'Show all time'); all.type = 'button'; all.onclick = () => { RANGE = null; render(); };
    note.append('Showing ', el('b', null, scopeWords()), ` · ${f0(VIEW.range.days)} day${VIEW.range.days === 1 ? '' : 's'} · `, all);
  }
  document.querySelectorAll('[data-scope]').forEach((x) => { x.textContent = scopeWords(); });
  const D = DATA, visits = VIEW.visits, runs = VIEW.sessions;
  const mins = sum(visits, (v) => +v.minutes), days = new Set(visits.map((v) => v.start.slice(0, 10))).size;
  let night = 0; for (const v of visits) eachHour(v, (t, c) => { if (t.getHours() < 6) night += c; });
  const byWorld = groupSum(visits, (v) => v.world, (v) => +v.minutes).sort((a, b) => b[1] - a[1]);

  // headline sentence
  const lede = $('lede'); lede.replaceChildren();
  const add = (t, bold) => lede.append(bold ? el('b', null, t) : document.createTextNode(t));
  if (D.steam) { add('Steam has clocked '); add(f0(D.steam.minTotal / 60), true); add(' hours of VRChat on this account. '); }
  if (!visits.length && RANGE) add('You weren’t in any worlds in these dates. ');
  if (visits.length) {
    add(RANGE ? 'In these dates you were in a world for ' : 'Across all your logged time you were in a world for '); add(f0(mins / 60), true); add(' hours across '); add(f0(days), true);
    add(' days, and '); add(pct(mins ? night / mins : 0), true); add(' of that time fell between midnight and 6 am.');
  }

  const k = $('kpis'); k.replaceChildren();
  if (D.steam) {
    k.append(kpi('Lifetime, per Steam', f0(D.steam.minTotal / 60) + ' h', 'since the account started'));
    k.append(kpi('Last 2 weeks, per Steam', f0(D.steam.min2wk / 60) + ' h', "Steam's rolling counter"));
  }
  k.append(kpi('In-world time', f0(mins / 60) + ' h', (days ? f1(mins / 60 / days) : '0') + ' h per day played'));
  k.append(kpi('Worlds visited', f0(byWorld.length), f0(visits.length) + ' instance joins'));
  if (ranged() && VIEW.hasPeople) k.append(kpi('People seen', f0(VIEW.peopleTotal), f0(VIEW.peopleNew) + ' of them new to you'));
  else k.append(kpi('People seen, all time', f0(D.peopleTotal || 0), D.friends != null ? f0(D.friends) + ' friends right now' : ''));
  if (window.VRExtras) k.querySelectorAll('b').forEach((b) => VRExtras.kit.countUp(b));

  weekly($('weekly'), visits);
  heat($('heat'), visits);
  const vcount = new Map(groupSum(visits, (v) => v.world, () => 1));
  VROverview.worlds($('worlds'), byWorld.slice(0, 20).map(([w, m]) => ({world: w, hours: m / 60, visits: vcount.get(w) || 0})));
  const instNames = {'friends+': 'Friends+', friends: 'Friends', invite: 'Invite', 'invite+': 'Invite+', group: 'Group', 'group+': 'Group+', 'group public': 'Group public', public: 'Public'};
  VROverview.share($('inst'), groupSum(visits, (v) => v.instance, (v) => +v.minutes).sort((a, b) => b[1] - a[1])
    .map(([i, m]) => ({label: instNames[i] || i, value: m / 60, text: f0(m / 60) + ' h'})), {fold: 5});
  VROverview.stacked($('people'), (VIEW.people || []).map((p) => ({label: mlabel(p.month), tick: mlabel(p.month), parts: {'First time seen': p.new, 'Seen before': Math.max(0, p.seen - p.new)}, tip: `${mlabel(p.month)}: ${f0(p.seen)} people, ${f0(p.new)} seen for the first time`})), {series: ['First time seen', 'Seen before'], aria: 'People seen per month, new and returning'});
  { const P = VRExtras.kit.pal(); VROverview.lollipop($('avatars'), (D.avatars || []).slice(0, 12).map((a) => ({label: a.avatar, value: a.hours, text: (a.hours < 10 ? f1(a.hours) : f0(a.hours)) + ' h', color: a.own ? P[0] : P[1], tip: `${a.avatar}\n${f1(a.hours)} h worn · ${a.own ? 'your upload' : 'someone else’s'}`})), {aria: 'Your most-worn avatars', series: [[P[0], 'Your own uploads', 'dot'], [P[1], 'Other people’s', 'dot']]}); }

  const known = runs.filter((r) => r.exit !== 'unknown'), crashes = known.filter((r) => r.exit === 'crash').length;
  const med = (() => { const s = known.map((r) => r.minutes).sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0; })();
  $('sessSub').textContent = runs.length
    ? `Each VRChat game process Steam started in the selected period: ${f0(runs.length)} runs, median ${f1(med / 60)} h each, ${pct(known.length ? crashes / known.length : 0)} of logged exits were crashes.`
    : 'No game runs found in Steam\'s process log for this period.';
  const exitNames = {clean: 'Quit normally', crash: 'Crashed', killed: 'Force-closed', unknown: 'No exit logged', other: 'Other error'};
  const exitColor = {crash: 'var(--bad)', unknown: 'var(--quiet)', killed: 'var(--quiet)'};
  { const K = VRExtras.kit, P = K.pal(), ec = {clean: P[0], crash: K.crash(), killed: P[3], unknown: K.OTHER, other: P[4]};
    VROverview.share($('exits'), groupSum(runs, (r) => r.exit, () => 1).sort((a, b) => b[1] - a[1]).map(([e, n]) => ({label: (e === 'crash' ? '⚠ ' : '') + (exitNames[e] || e), value: n, text: f0(n) + ' runs', color: ec[e] || K.OTHER, shape: e === 'crash' ? 'diamond' : null})));
    VROverview.share($('headsets'), groupSum(runs, (r) => r.headset, () => 1).sort((a, b) => b[1] - a[1]).map(([h, n]) => ({label: h, value: n, text: f0(n) + ' runs'})), {fold: 4}); }
  const first = (D.sessions || [])[0];
  $('sessNote').textContent = first ? 'Steam\'s process log on this PC goes back to ' + parse(first.start).toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'}) + '.' : '';

  const vids = (VIEW.video || []), top = vids.slice(0, 8);
  VROverview.share($('video'), vids.map(([s, n]) => ({label: s === 'other' ? 'Other' : s, value: n, text: f0(n) + ' plays'})), {fold: 5, note: top.length ? `${f0(sum(vids, (v) => v[1]))} videos loaded in all. The Videos section further down lists every one.` : ''});
  renderExtras(VIEW, visits);
  renderEras();
  renderDeep();
  markAllTime();
}

if (DATA) {
  if (DATA.name) { $('title').textContent = DATA.name + "'s VRChat stats"; document.title = DATA.name + ' · VRChat stats'; }
  const firstVisit = (DATA.visits || [])[0];
  $('foot').textContent = 'Made ' + DATA.generated + ' from ' + (DATA.source === 'none' ? 'Steam only' : DATA.source + (DATA.steam ? ' and Steam' : '')) +
    (firstVisit ? ' · world history since ' + parse(firstVisit.start).toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'}) : '') + '.';
  document.querySelectorAll('.seg button[data-p]:not([data-p=custom])').forEach((b) => b.addEventListener('click', () => { RANGE = ENGINE ? ENGINE.preset(b.dataset.p) : null; render(); }));
  // the calendar button: pick your own dates (days you played are dotted)
  let pick = null;
  const rb = $('rangeBtn'), played = new Set((DATA.visits || []).map((v) => v.start.slice(0, 10)));
  if (!ENGINE) rb.hidden = true;
  rb.addEventListener('click', () => {
    if (pick) { pick.close(); return; }
    rb.setAttribute('aria-expanded', 'true');
    pick = VRRange.picker(rb.parentElement, {bounds: ENGINE.bounds, played, range: RANGE, onApply: (r) => { RANGE = r; render(); },
      onClose: () => { pick = null; rb.setAttribute('aria-expanded', 'false'); }});
  });
  const stamp = $('stamp'), when = new Date(DATA.generated.replace(' ', 'T'));
  stamp.textContent = 'Updated ' + when.toLocaleString(undefined, {weekday: 'short', hour: 'numeric', minute: '2-digit'});
  if (LIVE && LIVE.token && location.protocol.startsWith('http')) {
    // the numbers are read fresh every time VRCStatsViewer opens; Export saves this report as a single file
    stamp.textContent += ' · fresh each time you open VRCStatsViewer';
    const ex = $('exportBtn'); ex.hidden = false;
    const said = (t) => { stamp.textContent = t; };
    ex.addEventListener('click', async () => {
      if (LIVE.app && window.pywebview && pywebview.api && pywebview.api.export_html) {
        ex.disabled = true;
        try { const p = await pywebview.api.export_html(); if (p) said('Saved to ' + p); } catch (e) { said('Couldn’t save the file. Try another folder.'); }
        ex.disabled = false;
      } else {
        const a = document.createElement('a'); a.href = '/export?t=' + encodeURIComponent(LIVE.token);
        a.download = 'VRCStatsViewer ' + DATA.generated.slice(0, 10) + '.html'; document.body.append(a); a.click(); a.remove();
      }
    });
    if (LIVE.app) {
      // inside the desktop app: web links open in the normal browser
      document.addEventListener('click', (ev) => {
        const a = ev.target.closest && ev.target.closest('a[href]'); if (!a) return;
        const u = a.href; if (!/^https:\/\//.test(u) || u.startsWith(location.origin)) return;
        ev.preventDefault(); if (window.pywebview && pywebview.api) pywebview.api.open_external(u);
      }, true);
    }
  } else {
    stamp.textContent += ' · open VRCStatsViewer again for fresh numbers';
  }
  // every card and section can be folded away; it starts open, and reopening plays its charts again
  if (window.VRExtras) VRExtras.kit.collapsible(document.querySelector('.wrap'), {card: '.card', band: '.band'});
  let w = 0; new ResizeObserver(() => { if (Math.abs(document.body.clientWidth - w) > 20) { w = document.body.clientWidth; render(); } }).observe(document.body);
  render();
} else {
  $('lede').textContent = 'This is the report template. Run vrchat_stats.py (or the .exe) to fill it with your data.';
}
}
