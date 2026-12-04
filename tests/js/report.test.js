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
  check('shared slides match across reviews', () => {
    const find = (p, sel) => { for (let i = 0; i < p.count; i++) { p.show(i); const x = d.querySelector('.vrr-slide:not(.vrr-out) ' + sel); if (x) return x; } return null; };
    let p = w.VRReview.open(R, {years: R.years, eras: R.eras, months: R.months});
    assert.ok(find(p, '.vrr-cals .vrr-cal'), 'lifetime days slide uses the year calendar');
    assert.ok(find(p, '.vrr-mbars'), 'lifetime month by month uses crowned bars');
    p.close();
    p = w.VRReview.openMonth(R.months[R.months.length - 2], {months: R.months});
    const cal = find(p, '.vrr-cal.mo');
    assert.ok(cal && cal.querySelectorAll('rect').length >= 28, 'month calendar');
    assert.ok(cal.querySelector('rect.hot'), 'month biggest day glows');
    assert.ok(find(p, '.vrr-av.xl'), 'month number-one spotlight');
    p.close();
    p = w.VRReview.openYear(R.years[R.years.length - 1], {years: R.years, eras: R.eras});
    assert.ok(find(p, '.vrr-av.xl'), 'year number-one spotlight');
    p.close();
  });
  check('eras strip: pick an era, reasons on demand', () => {
    const box = d.getElementById('erasBox'), tabs = box.querySelectorAll('[role=tab]');
    assert.strictEqual(tabs.length, R.eras.length, 'one block per era');
    assert.strictEqual(tabs[tabs.length - 1].getAttribute('aria-selected'), 'true', 'latest era selected');
    tabs[1].click();
    assert.ok(box.querySelector('[role=tabpanel]').textContent.includes(R.eras[1].title), 'panel follows the pick');
    const det = box.querySelector('details'); assert.ok(det && !det.open, 'reasons hidden until opened');
    const card = d.getElementById('erasCard'), story = d.getElementById('yearBand');
    assert.ok(story.compareDocumentPosition(card) & w.Node.DOCUMENT_POSITION_FOLLOWING, 'eras sit in Your story, not at the top');
  });
  check('friend circles: cards, hover lights up who they know', () => {
    const box = d.getElementById('network'), faces = box.querySelectorAll('.fc-face');
    assert.strictEqual(faces.length, DATA.social.network.nodes.length, 'a face per friend');
    assert.ok(box.querySelectorAll('.fc-tile').length >= 2, 'circle cards');
    const n = DATA.social.network.nodes.find((x) => DATA.social.network.links.some((l) => l.source === x.id || l.target === x.id));
    const f = [...faces].find((x) => x.title.startsWith(n.name + ':'));
    f.dispatchEvent(new w.Event('pointerenter'));
    assert.ok(box.classList.contains('lit') && box.querySelectorAll('.fc-face.hl').length >= 1, 'mutual friends lit');
    f.dispatchEvent(new w.Event('pointerleave'));
    assert.ok(!box.classList.contains('lit'), 'resets');
  });
  check('lifetime: every friend slide', () => {
    const friends = Array.from({length: 2000}, (_, i) => ({n: 'Friend' + i, t: i % 3 ? 'Trusted User' : 'Visitor'}));
    const p = w.VRReview.open(R, {years: R.years, eras: R.eras, months: R.months, friends});
    let found = false;
    for (let i = 0; i < p.count && !found; i++) { p.show(i); found = kick() === 'Everyone'; }
    assert.ok(found, 'Everyone slide present');
    const sl = d.querySelector('.vrr-slide:not(.vrr-out)');
    assert.ok(/2,000/.test(sl.textContent) || sl.querySelector('.vrr-h'), 'headline');
    assert.ok(/1,333 Trusted User/.test(sl.querySelector('.vrr-ranks').textContent), 'trust rank legend counts');
    p.close();
  });
  check('save slides: button only with the app, picker lists slides', () => {
    const M = R.months[R.months.length - 2], fin = () => [...d.querySelectorAll('.vrr-slide:not(.vrr-out) .vrr-btn')].find((b) => /Save slides/.test(b.textContent));
    let p = w.VRReview.openMonth(M, {months: R.months}); p.show(p.count - 1);
    assert.ok(!fin(), 'no save button without the desktop app');
    p.close();
    const shots = {begin: async () => 'x', take: async () => true, done: async () => 'x'};
    p = w.VRReview.openMonth(M, {months: R.months, shots}); p.show(p.count - 1);
    fin().click();
    const pk = d.querySelector('.vrr-pick');
    assert.ok(pk, 'picker opens');
    assert.strictEqual(pk.querySelectorAll('input[type=checkbox]').length, p.count - 1, 'every slide but the finale is listed');
    [...pk.querySelectorAll('.vrr-btn')].find((b) => b.textContent === 'None').click();
    assert.ok([...pk.querySelectorAll('.vrr-btn')].find((b) => /Pick some/.test(b.textContent)).disabled, 'save disabled with nothing ticked');
    key('Escape'); assert.ok(!d.querySelector('.vrr-pick'), 'Escape closes the picker');
    p.close();
  });
  check('save picker shows what each slide really says', () => {
    const shots = {begin: async () => 'x', take: async () => true, done: async () => 'x'};
    const friends = Array.from({length: 300}, (_, i) => ({n: 'F' + i, t: 'User'}));
    const entries = (p) => { p.show(p.count - 1); [...d.querySelectorAll('.vrr-slide:not(.vrr-out) .vrr-btn')].find((b) => /Save slides/.test(b.textContent)).click();
      const r = [...d.querySelectorAll('.vrr-pick label')].map((l) => [l.querySelector('b').textContent, l.querySelector('span').textContent]); key('Escape'); p.close(); return r; };
    const life = entries(w.VRReview.open(R, {years: R.years, eras: R.eras, months: R.months, friends, shots}));
    const find = (rows, re) => (rows.find(([b]) => re.test(b)) || [])[1] || '';
    assert.ok(/All 300 of your friends/.test(find(life, /Everyone$/)), 'counters at their final number: ' + find(life, /Everyone$/));
    assert.ok(/^\S+ h$/.test(find(life, /You have spent$/)) && !/^0 h$/.test(find(life, /You have spent$/)), 'hours counted: ' + find(life, /You have spent$/));
    assert.ok(/different people/.test(find(life, /\. People$/)), 'lone number explained: ' + find(life, /\. People$/));
    assert.ok(!life.some(([, s]) => /era(Peak|Quietest)/.test(s)), 'era badges set apart');
    const Y = R.years[R.years.length - 1], yr = entries(w.VRReview.openYear(Y, {years: R.years, eras: R.eras, shots}));
    assert.strictEqual(find(yr, /Year review$/), String(Y.year), 'title slide is just the year');
    if ((Y.added || []).length) assert.strictEqual(find(yr, /Friends list$/), '+' + Y.added.length + ' new friends', 'new friends counted');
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
  // every chart either follows the dates or says it's all time
  const cards = () => [...d.querySelectorAll('.card')].filter((c) => c.querySelector(':scope > h2, :scope > div > h2') && !c.closest('[hidden]'));
  const title = (c) => (c.querySelector('h2').firstChild || {}).textContent || '';
  const snap = () => (((d.getElementById('extrasBox') || {})._vxRedraw || (() => {}))(), new Map(cards().map((c) => [title(c), c.innerHTML.replace(/<span class="alltime"[^>]*>.*?<\/span>/g, '')])));
  const seg = (p) => d.querySelector(`.seg button[data-p="${p}"]`);
  for (const p of ['90', '30']) {
    check(`last ${p} days changes every chart, or tags it All time`, () => {
      seg('all').click(); const before = snap();
      seg(p).click(); const after = snap();
      assert.strictEqual(seg(p).getAttribute('aria-pressed'), 'true');
      assert.ok(!d.getElementById('rangeNote').hidden && /Showing/.test(d.getElementById('rangeNote').textContent), 'range line shows the dates');
      const stuck = [];
      for (const c of cards()) {
        const t = title(c);
        if (!before.has(t) || before.get(t) !== after.get(t)) continue;
        if (c.querySelector('h2 .alltime')) continue;
        stuck.push(t);
      }
      assert.deepStrictEqual(stuck, [], 'charts that ignored the dates');
      seg('all').click();
      assert.ok(d.getElementById('rangeNote').hidden && !d.querySelector('.alltime'), 'all time clears the range line and tags');
    });
  }
  check('the calendar button picks a custom range', () => {
    const rb = d.getElementById('rangeBtn'); rb.click();
    const box = d.querySelector('.rp'); assert.ok(box, 'picker opens');
    const days = [...box.querySelectorAll('.rp-day:not(:disabled)')];
    assert.ok(days.length >= 2, 'days to pick');
    days[0].click(); [...d.querySelectorAll('.rp .rp-day:not(:disabled)')][Math.min(9, days.length - 1)].click();
    assert.ok(/days?$/.test(d.querySelector('.rp-foot span').textContent), 'shows how many days');
    d.querySelector('.rp .go').click();
    assert.ok(!d.querySelector('.rp'), 'picker closes');
    assert.strictEqual(rb.getAttribute('aria-pressed'), 'true');
    const note = d.getElementById('rangeNote').textContent;
    assert.ok(/10 days/.test(note) || /\d+ days?/.test(note), 'range line: ' + note);
    assert.ok(d.querySelector('.alltime'), 'all-time cards are tagged');
    // quick picks and typed dates
    rb.click(); const q = [...d.querySelectorAll('.rp-quick button')].find((b) => b.textContent === 'This year'); assert.ok(q, 'quick pick'); q.click(); d.querySelector('.rp .go').click();
    assert.ok(/Showing/.test(d.getElementById('rangeNote').textContent));
    // one day, played or not: every chart copes with (almost) nothing to show
    for (const want of [true, false]) {
      rb.click();
      const day1 = [...d.querySelectorAll('.rp .rp-day:not(:disabled)')].find((b) => b.classList.contains('played') === want);
      if (!day1) { d.querySelector('.rp-foot button').click(); continue; }
      day1.click(); d.querySelector('.rp .go').click();
      assert.ok(/· 1 day ·/.test(d.getElementById('rangeNote').textContent), 'one day: ' + d.getElementById('rangeNote').textContent);
      ((d.getElementById('extrasBox') || {})._vxRedraw || (() => {}))();
    }
    rb.click(); d.dispatchEvent(new w.KeyboardEvent('keydown', {key: 'Escape', bubbles: true})); assert.ok(!d.querySelector('.rp'), 'Escape closes');
    d.querySelector('#rangeNote button').click(); assert.strictEqual(seg('all').getAttribute('aria-pressed'), 'true', 'show all time');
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
