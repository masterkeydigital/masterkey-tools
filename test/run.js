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

/* ---------- unit: estate & probate distribution ---------- */

const ESTATE = {
  assets: 480000,
  debtsAdmin: 60000,
  advances: 20000,
  beneficiaries: [
    { name: 'Daughter', sharePct: 40 },
    { name: 'Son', sharePct: 40 },
    { name: 'Grandchild', sharePct: 20 },
    { name: '', sharePct: 0 }
  ]
};

function estate(overrides) {
  const merged = Object.assign({}, ESTATE, overrides || {});
  return Calc.estatePlan(merged);
}

test('estate: the example estate leaves $400,000 and splits it 40/40/20', () => {
  const p = estate();
  assert.equal(p.netEstate, 420000);
  assert.equal(p.residue, 400000);
  assert.equal(p.distributable, 400000);
  assert.equal(p.shortfall, 0);
  assert.equal(p.sharesTotalPct, 100);
  assert.equal(p.balanced, true);
  assert.equal(p.inputWarning, '');
  assert.equal(p.unallocated, 0);
  assert.equal(p.beneficiaries[0].amount, 160000);
  assert.equal(p.beneficiaries[1].amount, 160000);
  assert.equal(p.beneficiaries[2].amount, 80000);
  assert.equal(p.beneficiaries[3].active, false);
  assert.equal(p.beneficiaries[3].label, 'Beneficiary 4');
  assert.equal(p.beneficiaries[3].amount, 0);
});

test('estate: prior advances come off the top before the split', () => {
  const p = estate({ advances: 60000 });
  assert.equal(p.residue, 360000);
  assert.equal(p.beneficiaries[0].amount, 144000);
  assert.equal(p.beneficiaries[2].amount, 72000);
});

test('estate: four beneficiaries can split the residue four ways', () => {
  const p = estate({
    beneficiaries: [
      { name: 'A', sharePct: 25 },
      { name: 'B', sharePct: 25 },
      { name: 'C', sharePct: 25 },
      { name: 'D', sharePct: 25 }
    ]
  });
  assert.equal(p.sharesTotalPct, 100);
  p.beneficiaries.forEach((b) => assert.equal(b.amount, 100000));
  assert.equal(p.beneficiaries[3].active, true);
});

test('estate: shares below 100% leave unallocated residue and warn', () => {
  const p = estate({
    beneficiaries: [
      { name: 'Daughter', sharePct: 40 },
      { name: 'Son', sharePct: 40 },
      { name: 'Grandchild', sharePct: 10 },
      { name: '', sharePct: 0 }
    ]
  });
  assert.equal(p.sharesTotalPct, 90);
  assert.equal(p.unallocated, 40000);
  assert.equal(p.inputWarning, 'under');
  assert.equal(p.balanced, false);
  assert.equal(p.beneficiaries[0].amount + p.beneficiaries[1].amount + p.beneficiaries[2].amount, 360000);
});

test('estate: shares above 100% promise more than the residue holds', () => {
  const p = estate({
    beneficiaries: [
      { name: 'Daughter', sharePct: 60 },
      { name: 'Son', sharePct: 40 },
      { name: 'Grandchild', sharePct: 20 },
      { name: '', sharePct: 0 }
    ]
  });
  assert.equal(p.sharesTotalPct, 120);
  assert.equal(p.unallocated, -80000);
  assert.equal(p.inputWarning, 'over');
  assert.equal(p.beneficiaries[0].amount, 240000);
});

test('estate: no share entered leaves the residue unsplit', () => {
  const p = estate({
    beneficiaries: [
      { name: '', sharePct: 0 },
      { name: '', sharePct: 0 },
      { name: '', sharePct: 0 },
      { name: '', sharePct: 0 }
    ]
  });
  assert.equal(p.inputWarning, 'noshares');
  assert.equal(p.sharesTotalPct, 0);
  p.beneficiaries.forEach((b) => {
    assert.equal(b.amount, 0);
    assert.equal(b.active, false);
  });
});

test('estate: debts and advances above the assets leave a negative residue', () => {
  const p = estate({ debtsAdmin: 500000 });
  assert.equal(p.netEstate, -20000);
  assert.equal(p.residue, -40000);
  assert.equal(p.distributable, 0);
  assert.equal(p.shortfall, 40000);
  assert.equal(p.inputWarning, 'shortfall');
  p.beneficiaries.forEach((b) => assert.equal(b.amount, 0));
});

test('estate: a beneficiary with a share but no name gets a numbered label', () => {
  const p = estate({
    beneficiaries: [
      { name: '  ', sharePct: 100 },
      { name: '', sharePct: 0 },
      { name: '', sharePct: 0 },
      { name: '', sharePct: 0 }
    ]
  });
  assert.equal(p.beneficiaries[0].label, 'Beneficiary 1');
  assert.equal(p.beneficiaries[0].active, true);
  assert.equal(p.beneficiaries[0].amount, 400000);
});

test('estate: inputs are clamped to sensible ranges', () => {
  const p = Calc.estatePlan({
    assets: -100,
    debtsAdmin: -50,
    advances: -10,
    beneficiaries: [{ name: 'A', sharePct: 150 }, { name: 'B', sharePct: -20 }]
  });
  assert.equal(p.assets, 0);
  assert.equal(p.debtsAdmin, 0);
  assert.equal(p.advances, 0);
  assert.equal(p.beneficiaries[0].sharePct, 100);
  assert.equal(p.beneficiaries[1].sharePct, 0);
  assert.equal(p.sharesTotalPct, 100);
  assert.equal(p.balanced, true);
  assert.equal(p.inputWarning, '');
});

test('estate: missing input returns a zeroed but valid plan', () => {
  const p = Calc.estatePlan();
  assert.equal(p.valid, true);
  assert.equal(p.assets, 0);
  assert.equal(p.residue, 0);
  assert.equal(p.beneficiaries.length, 4);
  assert.equal(p.inputWarning, 'noshares');
});

/* ---------- unit: contractor bid & job margin ---------- */

const CONTRACTOR = {
  hours: 40,
  laborRate: 32,
  materials: 900,
  subcontractor: 500,
  other: 150,
  overheadPct: 12,
  contingencyPct: 5,
  targetMarginPct: 25,
  bid: 4500
};

function contractor(overrides) {
  return Calc.contractorPlan(Object.assign({}, CONTRACTOR, overrides || {}));
}

test('contractor: the sample job costs $3,328 and recommends a $4,440 bid', () => {
  const p = contractor();
  near(p.laborCost, 1280, 'labor cost');
  near(p.baseCost, 2830, 'base cost');
  near(p.contingency, 141.5, 'contingency');
  near(p.directCost, 2971.5, 'direct cost');
  near(p.overhead, 356.58, 'overhead');
  near(p.totalCost, 3328.08, 'total cost');
  assert.equal(p.recommendedBid, 4440);
  assert.equal(p.verdict, 'ontarget');
  near(p.profit, 1171.92, 'profit');
  near(p.margin, 1171.92 / 4500, 'margin');
  assert.equal(p.warnings.length, 0);
});

test('contractor: a $4,500 bid at 26.0% is On target against a 25% target', () => {
  const p = contractor();
  near(p.margin, 0.260426667, 'margin value', 1e-6);
  assert.equal(p.verdict, 'ontarget');
  assert.equal(p.strongAt, 0.33);
});

test('contractor: a bid 8 points above target or more is Strong', () => {
  const p = contractor({ bid: 6000 });
  assert.ok(p.margin >= 0.33, 'margin ' + p.margin);
  assert.equal(p.verdict, 'strong');
  const edge = contractor({ bid: 3328.08 / (1 - 0.33) });
  near(edge.margin, 0.33, 'edge margin');
  assert.equal(edge.verdict, 'strong');
});

test('contractor: a profitable bid under target is Below target and warns', () => {
  const p = contractor({ bid: 4000 });
  assert.ok(p.profit > 0, 'still profitable');
  assert.ok(p.margin < 0.25, 'under target');
  assert.equal(p.verdict, 'below');
  assert.deepEqual(p.warnings, ['belowtarget']);
});

test('contractor: a bid under total cost is a Loss', () => {
  const p = contractor({ bid: 3000 });
  near(p.profit, -328.08, 'loss');
  assert.equal(p.verdict, 'loss');
  assert.deepEqual(p.warnings, ['bidloss']);
});

test('contractor: no bid asks for a bid instead of showing a verdict', () => {
  const p = contractor({ bid: 0 });
  assert.equal(p.verdict, 'nobid');
  assert.equal(p.margin, 0);
  assert.deepEqual(p.warnings, ['nobid']);
});

test('contractor: contingency is charged before overhead', () => {
  const p = contractor({ hours: 10, laborRate: 20, materials: 100, subcontractor: 0, other: 0, contingencyPct: 10, overheadPct: 20 });
  near(p.baseCost, 300, 'base');
  near(p.contingency, 30, 'contingency');
  near(p.directCost, 330, 'direct');
  near(p.overhead, 66, 'overhead on direct cost');
  near(p.totalCost, 396, 'total');
});

test('contractor: the recommended bid rounds up to the next $5 and clears the target', () => {
  const p = contractor({ hours: 10, laborRate: 30, materials: 100, subcontractor: 0, other: 0, contingencyPct: 0, overheadPct: 0, targetMarginPct: 25, bid: 500 });
  near(p.totalCost, 400, 'total');
  assert.equal(p.recommendedBid, 535);
  assert.equal(p.recommendedBid % 5, 0);
  const check = contractor({ hours: 10, laborRate: 30, materials: 100, subcontractor: 0, other: 0, contingencyPct: 0, overheadPct: 0, targetMarginPct: 25, bid: 535 });
  assert.ok(check.margin >= 0.25, 'margin at the recommended bid ' + check.margin);
});

test('contractor: inputs are clamped to sensible ranges', () => {
  const p = Calc.contractorPlan({ hours: -5, laborRate: -2, materials: -10, subcontractor: -1, other: -3, overheadPct: 150, contingencyPct: -4, targetMarginPct: 130, bid: -100 });
  assert.equal(p.hours, 0);
  assert.equal(p.laborRate, 0);
  assert.equal(p.materials, 0);
  assert.equal(p.subcontractor, 0);
  assert.equal(p.other, 0);
  assert.equal(p.overheadPct, 100);
  assert.equal(p.contingencyPct, 0);
  assert.equal(p.targetMarginPct, 95);
  assert.equal(p.bid, 0);
});

test('contractor: missing input returns a zeroed but valid plan', () => {
  const p = Calc.contractorPlan();
  assert.equal(p.valid, true);
  assert.equal(p.totalCost, 0);
  assert.equal(p.recommendedBid, 0);
  assert.equal(p.verdict, 'nobid');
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
  const tagRe = /<(input|select|button|span|div)\b([^>]*)>/g;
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

test('dom: the eight tabs include the rental, estate and contractor calculators', () => {
  const ids = htmlIds();
  ['tab-airbnb', 'panel-airbnb', 'tab-estate', 'panel-estate', 'tab-contractor', 'panel-contractor'].forEach((id) => assert.ok(ids.includes(id), 'missing ' + id));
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

test('dom: the launch bar and the bundle offer hide once the code has expired', () => {
  const expired = buildDom(null, { expireBadges: ['launch-bar', 'recard-bundle-badge'] });
  assert.equal(expired.document.getElementById('launch-bar').hidden, true, 'launch bar hidden after the code ends');
  assert.equal(expired.document.getElementById('recard-bundle-badge').hidden, true, 'bundle badge hidden');
  assert.equal(expired.document.getElementById('recard-bundle-promo').hidden, true, 'bundle promo hidden');
  assert.equal(expired.document.getElementById('recard-bundle-commercial').hidden, true, 'bundle commercial promo hidden');
  assert.equal(expired.document.getElementById('recard-bundle-base').hidden, false, 'bundle plain price shown');
  const live = buildDom();
  assert.equal(live.document.getElementById('launch-bar').hidden, false, 'launch bar shown while the code runs');
  assert.equal(live.document.getElementById('recard-bundle-badge').hidden, false, 'bundle badge live');
  assert.equal(live.document.getElementById('recard-bundle-base').hidden, true, 'bundle plain price hidden while the code runs');
  assert.equal(live.document.getElementById('recard-bundle-commercial').hidden, false, 'bundle commercial promo live');
});

test('dom: the launch code button copies the code and names it in the live status', () => {
  const live = buildDom();
  const btn = live.document.getElementById('launch-copy');
  assert.equal(btn.getAttribute('data-code'), '2027LAUNCH');
  btn.dispatch('click');
  // The DOM shim has no clipboard API, so the fallback path reports the code to read manually.
  assert.ok(text(live, 'launch-copy-live').indexOf('2027LAUNCH') !== -1, 'status names the code: ' + text(live, 'launch-copy-live'));
});

/* ---------- DOM: the estate distribution panel renders ---------- */

test('dom: the example estate renders the residue and every beneficiary amount', () => {
  assert.equal(text(dom, 'est-headline'), '$400,000');
  assert.equal(text(dom, 'est-headline-line'), '$480,000 probate assets − $60,000 debts & costs − $20,000 prior advances');
  assert.equal(text(dom, 'est-assets-val'), '$480,000');
  assert.equal(text(dom, 'est-debts-val'), '$60,000');
  assert.equal(text(dom, 'est-net-val'), '$420,000');
  assert.equal(text(dom, 'est-advances-val'), '$20,000');
  assert.equal(text(dom, 'est-shares-val'), '100%');
  assert.equal(text(dom, 'est-shares-note'), 'Daughter 40% + Son 40% + Grandchild 20% — adds up to 100%');
  assert.equal(text(dom, 'est-unallocated-val'), '$0');
  assert.equal(text(dom, 'est-b1-out-name'), 'Daughter');
  assert.equal(text(dom, 'est-b1-out-amount'), '$160,000');
  assert.equal(text(dom, 'est-b2-out-amount'), '$160,000');
  assert.equal(text(dom, 'est-b3-out-name'), 'Grandchild');
  assert.equal(text(dom, 'est-b3-out-amount'), '$80,000');
  assert.equal(byId('est-b4-row').hidden, true);
  assert.equal(byId('est-warning').hidden, true);
});

test('dom: changing the estate inputs recalculates the split live', () => {
  byId('est-assets').value = '600000';
  byId('est-assets').dispatch('input');
  assert.equal(text(dom, 'est-headline'), '$520,000');
  assert.equal(text(dom, 'est-b1-out-amount'), '$208,000');
  assert.equal(text(dom, 'est-b3-out-amount'), '$104,000');
  byId('est-reset').dispatch('click');
  assert.equal(text(dom, 'est-headline'), '$400,000');
  assert.equal(byId('est-assets').value, '480000');
});

test('dom: a fourth beneficiary joins the split when named and given a share', () => {
  byId('est-b4-name').value = 'Cousin';
  byId('est-b1-share').value = '30';
  byId('est-b2-share').value = '30';
  byId('est-b3-share').value = '20';
  byId('est-b4-share').value = '20';
  byId('est-b1-share').dispatch('input');
  assert.equal(byId('est-b4-row').hidden, false);
  assert.equal(text(dom, 'est-shares-val'), '100%');
  assert.equal(text(dom, 'est-b1-out-amount'), '$120,000');
  assert.equal(text(dom, 'est-b4-out-name'), 'Cousin');
  assert.equal(text(dom, 'est-b4-out-amount'), '$80,000');
  byId('est-reset').dispatch('click');
  assert.equal(byId('est-b4-name').value, '');
  assert.equal(byId('est-b4-row').hidden, true);
  assert.equal(text(dom, 'est-b1-out-amount'), '$160,000');
});

test('dom: shares below 100% warn and show the unallocated residue', () => {
  byId('est-b3-share').value = '10';
  byId('est-b3-share').dispatch('input');
  assert.equal(text(dom, 'est-shares-val'), '90%');
  assert.equal(text(dom, 'est-unallocated-val'), '$40,000');
  assert.equal(byId('est-warning').hidden, false);
  assert.ok(text(dom, 'est-warning').indexOf('$40,000 of the residue is not assigned') !== -1, text(dom, 'est-warning'));
  byId('est-reset').dispatch('click');
  assert.equal(byId('est-warning').hidden, true);
  assert.equal(text(dom, 'est-unallocated-val'), '$0');
});

test('dom: shares above 100% warn about over-assigning the residue', () => {
  byId('est-b1-share').value = '60';
  byId('est-b1-share').dispatch('input');
  assert.equal(text(dom, 'est-shares-val'), '120%');
  assert.equal(text(dom, 'est-unallocated-val'), '-$80,000');
  assert.ok(text(dom, 'est-warning').indexOf('$80,000 more than the residue would be promised') !== -1, text(dom, 'est-warning'));
  byId('est-reset').dispatch('click');
});

test('dom: debts above the assets turn the residue negative and pay nobody', () => {
  byId('est-debts').value = '500000';
  byId('est-debts').dispatch('input');
  assert.equal(text(dom, 'est-headline'), '-$40,000');
  assert.equal(text(dom, 'est-headline-line'), '$40,000 short: debts, costs and advances exceed the probate assets');
  assert.equal(text(dom, 'est-b1-out-amount'), '$0');
  assert.ok(text(dom, 'est-b1-out-note').indexOf('no residue to distribute') !== -1, text(dom, 'est-b1-out-note'));
  assert.equal(byId('est-warning').hidden, false);
  assert.ok(text(dom, 'est-warning').indexOf('exceed the probate assets by $40,000') !== -1, text(dom, 'est-warning'));
  byId('est-reset').dispatch('click');
  assert.equal(text(dom, 'est-headline'), '$400,000');
});

test('dom: no shares entered warns instead of splitting the residue', () => {
  ['est-b1-share', 'est-b2-share', 'est-b3-share'].forEach((id) => {
    byId(id).value = '0';
    byId(id).dispatch('input');
  });
  assert.equal(text(dom, 'est-shares-val'), '0%');
  assert.equal(byId('est-warning').hidden, false);
  assert.ok(text(dom, 'est-warning').indexOf('Enter a share percentage') !== -1, text(dom, 'est-warning'));
  byId('est-reset').dispatch('click');
  assert.equal(text(dom, 'est-shares-val'), '100%');
});

test('dom: ?tool=estate-distribution opens the estate panel', () => {
  const linked = buildDom('?tool=estate-distribution');
  assert.equal(linked.document.getElementById('panel-estate').hidden, false);
  assert.equal(linked.document.getElementById('panel-subs').hidden, true);
  assert.equal(linked.document.getElementById('tab-estate').getAttribute('aria-selected'), 'true');
});

test('dom: the estate tab is reachable by hash and by short aliases', () => {
  const linked = buildDom('#estate-distribution');
  assert.equal(linked.document.getElementById('panel-estate').hidden, false);
  assert.equal(linked.document.getElementById('panel-svg').hidden, true);
  const probate = buildDom('?tool=probate');
  assert.equal(probate.document.getElementById('panel-estate').hidden, false);
  const inheritance = buildDom('?tool=inheritance-calculator');
  assert.equal(inheritance.document.getElementById('panel-estate').hidden, false);
});

test('dom: the estate launch offers hide once their code has expired', () => {
  const expired = buildDom(null, { expireBadges: ['estate-badge', 'rec-estate-badge', 'recard-estate-badge'] });
  ['estate-badge', 'rec-estate-badge', 'recard-estate-badge'].forEach((id) => {
    assert.equal(expired.document.getElementById(id).hidden, true, id + ' still shown');
  });
  assert.equal(expired.document.getElementById('estate-base').hidden, false, 'plain price stays');
  assert.equal(expired.document.getElementById('estate-promo').hidden, true, 'discount line hidden');
  assert.equal(expired.document.getElementById('recard-estate-base').hidden, false, 'rec card plain price stays');
  const live = buildDom();
  assert.equal(live.document.getElementById('estate-badge').hidden, false, 'the code runs until 24 December');
  assert.equal(live.document.getElementById('estate-base').hidden, true, 'plain price hidden while the code runs');
});

/* ---------- DOM: the contractor bid panel renders ---------- */

test('dom: the sample bid renders cost, recommended bid and verdict', () => {
  assert.equal(text(dom, 'cb-headline-label'), 'Verdict at your bid');
  assert.equal(text(dom, 'cb-headline'), 'On target');
  assert.equal(text(dom, 'cb-headline-line'), '$4,500 bid leaves $1,172 profit · 26.0% margin against a 25.0% target');
  assert.equal(text(dom, 'cb-labor'), '$1,280');
  assert.equal(text(dom, 'cb-labor-note'), '40 hrs × $32 burdened rate');
  assert.equal(text(dom, 'cb-other-costs'), '$1,550');
  assert.equal(text(dom, 'cb-other-costs-note'), 'Materials $900 · subs $500 · other $150');
  assert.equal(text(dom, 'cb-base'), '$2,830');
  assert.equal(text(dom, 'cb-base-note'), 'Labor $1,280 + materials $900 + subs $500 + other $150');
  assert.equal(text(dom, 'cb-contingency-val'), '$142');
  assert.equal(text(dom, 'cb-contingency-note'), '5% of $2,830 base cost');
  assert.equal(text(dom, 'cb-overhead-val'), '$357');
  assert.equal(text(dom, 'cb-overhead-note'), '12% of $2,972 direct cost');
  assert.equal(text(dom, 'cb-total'), '$3,328');
  assert.equal(text(dom, 'cb-total-note'), 'Direct cost $2,972 + overhead $357');
  assert.equal(text(dom, 'cb-recommended'), '$4,440');
  assert.equal(text(dom, 'cb-recommended-note'), 'Total cost ÷ (1 − 25.0% target), rounded up to $5');
  assert.equal(text(dom, 'cb-profit'), '$1,172');
  assert.equal(text(dom, 'cb-profit-note'), '$4,500 bid − $3,328 total cost');
  assert.equal(text(dom, 'cb-margin-val'), '26.0%');
  assert.equal(text(dom, 'cb-margin-note'), '25.0% target · Strong from 33.0%');
  assert.equal(text(dom, 'cb-verdict'), 'On target');
  assert.equal(byId('cb-warning').hidden, true);
});

test('dom: the four verdicts follow the bid, and a thin bid warns', () => {
  byId('cb-bid').value = '6000';
  byId('cb-bid').dispatch('input');
  assert.equal(text(dom, 'cb-headline'), 'Strong');
  assert.equal(text(dom, 'cb-margin-val'), '44.5%');
  assert.equal(byId('cb-warning').hidden, true);

  byId('cb-bid').value = '4000';
  byId('cb-bid').dispatch('input');
  assert.equal(text(dom, 'cb-headline'), 'Below target');
  assert.equal(byId('cb-warning').hidden, false);
  assert.ok(text(dom, 'cb-warning').indexOf('This bid leaves $672 (16.8%)') !== -1, text(dom, 'cb-warning'));
  assert.ok(text(dom, 'cb-warning').indexOf('$4,440') !== -1, text(dom, 'cb-warning'));

  byId('cb-bid').value = '3000';
  byId('cb-bid').dispatch('input');
  assert.equal(text(dom, 'cb-headline'), 'Loss');
  assert.equal(text(dom, 'cb-profit'), '-$328');
  assert.ok(text(dom, 'cb-warning').indexOf('This bid loses $328') !== -1, text(dom, 'cb-warning'));

  byId('cb-bid').value = '0';
  byId('cb-bid').dispatch('input');
  assert.equal(text(dom, 'cb-headline'), 'Enter a bid');
  assert.equal(text(dom, 'cb-margin-val'), '—');
  byId('cb-reset').dispatch('click');
  assert.equal(text(dom, 'cb-headline'), 'On target');
  assert.equal(byId('cb-bid').value, '4500');
});

test('dom: changing the job cost inputs recalculates the build-up', () => {
  byId('cb-hours').value = '80';
  byId('cb-hours').dispatch('input');
  assert.equal(text(dom, 'cb-labor'), '$2,560');
  assert.equal(text(dom, 'cb-total'), '$4,833');
  assert.equal(text(dom, 'cb-headline'), 'Loss');
  byId('cb-reset').dispatch('click');
  assert.equal(text(dom, 'cb-labor'), '$1,280');
  assert.equal(text(dom, 'cb-total'), '$3,328');

  byId('cb-margin').value = '35';
  byId('cb-margin').dispatch('input');
  assert.equal(text(dom, 'cb-recommended'), '$5,125');
  assert.equal(text(dom, 'cb-headline'), 'Below target');
  byId('cb-reset').dispatch('click');
  assert.equal(text(dom, 'cb-recommended'), '$4,440');
});

test('dom: ?tool=contractor-bid opens the contractor panel', () => {
  const linked = buildDom('?tool=contractor-bid');
  assert.equal(linked.document.getElementById('panel-contractor').hidden, false);
  assert.equal(linked.document.getElementById('panel-subs').hidden, true);
  assert.equal(linked.document.getElementById('tab-contractor').getAttribute('aria-selected'), 'true');
});

test('dom: the contractor tab is reachable by hash and by short aliases', () => {
  const linked = buildDom('#contractor-bid');
  assert.equal(linked.document.getElementById('panel-contractor').hidden, false);
  assert.equal(linked.document.getElementById('panel-svg').hidden, true);
  const job = buildDom('?tool=job-costing');
  assert.equal(job.document.getElementById('panel-contractor').hidden, false);
  const handyman = buildDom('?tool=handyman-bid-calculator');
  assert.equal(handyman.document.getElementById('panel-contractor').hidden, false);
});

test('dom: the contractor launch offers hide once their code has expired', () => {
  const expired = buildDom(null, { expireBadges: ['contractor-badge', 'rec-contractor-badge', 'recard-contractor-badge'] });
  ['contractor-badge', 'rec-contractor-badge', 'recard-contractor-badge'].forEach((id) => {
    assert.equal(expired.document.getElementById(id).hidden, true, id + ' still shown');
  });
  assert.equal(expired.document.getElementById('contractor-base').hidden, false, 'plain price stays');
  assert.equal(expired.document.getElementById('contractor-promo').hidden, true, 'discount line hidden');
  assert.equal(expired.document.getElementById('rec-contractor-base').hidden, false, 'result card plain price stays');
  assert.equal(expired.document.getElementById('recard-contractor-base').hidden, false, 'rec card plain price stays');
  const live = buildDom();
  assert.equal(live.document.getElementById('contractor-badge').hidden, false, 'the code runs until 24 December');
  assert.equal(live.document.getElementById('contractor-base').hidden, true, 'plain price hidden while the code runs');
});

/* ---------- DOM: the debt payoff planner offers on the fund panel ---------- */

test('dom: ?tool=debt-payoff opens the emergency fund & debt payoff panel with the debt planner card', () => {
  const linked = buildDom('?tool=debt-payoff');
  assert.equal(linked.document.getElementById('panel-fund').hidden, false);
  assert.equal(linked.document.getElementById('panel-subs').hidden, true);
  assert.equal(linked.document.getElementById('tab-fund').getAttribute('aria-selected'), 'true');
});

test('dom: the debt payoff planner launch offers hide once their code has expired', () => {
  const expired = buildDom(null, { expireBadges: ['debt-badge', 'rec-debt-badge', 'recard-debt-badge'] });
  ['debt-badge', 'rec-debt-badge', 'recard-debt-badge'].forEach((id) => {
    assert.equal(expired.document.getElementById(id).hidden, true, id + ' still shown');
  });
  assert.equal(expired.document.getElementById('debt-base').hidden, false, 'plain price stays');
  assert.equal(expired.document.getElementById('debt-promo').hidden, true, 'discount line hidden');
  assert.equal(expired.document.getElementById('debt-strike').hidden, true, 'struck price hidden');
  assert.equal(expired.document.getElementById('rec-debt-base').hidden, false, 'result card plain price stays');
  assert.equal(expired.document.getElementById('recard-debt-base').hidden, false, 'rec card plain price stays');
  const live = buildDom();
  assert.equal(live.document.getElementById('debt-badge').hidden, false, 'the code runs until 24 December');
  assert.equal(live.document.getElementById('debt-base').hidden, true, 'plain price hidden while the code runs');
});

/* ---------- page wiring: offers, lead magnets, bundle ---------- */

test('page: every lead magnet points straight at the free cheat sheet', () => {
  const anchors = HTML.match(/<a[^>]*data-lead-url="en"[^>]*>/g) || [];
  assert.equal(anchors.length, 9, 'one banner per calculator plus the footer');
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
  e0: 'https://ko-fi.com/s/75d77b980f',
  p1: 'https://ko-fi.com/s/2ceeabe06d',
  p2: 'https://ko-fi.com/s/ec223d41e8',
  p3: 'https://ko-fi.com/s/d3830fcec7',
  p4: 'https://ko-fi.com/s/a383894771',
  p5: 'https://ko-fi.com/s/3c629f5e43',
  p6: 'https://ko-fi.com/s/b771461e87',
  p7: 'https://ko-fi.com/s/f501ce0b88',
  e1: 'https://ko-fi.com/s/e7588d442d',
  e2: 'https://ko-fi.com/s/ebbc797f4b'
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

test('page: the launch bar shows the 2027LAUNCH code and the Dec 23 deadline on the home page', () => {
  assert.ok(/<div class="launch-bar" id="launch-bar"[^>]*data-expires="2026-12-24T00:00:00\+09:00"/.test(HTML), 'launch bar with expiry');
  const start = HTML.indexOf('id="launch-bar"');
  const end = HTML.indexOf('<main>');
  assert.ok(start !== -1 && end > start, 'launch bar sits above the main content');
  const bar = HTML.slice(start, end);
  assert.ok(bar.indexOf('20% off') !== -1, 'discount in the launch bar');
  assert.ok(bar.indexOf('2027LAUNCH') !== -1, 'code in the launch bar');
  assert.ok(bar.indexOf('Ends Dec 23') !== -1, 'deadline in the launch bar');
  assert.ok(bar.indexOf('12/24 00:00 KST') !== -1, 'KST deadline in the launch bar');
  assert.ok(bar.indexOf('id="launch-copy"') !== -1, 'copy button in the launch bar');
  assert.ok(bar.indexOf('href="https://hennak6.gumroad.com"') !== -1, 'Gumroad link in the launch bar');
});

test('page: every Gumroad offer badge carries the code and the Dec 23 deadline', () => {
  const badges = HTML.match(/<span class="badge[^"]*" id="[^"]+-badge"[^>]*>[^<]*<\/span>/g) || [];
  assert.equal(badges.length, 28, '27 product badges plus the bundle');
  badges.forEach((badge) => {
    assert.ok(badge.indexOf('2027LAUNCH') !== -1, badge);
    assert.ok(badge.indexOf('ends&nbsp;Dec&nbsp;23</span>') !== -1, badge);
    assert.ok(badge.indexOf('data-expires="2026-12-24T00:00:00+09:00"') !== -1, badge);
  });
});

test('page: the bundle card carries the 2027LAUNCH offer and commercial price too', () => {
  assert.ok(HTML.indexOf('<s id="recard-bundle-strike">$49</s> $39.20') !== -1, 'bundle promo price');
  assert.ok(HTML.indexOf('id="recard-bundle-commercial">Commercial: <s>$79</s> $63.20 with code') !== -1, 'bundle commercial promo');
  assert.ok(HTML.indexOf('<span class="offer-base" id="recard-bundle-base" hidden>$49 standard &middot; $79 with the commercial licence</span>') !== -1, 'bundle plain price');
  assert.ok(HTML.indexOf('id="recard-bundle-badge"') !== -1, 'bundle badge');
});

test('page: every result card and CTA keeps Gumroad and adds a Ko-fi option', () => {
  const resultCards = HTML.split('<div class="result-rec">').slice(1);
  assert.equal(resultCards.length, 9, 'nine calculator result cards');
  resultCards.forEach((block, i) => {
    const card = block.slice(0, block.indexOf('</div>'));
    assert.ok(card.indexOf('hennak6.gumroad.com/l/') !== -1, 'result card ' + (i + 1) + ' lost Gumroad');
    assert.ok(card.indexOf('ko-fi.com') !== -1, 'result card ' + (i + 1) + ' has no Ko-fi link');
  });
  const ctaBlocks = HTML.split('<div class="cta-actions">').slice(1);
  assert.equal(ctaBlocks.length, 8, 'eight calculator CTAs');
  ctaBlocks.forEach((block, i) => {
    const cta = block.slice(0, block.indexOf('</div>'));
    assert.ok(cta.indexOf('hennak6.gumroad.com/l/') !== -1, 'CTA ' + (i + 1) + ' lost Gumroad');
    assert.ok(cta.indexOf('ko-fi.com') !== -1, 'CTA ' + (i + 1) + ' has no Ko-fi link');
  });
});

test('page: the estate workbook is linked on Gumroad, Payhip and Ko-fi at $19.90', () => {
  const gumroad = 'https://hennak6.gumroad.com/l/2027-estate-settlement-probate-workbook';
  assert.ok(HTML.indexOf(gumroad) !== -1, 'Gumroad estate workbook');
  assert.ok(HTML.indexOf('https://payhip.com/b/vpZRE') !== -1, 'Payhip estate workbook');
  assert.ok(HTML.indexOf('https://ko-fi.com/s/75d77b980f') !== -1, 'Ko-fi estate workbook');
  assert.ok((HTML.match(new RegExp(gumroad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length >= 5, 'Gumroad link in result card, CTA, rec card, footer');
  assert.ok(HTML.indexOf('<s id="rec-estate-was">$19.90</s> $15.92') !== -1, 'result card launch price');
  assert.ok(HTML.indexOf('<s id="estate-strike">$19.90</s> $15.92') !== -1, 'CTA launch price');
  assert.ok(HTML.indexOf('<s id="recard-estate-was">$19.90</s> $15.92') !== -1, 'rec card launch price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="rec-estate-base" hidden>$19.90</span>') !== -1, 'result card plain price');
});

test('page: the contractor workbook is linked on Gumroad, Payhip and Ko-fi at $22.90', () => {
  const gumroad = 'https://hennak6.gumroad.com/l/2027-contractor-job-costing-workbook';
  assert.ok(HTML.indexOf(gumroad) !== -1, 'Gumroad contractor workbook');
  assert.ok(HTML.indexOf('https://payhip.com/b/DmQLf') !== -1, 'Payhip contractor workbook');
  assert.ok(HTML.indexOf('https://ko-fi.com/s/e7588d442d') !== -1, 'Ko-fi contractor workbook');
  assert.ok((HTML.match(new RegExp(gumroad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length >= 5, 'Gumroad link in result card, CTA, rec card, footer');
  assert.ok(HTML.indexOf('<s id="rec-contractor-was">$22.90</s> $18.32') !== -1, 'result card launch price');
  assert.ok(HTML.indexOf('<s id="contractor-strike">$22.90</s> $18.32') !== -1, 'CTA launch price');
  assert.ok(HTML.indexOf('<s id="recard-contractor-was">$22.90</s> $18.32') !== -1, 'rec card launch price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="rec-contractor-base" hidden>$22.90</span>') !== -1, 'result card plain price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="contractor-base" hidden>$22.90</span>') !== -1, 'CTA plain price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="recard-contractor-base" hidden>$22.90</span>') !== -1, 'rec card plain price');
  ['rec-contractor-badge', 'contractor-badge', 'recard-contractor-badge'].forEach((id) => {
    assert.ok(new RegExp('id="' + id + '"[^>]*data-expires="2026-12-24T00:00:00\\+09:00"').test(HTML), id + ' expiry');
  });
});

test('page: the debt payoff planner is linked on Gumroad, Payhip and Ko-fi at $19.90', () => {
  const gumroad = 'https://hennak6.gumroad.com/l/2027-debt-snowball-avalanche-payoff-planner';
  assert.ok(HTML.indexOf(gumroad) !== -1, 'Gumroad debt payoff planner');
  assert.ok(HTML.indexOf('https://payhip.com/b/73r9p') !== -1, 'Payhip debt payoff planner');
  assert.ok(HTML.indexOf('https://ko-fi.com/s/ebbc797f4b') !== -1, 'Ko-fi debt payoff planner');
  assert.ok((HTML.match(new RegExp(gumroad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length >= 5, 'Gumroad link in result card, CTA, rec card, footer');
  assert.ok(HTML.indexOf('2027 Debt Snowball, Avalanche &amp; Credit Utilization Payoff Planner') !== -1, 'product title');
  assert.ok(HTML.indexOf('<s id="rec-debt-was">$19.90</s> $15.92') !== -1, 'result card launch price');
  assert.ok(HTML.indexOf('<s id="debt-strike">$19.90</s> $15.92') !== -1, 'CTA launch price');
  assert.ok(HTML.indexOf('<s id="recard-debt-was">$19.90</s> $15.92') !== -1, 'rec card launch price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="rec-debt-base" hidden>$19.90</span>') !== -1, 'result card plain price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="debt-base" hidden>$19.90</span>') !== -1, 'CTA plain price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="recard-debt-base" hidden>$19.90</span>') !== -1, 'rec card plain price');
  ['rec-debt-badge', 'debt-badge', 'recard-debt-badge'].forEach((id) => {
    assert.ok(new RegExp('id="' + id + '"[^>]*data-expires="2026-12-24T00:00:00\\+09:00"').test(HTML), id + ' expiry');
  });
  const panel = HTML.slice(HTML.indexOf('id="panel-fund"'), HTML.indexOf('id="panel-seller"'));
  assert.ok(panel.indexOf(gumroad) !== -1, 'linked inside the emergency fund & debt payoff panel');
  assert.ok(panel.indexOf('https://payhip.com/b/73r9p') !== -1, 'Payhip link inside the panel');
  assert.ok(panel.indexOf('https://ko-fi.com/s/ebbc797f4b') !== -1, 'Ko-fi link inside the panel');
});

test('page: all twelve recommended cards carry a Ko-fi link and keep Gumroad and Payhip', () => {
  const cards = HTML.split('<article class="rec-card').slice(1);
  assert.equal(cards.length, 12, 'twelve recommended cards');
  cards.forEach((block, i) => {
    const card = block.slice(0, block.indexOf('</article>'));
    assert.ok(card.indexOf('ko-fi.com') !== -1, 'recommended card ' + (i + 1) + ' has no Ko-fi link');
    assert.ok(card.indexOf('hennak6.gumroad.com') !== -1, 'recommended card ' + (i + 1) + ' lost Gumroad');
  });
  const debtCard = cards[3];
  assert.ok(debtCard.indexOf('2027 Debt Snowball, Avalanche &amp; Credit Utilization Payoff Planner') !== -1, 'debt planner rec card');
  assert.ok(debtCard.indexOf('https://hennak6.gumroad.com/l/2027-debt-snowball-avalanche-payoff-planner') !== -1, 'debt planner card Gumroad link');
  assert.ok(debtCard.indexOf('https://payhip.com/b/73r9p') !== -1, 'debt planner card Payhip link');
  assert.ok(debtCard.indexOf(KOFI.e2) !== -1, 'debt planner card Ko-fi link');
  const bundleCard = cards[10];
  assert.ok(bundleCard.indexOf(KOFI.k1) !== -1, 'bundle card links the Ko-fi bundle');
  const samplerCard = cards[11];
  [KOFI.p7, KOFI.p1, KOFI.p6].forEach((url) => assert.ok(samplerCard.indexOf(url) !== -1, 'sampler card missing ' + url));
  const estateCard = cards[8];
  assert.ok(estateCard.indexOf('2027 Estate Settlement &amp; Probate Workbook') !== -1, 'estate rec card');
  assert.ok(estateCard.indexOf('https://payhip.com/b/vpZRE') !== -1, 'estate card Payhip link');
  assert.ok(estateCard.indexOf(KOFI.e0) !== -1, 'estate card Ko-fi link');
  const contractorCard = cards[9];
  assert.ok(contractorCard.indexOf('2027 Contractor Job Costing &amp; Progress Billing Workbook') !== -1, 'contractor rec card');
  assert.ok(contractorCard.indexOf('https://hennak6.gumroad.com/l/2027-contractor-job-costing-workbook') !== -1, 'contractor card Gumroad link');
  assert.ok(contractorCard.indexOf('https://payhip.com/b/DmQLf') !== -1, 'contractor card Payhip link');
  assert.ok(contractorCard.indexOf(KOFI.e1) !== -1, 'contractor card Ko-fi link');
});

test('page: all nine lead magnets also offer the free cheat sheet on Ko-fi', () => {
  const leadBlocks = HTML.split('<p class="lead-kofi">').slice(1);
  assert.equal(leadBlocks.length, 9, 'one Ko-fi cheat sheet line under each of the eight asides and the footer');
  leadBlocks.forEach((block) => {
    const line = block.slice(0, block.indexOf('</p>'));
    assert.ok(line.indexOf('href="' + KOFI.k0 + '"') !== -1, 'lead magnet Ko-fi line must point at K0');
    assert.ok(line.indexOf('target="_blank"') !== -1 && line.indexOf('rel="noopener"') !== -1, 'safe new tab');
  });
  const banners = HTML.match(/<a[^>]*data-lead-url="en"[^>]*>/g) || [];
  assert.equal(banners.length, 9, 'Gumroad lead magnet banners unchanged');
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
