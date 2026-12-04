// node tests/js/rain.test.js
// Runs the name-rain physics (web/name_rain.js) without a browser: plates must land, settle,
// stay inside the window without sinking into each other, and fall away when the slide moves on.
const fs = require('fs');
const path = require('path');
const assert = require('assert');

global.window = {};
new Function(fs.readFileSync(path.join(__dirname, '../../src/vrcstatsviewer/web/name_rain.js'), 'utf8'))();
const {world} = window.VRRain;

// fixed-seed random, so a failure can be repeated
const seeded = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

let failed = 0;
const check = (name, fn) => {
  const t = Date.now();
  try { fn(); console.log('ok  ', name, `(${((Date.now() - t) / 1000).toFixed(1)} s)`); } catch (e) { failed++; console.log('FAIL', name, '-', e.message); }
};

// same plate sizes the page picks for this many names in a 1600 x 950 window
function pile(n, ph, seed) {
  const rand = seeded(seed), W = 1584, H = 911;
  const widths = Array.from({length: n}, () => Math.round(ph * (3 + rand() * 4)));
  const w = world(widths, ph, W, H, rand);
  let f = 0;
  while (!w.settled() && f < 2400) { w.tick(); f++; }
  return {w, f, H};
}

for (const [n, ph, seed] of [[12, 33, 1], [150, 26, 2], [600, 16, 3], [2000, 11, 4]]) {
  check(`${n} names land, settle and don't overlap`, () => {
    const {w, f} = pile(n, ph, seed);
    assert.ok(w.settled(), `still moving after ${f} frames`);
    assert.ok(f < 1500, `took ${f} frames (${(f / 60).toFixed(1)} s) to settle`);
    const o = w.overlaps();
    assert.strictEqual(o.pairs, 0, `${o.pairs} overlapping pairs (${o.crossed} crossed through)`);
    assert.strictEqual(w.outside(), 0, 'plates outside the window');
    // the pile isn't a neat stack: plenty of plates end up tipped
    if (n >= 150) assert.ok(w.B.filter((b) => Math.abs(Math.sin(b.a)) > 0.2).length > n * 0.2, 'pile is too tidy');
    w.exit();
    let g = 0;
    while (!w.fallen() && g < 400) { w.tick(); g++; }
    assert.ok(w.fallen(), 'pile did not fall away after the slide moved on');
  });
}

console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
