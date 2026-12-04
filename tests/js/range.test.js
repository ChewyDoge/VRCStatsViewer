// Date ranges: with the whole span selected, the page must count exactly what the report counted,
// and a shorter range must only ever hold its own days.
//   node tests/js/range.test.js demo/demo.html
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const file = process.argv[2] || path.join(__dirname, '..', '..', 'demo', 'demo.html');
const html = fs.readFileSync(file, 'utf8');
const a = html.indexOf('const DATA = ') + 13;
const D = JSON.parse(html.slice(a, html.indexOf('\n', a)).trim().replace(/;$/, ''));
global.window = {};
require(path.join(__dirname, '..', '..', 'src', 'vrcstatsviewer', 'web', 'ranged.js'));
const E = window.VRRange.make(D);
let fails = 0;
const ok = (name, fn) => { try { fn(); console.log('ok  ' + name); } catch (e) { fails++; console.log('FAIL ' + name + '\n     ' + e.message.split('\n').slice(0, 6).join('\n     ')); } };
// Python rounds halves to even, the page rounds them up: allow one step of rounding either way
const near = (x, y, tol, what) => assert(Math.abs(x - y) <= tol, `${what}: page ${x} vs report ${y}`);
const X0 = D.extras || {}, S0 = D.social || {};

const all = E.derive({from: '1990-01-01', to: '2999-12-31'});
const X = all.extras, S = all.social;

ok('every visit and run is inside the whole span', () => { assert.strictEqual(all.visits.length, D.visits.length); assert.strictEqual(all.sessions.length, (D.sessions || []).length); });
ok('worlds table matches the report', () => {
  assert.strictEqual(X.worlds_table.length, X0.worlds_table.length);
  const m = new Map(X0.worlds_table.map((w) => [w.world, w]));
  for (const w of X.worlds_table) { const p = m.get(w.world); assert(p, 'missing ' + w.world); assert.strictEqual(w.visits, p.visits, w.world); near(w.hours, p.hours, 0.11, w.world); near(w.avg_min, p.avg_min, 1, w.world); assert.strictEqual(w.days, p.days); assert.strictEqual(w.first, p.first); assert.strictEqual(w.last, p.last); assert.strictEqual(w.peak, p.peak); }
  assert.deepStrictEqual(X.world_loyalty, X0.world_loyalty);
});
ok('new worlds per month match', () => assert.deepStrictEqual(X.worlds_new_monthly, X0.worlds_new_monthly));
ok('stays, long stays, weekdays match', () => {
  X.stay_hist.forEach((b, i) => { assert.strictEqual(b.visits, X0.stay_hist[i].visits); near(b.hours, X0.stay_hist[i].hours, 1, b.bucket); });
  assert.deepStrictEqual(X.long_stays.map((s) => s.start + s.world), X0.long_stays.map((s) => s.start + s.world));
  X.weekday.forEach((d, i) => near(d.hours, X0.weekday[i].hours, 1, d.day));
  X.instance_monthly.forEach((r, i) => { assert.strictEqual(r.month + r.type, X0.instance_monthly[i].month + X0.instance_monthly[i].type); near(r.hours, X0.instance_monthly[i].hours, 0.11, r.month); });
});
ok('clock grid and running total match', () => {
  let diff = 0; X.weekday_hour.forEach((row, i) => row.forEach((x, j) => { diff = Math.max(diff, Math.abs(x - X0.weekday_hour[i][j])); }));
  assert(diff <= 1.1, 'weekday x hour off by ' + diff);   // a daylight-saving hour may land in the next slot
  assert.strictEqual(X.cumulative.length, X0.cumulative.length);
  near(X.cumulative[X.cumulative.length - 1].total, X0.cumulative[X0.cumulative.length - 1].total, 2, 'total hours');
  assert.deepStrictEqual(X.world_days.map((w) => w.world + w.days.length), X0.world_days.map((w) => w.world + w.days.length));
});
ok('game runs match', () => {
  if (!X0.runs) return;
  assert.deepStrictEqual(X.session_hist, X0.session_hist);
  X.crash_monthly.forEach((m, i) => { const p = X0.crash_monthly[i]; assert.strictEqual(m.month + m.runs + '/' + m.crashes, p.month + p.runs + '/' + p.crashes); near(m.rate, p.rate, 1, m.month); });
  assert.strictEqual(X.runs.length, X0.runs.length); assert.deepStrictEqual(X.longest_runs.map((r) => r.start), X0.longest_runs.map((r) => r.start));
});
ok('milestones all kept', () => assert.strictEqual(X.milestones.length, (X0.milestones || []).length));
ok('videos match', () => {
  const v = X.videos, v0 = X0.videos; if (!v0) return;
  assert.strictEqual(v.total, v0.total); assert.strictEqual(v.distinct, v0.distinct); assert.strictEqual(v.errors, v0.errors);
  assert.deepStrictEqual(v.monthly, v0.monthly); assert.deepStrictEqual(v.by_hour, v0.by_hour);
  assert.deepStrictEqual(v.by_site.map((s) => s.plays), v0.by_site.map((s) => s.plays)); assert.deepStrictEqual(v.by_world.map((s) => s.plays), v0.by_world.map((s) => s.plays));
  assert.deepStrictEqual(v.top.slice(0, 20).map((t) => t.plays), v0.top.slice(0, 20).map((t) => t.plays));
  const sites = new Map(all.video); assert.strictEqual([...sites.values()].reduce((s, n) => s + n, 0), v0.total);
});
ok('notifications, senders, statuses, vote kicks match', () => {
  if (X0.notif_types) { assert.deepStrictEqual(X.notif_types, X0.notif_types); assert.deepStrictEqual(X.notif_monthly, X0.notif_monthly); assert.deepStrictEqual(X.top_senders.map((s) => s.total), X0.top_senders.map((s) => s.total)); }
  if (X0.friend_statuses) assert.deepStrictEqual(X.friend_statuses, X0.friend_statuses);
  if (X0.votekicks != null) { assert.strictEqual(X.votekicks, X0.votekicks); assert.strictEqual(X.failed_joins, X0.failed_joins); }
  if (S0.invites) assert.deepStrictEqual(S.invites, S0.invites);
});
ok('companions, regulars, encounters match', () => {
  if (!S0.timeline || !S0.timeline.pd) return;
  // match by person: two people with nearly the same hours can swap ranks
  const mine = new Map(S.companions.map((c) => [c.key || c.name, c]));
  S0.companions.slice(0, 25).forEach((p) => { const c = mine.get(p.key || p.name); if (!c) { assert(p.rank >= 28, 'missing companion ' + p.name); return; } near(c.hours, p.hours, 0.6, 'hours with ' + p.name); assert.strictEqual(c.days, p.days, 'days with ' + p.name); });
  S.regulars.forEach((g, i) => { assert.strictEqual(g.people, S0.regulars[i].people, g.group); assert.strictEqual(g.friends, S0.regulars[i].friends, g.group); near(g.hours_together, S0.regulars[i].hours_together, Math.max(2, S0.regulars[i].hours_together * 0.01), g.group); });
  S.hangouts.forEach((h, i) => { assert.strictEqual(h.encounters, S0.hangouts[i].encounters, h.length); near(h.hours, S0.hangouts[i].hours, 0.5, h.length); });
  (X0.strangers || []).slice(0, 20).forEach((s, i) => near(X.strangers[i].hours, s.hours, 0.6, 'stranger #' + (i + 1)));   // names can swap on a tie
  assert.strictEqual(all.peopleTotal <= D.peopleTotal, true);
  const people = (S0.people || []).filter((p) => p.uix >= 0);
  for (const p of people) { const x = all.person(p); near(x.hours, p.hours_together, 0.6, p.name); assert.strictEqual(x.days, p.days_together, p.name); }
});
ok('friends online average matches', () => {
  if (!S0.friendsOnline || !S.friendsOnline) return;
  let diff = 0; S.friendsOnline.forEach((r, i) => { diff = Math.max(diff, Math.abs(r.avg_online - S0.friendsOnline[i].avg_online)); });
  const mx = Math.max(...S0.friendsOnline.map((r) => r.avg_online));
  assert(diff <= Math.max(0.05, mx * 0.03), 'friends online off by ' + diff);
});

// shorter ranges hold only their own days
for (const p of ['90', '30']) {
  const r = E.preset(p), v = E.derive(r);
  ok(`last ${p} days: ends on the day the report was made and holds only its days`, () => {
    assert.strictEqual(r.to, E.bounds.last); assert.strictEqual(v.range.days, +p);
    assert(v.visits.every((x) => x.start.slice(0, 10) >= r.from && x.start.slice(0, 10) <= r.to));
    assert(v.sessions.every((x) => x.start.slice(0, 10) >= r.from));
    const hrs = v.visits.reduce((t, x) => t + x.minutes, 0) / 60;
    near(v.extras.worlds_table.reduce((t, w) => t + w.hours, 0), hrs, v.extras.worlds_table.length * 0.06 + 0.1, 'world hours add up to visit hours');
    if (v.extras.videos) { assert(v.extras.videos.total <= X0.videos.total); assert.strictEqual(v.extras.videos.monthly.reduce((t, m) => t + m.plays, 0), v.extras.videos.total); assert(v.extras.videos.monthly.every((m) => m.month >= r.from.slice(0, 7))); }
    if (v.hasPeople) { assert(v.social.companions.every((c) => c.days <= +p)); assert(v.peopleTotal <= D.peopleTotal); assert(v.social.regulars.every((g) => g.group !== '50+ days' || +p >= 50 || g.people === 0)); }
    assert(v.social.friendGrowth.every((g) => g.date >= r.from && g.date <= r.to));
    assert(v.social.friendEvents.every((e) => e.date >= r.from));
    assert(v.review.months.every((m) => m.month >= r.from.slice(0, 7)));
  });
}
ok('a range with no play days gives empty figures, not errors', () => {
  const v = E.derive({from: '2001-01-01', to: '2001-01-31'});
  assert.strictEqual(v.visits.length, 0); assert.strictEqual(v.extras.worlds_table.length, 0); assert.strictEqual(v.peopleTotal, 0);
});
if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('all passed');
