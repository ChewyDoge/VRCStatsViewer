/* VRChat stats: overview charts shared by the report and the dashboard. window.VROverview.<chart>(el, data, opts) */
(function () {
  if (window.VROverview) return;
  const CSS = `
.vo-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px}
.vo-2>div>b{display:block;text-align:center;font-size:13px;color:var(--vx-ink);margin-bottom:2px}
.vo-note{font-size:12px;color:var(--vx-muted);margin:6px 0 0}
.vo-seg-h{font-size:13px;font-weight:600;color:var(--vx-ink);margin:14px 0 2px}
`;
  let K = null;
  function kit(opts) {
    K = window.VRExtras && window.VRExtras.kit;
    if (!K) throw new Error('VRExtras kit missing');
    K.init(opts || {});
    if (!document.getElementById('vo-css')) { const s = document.createElement('style'); s.id = 'vo-css'; s.textContent = CSS; document.head.append(s); }
    return K;
  }
  // mount a kit node into a container; redraw by itself when the container's width changes
  function mount(el, node) {
    el.replaceChildren(node);
    el._voNode = node;
    if (node._draw) node._draw();
    if (!el._voRO && window.ResizeObserver) {
      let w = el.clientWidth;
      el._voRO = new ResizeObserver(() => { if (Math.abs(el.clientWidth - w) > 20) { w = el.clientWidth; const n = el._voNode; if (n && n._draw && el.contains(n)) n._draw(); } });
      el._voRO.observe(el);
    }
    return node;
  }
  const empty = (el, t) => { const p = document.createElement('p'); p.className = 'vx-empty'; p.textContent = t || 'Nothing to show for this period.'; el.replaceChildren(p); };
  const safeImg = (u) => (typeof u === 'string' && (/^https:\/\//.test(u) || /^data:image\/(png|jpe?g|webp|gif);base64,/.test(u))) ? u : '';
  const niceTop = (mx) => { const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((s) => mx / s <= 4) || 10000; return [Math.max(step, Math.ceil(mx / step) * step), step]; };
  const clip = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const halo = (e) => { Object.assign(e.style, {stroke: 'var(--vx-panel)', strokeWidth: '4px', paintOrder: 'stroke', strokeLinejoin: 'round'}); return e; };
  let uid = 0;

  // ---------- hours per week: columns + 4-week average line, best week marked ----------
  function weekly(el, weeks, opts) {
    const k = kit(opts), P = k.pal();
    if (!weeks.length) return empty(el, 'No world visits in this period.');
    const avg = weeks.map((w, i) => { const s = weeks.slice(Math.max(0, i - 3), i + 1); return s.reduce((a, x) => a + x.hours, 0) / s.length; });
    const best = weeks.reduce((b, w, i) => (w.hours > weeks[b].hours ? i : b), 0);
    const f = k.fig('In-world hours per week with a four-week average', (svg, W, box) => {
      const H = 260, m = {t: 24, r: 8, b: 24, l: 40}, [top, step] = niceTop(Math.max(...weeks.map((w) => w.hours)) || 1);
      const bw = (W - m.l - m.r) / weeks.length, y = (v) => m.t + (H - m.t - m.b) * (1 - v / top), x = (i) => m.l + bw * i;
      for (let v = 0; v <= top; v += step) { svg.append(k.S('line', {x1: m.l, x2: W - m.r, y1: y(v), y2: y(v)}, {stroke: 'var(--vx-line)'})); k.txt(svg, m.l - 6, y(v) + 4, v + 'h', 'end'); }
      let last = -1e9;
      weeks.forEach((w, i) => {
        const gap = Math.min(2, bw * 0.18), wd = Math.max(1, bw - gap * 2);
        if (w.hours > 0) svg.append(k.S('rect', {x: x(i) + gap, width: wd, y: y(w.hours), height: Math.max(0.5, y(0) - y(w.hours)), rx: Math.min(3, wd / 2)}, {fill: i === best ? P[0] : k.shade(P[0], 45)}));
        if (Number(w.week.slice(8, 10)) <= 7 && x(i) - last > 46) { last = x(i); k.txt(svg, x(i), H - 6, k.ml(w.week), 'start'); }
        const hit = k.S('rect', {x: x(i), width: bw, y: m.t, height: H - m.t - m.b, fill: 'transparent'});
        k.hover(box, hit, `Week of ${k.dl(w.week)}: ${k.nf(w.hours, 1)} h\n4-week average: ${k.nf(avg[i], 1)} h${i === best ? '\nYour biggest week' : ''}`); svg.append(hit);
      });
      if (weeks.length > 3) svg.append(k.S('path', {d: avg.map((v, i) => (i ? 'L' : 'M') + (x(i) + bw / 2).toFixed(1) + ',' + y(v).toFixed(1)).join(''), fill: 'none', 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'pointer-events': 'none'}, {stroke: P[1]}));
      const bx = x(best) + bw / 2, lab = `Best: ${k.nf(weeks[best].hours)} h`;
      halo(k.txt(svg, Math.min(W - m.r - lab.length * 3.3, Math.max(m.l + lab.length * 3.3, bx)), y(weeks[best].hours) - 8, lab, 'middle', 'ink', {'font-weight': 600}));
      return H;
    });
    const wrap = k.h('div'); wrap.append(f, k.key([[k.shade(P[0], 45), 'Hours that week'], [P[0], 'Biggest week'], [P[1], '4-week average']])); wrap._draw = f._draw;
    return mount(el, wrap);
  }

  // ---------- weekday x hour heatmap ----------
  function heat(el, grid, opts) {
    const k = kit(opts), days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    if (!grid.some((v) => v > 0)) return empty(el, 'No world visits in this period.');
    const tot = days.map((_, d) => grid.slice(d * 24, d * 24 + 24).reduce((a, b) => a + b, 0));
    let bi = 0; grid.forEach((v, i) => { if (v > grid[bi]) bi = i; });
    const node = k.heatmap(days.map((d, i) => ({label: d})), Array.from({length: 24}, (_, j) => ({label: k.hr12(j), tick: j % 3 === 0 ? k.hr12(j) : ''})), (i, j) => grid[i * 24 + j],
      {aria: 'In-world hours by weekday and hour', labelWidth: 40, tickWidth: 30, cell: 30, lo: 'less', hi: 'more',
        tip: (r, c, v) => `${r.label} ${c.label}: ${k.nf(v, 1)} h` + (r.label && v === grid[bi] ? '\nYour busiest slot' : '')});
    const busiestDay = days[tot.indexOf(Math.max(...tot))];
    const wrap = k.h('div'); wrap.append(node, k.h('p', 'vo-note', `Busiest slot: ${days[Math.floor(bi / 24)]} ${k.hr12(bi % 24)}. Busiest day overall: ${busiestDay}.`)); wrap._draw = node._draw;
    return mount(el, wrap);
  }

  // ---------- top worlds as a treemap ----------
  function worlds(el, rows, opts) {
    const k = kit(opts), P = k.pal();
    if (!rows.length) return empty(el);
    const mx = Math.max(...rows.map((r) => r.hours)) || 1;
    const node = k.treemap(rows.map((r) => ({value: r.hours, label: r.world, sub: `${k.nf(r.hours, 1)} h · ${k.nf(r.visits)}×`, color: k.shade(P[0], 55 + 45 * r.hours / mx), tip: `${r.world}\n${k.nf(r.hours, 1)} h over ${k.nf(r.visits)} visits\nAbout ${r.visits ? Math.round(r.hours * 60 / r.visits) : 0} min a visit`})), {aria: 'Treemap of hours in your top worlds'});
    return mount(el, node);
  }

  // ---------- part-to-whole: tall segmented bar ----------
  function share(el, parts, opts) {
    const k = kit(opts);
    parts = parts.filter((p) => p.value > 0);
    if (!parts.length) return empty(el);
    const node = k.segBar(opts && opts.fold ? k.foldParts(parts, opts.fold) : parts);
    if (opts && opts.note) node.append(k.h('p', 'vo-note', opts.note));
    return mount(el, node);
  }

  // ---------- stacked columns over months ----------
  function stacked(el, rows, opts) {
    const k = kit(opts);
    if (!rows.length) return empty(el);
    const node = k.columns(rows, {series: opts.series, colors: opts.colors, aria: opts.aria, height: opts.height || 200, tickWidth: 48});
    return mount(el, node);
  }
  function cols(el, rows, opts) {
    const k = kit(opts);
    if (!rows.length) return empty(el);
    return mount(el, k.columns(rows, {aria: opts.aria, height: opts.height || 190, unit: opts.unit, tickWidth: opts.tickWidth || 60}));
  }

  // ---------- lollipop ranking (two colours: own / others) ----------
  function lollipop(el, rows, opts) {
    const k = kit(opts), P = k.pal();
    if (!rows.length) return empty(el);
    const f = k.fig(opts.aria || 'Ranking', (svg, W, box) => {
      const rh = 26, lw = Math.min(170, W * 0.36), m = {t: 6, r: 52}, H = m.t + rows.length * rh + 4, mx = Math.max(...rows.map((r) => r.value)) || 1;
      const X = (v) => lw + (W - lw - m.r) * v / mx;
      rows.forEach((r, i) => {
        const y = m.t + i * rh + rh / 2, c = r.color || P[0];
        k.txt(svg, lw - 10, y + 4, clip(r.label, 24), 'end', 'ink');
        svg.append(k.S('line', {x1: lw, x2: X(r.value), y1: y, y2: y, 'stroke-width': 2}, {stroke: k.shade(c, 55)}));
        svg.append(k.S('circle', {cx: X(r.value), cy: y, r: 6.5, 'stroke-width': 2}, {fill: c, stroke: 'var(--vx-panel)'}));
        k.txt(svg, X(r.value) + 11, y + 4, r.text, 'start');
        const hit = k.S('rect', {x: 0, y: y - rh / 2, width: W, height: rh, fill: 'transparent'});
        k.hover(box, hit, r.tip || `${r.label}: ${r.text}`); svg.append(hit);
      });
      return H;
    });
    if (!opts.series) return mount(el, f);
    const wrap = k.h('div'); wrap.append(f, k.key(opts.series)); wrap._draw = f._draw; return mount(el, wrap);
  }

  // ---------- crowds: median-to-peak range per month (log scale) ----------
  function crowds(el, rows, opts) {
    const k = kit(opts), P = k.pal();
    if (!rows.length) return empty(el);
    const f = k.fig('Median and peak crowd per month', (svg, W, box) => {
      const H = 250, m = {t: 14, r: 8, b: 24, l: 40}, top = Math.max(...rows.map((r) => Math.max(r.peak || 0, r.median || 0)), 2);
      const lg = (v) => Math.log10(Math.max(1, v)), y = (v) => m.t + (H - m.t - m.b) * (1 - lg(v) / lg(top * 1.15)), bw = (W - m.l - m.r) / rows.length;
      [1, 2, 5, 10, 20, 50, 100, 200, 500].filter((v) => v <= top * 1.15).forEach((v) => { svg.append(k.S('line', {x1: m.l, x2: W - m.r, y1: y(v), y2: y(v)}, {stroke: 'var(--vx-line)'})); k.txt(svg, m.l - 6, y(v) + 4, String(v), 'end'); });
      const every = Math.max(1, Math.ceil(rows.length / Math.max(2, Math.floor(W / 52))));
      let pi = 0; rows.forEach((r, i) => { if (r.peak > rows[pi].peak) pi = i; });
      rows.forEach((r, i) => {
        const cx = m.l + bw * i + bw / 2;
        svg.append(k.S('line', {x1: cx, x2: cx, y1: y(Math.max(1, r.median)), y2: y(Math.max(1, r.peak)), 'stroke-width': Math.max(3, Math.min(10, bw * 0.3)), 'stroke-linecap': 'round'}, {stroke: k.shade(P[0], 30)}));
        svg.append(k.S('circle', {cx, cy: y(Math.max(1, r.peak)), r: 5, 'stroke-width': 2}, {fill: 'var(--vx-panel)', stroke: P[1]}));
        svg.append(k.S('circle', {cx, cy: y(Math.max(1, r.median)), r: 5.5, 'stroke-width': 1.5}, {fill: P[0], stroke: 'var(--vx-panel)'}));
        if (i % every === 0) k.txt(svg, cx, H - 6, k.ml(r.month), 'middle');
        const hit = k.S('rect', {x: m.l + bw * i, width: bw, y: m.t, height: H - m.t - m.b, fill: 'transparent'});
        k.hover(box, hit, `${k.ml(r.month)}\nTypical visit: ${k.nf(r.median)} other people\nBiggest crowd: ${k.nf(r.peak)}`); svg.append(hit);
      });
      halo(k.txt(svg, m.l + bw * pi + bw / 2, y(rows[pi].peak) - 10, k.nf(rows[pi].peak), 'middle', 'ink', {'font-weight': 600}));
      return H;
    });
    const wrap = k.h('div'); wrap.append(f, k.key([[P[0], 'Median people per visit', 'dot'], [P[1], 'Biggest crowd that month', 'dot']])); wrap._draw = f._draw;
    if (opts && opts.note) wrap.append(k.h('p', 'vo-note', opts.note));
    return mount(el, wrap);
  }

  // ---------- butterfly: two measures per group, each with its own scale ----------
  function butterfly(el, rows, opts) {
    const k = kit(opts), P = k.pal();
    if (!rows.length) return empty(el);
    const f = k.fig(opts.aria || 'Two measures per group', (svg, W, box) => {
      const rh = 34, top = 22, H = top + rows.length * rh + 4, lw = Math.min(120, W * 0.26), cx0 = (W - lw) / 2, cx1 = cx0 + lw;
      const ml = Math.max(...rows.map((r) => r.left)) || 1, mr = Math.max(...rows.map((r) => r.right)) || 1, half = cx0 - 50;
      k.txt(svg, cx0 - 4, 12, opts.leftLabel, 'end', 'ink', {'font-weight': 600}); k.txt(svg, cx1 + 4, 12, opts.rightLabel, 'start', 'ink', {'font-weight': 600});
      rows.forEach((r, i) => {
        const y = top + i * rh, bh = rh - 10, wl = Math.max(2, half * r.left / ml), wr = Math.max(2, (W - cx1 - 50) * r.right / mr);
        svg.append(k.S('rect', {x: cx0 - 4 - wl, y: y + 3, width: wl, height: bh, rx: 3}, {fill: P[1]}));
        svg.append(k.S('rect', {x: cx1 + 4, y: y + 3, width: wr, height: bh, rx: 3}, {fill: P[0]}));
        k.txt(svg, cx0 - 8 - wl, y + 3 + bh / 2 + 4, opts.leftFmt(r.left), 'end');
        k.txt(svg, cx1 + 8 + wr, y + 3 + bh / 2 + 4, opts.rightFmt(r.right), 'start');
        k.txt(svg, (cx0 + cx1) / 2, y + 3 + bh / 2 + 4, clip(r.label, 16), 'middle', 'ink');
        const hit = k.S('rect', {x: 0, y, width: W, height: rh, fill: 'transparent'}); k.hover(box, hit, r.tip); svg.append(hit);
      });
      return H;
    });
    const wrap = k.h('div'); wrap.append(f, k.key([[P[1], opts.leftLabel], [P[0], opts.rightLabel]])); wrap._draw = f._draw;
    if (opts.note) wrap.append(k.h('p', 'vo-note', opts.note));
    return mount(el, wrap);
  }

  // ---------- companions: packed circles of profile pictures ----------
  function faces(el, rows, opts) {
    const k = kit(opts), P = k.pal(), pick = opts && opts.onPick;
    if (!rows.length) return empty(el, 'No one yet.');
    const id = 'vo' + (++uid);
    const f = k.fig('Your top companions as pictures sized by hours together', (svg, W, box) => {
      const mx = Math.max(...rows.map((r) => r.hours)) || 1, Rm = Math.max(30, Math.min(78, W / 8.5)), gap = 8;
      const C = rows.map((r) => ({r, rad: Math.max(12, Rm * Math.sqrt(r.hours / mx))}));
      const placed = [], cx = W / 2;
      C.forEach((c, i) => {
        if (!i) { c.x = cx; c.y = 0; placed.push(c); return; }
        for (let t = 0.5; t < 400; t += 0.12) {
          const rr = 6 * t, x = cx + Math.cos(t) * rr * 1.5, y = Math.sin(t) * rr * 0.9;
          if (x - c.rad < 2 || x + c.rad > W - 2) continue;
          if (placed.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 >= (p.rad + c.rad + gap) ** 2)) { c.x = x; c.y = y; placed.push(c); break; }
        }
      });
      const ok = placed, y0 = Math.min(...ok.map((c) => c.y - c.rad)) - 6, H = Math.round(Math.max(...ok.map((c) => c.y + c.rad + 16)) - y0);
      const defs = k.S('defs', {}); svg.append(defs);
      ok.forEach((c, i) => {
        const x = c.x, y = c.y - y0, r = c.rad, ring = c.r.friend === 'yes' ? P[0] : 'var(--vx-muted)', img = safeImg(c.r.img);
        const g = k.S('g', {}, {cursor: pick && c.r.key ? 'pointer' : 'default'});
        if (img) {
          const cp = k.S('clipPath', {id: `${id}c${i}`}); cp.append(k.S('circle', {cx: x, cy: y, r: r - 1.5})); defs.append(cp);
          const im = k.S('image', {x: x - r, y: y - r, width: r * 2, height: r * 2, preserveAspectRatio: 'xMidYMid slice', 'clip-path': `url(#${id}c${i})`}); im.setAttribute('href', img); g.append(im);
        } else {
          let hh = 0; for (const ch of String(c.r.name || '?')) hh = (hh * 31 + ch.codePointAt(0)) % 8;
          g.append(k.S('circle', {cx: x, cy: y, r: r - 1.5}, {fill: k.shade(P[hh], 70)}));
          const t = k.txt(g, x, y + r * 0.22, (Array.from(String(c.r.name || '?').trim())[0] || '?').toUpperCase(), 'middle', null, {'font-size': Math.round(r * 0.7), 'font-weight': 700}); t.style.fill = '#fff';
        }
        g.append(k.S('circle', {cx: x, cy: y, r: r - 1.5, fill: 'none', 'stroke-width': r > 30 ? 3 : 2}, {stroke: ring}));
        if (c.r.rank <= 3) {
          // name labels sit under bubbles of radius >= 26; try top-right, then top-left, then skip (the tooltip still has the rank)
          const names = ok.filter((o) => o !== c && o.rad >= 26).map((o) => { const w = Math.min(o.r.name ? Array.from(o.r.name).length : 1, Math.max(6, Math.floor(o.rad / 3.4))) * 7.5; return {l: o.x - w / 2, r: o.x + w / 2, t: o.y - y0 + o.rad + 1, b: o.y - y0 + o.rad + 17}; });
          const clear = (bx, by) => names.every((n) => bx + 12 < n.l || bx - 12 > n.r || by + 5 < n.t || by - 11 > n.b);
          const spot = [[x + r * 0.72, y - r * 0.62], [x - r * 0.72, y - r * 0.62]].find(([bx, by]) => clear(bx, by));
          if (spot) { const b = k.txt(g, spot[0], spot[1], '#' + c.r.rank, 'middle', 'ink', {'font-weight': 700, 'font-size': 12}); halo(b); }
        }
        k.hover(box, g, `#${c.r.rank} ${c.r.name || ''}\n${k.nf(c.r.hours)} h together over ${k.nf(c.r.days)} days${c.r.friend === 'yes' ? '\nOn your friends list' : '\nNot on your friends list'}`);
        if (pick && c.r.key) g.addEventListener('click', () => pick(c.r.key));
        svg.append(g);
      });
      ok.forEach((c) => { if (c.rad >= 26) { const t = halo(k.txt(svg, c.x, c.y - y0 + c.rad + 13, clip(c.r.name, Math.max(6, Math.floor(c.rad / 3.4))), 'middle', 'ink', {'font-weight': 600})); t.style.pointerEvents = 'none'; } });
      return H;
    });
    const wrap = k.h('div'); wrap.append(f, k.key([[P[0], 'Ring: on your friends list', 'dot'], ['var(--vx-muted)', 'Ring: not a friend', 'dot']])); wrap._draw = f._draw;
    return mount(el, wrap);
  }

  // ---------- you vs friends: two 24-hour dials (no shared axis needed) ----------
  function dials(el, mine, friends, opts) {
    const k = kit(opts);
    const wrap = k.h('div', 'vo-2'), a = k.h('div'), b = k.h('div');
    opts = opts || {}; const T = opts.titles || ['When you play', 'When your friends are online'], U = opts.units || [' h', ' friends online'];
    const c1 = k.clock(mine, {aria: T[0] + ' by hour of day', unit: U[0]}), c2 = k.clock(friends, {aria: T[1] + ' by hour of day', unit: U[1], digits: 1});
    a.append(k.h('b', null, T[0]), c1); b.append(k.h('b', null, T[1]), c2);
    wrap.append(a, b);
    const mp = mine.indexOf(Math.max(...mine)), fp = friends.indexOf(Math.max(...friends));
    const diff = Math.min(Math.abs(mp - fp), 24 - Math.abs(mp - fp));
    const who = opts.who || 'most friends are', whose = opts.whose || 'most friends are on';
    const note = k.h('p', 'vo-note', !Math.max(...friends) ? '' : diff <= 2 ? `You're in sync: your busiest hour (${k.hr12(mp)}) is right when ${whose} (${k.hr12(fp)}).` : `Your busiest hour is ${k.hr12(mp)}, but ${who} on around ${k.hr12(fp)}, ${diff} hours apart.`);
    const outer = k.h('div'); outer.append(wrap, note); outer._draw = () => { c1._draw(); c2._draw(); };
    return mount(el, outer);
  }

  // ---------- friend worlds: how many friends go there vs your own hours ----------
  function friendWorlds(el, rows, opts) {
    const k = kit(opts), P = k.pal();
    if (!rows.length) return empty(el);
    const f = k.fig('Worlds by how many friends visit them and your own hours there', (svg, W, box) => {
      const H = Math.round(Math.min(380, Math.max(280, W * 0.6))), m = {t: 16, r: 14, b: 34, l: 44};
      const fx = Math.max(...rows.map((r) => r.friends)) * 1.08 || 1, fl = Math.min(...rows.map((r) => r.friends)) * 0.9;
      const hy = Math.max(...rows.map((r) => r.my_hours), 1), lg = (v) => Math.log10(0.3 + v), yl = lg(0), yh = lg(hy * 1.4);
      const X = (v) => m.l + (v - fl) / (fx - fl || 1) * (W - m.l - m.r), Y = (v) => m.t + (1 - (lg(v) - yl) / (yh - yl)) * (H - m.t - m.b);
      [0, 1, 10, 100, 1000].filter((v) => v <= hy * 1.4).forEach((v) => { svg.append(k.S('line', {x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v)}, {stroke: 'var(--vx-line)'})); k.txt(svg, m.l - 6, Y(v) + 4, v + 'h', 'end'); });
      const [xt, xs] = niceTop(fx); for (let v = 0; v <= xt; v += xs) if (v >= fl && v <= fx) { svg.append(k.S('line', {x1: X(v), x2: X(v), y1: m.t, y2: H - m.b}, {stroke: 'var(--vx-line)'})); k.txt(svg, X(v), H - m.b + 14, String(v), 'middle'); }
      k.txt(svg, (W + m.l) / 2, H - 4, 'Different friends seen there →', 'middle');
      k.txt(svg, m.l - 6, 8, '↑ Your hours (log)', 'start');
      // the "untried favourites" corner
      svg.append(k.S('rect', {x: X((fl + fx) / 2), y: Y(1), width: W - m.r - X((fl + fx) / 2), height: H - m.b - Y(1), rx: 6}, {fill: k.shade(P[1], 10)}));
      halo(k.txt(svg, W - m.r - 6, H - m.b - 8, 'Friend favourites you haven’t tried', 'end', null, {'font-weight': 600}));
      const pts = rows.map((r) => ({x: X(r.friends), y: Y(r.my_hours), r: 6, row: r, cold: r.my_hours < 1}));
      pts.forEach((p) => svg.append(k.S('circle', {cx: p.x, cy: p.y, r: p.r, 'stroke-width': 1.5}, {fill: p.cold ? P[1] : P[0], stroke: 'var(--vx-panel)'})));
      const placed = [];
      [...pts].sort((a, b) => b.row.friends - a.row.friends).slice(0, 9).forEach((p) => {
        const label = clip(p.row.world, 20), w = label.length * 6.2; let lx = p.x + 9, an = 'start'; if (lx + w > W - m.r) { lx = p.x - 9; an = 'end'; }
        const bb = {x: an === 'start' ? lx : lx - w, y: p.y - 10, w, h: 14};
        if (placed.some((z) => bb.x < z.x + z.w && bb.x + bb.w > z.x && bb.y < z.y + z.h && bb.y + bb.h > z.y)) return;
        placed.push(bb); halo(k.txt(svg, lx, p.y + 4, label, an, 'ink'));
      });
      k.nearestHover(box, svg, pts, (p) => `${p.row.world}\n${k.nf(p.row.friends)} friends seen there\nYou: ${k.nf(p.row.my_hours, 1)} h`);
      return H;
    });
    const wrap = k.h('div'); wrap.append(f, k.key([[P[0], 'You’ve spent an hour or more there', 'dot'], [P[1], 'Under an hour', 'dot']])); wrap._draw = f._draw;
    return mount(el, wrap);
  }

  // ---------- slope chart: 90 days before -> last 90 days ----------
  function slope(el, rows, opts) {
    const k = kit(opts), P = k.pal(), c = opts.color || P[0], pick = opts.onPick;
    if (!rows.length) return empty(el, 'No big changes.');
    const f = k.fig(opts.aria || 'Change in hours together', (svg, W, box) => {
      const GAP = 17, H = Math.max(320, 26 + 14 + rows.length * GAP), m = {t: 26, b: 14}, lw = Math.min(70, W * 0.16), xl = lw + 10, xr = W - Math.min(170, W * 0.42);
      const mx = Math.max(...rows.flatMap((r) => [r.prev, r.recent])) || 1, Y = (v) => m.t + (H - m.t - m.b) * (1 - v / mx);
      const [ll, rl] = opts.labels || ['90 days before', 'Last 90 days']; k.txt(svg, xl, 12, ll, 'middle', 'ink', {'font-weight': 600}); k.txt(svg, xr, 12, rl, 'middle', 'ink', {'font-weight': 600});
      [xl, xr].forEach((x) => svg.append(k.S('line', {x1: x, x2: x, y1: m.t, y2: H - m.b}, {stroke: 'var(--vx-line)'})));
      [0, mx / 2, mx].forEach((v) => k.txt(svg, xl - 10, Y(v) + 4, k.nf(v) + 'h', 'end'));
      // right-side labels, pushed apart so they don't overlap
      const labs = rows.map((r) => ({r, y: Y(r.recent)})).sort((a, b) => a.y - b.y);
      for (let i = 1; i < labs.length; i++) if (labs[i].y - labs[i - 1].y < GAP) labs[i].y = labs[i - 1].y + GAP;
      const over = labs.length ? labs[labs.length - 1].y - (H - m.b) : 0; if (over > 0) labs.forEach((l) => { l.y -= over; });
      for (let i = 0; i < labs.length; i++) if (labs[i].y < m.t + 4 + i * GAP) labs[i].y = m.t + 4 + i * GAP; // never above the top
      rows.forEach((r) => {
        const g = k.S('g', {}, {cursor: pick && r.key ? 'pointer' : 'default'});
        g.append(k.S('line', {x1: xl, y1: Y(r.prev), x2: xr, y2: Y(r.recent), 'stroke-width': 2}, {stroke: c, opacity: 0.75}));
        g.append(k.S('circle', {cx: xl, cy: Y(r.prev), r: 4}, {fill: c}));
        g.append(k.S('circle', {cx: xr, cy: Y(r.recent), r: 4}, {fill: c}));
        const l = labs.find((z) => z.r === r);
        k.txt(g, xr + 10, l.y + 4, `${clip(r.name, 16)} ${r.change > 0 ? '+' : '−'}${k.nf(Math.abs(r.change))}h`, 'start', 'ink');
        g.append(k.S('line', {x1: xl, y1: Y(r.prev), x2: xr, y2: Y(r.recent), 'stroke-width': 12}, {stroke: 'transparent'}));
        k.hover(box, g, `${r.name}\n${k.nf(r.prev, 1)} h → ${k.nf(r.recent, 1)} h together (${r.change > 0 ? '+' : '−'}${k.nf(Math.abs(r.change), 1)} h)`);
        if (pick && r.key) g.addEventListener('click', () => pick(r.key));
        svg.append(g);
      });
      return H;
    });
    return mount(el, f);
  }

  window.VROverview = {weekly, heat, worlds, share, stacked, cols, lollipop, crowds, butterfly, faces, dials, friendWorlds, slope};
})();
