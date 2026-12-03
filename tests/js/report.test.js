// node tests/js/report.test.js demo.html
// Opens a built report in jsdom, walks the lifetime / year / month reviews and the fold-away sections,
// and fails (exit 1) on any script error or missing piece.
const fs = require('fs');
const assert = require('assert');
const {JSDOM} = require('jsdom');

const html = fs.readFileSync(process.argv[2], 'utf8');
const a = html.indexOf('const DATA = ') + 13;
const DATA = JSON.parse(html.slice(a, html.indexOf('\n', a)).trim().replace(/;$/, ''));
const errs = [];
const dom = new JSDOM(html, {runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/',
  beforeParse(w) {
    w.matchMedia = () => ({matches: false, addListener() {}, removeListener() {}, addEventListener() {}});
    w.HTMLCanvasElement.prototype.getContext = () => null;
    w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
    w.IntersectionObserver = class { constructor(cb) { this.cb = cb; } observe(el) { setTimeout(() => this.cb([{isIntersecting: true, target: el}]), 5); } unobserve() {} disconnect() {} };
    w.addEventListener('error', (e) => errs.push(e.message));
    w.console.error = (...x) => errs.push(x.join(' '));
  }});
const w = dom.window, d = w.document;
const kick = () => [...d.querySelectorAll('.vrr-slide:not(.vrr-out) .vrr-kick')].map((x) => x.textContent).pop();
const key = (k) => d.dispatchEvent(new w.KeyboardEvent('keydown', {key: k, bubbles: true}));
const walk = () => { const seen = []; for (let i = 0; i < 90; i++) { const t = kick(); if (t && !seen.includes(t)) seen.push(t); key('ArrowRight'); } key('Escape'); return seen; };
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '-', e.message); } };

setTimeout(() => {
  const R = DATA.review;
  check('overview drew', () => {
    assert.ok(d.querySelectorAll('#kpis b').length >= 3, 'headline numbers');
    assert.ok(d.querySelectorAll('.vxa').length > 20, 'charts tagged for animation');
    assert.ok(d.querySelectorAll('svg').length > 30, 'svg charts');
  });
  check('lifetime review', () => {
    w.VRReview.open(R, {years: R.years, eras: R.eras, months: R.months});
    const s = walk(); assert.ok(s.length >= 15, `only ${s.length} slides`);
  });
  check('year reviews', () => (R.years || []).forEach((Y) => {
    w.VRReview.openYear(Y, {years: R.years, eras: R.eras});
    const s = walk(); assert.ok(s.length >= 8, `${Y.year}: only ${s.length} slides`);
  }));
  check('year calendar', () => {
    const Y = R.years[R.years.length - 1], p = w.VRReview.openYear(Y, {years: R.years, eras: R.eras});
    for (let i = 0; i < p.count; i++) { p.show(i); if (d.querySelector('.vrr-slide:not(.vrr-out) .vrr-cal')) break; }
    assert.ok(d.querySelectorAll('.vrr-slide:not(.vrr-out) .vrr-cal rect').length > 200, 'calendar cells');
    p.close();
  });
  check('month review', () => {
    const M = R.months[R.months.length - 2];
    w.VRReview.openMonth(M, {months: R.months});
    const s = walk(); assert.ok(s.length >= 8, `only ${s.length} slides`);
  });
  check('era choice: skip and explore', () => {
    const p = w.VRReview.open(R, {});
    const toEras = () => { for (let i = 0; i < p.count; i++) { p.show(i); if (kick() === 'Your eras') return; } throw new Error('no eras slide'); };
    toEras();
    const btns = [...d.querySelectorAll('.vrr-slide:not(.vrr-out) .vrr-choice button')];
    assert.strictEqual(btns.length, 2, 'explore + skip buttons');
    btns[1].click(); assert.ok(!/^Era /.test(kick()) && kick() !== 'Your eras', 'skip leaves the eras');
    toEras(); d.querySelector('.vrr-slide:not(.vrr-out) .vrr-choice button').click();
    key('ArrowRight');
    const sl = d.querySelector('.vrr-slide:not(.vrr-out)');
    assert.ok(sl.querySelectorAll('.vrr-changes li.why').length >= 1, 'era slide lists why it started');
    assert.ok(sl.querySelector('.vrr-skip'), 'per-era skip button');
    p.close();
  });
  check('sections fold and reopen', () => {
    const heads = d.querySelectorAll('.vx-coll');
    assert.ok(heads.length > 10, 'collapsible headings');
    const card = [...d.querySelectorAll('.card > h2.vx-coll')][0];
    card.click(); assert.ok(card.parentElement.querySelectorAll('.vx-shut').length > 0, 'fold hides content');
    card.click(); assert.strictEqual(card.parentElement.querySelectorAll('.vx-shut').length, 0, 'reopen shows it again');
  });
  setTimeout(() => {
    check('no script errors', () => assert.deepStrictEqual(errs, []));
    console.log(failed ? `${failed} failed` : 'all passed');
    process.exit(failed ? 1 : 0);
  }, 1500);
}, 2500);
