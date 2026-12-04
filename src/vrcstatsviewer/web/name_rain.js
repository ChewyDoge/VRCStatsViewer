/* Name rain: friends' names fall as VRChat-style nameplates and pile up from the floor.
   window.VRRain = {TRUST, world, mount}. world() is the physics alone (no page needed, so tests run it in node);
   mount() puts it on a review slide. Plates are rigid capsules with mass, spin and friction, so badly balanced ones
   tip and roll and the pile ends up uneven. Plates shrink as the list grows (more friends, fuller window).
   When the slide moves on, the floor drops away and they fall off screen. */
(function () {
  if (typeof window === 'undefined' || window.VRRain) return;
  const TRUST = {'Trusted User': '#8143e6', 'Known User': '#ff7b42', 'User': '#2bcf5c', 'New User': '#1778ff', 'Visitor': '#cccccc'};
  const FONT = (fs) => `700 ${fs}px system-ui,-apple-system,"Segoe UI",sans-serif`;

  // one nameplate: dark rounded plate, trust-rank outline and tint, white name
  function plate(g, w, hh, name, color, fs) {
    const r = hh * 0.34, lw = Math.max(1.2, hh * 0.075);
    const path = () => { g.beginPath(); if (g.roundRect) g.roundRect(lw / 2, lw / 2, w - lw, hh - lw, r); else g.rect(lw / 2, lw / 2, w - lw, hh - lw); };
    const gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, 'rgba(38,38,50,.95)'); gr.addColorStop(1, 'rgba(14,14,20,.95)');
    path(); g.fillStyle = gr; g.fill();
    g.globalAlpha = 0.3; g.fillStyle = color; g.fill(); g.globalAlpha = 1;
    g.lineWidth = lw; g.strokeStyle = color; g.stroke();
    g.font = FONT(fs); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = Math.max(1, fs * 0.15); g.fillStyle = '#fff'; g.fillText(name, w / 2, hh / 2 + fs * 0.04); g.shadowBlur = 0;
  }

  // ---- the physics: plates of the given widths and height ph, in a W x H box open at the top.
  // Capsules + a sequential-impulse solver with warm starting (stable stacks); plates sleep when still.
  function world(widths, ph, W, H, rand) {
    rand = rand || Math.random;
    const r = ph / 2, per = Math.max(1, widths.length / 200);
    const B = widths.map((w, i) => {
      const m = w * ph;
      return {i, w, hl: Math.max(0, w / 2 - r), x: w / 2 + rand() * Math.max(1, W - w), y: -r - rand() * 80, a: (rand() - 0.5) * 0.6,
        vx: (rand() - 0.5) * 2, vy: rand() * 2, va: (rand() - 0.5) * 0.06, im: 1 / m, ii: 12 / (m * (w * w + ph * ph)), at: Math.floor(i / per), live: false, sl: 0, zz: false, deep: false};
    });
    const lastSpawn = B.length ? B[B.length - 1].at : 0;
    let calm = 0;   // frames in a row with hardly anything visibly moving
    const ends = (b) => { const c = Math.cos(b.a) * b.hl, s = Math.sin(b.a) * b.hl; return [b.x - c, b.y - s, b.x + c, b.y + s]; };
    const near = (px, py, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy; let t = L ? ((px - x0) * dx + (py - y0) * dy) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; return [x0 + dx * t, y0 + dy * t]; };
    let C = [], cache = new Map(), exiting = false, frame = 0, px = null, py = null, pvx = 0, pvy = 0;
    const add = (A, Bb, key, nx, ny, cx, cy, pen) => C.push({A, B: Bb, key, nx, ny, px: cx, py: cy, pen, jn: 0, jt: 0});
    const pair = (A, Bb) => {
      const [a0x, a0y, a1x, a1y] = ends(A), [b0x, b0y, b1x, b1y] = ends(Bb), R2 = 2 * r, cand = [];
      const test = (id, ax, ay, bx, by) => {
        const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
        if (d >= R2) return;
        cand.push({id, nx: d > 1e-6 ? dx / d : 0, ny: d > 1e-6 ? dy / d : 1, x: (ax + bx) / 2, y: (ay + by) / 2, pen: R2 - d});
      };
      let q = near(a0x, a0y, b0x, b0y, b1x, b1y); test(0, a0x, a0y, q[0], q[1]);
      q = near(a1x, a1y, b0x, b0y, b1x, b1y); test(1, a1x, a1y, q[0], q[1]);
      q = near(b0x, b0y, a0x, a0y, a1x, a1y); test(2, q[0], q[1], b0x, b0y);
      q = near(b1x, b1y, a0x, a0y, a1x, a1y); test(3, q[0], q[1], b1x, b1y);
      const side = (x0, y0, x1, y1, x, y) => (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0);
      if (side(a0x, a0y, a1x, a1y, b0x, b0y) * side(a0x, a0y, a1x, a1y, b1x, b1y) < 0 && side(b0x, b0y, b1x, b1y, a0x, a0y) * side(b0x, b0y, b1x, b1y, a1x, a1y) < 0) {
        // the centre lines cross: separate along the normal of one plate, whichever is the shorter way out
        const opt = (P, Q, q0x, q0y, q1x, q1y, flip) => {
          let nx = -Math.sin(P.a), ny = Math.cos(P.a);
          if ((Q.x - P.x) * nx + (Q.y - P.y) * ny < 0) { nx = -nx; ny = -ny; }
          const d0 = (q0x - P.x) * nx + (q0y - P.y) * ny, d1 = (q1x - P.x) * nx + (q1y - P.y) * ny, lo = d0 < d1;
          return {pen: R2 - Math.min(d0, d1), nx: flip ? -nx : nx, ny: flip ? -ny : ny, x: lo ? q0x : q1x, y: lo ? q0y : q1y};
        };
        const u = opt(A, Bb, b0x, b0y, b1x, b1y, false), v = opt(Bb, A, a0x, a0y, a1x, a1y, true), o = u.pen < v.pen ? u : v;
        A.deep = Bb.deep = true;
        add(A, Bb, (A.i < Bb.i ? A.i * 4096 + Bb.i : Bb.i * 4096 + A.i) * 5 + 4, o.nx, o.ny, o.x, o.y, o.pen);
        return;
      }
      if (!cand.length) return;
      cand.sort((u, v) => v.pen - u.pen);
      if (cand[0].pen > r * 0.6) A.deep = Bb.deep = true;
      const base = (A.i < Bb.i ? A.i * 4096 + Bb.i : Bb.i * 4096 + A.i) * 5, c0 = cand[0];
      add(A, Bb, base + c0.id, c0.nx, c0.ny, c0.x, c0.y, c0.pen);
      const c1 = cand.find((c) => Math.hypot(c.x - c0.x, c.y - c0.y) > r);
      if (c1) add(A, Bb, base + c1.id, c1.nx, c1.ny, c1.x, c1.y, c1.pen);
    };
    const walls = (b) => {
      if (exiting) return;
      const [x0, y0, x1, y1] = ends(b), base = -1 - b.i * 8;
      [[x0, y0], [x1, y1]].forEach(([ex, ey], k) => {
        if (ey + r > H) add(b, null, base - k, 0, 1, ex, H, ey + r - H);
        if (ex - r < 0) add(b, null, base - 2 - k, -1, 0, 0, ey, r - ex);
        if (ex + r > W) add(b, null, base - 4 - k, 1, 0, W, ey, ex + r - W);
      });
    };
    const wake = (b) => { b.zz = false; b.sl = 0; };
    const imOf = (b) => (b && !b.zz ? b.im : 0), iiOf = (b) => (b && !b.zz ? b.ii : 0);
    const impulse = (c, jx, jy, ja, jb) => {
      const A = c.A, Bb = c.B;
      if (!A.zz) { A.vx -= jx * A.im; A.vy -= jy * A.im; A.va -= ja * A.ii; }
      if (Bb && !Bb.zz) { Bb.vx += jx * Bb.im; Bb.vy += jy * Bb.im; Bb.va += jb * Bb.ii; }
    };
    const rel = (c) => { const A = c.A, Bb = c.B; return [(Bb ? Bb.vx - Bb.va * c.rby : 0) - (A.vx - A.va * c.ray), (Bb ? Bb.vy + Bb.va * c.rbx : 0) - (A.vy + A.va * c.rax)]; };
    const vmax = Math.min(30, r * 1.5);   // per frame; each half-step moves at most 0.75 r
    const step = (dt) => {
      const L = [];
      for (const b of B) b.deep = false;
      for (const b of B) { if (!b.live && b.at <= frame) b.live = true; if (b.live) L.push(b); }
      const push = px != null && (Math.abs(pvx) + Math.abs(pvy) > 0.5);
      for (const b of L) {
        if (push) {
          const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
          if (d < 130) { const k = 1 - d / 130; wake(b); b.vx += (pvx * 0.25 + (dx / (d || 1)) * 1.4) * k; b.vy += (pvy * 0.25 + (dy / (d || 1)) * 1.4 - 1.5) * k; b.va += (Math.random() - 0.5) * 0.12 * k; }
        }
        if (!b.zz) { b.vy += 0.34 * dt; b.va *= 0.99; }
      }
      // contacts (grid broad phase on each capsule's bounding box)
      C = [];
      const cell = Math.max(24, ph * 3), grid = new Map(), seen = new Set();
      L.forEach((b, i) => {
        const ex = b.hl * Math.abs(Math.cos(b.a)) + r, ey = b.hl * Math.abs(Math.sin(b.a)) + r;
        const x0 = Math.floor((b.x - ex) / cell), x1 = Math.floor((b.x + ex) / cell), y0 = Math.floor((b.y - ey) / cell), y1 = Math.floor((b.y + ey) / cell);
        for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) { const k = (gx + 500) * 100000 + gy + 500; let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(i); }
        if (!b.zz) walls(b);
      });
      for (const c of grid.values()) for (let p = 0; p < c.length; p++) for (let q = p + 1; q < c.length; q++) {
        const i = c[p], j = c[q], A = L[i], Bb = L[j];
        if (A.zz && Bb.zz) continue;
        const k = i < j ? i * 8192 + j : j * 8192 + i;
        if (seen.has(k)) continue; seen.add(k);
        const dx = A.x - Bb.x, dy = A.y - Bb.y, rr = A.hl + Bb.hl + 2 * r;
        if (dx * dx + dy * dy >= rr * rr) continue;
        if (A.zz !== Bb.zz) { const aw = A.zz ? Bb : A; if (aw.vx * aw.vx + aw.vy * aw.vy > 0.3 || Math.abs(aw.va) > 0.01) wake(A.zz ? A : Bb); }
        pair(A, Bb);
        if (A.deep && A.zz) wake(A); if (Bb.deep && Bb.zz) wake(Bb);
      }
      // prepare + warm start from last step's impulses
      const next = new Map();
      for (const c of C) {
        const A = c.A, Bb = c.B;
        c.rax = c.px - A.x; c.ray = c.py - A.y; c.rbx = Bb ? c.px - Bb.x : 0; c.rby = Bb ? c.py - Bb.y : 0;
        const ima = imOf(A), iia = iiOf(A), imb = imOf(Bb), iib = iiOf(Bb), tx = -c.ny, ty = c.nx;
        c.rna = c.rax * c.ny - c.ray * c.nx; c.rnb = c.rbx * c.ny - c.rby * c.nx; c.rta = c.rax * ty - c.ray * tx; c.rtb = c.rbx * ty - c.rby * tx;
        const kn = ima + imb + c.rna * c.rna * iia + c.rnb * c.rnb * iib, kt = ima + imb + c.rta * c.rta * iia + c.rtb * c.rtb * iib;
        c.mn = kn ? 1 / kn : 0; c.mt = kt ? 1 / kt : 0; c.bias = 0.12 / dt * Math.max(0, c.pen - 0.5);
        const old = cache.get(c.key);
        if (old && c.mn) { c.jn = old[0] * 0.9; c.jt = old[1] * 0.9; impulse(c, c.nx * c.jn + tx * c.jt, c.ny * c.jn + ty * c.jt, c.rna * c.jn + c.rta * c.jt, c.rnb * c.jn + c.rtb * c.jt); }
      }
      for (let it = 0; it < 8; it++) for (const c of C) {
        if (!c.mn) continue;
        let [vx, vy] = rel(c);
        const vn = vx * c.nx + vy * c.ny;
        let jn = Math.max(0, c.jn + c.mn * (-vn + c.bias)), d = jn - c.jn; c.jn = jn;
        if (d) impulse(c, c.nx * d, c.ny * d, c.rna * d, c.rnb * d);
        if (d * c.mn > 0 && c.B && c.B.zz && d * c.B.im > 1) wake(c.B);
        [vx, vy] = rel(c);
        const tx = -c.ny, ty = c.nx, vt = vx * tx + vy * ty, mx = 0.6 * c.jn;
        let jt = Math.max(-mx, Math.min(mx, c.jt - c.mt * vt)); d = jt - c.jt; c.jt = jt;
        if (d) impulse(c, tx * d, ty * d, c.rta * d, c.rtb * d);
      }
      for (const c of C) next.set(c.key, [c.jn, c.jt]);
      for (const c of C) {
        const ima = imOf(c.A), imb = imOf(c.B), sm = ima + imb; if (!sm) continue;
        const corr = Math.max(0, c.pen - 0.5) * 0.3 / sm;
        c.A.x -= c.nx * corr * ima; c.A.y -= c.ny * corr * ima;
        if (c.B) { c.B.x += c.nx * corr * imb; c.B.y += c.ny * corr * imb; }
      }
      cache = next;
      for (const b of L) {
        if (b.zz) continue;
        const sp = Math.hypot(b.vx, b.vy); if (sp > vmax) { b.vx *= vmax / sp; b.vy *= vmax / sp; }
        if (Math.abs(b.va) * (b.hl + r) > vmax) b.va = Math.sign(b.va) * vmax / (b.hl + r);
        b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
        // resting plates fall asleep (cheap, and keeps the pile still); not while leaving
        if (!exiting && !b.deep && b.vx * b.vx + b.vy * b.vy < 0.03 && Math.abs(b.va) < 0.004) { if (++b.sl > 45) { b.zz = true; b.vx = b.vy = b.va = 0; } } else b.sl = 0;
      }
    };

    // segment-to-segment distance (-1 when the centre lines cross), for checking the pile
    const segDist = (e, f) => {
      const d = (x, y, x0, y0, x1, y1) => { const q = near(x, y, x0, y0, x1, y1); return Math.hypot(x - q[0], y - q[1]); };
      const sd = (x0, y0, x1, y1, x, y) => (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0);
      if (sd(e[0], e[1], e[2], e[3], f[0], f[1]) * sd(e[0], e[1], e[2], e[3], f[2], f[3]) < 0 && sd(f[0], f[1], f[2], f[3], e[0], e[1]) * sd(f[0], f[1], f[2], f[3], e[2], e[3]) < 0) return -1;
      return Math.min(d(e[0], e[1], f[0], f[1], f[2], f[3]), d(e[2], e[3], f[0], f[1], f[2], f[3]), d(f[0], f[1], e[0], e[1], e[2], e[3]), d(f[2], f[3], e[0], e[1], e[2], e[3]));
    };
    return {
      B, r, ph,
      get frame() { return frame; },
      get exiting() { return exiting; },
      // one animation frame = two half steps
      tick() {
        step(0.5); step(0.5); frame++; pvx *= 0.6; pvy *= 0.6;
        // a big pile keeps shifting a little under its own weight (small slides now and then),
        // so "settled" means at most 1 in 20 plates visibly moving, for half a second
        if (frame > lastSpawn) { let moving = 0; for (const b of B) if (!b.zz && b.vx * b.vx + b.vy * b.vy > 0.06) moving++; calm = moving <= Math.max(2, B.length * 0.05) ? calm + 1 : 0; }
      },
      resize(w, h) { W = w; H = h; B.forEach(wake); },
      pointer(x, y) { if (x == null) { px = null; return; } if (px != null) { pvx = x - px; pvy = y - py; } px = x; py = y; },
      // drop the floor: everything falls away
      exit() {
        if (exiting) return;
        exiting = true; px = null;
        for (const b of B) { b.live = true; wake(b); b.vy -= rand() * 4; b.vx += (rand() - 0.5) * 4; b.va += (rand() - 0.5) * 0.1; }
      },
      fallen() { return B.every((b) => b.y - b.hl - r > H); },
      // every plate has dropped in and the pile has (nearly) stopped moving
      settled() { return frame > lastSpawn && (calm >= 30 || B.filter((b) => b.zz).length >= B.length * 0.95); },
      // no motion: stack them straight into a pile, row by row from the floor
      stack() {
        const order = B.slice().sort(() => rand() - 0.5), rows = [[]];
        let x = 0;
        for (const b of order) { if (x + b.w > W && rows[rows.length - 1].length) { rows.push([]); x = 0; } rows[rows.length - 1].push(b); x += b.w; }
        rows.forEach((row, k) => { const rw = row.reduce((s, b) => s + b.w, 0); let x0 = (W - rw) / 2; row.forEach((b) => { b.x = x0 + b.w / 2; b.y = H - ph * k - r; b.a = 0; b.vx = b.vy = b.va = 0; b.live = true; b.zz = true; x0 += b.w; }); });
      },
      // plates sunk into each other: pairs closer than 70% of a plate's height, or whose centre lines cross
      overlaps() {
        const L = B.filter((b) => b.live);
        let pairs = 0, crossed = 0;
        for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
          const a = L[i], b = L[j];
          if (Math.hypot(a.x - b.x, a.y - b.y) > a.hl + b.hl + 2 * r) continue;
          const d = segDist(ends(a), ends(b));
          if (d < 0) { crossed++; pairs++; } else if (d < 2 * r * 0.7) pairs++;
        }
        return {pairs, crossed};
      },
      // plates outside the box (sides or floor), with a little slack
      outside() { return B.filter((b) => b.live && (b.x < -2 || b.x > W + 2 || b.y > H + 2)).length; },
    };
  }

  // ---- on a review slide: el._after = mount(el, [{n: name, t: trust rank}]). el._busy() is true until the pile settles.
  function mount(el, items) {
    let w = null;
    el._busy = () => !!(w && !w.exiting && !w.settled());
    return () => {
      const root = el.closest('.vrr'), list = (items || []).slice(0, 3000);
      if (!root || !list.length) return;
      const cv = document.createElement('canvas'), g = cv.getContext && cv.getContext('2d');
      if (!g) return;
      cv.className = 'vrr-rain';
      root.insertBefore(cv, root.querySelector('.vrr-stage'));
      let W = 0, H = 0, dpr = 1;
      const size = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = root.clientWidth; H = root.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
      size();
      // plate size: shrink until all plates cover about 60% of the window
      g.font = FONT(20);
      const wid = list.map((x) => g.measureText(x.n).width / 20);
      let fs = 18;
      const area = (s) => wid.reduce((a, v) => a + (v * s + s * 1.7) * s * 1.85, 0);
      while (fs > 6 && area(fs) > W * H * 0.6) fs -= 0.25;
      const ph = Math.round(fs * 1.85);
      // draw every plate once into one atlas, then stamp them each frame
      const atlas = document.createElement('canvas'), AW = 2048, pad = 2, spr = [];
      let ax = 0, ay = 0, rowH = 0;
      list.forEach((x, i) => {
        const pw = Math.min(W - 8, Math.ceil(wid[i] * fs + fs * 1.7)), sw = Math.ceil(pw * dpr) + pad, sh = Math.ceil(ph * dpr) + pad;
        if (ax + sw > AW) { ax = 0; ay += rowH; rowH = 0; }
        spr.push({w: pw, sx: ax, sy: ay, sw: sw - pad, sh: sh - pad}); ax += sw; rowH = Math.max(rowH, sh);
      });
      atlas.width = AW; atlas.height = Math.max(1, ay + rowH);
      const ag = atlas.getContext('2d');
      list.forEach((x, i) => { const s = spr[i]; ag.setTransform(dpr, 0, 0, dpr, s.sx, s.sy); plate(ag, s.w, ph, x.n, TRUST[x.t] || '#9aa0b4', fs); });
      w = world(spr.map((s) => s.w), ph, W, H);
      if (window.VRRain.debug) cv._rain = w;    // tools/rain_check.py reads the pile through this
      const draw = () => {
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
        for (const b of w.B) {
          if (!b.live) continue;
          const c = Math.cos(b.a) * dpr, s = Math.sin(b.a) * dpr, p = spr[b.i];
          g.setTransform(c, s, -s, c, b.x * dpr, b.y * dpr);
          g.drawImage(atlas, p.sx, p.sy, p.sw, p.sh, -b.w / 2, -ph / 2, b.w, ph);
        }
      };
      const gone = () => !el.isConnected || el.classList.contains('vrr-out');
      if (document.documentElement.classList.contains('vr-still')) {
        w.stack(); draw();
        const watch = () => { if (gone() || !root.isConnected) { cv.remove(); return; } requestAnimationFrame(watch); };
        requestAnimationFrame(watch);
        return;
      }
      const move = (ev) => { const rc = root.getBoundingClientRect(); w.pointer(ev.clientX - rc.left, ev.clientY - rc.top); };
      root.addEventListener('pointermove', move);
      const stop = () => { cv.remove(); root.removeEventListener('pointermove', move); };
      let t0 = 0;
      const tick = () => {
        if (!root.isConnected) { stop(); return; }
        if (gone() && !w.exiting) { w.exit(); t0 = performance.now(); }
        if (w.exiting && (w.fallen() || performance.now() - t0 > 4000)) { stop(); return; }
        if (root.clientWidth !== W || root.clientHeight !== H) { size(); w.resize(W, H); }
        w.tick(); draw(); requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
  }

  window.VRRain = {TRUST, world, mount, debug: false};
})();
