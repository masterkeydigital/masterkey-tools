#!/usr/bin/env node
/* English page tests: node test/run.js
   Runs the calculation unit tests (no DOM), then the Airbnb panel against the
   DOM shim in test/dom-stub.js so the wiring and the rendered figures are
   checked as well as the maths. Exit code 0 means everything passed. */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const APP = fs.readFileSync(path.join(ROOT, 'assets/app.js'), 'utf8');
const STUB = fs.readFileSync(path.join(__dirname, 'dom-stub.js'), 'utf8');

const { Calc } = require(path.join(ROOT, 'assets/app.js'));

let passed = 0;
const failures = [];

function test(label, fn) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    failures.push({ label, message: error.message });
  }
}

function near(actual, expected, label, tolerance) {
  const slack = tolerance === undefined ? 1e-6 * Math.max(1, Math.abs(expected)) : tolerance;
  assert.ok(Math.abs(actual - expected) <= slack, `${label}: got ${actual}, expected ${expected}`);
}

/* ---------- sample inputs, the same numbers the page ships with ---------- */

const SAMPLE = {
  adr: 180,
  occupancyPct: 65,
  nightsOpen: 30,
  stayNights: 3,
  cleaningFee: 60,
  cleaningCost: 45,
  platformFeePct: 3,
  rent: 1650,
  utilities: 210,
  other: 140
};

function plan(overrides) {
  return Calc.airbnbPlan(Object.assign({}, SAMPLE, overrides || {}));
}

/* ---------- unit: airbnb & short-term rental ---------- */

test('airbnb: sample month books 19.5 nights and 6.5 turnovers', () => {
  const p = plan();
  near(p.bookedNights, 19.5, 'booked nights');
  near(p.stays, 6.5, 'stays');
});

test('airbnb: gross revenue counts room and cleaning', () => {
  const p = plan();
  near(p.roomRevenue, 3510, 'room revenue');
  near(p.cleaningRevenue, 390, 'cleaning revenue');
  near(p.gross, 3900, 'gross');
});

test('airbnb: net profit subtracts platform, cleaning and fixed costs', () => {
  const p = plan();
  near(p.platformFee, 117, 'platform fee');
  near(p.cleaningExpense, 292.5, 'cleaning expense');
  near(p.fixedCosts, 2000, 'fixed costs');
  near(p.netProfit, 3900 - 117 - 292.5 - 2000, 'net profit');
  near(p.netProfit, 1490.5, 'net profit value');
  near(p.annualNet, 17886, 'annual net');
});

test('airbnb: margin and profit per booked night', () => {
  const p = plan();
  near(p.netMargin, 1490.5 / 3900, 'net margin');
  near(p.profitPerNight, 1490.5 / 19.5, 'profit per night');
  const shares = p.shares;
  near(shares.fee + shares.cleaning + shares.fixed + shares.profit, 1, 'shares add to 100%');
});

test('airbnb: break-even occupancy is 37.24% at the sample numbers', () => {
  const p = plan();
  assert.equal(p.breakEvenValid, true);
  near(p.breakEvenOccupancy, 2000 / (30 * 179), 'break-even occupancy');
  near(p.breakEvenOccupancy, 0.372439, 'break-even value', 1e-6);
  near(p.breakEvenNights, (2000 / (30 * 179)) * 30, 'break-even nights');
});

test('airbnb: profit is zero at exactly the break-even occupancy', () => {
  const p = plan();
  const atBreakEven = plan({ occupancyPct: p.breakEvenOccupancy * 100 });
  near(atBreakEven.netProfit, 0, 'net at break-even', 1e-6);
});

test('airbnb: no nights booked leaves the fixed costs as a loss', () => {
  const p = plan({ occupancyPct: 0 });
  assert.equal(p.valid, true);
  near(p.bookedNights, 0, 'no nights');
  near(p.gross, 0, 'no revenue');
  near(p.netProfit, -2000, 'loss equals fixed costs');
  assert.equal(p.netMargin, 0);
  assert.equal(p.profitPerNight, 0);
  near(p.annualNet, -24000, 'annual loss');
  assert.equal(p.breakEvenValid, true, 'break-even is still a fixed-cost question');
});

test('airbnb: a full month books 30 nights and 10 turnovers', () => {
  const p = plan({ occupancyPct: 100 });
  near(p.bookedNights, 30, 'nights');
  near(p.stays, 10, 'stays');
  near(p.gross, 6000, 'gross');
  near(p.netProfit, 6000 - 180 - 450 - 2000, 'net profit');
});

test('airbnb: a 15.5% split fee raises the break-even occupancy', () => {
  const p = plan({ platformFeePct: 15.5 });
  near(p.contributionPerNight, 180 * 0.845 + (60 * 0.845 - 45) / 3, 'contribution');
  near(p.breakEvenOccupancy, 2000 / (30 * 154), 'break-even');
  assert.ok(p.netProfit < plan().netProfit, 'the higher fee leaves less');
});

test('airbnb: a cleaning fee below cost still leaves a positive night', () => {
  const p = plan({ cleaningFee: 0, cleaningCost: 60 });
  near(p.contributionPerNight, 180 * 0.97 - 60 / 3, 'contribution');
  assert.equal(p.breakEvenValid, true);
  near(p.gross, 3510, 'gross without cleaning revenue');
  near(p.netProfit, 3510 - 105.3 - 390 - 2000, 'net profit');
});

test('airbnb: a night worth less than its cleaning has no break-even', () => {
  const p = plan({ adr: 10, cleaningFee: 0, cleaningCost: 200, stayNights: 1 });
  assert.equal(p.contributionPerNight < 0, true);
  assert.equal(p.breakEvenValid, false);
  assert.equal(p.breakEvenReason, 'contribution');
  assert.ok(p.netProfit < 0, 'a losing month');
});

test('airbnb: a 100% platform fee has no break-even either', () => {
  const p = plan({ platformFeePct: 100 });
  assert.equal(p.breakEvenValid, false);
  assert.equal(p.breakEvenReason, 'contribution');
  near(p.platformFee, 3900, 'the platform takes it all');
});

test('airbnb: break-even above 100% is reported as a ratio over one', () => {
  const p = plan({ rent: 9000, utilities: 0, other: 0 });
  assert.equal(p.breakEvenValid, true);
  assert.ok(p.breakEvenOccupancy > 1, 'more than every open night');
});

test('airbnb: short stays mean more turnovers and more cleaning cost', () => {
  const oneNight = plan({ stayNights: 1 });
  const week = plan({ stayNights: 7 });
  near(oneNight.stays, 19.5, 'one-night stays');
  near(week.stays, 19.5 / 7, 'week stays');
  near(oneNight.cleaningExpense, 19.5 * 45, 'cleaning at one night a stay');
  near(week.cleaningExpense, (19.5 / 7) * 45, 'cleaning at a week a stay');
  assert.ok(oneNight.cleaningExpense > week.cleaningExpense, 'more turnovers, more cleaning');
});

test('airbnb: with no cleaning margin, the stay length only moves the cleaning cost', () => {
  const shared = { cleaningFee: 0, cleaningCost: 0 };
  const oneNight = plan(Object.assign({ stayNights: 1 }, shared));
  const week = plan(Object.assign({ stayNights: 7 }, shared));
  near(oneNight.netProfit, week.netProfit, 'same profit either way', 1e-6);
});

test('airbnb: inputs are clamped to sensible ranges', () => {
  const p = plan({ occupancyPct: 150, adr: -20, platformFeePct: -5 });
  near(p.occupancyRate, 1, 'occupancy clamped');
  near(p.adr, 0, 'rate clamped');
  near(p.feeRate, 0, 'fee clamped');
});

test('airbnb: zero nights open or zero stay length is refused', () => {
  const noNights = plan({ nightsOpen: 0 });
  assert.equal(noNights.valid, false);
  assert.equal(noNights.reason, 'nights');
  const noStay = plan({ stayNights: 0 });
  assert.equal(noStay.valid, false);
  assert.equal(noStay.reason, 'stay');
});

/* ---------- unit: the existing calculators still work ---------- */

test('regression: subscription totals', () => {
  const totals = Calc.subscriptionTotals([{ price: 10, cycle: 'monthly' }, { price: 100, cycle: 'annual' }], 0, 5);
  near(totals.annual, 220, 'annual');
  near(totals.fiveInvested, 1100, 'five year at 0%');
});

test('regression: freelance rate', () => {
  const p = Calc.freelancePlan({ net: 80000, hours: 25, weeks: 48, exp: 12, tax: 25 });
  near(p.revenue, 80000 / (0.88 * 0.75), 'revenue');
});

test('regression: emergency fund', () => {
  const p = Calc.emergencyPlan({ expenses: 3200, cover: 6, saved: 4000, monthly: 600, debtBalance: 5000, debtApr: 22 });
  assert.equal(p.target, 19200);
  assert.equal(p.monthsToGoal, 26);
});

test('regression: seller margin', () => {
  const p = Calc.sellerPlan({ platform: 'etsy', mode: 'price', price: 19.99, cost: 6, adPct: 8, discountPct: 10, targetMarginPct: 50 });
  near(p.netProfit, 8.39, 'net profit per sale', 0.01);
});

/* ---------- DOM: the Airbnb panel renders ---------- */

function htmlIds() {
  return Array.from(new Set((HTML.match(/\sid="([^"]+)"/g) || []).map((m) => m.slice(5, -1))));
}

function seedFromHtml() {
  const values = {};
  const attrs = {};
  const tagRe = /<(input|select|button|span)\b([^>]*)>/g;
  let match;
  while ((match = tagRe.exec(HTML)) !== null) {
    const tag = match[1];
    const body = match[2];
    const id = /\sid="([^"]+)"/.exec(body);
    if (!id) continue;
    const value = /\svalue="([^"]*)"/.exec(body);
    if (tag !== 'button' && value) values[id[1]] = value[1];
    let attr;
    const attrRe = /\s(data-[a-z-]+)="([^"]*)"/g;
    while ((attr = attrRe.exec(body)) !== null) {
      attrs[id[1]] = attrs[id[1]] || {};
      attrs[id[1]][attr[1]] = attr[2];
    }
  }
  return { values, attrs };
}

function buildDom(initialUrl, options) {
  const settings = options || {};
  const context = { console, setTimeout, clearTimeout };
  vm.createContext(context);
  vm.runInContext(STUB, context);
  vm.runInContext('globalThis.__installDom(' + JSON.stringify(htmlIds()) + ');', context);
  if (initialUrl) vm.runInContext('globalThis.__setLocation(' + JSON.stringify(initialUrl) + ');', context);
  const seed = seedFromHtml();
  (settings.expireBadges || []).forEach((id) => {
    seed.attrs[id] = seed.attrs[id] || {};
    seed.attrs[id]['data-expires'] = '2026-12-01T00:00:00+09:00';
  });
  vm.runInContext(
    '(function (seed) {' +
    '  var doc = globalThis.document;' +
    '  Object.keys(seed.values).forEach(function (id) { var n = doc.getElementById(id); if (n) n.value = seed.values[id]; });' +
    '  Object.keys(seed.attrs).forEach(function (id) { var n = doc.getElementById(id); if (!n) return;' +
    '    Object.keys(seed.attrs[id]).forEach(function (k) { n.setAttribute(k, seed.attrs[id][k]); }); });' +
    '})(' + JSON.stringify(seed) + ');',
    context
  );
  vm.runInContext(APP, context);
  return context;
}

function text(context, id) {
  const node = context.document.getElementById(id);
  return node ? node.textContent : null;
}

const dom = buildDom();
const byId = (id) => dom.document.getElementById(id);

test('dom: the six tabs include the rental calculator', () => {
  const ids = htmlIds();
  ['tab-airbnb', 'panel-airbnb'].forEach((id) => assert.ok(ids.includes(id), 'missing ' + id));
});

test('dom: the sample month renders the profit figures', () => {
  assert.equal(text(dom, 'air-headline'), '$1,491');
  assert.equal(text(dom, 'air-headline-line'), '19.5 nights booked · $3,900 gross · 38.2% margin');
  assert.equal(text(dom, 'air-gross'), '$3,900');
  assert.equal(text(dom, 'air-fee-value'), '$117');
  assert.equal(text(dom, 'air-cleaning'), '$293');
  assert.equal(text(dom, 'air-fixed'), '$2,000');
  assert.equal(text(dom, 'air-per-night'), '$76');
  assert.equal(text(dom, 'air-break-even'), '37.2%');
  assert.equal(text(dom, 'air-annual'), '$17,886');
});

test('dom: the split bar and the per-hundred line are filled in', () => {
  assert.equal(text(dom, 'legend-air-fee'), '3%');
  assert.equal(text(dom, 'legend-air-profit'), '38.2%');
  assert.equal(text(dom, 'air-per100'), 'Every $100 booked: $3.00 platform, $7.50 cleaning, $51.28 fixed costs, $38.22 yours.');
  assert.equal(byId('seg-air-fee').style.width, '3.0%');
  assert.equal(byId('seg-air-profit').style.width, '38.2%');
});

test('dom: an empty month shows the fixed costs as a loss', () => {
  byId('air-occupancy').value = '0';
  byId('air-occupancy').dispatch('input');
  assert.equal(text(dom, 'air-headline'), '-$2,000');
  assert.equal(text(dom, 'air-headline-line'), 'No nights booked · $2,000 of fixed costs with nothing coming in');
  assert.equal(text(dom, 'air-per-night'), '—');
  assert.equal(text(dom, 'air-annual'), '-$24,000');
  byId('air-reset').dispatch('click');
  assert.equal(text(dom, 'air-headline'), '$1,491');
});

test('dom: break-even above 100% is written in words', () => {
  byId('air-rent').value = '9000';
  byId('air-rent').dispatch('input');
  assert.equal(text(dom, 'air-break-even'), 'Over 100%');
  byId('air-reset').dispatch('click');
});

test('dom: an invalid month warns instead of showing figures', () => {
  byId('air-nights').value = '0';
  byId('air-nights').dispatch('input');
  assert.equal(text(dom, 'air-headline'), '$0');
  assert.equal(byId('air-warning').hidden, false);
  assert.equal(text(dom, 'air-live'), 'Check the rental inputs.');
  byId('air-reset').dispatch('click');
  assert.equal(byId('air-warning').hidden, true);
  assert.equal(text(dom, 'air-headline'), '$1,491');
});

test('dom: the reset button restores every default', () => {
  byId('air-adr').value = '1';
  byId('air-fee').value = '50';
  byId('air-other').value = '999';
  byId('air-reset').dispatch('click');
  assert.equal(byId('air-adr').value, '180');
  assert.equal(byId('air-fee').value, '3');
  assert.equal(byId('air-other').value, '140');
  assert.equal(text(dom, 'air-headline'), '$1,491');
});

test('dom: ?tool=airbnb-profit opens the rental panel', () => {
  const linked = buildDom('?tool=airbnb-profit');
  assert.equal(linked.document.getElementById('panel-airbnb').hidden, false);
  assert.equal(linked.document.getElementById('panel-subs').hidden, true);
  assert.equal(linked.document.getElementById('tab-airbnb').getAttribute('aria-selected'), 'true');
});

test('dom: the rental tab is reachable by hash', () => {
  const linked = buildDom('#airbnb-profit');
  assert.equal(linked.document.getElementById('panel-airbnb').hidden, false);
  assert.equal(linked.document.getElementById('panel-svg').hidden, true);
});

test('dom: the launch offer hides once its code has expired', () => {
  const expired = buildDom(null, { expireBadges: ['airbnb-badge', 'rec-airbnb-badge', 'recard-airbnb-badge'] });
  ['airbnb-badge', 'rec-airbnb-badge', 'recard-airbnb-badge'].forEach((id) => {
    assert.equal(expired.document.getElementById(id).hidden, true, id + ' still shown');
  });
  assert.equal(expired.document.getElementById('airbnb-base').hidden, false, 'plain price stays');
  assert.equal(expired.document.getElementById('airbnb-promo').hidden, true, 'discount line hidden');
  const live = buildDom();
  assert.equal(live.document.getElementById('airbnb-badge').hidden, false, 'the code runs until 24 December');
  assert.equal(live.document.getElementById('airbnb-base').hidden, true, 'plain price hidden while the code runs');
});

/* ---------- page wiring: offers, lead magnets, bundle ---------- */

test('page: every lead magnet points straight at the free cheat sheet', () => {
  const anchors = HTML.match(/<a[^>]*data-lead-url="en"[^>]*>/g) || [];
  assert.equal(anchors.length, 7, 'one banner per calculator plus the footer');
  anchors.forEach((anchor) => {
    assert.ok(anchor.indexOf('https://hennak6.gumroad.com/l/free-freelancer-seller-profit-cheat-sheet') !== -1, anchor.slice(0, 140));
  });
  assert.ok(APP.indexOf("LEAD_MAGNET_URL = 'https://hennak6.gumroad.com/l/free-freelancer-seller-profit-cheat-sheet'") !== -1, 'app.js constant');
});

test('page: the four-ledger bundle is linked on Gumroad and Payhip', () => {
  assert.ok(HTML.indexOf('https://hennak6.gumroad.com/l/2027-masterkey-business-bundle') !== -1, 'Gumroad bundle');
  assert.ok(HTML.indexOf('https://payhip.com/b/GXZtz') !== -1, 'Payhip bundle');
});

/* ---------- page: Ko-fi Shop alternative checkout links ---------- */

const KOFI = {
  shop: 'https://ko-fi.com/masterkeydigital/shop',
  k0: 'https://ko-fi.com/s/528a2be54e',
  k1: 'https://ko-fi.com/s/07695e860c',
  p1: 'https://ko-fi.com/s/2ceeabe06d',
  p2: 'https://ko-fi.com/s/ec223d41e8',
  p3: 'https://ko-fi.com/s/d3830fcec7',
  p4: 'https://ko-fi.com/s/a383894771',
  p5: 'https://ko-fi.com/s/3c629f5e43',
  p6: 'https://ko-fi.com/s/b771461e87',
  p7: 'https://ko-fi.com/s/f501ce0b88'
};

function koFiAnchors() {
  return HTML.match(/<a[^>]*href="https:\/\/ko-fi\.com\/[^"]*"[^>]*>/g) || [];
}

test('page: every live Ko-fi Shop product and the shop home are linked', () => {
  Object.keys(KOFI).forEach((key) => {
    assert.ok(HTML.indexOf('href="' + KOFI[key] + '"') !== -1, 'missing ' + key + ' ' + KOFI[key]);
  });
});

test('page: Ko-fi links open in a new tab safely', () => {
  const anchors = koFiAnchors();
  assert.ok(anchors.length >= 30, 'expected Ko-fi links across result cards, CTAs and footer, got ' + anchors.length);
  anchors.forEach((a) => {
    assert.ok(/target="_blank"/.test(a), a);
    assert.ok(/rel="noopener"/.test(a), a);
  });
});

test('page: the Gumroad-only 2027LAUNCH code is never attached to Ko-fi links', () => {
  const lines = HTML.split('\n').filter((line) => line.indexOf('ko-fi.com') !== -1);
  assert.ok(lines.length > 0);
  lines.forEach((line) => {
    assert.ok(line.indexOf('2027LAUNCH') === -1, 'code on Ko-fi line: ' + line.trim());
    assert.ok(line.indexOf('promo') === -1, 'promo id on Ko-fi line: ' + line.trim());
  });
  const codeAnchors = HTML.match(/<a[^>]*>[^<]*2027LAUNCH[^<]*<\/a>/g) || [];
  assert.equal(codeAnchors.length, 0, 'the code belongs in Gumroad badges only');
});

test('page: every result card and CTA keeps Gumroad and adds a Ko-fi option', () => {
  const resultCards = HTML.split('<div class="result-rec">').slice(1);
  assert.equal(resultCards.length, 6, 'six calculator result cards');
  resultCards.forEach((block, i) => {
    const card = block.slice(0, block.indexOf('</div>'));
    assert.ok(card.indexOf('hennak6.gumroad.com/l/') !== -1, 'result card ' + (i + 1) + ' lost Gumroad');
    assert.ok(card.indexOf('ko-fi.com') !== -1, 'result card ' + (i + 1) + ' has no Ko-fi link');
  });
  const ctaBlocks = HTML.split('<div class="cta-actions">').slice(1);
  assert.equal(ctaBlocks.length, 6, 'six calculator CTAs');
  ctaBlocks.forEach((block, i) => {
    const cta = block.slice(0, block.indexOf('</div>'));
    assert.ok(cta.indexOf('hennak6.gumroad.com/l/') !== -1, 'CTA ' + (i + 1) + ' lost Gumroad');
    assert.ok(cta.indexOf('ko-fi.com') !== -1, 'CTA ' + (i + 1) + ' has no Ko-fi link');
  });
});

test('page: all nine recommended cards carry a Ko-fi link and keep Gumroad and Payhip', () => {
  const cards = HTML.split('<article class="rec-card').slice(1);
  assert.equal(cards.length, 9, 'nine recommended cards');
  cards.forEach((block, i) => {
    const card = block.slice(0, block.indexOf('</article>'));
    assert.ok(card.indexOf('ko-fi.com') !== -1, 'recommended card ' + (i + 1) + ' has no Ko-fi link');
    assert.ok(card.indexOf('hennak6.gumroad.com') !== -1, 'recommended card ' + (i + 1) + ' lost Gumroad');
  });
  const bundleCard = cards[7];
  assert.ok(bundleCard.indexOf(KOFI.k1) !== -1, 'bundle card links the Ko-fi bundle');
  const samplerCard = cards[8];
  [KOFI.p7, KOFI.p1, KOFI.p6].forEach((url) => assert.ok(samplerCard.indexOf(url) !== -1, 'sampler card missing ' + url));
});

test('page: all seven lead magnets also offer the free cheat sheet on Ko-fi', () => {
  const leadBlocks = HTML.split('<p class="lead-kofi">').slice(1);
  assert.equal(leadBlocks.length, 7, 'one Ko-fi cheat sheet line under each of the six asides and the footer');
  leadBlocks.forEach((block) => {
    const line = block.slice(0, block.indexOf('</p>'));
    assert.ok(line.indexOf('href="' + KOFI.k0 + '"') !== -1, 'lead magnet Ko-fi line must point at K0');
    assert.ok(line.indexOf('target="_blank"') !== -1 && line.indexOf('rel="noopener"') !== -1, 'safe new tab');
  });
  const banners = HTML.match(/<a[^>]*data-lead-url="en"[^>]*>/g) || [];
  assert.equal(banners.length, 7, 'Gumroad lead magnet banners unchanged');
});

test('page: the footer names Ko-fi as a shop and checkout', () => {
  assert.ok(HTML.indexOf('All products on Ko-fi Shop') !== -1, 'footer Ko-fi Shop link');
  assert.ok(HTML.indexOf('sold through Gumroad, Payhip and Ko-fi') !== -1, 'footer note');
  assert.ok(HTML.indexOf('Gumroad, Payhip and Ko-fi handle checkout') !== -1, 'legal note');
});

/* ---------- summary ---------- */

for (const failure of failures) {
  console.log('  FAIL ' + failure.label + ': ' + failure.message);
}
console.log('영문 계산기 테스트: ' + passed + '/' + (passed + failures.length) + ' 통과');
process.exit(failures.length === 0 ? 0 : 1);
