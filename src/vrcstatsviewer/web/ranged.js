// Date ranges: recompute every figure in the report for any span of days, in the page.
// With no range the report's own numbers are used untouched; with a range, everything that has dates
// (visits, game runs, people met, encounters, friends online, statuses, notifications, video plays)
// is counted again for just those days. The day-by-day columns come from timeline.py.
(function () {
  if (typeof window === 'undefined' || window.VRRange) return;
  const DAY = 864e5;
  const r1 = (x) => Math.round(x * 10) / 10;
  const ym = (s) => s.slice(0, 7);
  const byKey = (p, q) => (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0);   // [key, value] pairs by key

  function make(D) {
    D = D || {};
    const S0 = D.social || {}, X0 = D.extras || {}, R0 = D.review || {}, T = S0.timeline || {};
    const B = (() => { const b = T.base || '2017-01-01'; return Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)); })();
    const dn = (s) => Math.round((Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) - B) / DAY);
    const ds = (n) => new Date(B + n * DAY).toISOString().slice(0, 10);
    const V = D.visits || [], SS = D.sessions || [];

    // the span the report covers: first day with any data to the day it was made
    const firsts = [V[0] && V[0].start, SS[0] && SS[0].start].filter(Boolean).map((s) => s.slice(0, 10)).sort();
    const today = String(D.generated || '').slice(0, 10) || (V.length ? V[V.length - 1].start.slice(0, 10) : '');
    const lastData = [V.length && V[V.length - 1].start, SS.length && SS[SS.length - 1].start].filter(Boolean).map((s) => s.slice(0, 10)).sort().pop() || today;
    const bounds = {first: firsts[0] || today, last: today > lastData ? today : lastData};

    // ---- decode the columns once
    const pd = [];   // {u, d, m}
    if (T.pd) { let u = 0, d = 0; const U = T.pd.u, Dd = T.pd.d, M = T.pd.m; for (let i = 0; i < U.length; i++) { u += U[i]; d = (i === 0 || U[i] !== 0) ? Dd[i] : d + Dd[i]; pd.push({u, d, m: M[i]}); } }
    const firstDay = new Map(); for (const e of pd) if (!firstDay.has(e.u)) firstDay.set(e.u, e.d);
    const names = T.names || [];
    const plays = [];
    const VP = (X0.videos || {}).plays;
    if (VP) { let d = 0; for (let i = 0; i < VP.d.length; i++) { d += VP.d[i]; plays.push({d, h: VP.h[i], s: VP.s[i], w: VP.w[i], k: VP.k[i]}); } }
    const notifs = [];
    if (T.notif) { let d = 0; for (let i = 0; i < T.notif.d.length; i++) { d += T.notif.d[i]; notifs.push({d, t: T.notif.t[i], s: T.notif.s[i]}); } }
    const keyUix = new Map((S0.people || []).filter((p) => p.uix >= 0).map((p) => [p.key, p.uix]));

    const preset = (p) => {
      if (p === 'all' || !p) return null;
      const n = Number(p), to = bounds.last;
      return {from: ds(dn(to) - n + 1), to, preset: String(p)};
    };

    // time together per person over a window of day numbers
    function peopleIn(a, b) {
      const m = new Map();
      for (const e of pd) {
        if (e.d < a || e.d > b) continue;
        let x = m.get(e.u); if (!x) m.set(e.u, x = {min: 0, days: 0, first: e.d, last: e.d});
        x.min += e.m; x.days++; x.last = e.d;
      }
      return m;
    }

    function derive(r) {
      if (!r) return {range: null, bounds, visits: V, sessions: SS, extras: X0, social: S0, review: R0, people: D.people || [], peopleTotal: D.peopleTotal || 0,
        video: videoSites(plays, true) || D.video || [], person: null, ds, dn};
      const from = r.from, to = r.to, a = dn(from), b = dn(to), inR = (s) => { const x = s.slice(0, 10); return x >= from && x <= to; };
      const visits = V.filter((v) => inR(v.start)), sessions = SS.filter((s) => inR(s.start));
      const len = b - a + 1, P = peopleIn(a, b), Pprev = peopleIn(a - len, a - 1);
      const X = {...X0, ...extrasFrom(visits, sessions)};
      // worlds first visited inside the range, by month (new to you means new across all your history)
      const seen = new Set(), nm = new Map();
      for (const v of V) { if (seen.has(v.world)) continue; seen.add(v.world); if (inR(v.start)) nm.set(ym(v.start), (nm.get(ym(v.start)) || 0) + 1); }
      X.worlds_new_monthly = [...nm].sort(byKey).map(([month, n]) => ({month, new: n}));
      X.milestones = (X0.milestones || []).filter((m) => inR(m.date));
      if (X0.videos && VP) X.videos = videosIn(a, b);
      if (T.events) { let vk = 0, fj = 0; for (const row of T.events) if (row[0] >= a && row[0] <= b) { vk += row[1]; fj += row[2]; } X.votekicks = vk; X.failed_joins = fj; }
      if (T.notif) Object.assign(X, notifIn(a, b));
      if (T.status) { const n = T.status.names, c = n.map(() => 0); for (const row of T.status.rows) if (row[0] >= a && row[0] <= b) row.slice(1).forEach((x, i) => { c[i] += x; }); X.friend_statuses = n.map((s, i) => ({status: s, changes: c[i]})).filter((x) => x.changes).sort((p, q) => q.changes - p.changes); }
      if (T.pd) {
        X.strangers = [...P].filter(([u]) => names[u] && !names[u][2]).sort((p, q) => q[1].min - p[1].min).slice(0, 30)
          .map(([u, x]) => ({name: names[u][0], key: names[u][1], hours: r1(x.min / 60), days: x.days}));
      }

      const S = {...S0};
      if (T.pd) {
        S.companions = [...P].filter(([u]) => names[u]).sort((p, q) => q[1].min - p[1].min).slice(0, 30)
          .map(([u, x], i) => ({rank: i + 1, hours: r1(x.min / 60), days: x.days, friend: names[u][2] ? 'yes' : 'no', name: names[u][0], key: names[u][1]}));
        const groups = [[1, 1, 'Seen on 1 day'], [2, 4, '2–4 days'], [5, 19, '5–19 days'], [20, 49, '20–49 days'], [50, 1e6, '50+ days']];
        // groups longer than the range can't happen, so they're left out
        S.regulars = groups.filter(([lo]) => lo <= len).map(([lo, hi, group]) => {
          const ids = [...P].filter(([, x]) => x.days >= lo && x.days <= hi);
          return {group, people: ids.length, hours_together: Math.round(ids.reduce((t, [, x]) => t + x.min, 0) / 60), friends: ids.filter(([u]) => names[u] && names[u][2]).length};
        });
        if (S0.network) S.network = {...S0.network, nodes: S0.network.nodes.map((n) => ({...n, hours_together: r1(((P.get(keyUix.get(n.key)) || {}).min || 0) / 60)}))};
      }
      if (T.hang) {
        const c = new Array(14).fill(0); for (const row of T.hang) if (row[0] >= a && row[0] <= b) for (let i = 0; i < 14; i++) c[i] += row[1 + i];
        S.hangouts = (S0.hangouts || []).map((h, i) => ({length: h.length, encounters: c[i], hours: r1(c[7 + i] / 60)}));
      }
      S.friendGrowth = growthIn(S0.friendGrowth || [], from, to);
      if (T.online) S.friendsOnline = onlineIn(a, b) || S0.friendsOnline;
      if (T.notif) {
        const kinds = {Invites: 'Invites received', 'Invite requests': 'Invite requests', Boops: 'Boops'}, cnt = new Map();
        for (const n of notifs) { if (n.d < a || n.d > b) continue; const k = kinds[T.notif.types[n.t]]; if (!k) continue; const key = ym(ds(n.d)) + '|' + k; cnt.set(key, (cnt.get(key) || 0) + 1); }
        S.invites = [...cnt].sort(byKey).map(([key, count]) => ({month: key.slice(0, 7), kind: key.slice(8), count}));
      }
      S.friendEvents = (S0.friendEvents || []).filter((e) => inR(e.date));
      S.peopleWeekly = (S0.peopleWeekly || []).filter((w) => w.week <= to && ds(dn(w.week) + 6) >= from);

      // review data used by the deep dive: months, weeks and eras that overlap the range
      const R = {...R0,
        months: (R0.months || []).filter((m) => m.month >= ym(from) && m.month <= ym(to)),
        weeks: (R0.weeks || []).filter((w) => w.week <= to && ds(dn(w.week) + 6) >= from),
        eras: (R0.eras || []).filter((e) => e.start <= to && e.end >= from)};

      // people seen per month inside the range, and how many were new to you
      let people = (D.people || []).filter((p) => p.month >= ym(from) && p.month <= ym(to)), peopleTotal = D.peopleTotal || 0, peopleNew = null;
      if (T.pd) {
        const mon = new Map(), all = new Set(); let fresh = 0;
        for (const e of pd) {
          if (e.d < a || e.d > b) continue;
          const m = ym(ds(e.d)); let x = mon.get(m); if (!x) mon.set(m, x = {seen: new Set(), new: 0});
          if (!x.seen.has(e.u)) { x.seen.add(e.u); if (firstDay.get(e.u) === e.d) x.new++; }
          if (!all.has(e.u)) { all.add(e.u); if (firstDay.get(e.u) >= a) fresh++; }
        }
        people = [...mon].sort(byKey).map(([month, x]) => ({month, seen: x.seen.size, new: x.new}));
        peopleTotal = all.size; peopleNew = fresh;
      }
      const person = (row) => {
        const u = row.uix != null ? row.uix : keyUix.get(row.key), x = P.get(u), y = Pprev.get(u);
        return {hours: r1((x ? x.min : 0) / 60), days: x ? x.days : 0, first: x ? ds(x.first) : '', last: x ? ds(x.last) : '', prev: r1((y ? y.min : 0) / 60)};
      };
      return {range: {from, to, days: len, preset: r.preset || ''}, bounds, visits, sessions, extras: X, social: S, review: R, people, peopleTotal, peopleNew,
        video: videoSites(plays.filter((p) => p.d >= a && p.d <= b)) || [], person, hasPeople: !!T.pd, ds, dn};
    }

    function videoSites(list, quiet) {
      if (!VP) return quiet ? null : null;
      const sites = X0.videos.sites || [], c = new Map();
      for (const p of list) c.set(sites[p.s], (c.get(sites[p.s]) || 0) + 1);
      return [...c].sort((p, q) => q[1] - p[1]);
    }

    function videosIn(a, b) {
      const v0 = X0.videos, sites = v0.sites || [], worlds = v0.worlds || [], keys = v0.keys || [];
      const ps = plays.filter((p) => p.d >= a && p.d <= b);
      const monthly = new Map(), byW = new Map(), byS = new Map(), byH = new Array(24).fill(0), cnt = new Map();
      for (const p of ps) {
        const m = ym(ds(p.d)); monthly.set(m, (monthly.get(m) || 0) + 1);
        if (p.w >= 0) byW.set(worlds[p.w], (byW.get(worlds[p.w]) || 0) + 1);
        byS.set(sites[p.s], (byS.get(sites[p.s]) || 0) + 1); byH[p.h]++;
        let x = cnt.get(p.k); if (!x) cnt.set(p.k, x = {n: 0, first: p.d, last: p.d, w: new Map()}); x.n++; x.last = p.d; if (p.w >= 0) x.w.set(p.w, (x.w.get(p.w) || 0) + 1);
      }
      const topByKey = new Map((v0.top || []).map((t) => [t.key, t]));
      const top = [...cnt].filter(([k]) => k < keys.length && keys[k].site !== 'VRCDN stream').sort((p, q) => q[1].n - p[1].n || p[0] - q[0]).slice(0, 40).map(([k, x]) => {
        const meta = keys[k], t = topByKey.get(meta.key) || {}, w = [...x.w].sort((p, q) => q[1] - p[1])[0];
        return {key: meta.key, title: meta.title || t.title || '', channel: meta.channel || t.channel || '', unavailable: meta.unavailable || t.unavailable, site: meta.site, url: meta.url, plays: x.n, first: ds(x.first), last: ds(x.last), world: w ? worlds[w[0]] : ''};
      });
      let errors = 0; for (const row of T.events || []) if (row[0] >= a && row[0] <= b) errors += row[3] || 0;
      const desc = (m) => [...m].sort((p, q) => q[1] - p[1]);
      return {...v0, total: ps.length, distinct: cnt.size, errors, top, monthly: [...monthly].sort(byKey).map(([month, plays]) => ({month, plays})),
        by_world: desc(byW).slice(0, 12).map(([world, plays]) => ({world, plays})), by_site: desc(byS).slice(0, 8).map(([site, plays]) => ({site, plays})), by_hour: byH};
    }

    function notifIn(a, b) {
      const N = T.notif, types = new Map(), monthly = new Map(), snd = new Map();
      for (const n of notifs) {
        if (n.d < a || n.d > b) continue;
        const t = N.types[n.t], k = ym(ds(n.d)) + '|' + t;
        types.set(t, (types.get(t) || 0) + 1); monthly.set(k, (monthly.get(k) || 0) + 1);
        if (n.s >= 0) { let x = snd.get(n.s); if (!x) snd.set(n.s, x = {invites: 0, requests: 0, boops: 0}); if (t === 'Invites') x.invites++; else if (t === 'Invite requests') x.requests++; else if (t === 'Boops') x.boops++; }
      }
      return {
        notif_types: [...types].sort((p, q) => q[1] - p[1]).map(([type, count]) => ({type, count})),
        notif_monthly: [...monthly].sort(byKey).map(([k, count]) => ({month: k.slice(0, 7), type: k.slice(8), count})),
        top_senders: [...snd].map(([s, x]) => ({name: N.senders[s][0], key: N.senders[s][1], friend: N.senders[s][2] ? 'yes' : 'no', ...x, total: x.invites + x.requests + x.boops}))
          .sort((p, q) => q.total - p.total).slice(0, 40)};
    }

    function growthIn(rows, from, to) {
      if (!rows.length) return rows;
      const inside = rows.filter((r) => r.date >= from && r.date <= to);
      const before = rows.filter((r) => r.date < from).pop();
      const start = before ? before.friends : (rows[0].date > to ? null : null);
      const out = [];
      if (start != null && (!inside.length || inside[0].date > from)) out.push({date: from, added: 0, removed: 0, friends: start});
      out.push(...inside);
      // carry the line to the end of the range so a quiet stretch still shows
      if (out.length && out[out.length - 1].date < to) out.push({date: to, added: 0, removed: 0, friends: out[out.length - 1].friends});
      return out;
    }

    // average friends online for each weekday and hour, over the days of the range VRCX was logging
    function onlineIn(a, b) {
      const O = T.online, lo = Math.max(a, O.first), hi = Math.min(b, O.last);
      if (hi < lo) return [];
      const sum = new Array(168).fill(0), wdays = new Array(7).fill(0);
      for (let d = lo; d <= hi; d++) wdays[(new Date(B + d * DAY).getUTCDay() + 6) % 7]++;
      for (const row of O.rows) {
        if (row[0] < lo || row[0] > hi) continue;
        const wd = (new Date(B + row[0] * DAY).getUTCDay() + 6) % 7;
        for (let h = 0; h < 24; h++) sum[wd * 24 + h] += row[1 + h] / 10;
      }
      return sum.map((g, i) => ({day: Math.floor(i / 24), hour: i % 24, avg_online: wdays[Math.floor(i / 24)] ? Math.round(g / wdays[Math.floor(i / 24)] * 100) / 100 : 0}));
    }

    return {bounds, preset, derive, ds, dn, extrasFrom};
  }

  // ---- the deep-dive figures that come straight from visits and game runs (same rules as extras.build_extras)
  const pdt = (s) => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), +(s.slice(11, 13) || 12), +(s.slice(14, 16) || 0));
  const dstr = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  const wdOf = (s) => (pdt(s.slice(0, 10)).getDay() + 6) % 7;
  function extrasFrom(V, SS) {
    const out = {};
    V = V.slice().sort((p, q) => (p.start < q.start ? -1 : p.start > q.start ? 1 : 0));
    const W = new Map();
    for (const v of V) {
      let w = W.get(v.world); if (!w) W.set(v.world, w = {world: v.world, visits: 0, minutes: 0, first: v.start.slice(0, 10), last: v.start.slice(0, 10), days: new Set(), peak: 0});
      w.visits++; w.minutes += +v.minutes; w.last = v.start.slice(0, 10); w.days.add(v.start.slice(0, 10)); w.peak = Math.max(w.peak, v.peak || 0);
    }
    const WL = [...W.values()];
    out.worlds_table = WL.map((w) => ({world: w.world, visits: w.visits, hours: r1(w.minutes / 60), avg_min: Math.round(w.minutes / w.visits), days: w.days.size, first: w.first, last: w.last, peak: w.peak}))
      .sort((p, q) => q.hours - p.hours);
    const repeat = WL.filter((w) => w.visits > 1).length;
    out.world_loyalty = {worlds: WL.length, once: WL.length - repeat, repeat, ten_plus: WL.filter((w) => w.visits >= 10).length};
    const buckets = [[5, 'Under 5 min'], [15, '5–15 min'], [30, '15–30 min'], [60, '30–60 min'], [120, '1–2 h'], [240, '2–4 h'], [480, '4–8 h'], [1e9, '8 h+']];
    const hist = buckets.map(([, b]) => ({bucket: b, visits: 0, hours: 0}));
    for (const v of V) { const i = buckets.findIndex(([lim]) => v.minutes < lim); hist[i].visits++; hist[i].hours += v.minutes / 60; }
    out.stay_hist = hist.map((x) => ({...x, hours: Math.round(x.hours)}));
    out.long_stays = V.slice().sort((p, q) => q.minutes - p.minutes).slice(0, 20).map((v) => ({world: v.world, start: v.start, hours: r1(v.minutes / 60), instance: v.instance, people: v.people || 0}));
    const im = new Map(), wd = new Array(7).fill(0);
    for (const v of V) { const k = v.start.slice(0, 7) + '|' + v.instance; im.set(k, (im.get(k) || 0) + v.minutes / 60); wd[wdOf(v.start)] += v.minutes / 60; }
    out.instance_monthly = [...im].sort(byKey).map(([k, h]) => ({month: k.slice(0, 7), type: k.slice(8), hours: r1(h)}));
    out.weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => ({day: d, hours: Math.round(wd[i])}));
    const grid = Array.from({length: 7}, () => new Array(24).fill(0)), daily = new Map();
    // clock hours on the wall-clock times as logged (no daylight-saving jumps), like the report does
    for (const v of V) {
      const s = v.start;
      let t = Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), +s.slice(11, 13), +s.slice(14, 16)), left = Math.min(+v.minutes, 1440);
      while (left > 0) {
        const nxt = (Math.floor(t / 36e5) + 1) * 36e5, part = Math.min(left, (nxt - t) / 6e4), u = new Date(t);
        grid[(u.getUTCDay() + 6) % 7][u.getUTCHours()] += part / 60;
        const k = u.toISOString().slice(0, 10); daily.set(k, (daily.get(k) || 0) + part / 60);
        left -= part; t = nxt;
      }
    }
    out.weekday_hour = grid.map((row) => row.map(r1));
    const wk = new Map();
    for (const [d, h] of daily) { const t = pdt(d); t.setDate(t.getDate() - (t.getDay() + 6) % 7); const k = dstr(t); wk.set(k, (wk.get(k) || 0) + h); }
    let cum = 0;
    out.cumulative = [...wk].sort(byKey).map(([week, h]) => { cum += h; return {week, hours: r1(h), total: Math.round(cum)}; });
    const tops = WL.slice().sort((p, q) => q.minutes - p.minutes).slice(0, 15).map((w) => w.world), wdh = new Map(tops.map((w) => [w, new Map()]));
    for (const v of V) { const m = wdh.get(v.world); if (m) m.set(v.start.slice(0, 10), (m.get(v.start.slice(0, 10)) || 0) + v.minutes / 60); }
    out.world_days = tops.map((w) => ({world: w, days: [...wdh.get(w)].sort(byKey).map(([date, h]) => ({date, hours: r1(h)}))}));
    if (SS.length) {
      const sb = [[30, 'Under 30 min'], [60, '30–60 min'], [120, '1–2 h'], [240, '2–4 h'], [480, '4–8 h'], [720, '8–12 h'], [1440, '12–24 h'], [1e9, '24 h+']];
      const sh = sb.map(([, b]) => ({bucket: b, runs: 0})), cm = new Map();
      for (const s of SS) {
        sh[sb.findIndex(([lim]) => s.minutes < lim)].runs++;
        const m = s.start.slice(0, 7), x = cm.get(m) || [0, 0]; x[0]++; x[1] += s.exit === 'crash' ? 1 : 0; cm.set(m, x);
      }
      out.session_hist = sh;
      out.crash_monthly = [...cm].sort(byKey).map(([month, [runs, crashes]]) => ({month, runs, crashes, rate: runs ? Math.round(crashes / runs * 100) : 0}));
      out.runs = SS.map((s) => ({start: s.start.slice(0, 16), hours: Math.round(s.minutes / 60 * 100) / 100, crash: s.exit === 'crash' ? 1 : 0}));
      out.longest_runs = SS.slice().sort((p, q) => q.minutes - p.minutes).slice(0, 15).map((s) => ({start: s.start, hours: r1(s.minutes / 60), exit: s.exit || '', headset: s.headset || ''}));
    } else { out.session_hist = []; out.crash_monthly = []; out.runs = []; out.longest_runs = []; }
    return out;
  }

  // ---- the date picker: a small month calendar under the 📅 button
  // opts: {bounds: {first, last}, played: Set of 'YYYY-MM-DD', range: {from, to} | null, onApply(range), onClose()}
  function picker(host, opts) {
    const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    const iso = (d) => dstr(d), p = (s) => pdt(s), {first, last} = opts.bounds;
    const fmt = (s) => p(s).toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'});
    let a = opts.range ? opts.range.from : '', b = opts.range ? opts.range.to : '', hover = '';
    let view = p((b || last).slice(0, 8) + '01');
    const box = el('div', 'rp'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Pick the dates to show');
    const head = el('div', 'rp-head'), prev = el('button', 'rp-nav', '‹'), next = el('button', 'rp-nav', '›'), title = el('div', 'rp-titles');
    prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'Previous month'); next.setAttribute('aria-label', 'Next month');
    title.setAttribute('aria-live', 'polite');
    head.append(prev, title, next);
    // two months side by side when there's room, so the picker never opens on a nearly empty month
    const two = (window.innerWidth || 1000) >= 720;
    const grid = el('div', 'rp-months');
    // one month on a phone: early in a month, open on the month before (more days to pick from)
    if (!two && !opts.range && p(last).getDate() < 10 && iso(new Date(view.getFullYear(), view.getMonth(), 0)) >= first) view = new Date(view.getFullYear(), view.getMonth() - 1, 1);
    const quick = el('div', 'rp-quick');
    const ins = el('div', 'rp-in'), fIn = el('input'), tIn = el('input'), fl = el('label', null, 'From'), tl = el('label', null, 'To');
    for (const i of [fIn, tIn]) { i.type = 'date'; i.min = first; i.max = last; }
    fl.append(fIn); tl.append(tIn); ins.append(fl, tl);
    const foot = el('div', 'rp-foot'), info = el('span'), btns = el('div'), cancel = el('button', null, 'Cancel'), go = el('button', 'go', 'Apply');
    cancel.type = go.type = 'button'; btns.append(cancel, go); foot.append(info, btns);
    box.append(head, grid, quick, ins, foot);

    const clamp = (s) => (s < first ? first : s > last ? last : s);
    const today = p(last), y = today.getFullYear(), m = today.getMonth();
    const q = [
      ['This month', iso(new Date(y, m, 1)), last], ['Last month', iso(new Date(y, m - 1, 1)), iso(new Date(y, m, 0))],
      ['This year', y + '-01-01', last], ['Last year', (y - 1) + '-01-01', (y - 1) + '-12-31'], ['Last 7 days', iso(new Date(y, m, today.getDate() - 6)), last],
    ].filter(([, f, t]) => t >= first && f <= last);
    for (const [label, f, t] of q) { const bt = el('button', null, label); bt.type = 'button'; bt.onclick = () => { a = clamp(f); b = clamp(t); view = p(b.slice(0, 8) + '01'); draw(); go.focus(); }; quick.append(bt); }

    function draw() {
      const months = two ? [new Date(view.getFullYear(), view.getMonth() - 1, 1), view] : [view];
      title.replaceChildren(...months.map((mo) => el('b', null, mo.toLocaleDateString(undefined, {month: 'long', year: 'numeric'}))));
      prev.disabled = iso(new Date(months[0].getFullYear(), months[0].getMonth(), 0)) < first;
      next.disabled = iso(new Date(view.getFullYear(), view.getMonth() + 1, 1)) > last;
      grid.replaceChildren(...months.map(monthGrid));
      fIn.value = a; tIn.value = b || a;
      const n = a ? Math.round((p(b || a) - p(a)) / 864e5) + 1 : 0;
      info.textContent = !a ? 'Pick a first day' : !b ? 'Now pick the last day' : `${n} day${n === 1 ? '' : 's'}`;
      go.disabled = !a;
    }
    function monthGrid(mo) {
      const g = el('div', 'rp-grid');
      g.append(...['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => el('span', 'wd', d)));
      const lead = (mo.getDay() + 6) % 7, days = new Date(mo.getFullYear(), mo.getMonth() + 1, 0).getDate();
      for (let i = 0; i < lead; i++) g.append(el('span'));
      const lo = a, hi = b || (a && hover ? hover : a);
      const [s0, s1] = lo && hi && hi < lo ? [hi, lo] : [lo, hi];
      for (let d = 1; d <= days; d++) {
        const k = iso(new Date(mo.getFullYear(), mo.getMonth(), d)), bt = el('button', 'rp-day', String(d));
        bt.type = 'button'; bt.dataset.day = k;
        bt.disabled = k < first || k > last;
        if (opts.played && opts.played.has(k)) bt.classList.add('played');
        if (k === last) bt.classList.add('today');
        if (s0 && k >= s0 && k <= s1) bt.classList.add(k === s0 || k === s1 ? 'end' : 'in');
        bt.setAttribute('aria-label', fmt(k) + (opts.played && opts.played.has(k) ? ', you played' : ''));
        bt.setAttribute('aria-pressed', String(!!(s0 && k >= s0 && k <= s1)));
        bt.onclick = () => { if (!a || b) { a = k; b = ''; } else if (k < a) { b = a; a = k; } else b = k; draw(); const f = grid.querySelector(`[data-day="${k}"]`); if (f) f.focus(); };
        bt.onpointerenter = () => { if (a && !b) { hover = k; paint(); } };
        g.append(bt);
      }
      return g;
    }
    // light up the hover preview without rebuilding the grid
    function paint() {
      const hi = b || hover || a, [s0, s1] = hi < a ? [hi, a] : [a, hi];
      box.querySelectorAll('.rp-day').forEach((bt) => { const k = bt.dataset.day; bt.classList.toggle('in', k > s0 && k < s1); bt.classList.toggle('end', k === s0 || k === s1); });
    }
    prev.onclick = () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); draw(); };
    next.onclick = () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); draw(); };
    grid.onpointerleave = () => { if (hover) { hover = ''; paint(); } };
    const typed = () => {
      let f = fIn.value, t = tIn.value || f; if (!f) return;
      f = clamp(f); t = clamp(t); if (t < f) [f, t] = [t, f];
      a = f; b = t; view = p(f.slice(0, 8) + '01'); draw();
    };
    fIn.onchange = typed; tIn.onchange = typed;
    const close = () => { box.remove(); document.removeEventListener('keydown', onKey, true); document.removeEventListener('pointerdown', onOut, true); if (opts.onClose) opts.onClose(); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    const onOut = (e) => { if (!box.contains(e.target) && !host.contains(e.target)) close(); };
    cancel.onclick = close;
    go.onclick = () => { if (!a) return; const r = {from: a, to: b || a}; close(); opts.onApply(r); };
    document.addEventListener('keydown', onKey, true); document.addEventListener('pointerdown', onOut, true);
    draw();
    host.append(box);
    (grid.querySelector('.rp-day.end') || grid.querySelector('.rp-day:not(:disabled)') || go).focus({preventScroll: true});
    return {close, el: box};
  }

  window.VRRange = {make, extrasFrom, picker};
})();
