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

/* ---------- unit: small SaaS MRR, churn, LTV/CAC & runway ---------- */

const SAAS = {
  customers: 140,
  arpu: 39,
  newCustomers: 30,
  churnPct: 4,
  grossMarginPct: 82,
  cac: 150,
  opex: 9500,
  cash: 150000
};

function saas(overrides) {
  return Calc.saasPlan(Object.assign({}, SAAS, overrides || {}));
}

test('saas: the sample subscription runs $5,460 MRR and $952 net new MRR', () => {
  const p = saas();
  near(p.mrr, 5460, 'mrr');
  near(p.newMrr, 1170, 'new mrr');
  near(p.churnedMrr, 218.4, 'churned mrr');
  near(p.netNewMrr, 951.6, 'net new mrr');
  near(p.growth, 951.6 / 5460, 'net mrr growth');
  near(p.customersNext, 164.4, 'customers next month');
});

test('saas: LTV, LTV:CAC and CAC payback follow ARPU, margin and churn', () => {
  const p = saas();
  near(p.grossProfitPerCustomer, 31.98, 'gross profit per customer');
  near(p.ltv, 799.5, 'ltv');
  near(p.ltvCac, 799.5 / 150, 'ltv cac');
  near(p.payback, 150 / 31.98, 'payback months');
});

test('saas: net burn and runway use opex, acquisition spend and gross profit', () => {
  const p = saas();
  near(p.grossProfit, 4477.2, 'gross profit');
  near(p.acquisitionSpend, 4500, 'acquisition spend');
  near(p.netBurn, 9522.8, 'net burn');
  near(p.runway, 150000 / 9522.8, 'runway');
  assert.equal(p.verdict, 'watch');
  assert.deepEqual(p.warnings, []);
});

test('saas: runway bands are Strong 18+, Watch 12+, Tight 6+ and Critical under 6', () => {
  assert.equal(saas({ cash: 9522.8 * 18 }).verdict, 'strong');
  assert.equal(saas({ cash: 9522.8 * 12 }).verdict, 'watch');
  assert.equal(saas({ cash: 9522.8 * 6 }).verdict, 'tight');
  const critical = saas({ cash: 40000 });
  assert.equal(critical.verdict, 'critical');
  assert.deepEqual(critical.warnings, ['critical']);
});

test('saas: zero churn leaves LTV and LTV:CAC open-ended but payback still stands', () => {
  const p = saas({ churnPct: 0 });
  assert.equal(p.ltv, null);
  assert.equal(p.ltvCac, null);
  near(p.churnedMrr, 0, 'churned mrr');
  near(p.customersNext, 170, 'customers next month');
  near(p.payback, 150 / 31.98, 'payback still works');
  assert.equal(saas({ cac: 0 }).ltvCac, null);
});

test('saas: negative burn is cash-flow positive with an open-ended runway', () => {
  const p = saas({ opex: 1000, newCustomers: 0 });
  near(p.netBurn, 1000 - 4477.2, 'net burn');
  assert.equal(p.runway, null);
  assert.equal(p.verdict, 'positive');
});

test('saas: inputs are clamped to sensible ranges', () => {
  const p = Calc.saasPlan({ customers: -1, arpu: -2, newCustomers: -3, churnPct: 150, grossMarginPct: -5, cac: -1, opex: -4, cash: -5 });
  assert.equal(p.customers, 0);
  assert.equal(p.arpu, 0);
  assert.equal(p.newCustomers, 0);
  assert.equal(p.churnPct, 100);
  assert.equal(p.grossMarginPct, 0);
  assert.equal(p.cac, 0);
  assert.equal(p.opex, 0);
  assert.equal(p.cash, 0);
});

test('saas: missing input returns a zeroed but valid plan', () => {
  const p = Calc.saasPlan();
  assert.equal(p.valid, true);
  assert.equal(p.mrr, 0);
  assert.equal(p.ltv, null);
  assert.equal(p.runway, null);
  assert.equal(p.verdict, 'positive');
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

/* ---------- unit: personalised report (CSV) and dynamic CTA ---------- */

test('report: the emergency fund CSV carries a UTF-8 BOM and the visitor\'s own numbers', () => {
  const p = Calc.emergencyPlan({ expenses: 3200, cover: 6, saved: 4000, monthly: 600, debtBalance: 5000, debtApr: 22 });
  const r = Calc.emergencyReport(p);
  assert.equal(r.csv.charCodeAt(0), 0xFEFF, 'BOM first');
  assert.ok(r.csv.indexOf('\r\n') !== -1, 'CRLF line endings');
  ['Essential monthly expenses,3200', 'Current emergency fund,4000', 'Monthly amount set aside,600',
    'High-interest debt balance,5000', 'Target emergency fund,19200', 'Still to save,15200',
    'Time to reach the target,26', 'Debt paid off in,10', 'Debt interest saved by paying debt first,3678',
    'Next step,'].forEach((row) => assert.ok(r.csv.indexOf(row) !== -1, 'missing row: ' + row));
  assert.equal(r.filename, 'masterkey-2027-emergency-fund-plan.csv');
  assert.ok(r.nextStep.url.indexOf('?code=2027LAUNCH') !== -1, 'Gumroad link keeps the launch code');
  const html = Calc.reportHtml(r);
  assert.ok(html.indexOf('$19,200') !== -1, 'print report shows the target');
  assert.ok(html.indexOf('$3,678') !== -1, 'print report shows the interest saved');
  assert.ok(html.indexOf('<table>') !== -1 && html.indexOf('</article>') !== -1, 'print report is a clean table');
});

test('report: CSV cells escape commas and quotes', () => {
  const csv = Calc.buildCsv([['a,b', 'say "hi"', 'plain']]);
  assert.equal(csv, '\uFEFF"a,b","say ""hi""",plain\r\n');
});

test('report: the SaaS CSV carries the input figures, runway and verdict', () => {
  const p = Calc.saasPlan({ customers: 140, arpu: 39, newCustomers: 30, churnPct: 4, grossMarginPct: 82, cac: 150, opex: 9500, cash: 150000 });
  const r = Calc.saasReport(p);
  assert.equal(r.csv.charCodeAt(0), 0xFEFF, 'BOM first');
  ['Active customers,140', 'ARPU,39', 'Monthly churn,4', 'Cash in the bank,150000',
    'Starting MRR,5460', 'Net new MRR,952', 'Net MRR growth,17.4', 'LTV:CAC,5.3',
    'Cash runway,15.8', 'Runway verdict,Watch'].forEach((row) => assert.ok(r.csv.indexOf(row) !== -1, 'missing row: ' + row));
  assert.equal(r.filename, 'masterkey-2027-saas-runway-plan.csv');
  assert.ok(Calc.reportHtml(r).indexOf('15.8 months runway (Watch)') !== -1, 'print subtitle');
});

test('dynamic CTA: emergency fund projects the visitor\'s own interest savings and payoff months', () => {
  const p = Calc.emergencyPlan({ expenses: 3200, cover: 6, saved: 4000, monthly: 600, debtBalance: 5000, debtApr: 22 });
  const cta = Calc.emergencyCta(p);
  assert.equal(cta.kind, 'debt');
  assert.ok(cta.title.indexOf('$3,678 interest savings') !== -1, cta.title);
  assert.ok(cta.title.indexOf('10-month payoff') !== -1, cta.title);
  assert.ok(cta.note.indexOf('22% APR') !== -1, cta.note);
  assert.ok(cta.urls.gumroad.endsWith('?code=2027LAUNCH'), 'Gumroad launch code');
  assert.equal(cta.urls.payhip, 'https://payhip.com/b/73r9p');
  assert.equal(cta.urls.kofi, 'https://ko-fi.com/s/ebbc797f4b');
  assert.ok(cta.offer.indexOf('$19.90 → $15.92') !== -1, cta.offer);
});

test('dynamic CTA: emergency fund falls back to the habit planner without debt and to help when inputs are empty', () => {
  const noDebt = Calc.emergencyPlan({ expenses: 3200, cover: 6, saved: 4000, monthly: 600, debtBalance: 0, debtApr: 0 });
  const fund = Calc.emergencyCta(noDebt);
  assert.equal(fund.kind, 'fund');
  assert.ok(fund.title.indexOf('$15,200 more') !== -1, fund.title);
  assert.ok(fund.title.indexOf('26 months') !== -1, fund.title);
  assert.ok(fund.urls.gumroad.indexOf('minimalist-weekly-habit-planner?code=2027LAUNCH') !== -1, fund.urls.gumroad);
  const funded = Calc.emergencyPlan({ expenses: 3200, cover: 6, saved: 25000, monthly: 600, debtBalance: 0, debtApr: 0 });
  assert.ok(Calc.emergencyCta(funded).title.indexOf('already covered') !== -1);
  const bad = Calc.emergencyPlan({ expenses: 0, cover: 6, saved: 4000, monthly: 600, debtBalance: 0, debtApr: 0 });
  const idle = Calc.emergencyCta(bad);
  assert.equal(idle.kind, 'idle');
  assert.ok(idle.title.indexOf('essential monthly expenses') !== -1);
});

test('dynamic CTA: SaaS runway reflects burn, runway months and cash-flow-positive state', () => {
  const p = Calc.saasPlan({ customers: 140, arpu: 39, newCustomers: 30, churnPct: 4, grossMarginPct: 82, cac: 150, opex: 9500, cash: 150000 });
  const cta = Calc.saasCta(p);
  assert.ok(cta.title.indexOf('$9,523 net monthly burn') !== -1, cta.title);
  assert.ok(cta.title.indexOf('15.8 months of runway') !== -1, cta.title);
  assert.ok(cta.title.indexOf('Watch') !== -1, cta.title);
  assert.ok(cta.urls.gumroad.indexOf('2027-saas-mrr-churn-cohort-runway-model?code=2027LAUNCH') !== -1, cta.urls.gumroad);
  assert.equal(cta.urls.payhip, 'https://payhip.com/b/M5WGw');
  const positive = Calc.saasPlan({ customers: 140, arpu: 39, newCustomers: 0, churnPct: 4, grossMarginPct: 82, cac: 150, opex: 1000, cash: 150000 });
  const pos = Calc.saasCta(positive);
  assert.ok(pos.title.indexOf('cash-flow positive') !== -1, pos.title);
  assert.ok(pos.title.indexOf('$3,477') !== -1, pos.title);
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

test('dom: the nine tabs include the rental, estate, contractor and SaaS calculators', () => {
  const ids = htmlIds();
  ['tab-airbnb', 'panel-airbnb', 'tab-estate', 'panel-estate', 'tab-contractor', 'panel-contractor', 'tab-saas', 'panel-saas'].forEach((id) => assert.ok(ids.includes(id), 'missing ' + id));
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

test('dom: the Apify 1 and 2 bundle offer badges hide once the code has expired', () => {
  const prefixes = ['rec-saas-apify1', 'rec-apify1', 'rec-apify2'];
  const expired = buildDom(null, { expireBadges: prefixes.map((prefix) => prefix + '-badge') });
  prefixes.forEach((prefix) => {
    assert.equal(expired.document.getElementById(prefix + '-badge').hidden, true, prefix + ' badge still shown');
    assert.equal(expired.document.getElementById(prefix + '-promo').hidden, true, prefix + ' promo still shown');
    assert.equal(expired.document.getElementById(prefix + '-was').hidden, true, prefix + ' strike still shown');
    assert.equal(expired.document.getElementById(prefix + '-base').hidden, false, prefix + ' plain price hidden');
  });
  const live = buildDom();
  prefixes.forEach((prefix) => {
    assert.equal(live.document.getElementById(prefix + '-badge').hidden, false, prefix + ' badge hidden while the code runs');
    assert.equal(live.document.getElementById(prefix + '-promo').hidden, false, prefix + ' promo hidden while the code runs');
    assert.equal(live.document.getElementById(prefix + '-base').hidden, true, prefix + ' plain price shown while the code runs');
  });
});

test('dom: the Anti-Leak Scanner offer badges hide once the code has expired', () => {
  const prefixes = ['rec-antileak', 'recard-antileak'];
  const expired = buildDom(null, { expireBadges: prefixes.map((prefix) => prefix + '-badge') });
  prefixes.forEach((prefix) => {
    assert.equal(expired.document.getElementById(prefix + '-badge').hidden, true, prefix + ' badge still shown');
    assert.equal(expired.document.getElementById(prefix + '-promo').hidden, true, prefix + ' promo still shown');
    assert.equal(expired.document.getElementById(prefix + '-was').hidden, true, prefix + ' strike still shown');
    assert.equal(expired.document.getElementById(prefix + '-pro').hidden, true, prefix + ' Pro price still shown');
    assert.equal(expired.document.getElementById(prefix + '-base').hidden, false, prefix + ' plain price hidden');
  });
  const live = buildDom();
  prefixes.forEach((prefix) => {
    assert.equal(live.document.getElementById(prefix + '-badge').hidden, false, prefix + ' badge hidden while the code runs');
    assert.equal(live.document.getElementById(prefix + '-promo').hidden, false, prefix + ' promo hidden while the code runs');
    assert.equal(live.document.getElementById(prefix + '-pro').hidden, false, prefix + ' Pro price hidden while the code runs');
    assert.equal(live.document.getElementById(prefix + '-base').hidden, true, prefix + ' plain price shown while the code runs');
  });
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

/* ---------- DOM: the SaaS MRR & runway panel renders ---------- */

test('dom: the sample SaaS month renders MRR movement, unit economics and runway', () => {
  assert.equal(text(dom, 'saas-headline-label'), 'Cash runway');
  assert.equal(text(dom, 'saas-headline'), '15.8 months');
  assert.equal(text(dom, 'saas-headline-line'), '$9,523 net monthly burn · LTV:CAC 5.3× · net MRR growth 17.4%');
  assert.equal(text(dom, 'saas-mrr'), '$5,460');
  assert.equal(text(dom, 'saas-mrr-note'), '140 customers × $39 ARPU');
  assert.equal(text(dom, 'saas-new-mrr'), '$1,170');
  assert.equal(text(dom, 'saas-new-mrr-note'), '30 new customers × $39 ARPU');
  assert.equal(text(dom, 'saas-churned-mrr'), '$218');
  assert.equal(text(dom, 'saas-churned-mrr-note'), '4.0% of $5,460 MRR');
  assert.equal(text(dom, 'saas-net-new'), '$952');
  assert.equal(text(dom, 'saas-net-new-note'), 'New $1,170 − churned $218');
  assert.equal(text(dom, 'saas-growth'), '17.4%');
  assert.equal(text(dom, 'saas-growth-note'), 'Net new MRR ÷ $5,460 starting MRR');
  assert.equal(text(dom, 'saas-customers-next'), '164.4');
  assert.equal(text(dom, 'saas-customers-next-note'), '140 less 4.0% churn + 30 new');
  assert.equal(text(dom, 'saas-ltv'), '$799');
  assert.equal(text(dom, 'saas-ltv-note'), '$39 ARPU × 82% margin ÷ 4.0% churn');
  assert.equal(text(dom, 'saas-ltv-cac'), '5.3×');
  assert.equal(text(dom, 'saas-ltv-cac-note'), '$799 LTV ÷ $150 CAC · healthy from 3.0×');
  assert.equal(text(dom, 'saas-payback'), '4.7 mo');
  assert.equal(text(dom, 'saas-payback-note'), '$150 CAC ÷ $31.98 gross profit a month');
  assert.equal(text(dom, 'saas-gross-profit'), '$4,477');
  assert.equal(text(dom, 'saas-gross-profit-note'), 'MRR $5,460 × 82% margin');
  assert.equal(text(dom, 'saas-burn'), '$9,523');
  assert.equal(text(dom, 'saas-burn-note'), 'Opex $9,500 + new CAC $4,500 − gross profit $4,477');
  assert.equal(text(dom, 'saas-runway'), '15.8 months');
  assert.equal(text(dom, 'saas-runway-note'), '$150,000 cash ÷ $9,523 net burn');
  assert.equal(text(dom, 'saas-verdict'), 'Watch');
  assert.equal(text(dom, 'saas-verdict-note'), 'Strong ≥ 18 mo · Watch ≥ 12 · Tight ≥ 6 · Critical < 6');
  assert.equal(byId('saas-warning').hidden, true);
  assert.equal(text(dom, 'saas-live'), 'Cash runway 15.8 months. Net burn $9,523 a month, LTV:CAC 5.3×, net MRR growth 17.4%.');
});

test('dom: changing cash or opex moves the runway verdict and warns under 6 months', () => {
  byId('saas-cash').value = '40000';
  byId('saas-cash').dispatch('input');
  assert.equal(text(dom, 'saas-headline'), '4.2 months');
  assert.equal(text(dom, 'saas-verdict'), 'Critical');
  assert.equal(byId('saas-warning').hidden, false);
  assert.ok(text(dom, 'saas-warning').indexOf('under 6') !== -1, text(dom, 'saas-warning'));
  byId('saas-reset').dispatch('click');
  assert.equal(byId('saas-cash').value, '150000');
  assert.equal(text(dom, 'saas-headline'), '15.8 months');
  assert.equal(byId('saas-warning').hidden, true);
});

test('dom: zero churn shows LTV and LTV:CAC as open-ended', () => {
  byId('saas-churn').value = '0';
  byId('saas-churn').dispatch('input');
  assert.equal(text(dom, 'saas-ltv'), '—');
  assert.equal(text(dom, 'saas-ltv-note'), '0% churn — lifetime is open-ended');
  assert.equal(text(dom, 'saas-ltv-cac'), '—');
  assert.equal(text(dom, 'saas-ltv-cac-note'), 'Enter churn to see LTV against CAC');
  assert.equal(text(dom, 'saas-customers-next'), '170.0');
  assert.equal(text(dom, 'saas-headline-line'), '$9,523 net monthly burn · LTV:CAC — · net MRR growth 21.4%');
  byId('saas-reset').dispatch('click');
  assert.equal(byId('saas-churn').value, '4');
});

test('dom: when gross profit covers opex and acquisition the headline is cash-flow positive', () => {
  byId('saas-opex').value = '1000';
  byId('saas-opex').dispatch('input');
  byId('saas-new').value = '0';
  byId('saas-new').dispatch('input');
  assert.equal(text(dom, 'saas-headline'), 'Cash-flow positive');
  assert.equal(text(dom, 'saas-headline-line'), 'Gross profit covers operating costs and acquisition · adds $3,477 a month before tax');
  assert.equal(text(dom, 'saas-burn'), '-$3,477');
  assert.equal(text(dom, 'saas-runway'), 'Open-ended');
  assert.equal(text(dom, 'saas-verdict'), 'Cash-flow positive');
  assert.equal(byId('saas-warning').hidden, true);
  byId('saas-reset').dispatch('click');
  assert.equal(byId('saas-opex').value, '9500');
  assert.equal(byId('saas-new').value, '30');
  assert.equal(text(dom, 'saas-headline'), '15.8 months');
});

test('dom: ?tool=saas-runway opens the SaaS panel', () => {
  const linked = buildDom('?tool=saas-runway');
  assert.equal(linked.document.getElementById('panel-saas').hidden, false);
  assert.equal(linked.document.getElementById('panel-subs').hidden, true);
  assert.equal(linked.document.getElementById('tab-saas').getAttribute('aria-selected'), 'true');
});

test('dom: the SaaS tab is reachable by hash and by short aliases', () => {
  const linked = buildDom('#saas-runway');
  assert.equal(linked.document.getElementById('panel-saas').hidden, false);
  const mrr = buildDom('?tool=mrr-runway');
  assert.equal(mrr.document.getElementById('panel-saas').hidden, false);
  const runway = buildDom('?tool=cash-runway');
  assert.equal(runway.document.getElementById('panel-saas').hidden, false);
});

test('dom: the SaaS launch offers hide once their code has expired', () => {
  const expired = buildDom(null, { expireBadges: ['saas-badge', 'rec-saas-badge', 'recard-saas-badge', 'saas-notion-badge', 'rec-saas-notion-badge', 'recard-saas-notion-badge'] });
  ['saas-badge', 'rec-saas-badge', 'recard-saas-badge', 'saas-notion-badge', 'rec-saas-notion-badge', 'recard-saas-notion-badge'].forEach((id) => {
    assert.equal(expired.document.getElementById(id).hidden, true, id + ' still shown');
  });
  assert.equal(expired.document.getElementById('saas-base').hidden, false, 'plain price stays');
  assert.equal(expired.document.getElementById('saas-promo').hidden, true, 'discount line hidden');
  assert.equal(expired.document.getElementById('saas-strike').hidden, true, 'struck price hidden');
  assert.equal(expired.document.getElementById('rec-saas-base').hidden, false, 'result card plain price stays');
  assert.equal(expired.document.getElementById('recard-saas-base').hidden, false, 'rec card plain price stays');
  assert.equal(expired.document.getElementById('saas-notion-base').hidden, false, 'Notion CTA plain price stays');
  assert.equal(expired.document.getElementById('saas-notion-promo').hidden, true, 'Notion CTA discount line hidden');
  assert.equal(expired.document.getElementById('rec-saas-notion-base').hidden, false, 'Notion result card plain price stays');
  assert.equal(expired.document.getElementById('recard-saas-notion-base').hidden, false, 'Notion rec card plain price stays');
  const live = buildDom();
  assert.equal(live.document.getElementById('saas-badge').hidden, false, 'the code runs until 24 December');
  assert.equal(live.document.getElementById('saas-base').hidden, true, 'plain price hidden while the code runs');
  assert.equal(live.document.getElementById('saas-notion-badge').hidden, false, 'the Notion badge runs until 24 December');
  assert.equal(live.document.getElementById('saas-notion-base').hidden, true, 'Notion plain price hidden while the code runs');
});

/* ---------- DOM: the debt payoff planner offers on the fund panel ---------- */

test('dom: ?tool=debt-payoff opens the emergency fund & debt payoff panel with the debt planner card', () => {
  const linked = buildDom('?tool=debt-payoff');
  assert.equal(linked.document.getElementById('panel-fund').hidden, false);
  assert.equal(linked.document.getElementById('panel-subs').hidden, true);
  assert.equal(linked.document.getElementById('tab-fund').getAttribute('aria-selected'), 'true');
});

test('dom: the emergency fund dynamic CTA follows the visitor\'s numbers', () => {
  const c = buildDom();
  const t = (id) => c.document.getElementById(id).textContent;
  assert.ok(t('ef-dynamic-title').indexOf('$3,678 interest savings') !== -1, t('ef-dynamic-title'));
  assert.ok(t('ef-dynamic-title').indexOf('10-month payoff') !== -1, t('ef-dynamic-title'));
  assert.ok(t('ef-dynamic-link').indexOf('10-month payoff') !== -1, t('ef-dynamic-link'));
  assert.ok(c.document.getElementById('ef-dynamic-link').getAttribute('href').endsWith('?code=2027LAUNCH'));
  assert.ok(c.document.getElementById('ef-dynamic-kofi').getAttribute('href').indexOf('ko-fi.com') !== -1);
  assert.ok(t('ef-cta-dynamic').indexOf('$3,678') !== -1, t('ef-cta-dynamic'));
  c.document.getElementById('ef-debt-balance').value = '0';
  c.document.getElementById('ef-debt-balance').dispatch('input');
  assert.ok(t('ef-dynamic-title').indexOf('$15,200 more') !== -1, t('ef-dynamic-title'));
  assert.ok(c.document.getElementById('ef-dynamic-link').getAttribute('href').indexOf('minimalist-weekly-habit-planner') !== -1);
  assert.ok(t('ef-dynamic-offer').indexOf('$9.90 → $7.92') !== -1, t('ef-dynamic-offer'));
  c.document.getElementById('ef-reset').dispatch('click');
  assert.ok(t('ef-dynamic-title').indexOf('$3,678 interest savings') !== -1, t('ef-dynamic-title'));
});

test('dom: the report buttons build a print report and run CSV download without errors', () => {
  const c = buildDom();
  let printed = 0;
  c.window.print = function () { printed += 1; };
  c.document.getElementById('ef-print').dispatch('click');
  assert.equal(printed, 1, 'window.print called');
  const box = c.document.body.children.filter((n) => n.className === 'print-report')[0];
  assert.ok(box, 'print report container created');
  assert.ok(box.innerHTML.indexOf('2027 Emergency Fund &amp; Debt Payoff Plan') !== -1, 'print report title');
  assert.ok(box.innerHTML.indexOf('$3,678') !== -1, 'print report includes the dynamic next step');
  assert.ok(c.document.body.className.indexOf('is-printing-report') !== -1, 'print class on body');
  c.document.getElementById('ef-csv').dispatch('click');
  c.document.getElementById('saas-csv').dispatch('click');
  c.document.getElementById('saas-print').dispatch('click');
  assert.equal(printed, 2, 'SaaS print report');
  const boxes = c.document.body.children.filter((n) => n.className === 'print-report');
  assert.ok(boxes[boxes.length - 1].innerHTML.indexOf('2027 SaaS MRR &amp; Runway Plan') !== -1, 'SaaS print report title');
});

test('dom: the SaaS dynamic CTA follows burn, runway and the cash-flow-positive switch', () => {
  const c = buildDom();
  const t = (id) => c.document.getElementById(id).textContent;
  assert.ok(t('saas-dynamic-title').indexOf('$9,523 net monthly burn') !== -1, t('saas-dynamic-title'));
  assert.ok(t('saas-dynamic-title').indexOf('15.8 months of runway') !== -1, t('saas-dynamic-title'));
  assert.ok(c.document.getElementById('saas-dynamic-link').getAttribute('href').indexOf('2027-saas-mrr-churn-cohort-runway-model?code=2027LAUNCH') !== -1);
  assert.ok(t('saas-cta-dynamic').indexOf('15.8 months') !== -1, t('saas-cta-dynamic'));
  c.document.getElementById('saas-opex').value = '1000';
  c.document.getElementById('saas-opex').dispatch('input');
  c.document.getElementById('saas-new').value = '0';
  c.document.getElementById('saas-new').dispatch('input');
  assert.ok(t('saas-dynamic-title').indexOf('cash-flow positive') !== -1, t('saas-dynamic-title'));
  assert.ok(t('saas-dynamic-title').indexOf('$3,477') !== -1, t('saas-dynamic-title'));
  c.document.getElementById('saas-reset').dispatch('click');
  assert.ok(t('saas-dynamic-title').indexOf('15.8 months of runway') !== -1, t('saas-dynamic-title'));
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

test('page: emergency fund and SaaS panels carry CSV / print export and dynamic CTA blocks', () => {
  ['ef', 'saas'].forEach((prefix) => {
    ['-csv', '-print', '-dynamic-kicker', '-dynamic-title', '-dynamic-note', '-dynamic-link', '-dynamic-offer', '-cta-dynamic'].forEach((suffix) => {
      assert.ok(HTML.indexOf('id="' + prefix + suffix + '"') !== -1, prefix + suffix);
    });
  });
  assert.ok(/id="ef-dynamic-offer"[^>]*data-expires="2026-12-24T00:00:00\+09:00"/.test(HTML), 'emergency dynamic offer expiry');
  assert.ok(/id="saas-dynamic-offer"[^>]*data-expires="2026-12-24T00:00:00\+09:00"/.test(HTML), 'SaaS dynamic offer expiry');
  assert.ok(HTML.indexOf('id="ef-dynamic-link" href="https://hennak6.gumroad.com/l/2027-debt-snowball-avalanche-payoff-planner?code=2027LAUNCH"') !== -1, 'emergency dynamic link');
  assert.ok(HTML.indexOf('id="saas-dynamic-link" href="https://hennak6.gumroad.com/l/2027-saas-mrr-churn-cohort-runway-model?code=2027LAUNCH"') !== -1, 'SaaS dynamic link');
  assert.ok(HTML.indexOf('href="https://payhip.com/b/73r9p" target="_blank" rel="noopener">Payhip</a> · <a id="ef-dynamic-kofi"') !== -1, 'emergency dynamic Payhip link');
  assert.ok(HTML.indexOf('href="https://payhip.com/b/M5WGw" target="_blank" rel="noopener">Payhip</a> · <a id="saas-dynamic-kofi"') !== -1, 'SaaS dynamic Payhip link');
});

test('dom: the dynamic offer lines hide once the 2027LAUNCH code has expired', () => {
  const expired = buildDom(null, { expireBadges: ['ef-dynamic-offer', 'saas-dynamic-offer'] });
  assert.equal(expired.document.getElementById('ef-dynamic-offer').hidden, true);
  assert.equal(expired.document.getElementById('saas-dynamic-offer').hidden, true);
  const live = buildDom();
  assert.equal(live.document.getElementById('ef-dynamic-offer').hidden, false);
  assert.equal(live.document.getElementById('saas-dynamic-offer').hidden, false);
});


test('page: every lead magnet points straight at the free cheat sheet', () => {
  const anchors = HTML.match(/<a[^>]*data-lead-url="en"[^>]*>/g) || [];
  assert.equal(anchors.length, 10, 'one banner per calculator plus the footer');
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
  e2: 'https://ko-fi.com/s/ebbc797f4b',
  e3: 'https://ko-fi.com/s/0f82ccac7d'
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
  assert.equal(codeAnchors.length, 0, 'the code belongs outside anchor text; keep it in badges and notes');
});

test('page: every paid Gumroad product link carries the 2027LAUNCH code and free links stay plain', () => {
  const urls = HTML.match(/https:\/\/hennak6\.gumroad\.com\/l\/[^"'\s<>]+/g) || [];
  const paid = urls.filter((u) => u.indexOf('/l/free-') === -1);
  const free = urls.filter((u) => u.indexOf('/l/free-') !== -1);
  assert.ok(paid.length >= 70, 'paid Gumroad product links, got ' + paid.length);
  assert.ok(free.length >= 19, 'free Gumroad product links, got ' + free.length);
  paid.forEach((u) => assert.ok(u.endsWith('?code=2027LAUNCH'), 'paid link without code: ' + u));
  free.forEach((u) => assert.ok(u.indexOf('?') === -1, 'free link carries a query: ' + u));
  const storeLinks = HTML.match(/href="https:\/\/hennak6\.gumroad\.com"/g) || [];
  assert.equal(storeLinks.length, 3, 'store home links stay without a code');
});

test('page: paid Payhip parallel lines show the 2027LAUNCH price beside the list price', () => {
  const lines = HTML.split('\n').filter((line) => line.indexOf('class="also-payhip') !== -1 && line.indexOf('payhip.com/b/') !== -1 && line.indexOf('b/tWkoi') === -1);
  assert.ok(lines.length >= 25, 'paid Payhip lines, got ' + lines.length);
  lines.forEach((line) => {
    assert.ok(line.indexOf('2027LAUNCH') !== -1, 'Payhip line without the code: ' + line.trim());
    assert.ok(line.indexOf('→') !== -1, 'Payhip line without the discounted price: ' + line.trim());
  });
  const free = HTML.split('\n').filter((line) => line.indexOf('class="also-payhip') !== -1 && line.indexOf('b/tWkoi') !== -1);
  assert.equal(free.length, 1, 'one free Payhip sampler line');
  assert.equal(free[0].indexOf('2027LAUNCH'), -1, 'the free sampler has no code');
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
  assert.equal(badges.length, 39, '38 product badges plus the bundle');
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

test('page: the Apify 2 + seller margin bundle is linked on Gumroad, Payhip and Ko-fi at $49', () => {
  const gumroad = 'https://hennak6.gumroad.com/l/apify2-seller-margin-bundle?code=2027LAUNCH';
  assert.ok(HTML.indexOf(gumroad) !== -1, 'Gumroad Apify 2 bundle');
  assert.ok(HTML.indexOf('https://payhip.com/b/7Jw4A') !== -1, 'Payhip Apify 2 bundle');
  assert.ok(HTML.indexOf('https://ko-fi.com/s/d0ccf08489') !== -1, 'Ko-fi Apify 2 bundle');
  assert.ok(HTML.indexOf('<s id="rec-apify2-was">$49</s> $39.20') !== -1, 'result card launch price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="rec-apify2-base" hidden>$49</span>') !== -1, 'result card plain price');
  assert.ok(new RegExp('id="rec-apify2-badge"[^>]*data-expires="2026-12-24T00:00:00\\+09:00"').test(HTML), 'rec-apify2-badge expiry');
  const panel = HTML.slice(HTML.indexOf('id="panel-seller"'), HTML.indexOf('id="panel-svg"'));
  assert.ok(panel.indexOf(gumroad) !== -1, 'linked inside the seller panel');
  assert.ok(panel.indexOf('https://payhip.com/b/7Jw4A') !== -1, 'Payhip link inside the seller panel');
  assert.ok(panel.indexOf('https://ko-fi.com/s/d0ccf08489') !== -1, 'Ko-fi link inside the seller panel');
  assert.ok(panel.indexOf('Apify Price Monitor + Seller Margin Automation Bundle') !== -1, 'bundle title inside the seller panel');
});

test('page: the Apify 1 SEO audit bundle is linked on Gumroad, Payhip and Ko-fi at $49', () => {
  const gumroad = 'https://hennak6.gumroad.com/l/apify1-seo-audit-bundle?code=2027LAUNCH';
  assert.ok(HTML.indexOf(gumroad) !== -1, 'Gumroad Apify 1 bundle');
  assert.ok(HTML.indexOf('https://payhip.com/b/k06Kt') !== -1, 'Payhip Apify 1 bundle');
  assert.ok(HTML.indexOf('https://ko-fi.com/s/d1a13c9543') !== -1, 'Ko-fi Apify 1 bundle');
  assert.ok(HTML.indexOf('Apify SEO, Open Graph &amp; Pricing Page Audit Bundle') !== -1, 'bundle title');
  assert.ok(HTML.indexOf('<s id="rec-saas-apify1-was">$49</s> $39.20') !== -1, 'SaaS panel result card launch price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="rec-saas-apify1-base" hidden>$49</span>') !== -1, 'SaaS panel result card plain price');
  assert.ok(new RegExp('id="rec-saas-apify1-badge"[^>]*data-expires="2026-12-24T00:00:00\\+09:00"').test(HTML), 'rec-saas-apify1-badge expiry');
  assert.ok(HTML.indexOf('<s id="rec-apify1-was">$49</s> $39.20') !== -1, 'seller panel result card launch price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="rec-apify1-base" hidden>$49</span>') !== -1, 'seller panel result card plain price');
  assert.ok(new RegExp('id="rec-apify1-badge"[^>]*data-expires="2026-12-24T00:00:00\\+09:00"').test(HTML), 'rec-apify1-badge expiry');
  const saasPanel = HTML.slice(HTML.indexOf('id="panel-saas"'), HTML.indexOf('id="recommended"'));
  assert.ok(saasPanel.indexOf(gumroad) !== -1, 'linked inside the SaaS panel');
  assert.ok(saasPanel.indexOf('https://payhip.com/b/k06Kt') !== -1, 'Payhip link inside the SaaS panel');
  assert.ok(saasPanel.indexOf('https://ko-fi.com/s/d1a13c9543') !== -1, 'Ko-fi link inside the SaaS panel');
  assert.ok(saasPanel.indexOf('Is your pricing page sending the right signals?') !== -1, 'Apify 1 card kicker inside the SaaS panel');
  const sellerPanel = HTML.slice(HTML.indexOf('id="panel-seller"'), HTML.indexOf('id="panel-svg"'));
  assert.ok(sellerPanel.indexOf(gumroad) !== -1, 'linked inside the seller panel');
  assert.ok(sellerPanel.indexOf('https://payhip.com/b/k06Kt') !== -1, 'Payhip link inside the seller panel');
  assert.ok(sellerPanel.indexOf('https://ko-fi.com/s/d1a13c9543') !== -1, 'Ko-fi link inside the seller panel');
  assert.ok(sellerPanel.indexOf('Does your product page show a price, schema and a buy button?') !== -1, 'Apify 1 card kicker inside the seller panel');
});

test('page: the Anti-Leak Scanner is linked on Gumroad, Payhip and Ko-fi at $29 Standard / $79 Pro', () => {
  const gumroad = 'https://hennak6.gumroad.com/l/anti-leak-scanner-dmca-pack?code=2027LAUNCH';
  const title = 'Digital Product Anti-Leak Scanner &amp; DMCA Takedown Pack (2027)';
  assert.ok(HTML.indexOf(gumroad) !== -1, 'Gumroad Anti-Leak Scanner');
  assert.ok(HTML.indexOf('https://payhip.com/b/krwS7') !== -1, 'Payhip Anti-Leak Scanner');
  assert.ok(HTML.indexOf('https://ko-fi.com/s/56af52ce62') !== -1, 'Ko-fi Anti-Leak Scanner');
  assert.equal(HTML.split(title).length - 1, 2, 'Anti-Leak Scanner title on the seller panel card and the recommended card');
  assert.ok(HTML.indexOf('<s id="rec-antileak-was">$29</s> $23.20') !== -1, 'seller panel result card launch price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="rec-antileak-base" hidden>$29 Standard · $79 Pro</span>') !== -1, 'seller panel plain price');
  assert.ok(HTML.indexOf('<span class="offer-extra" id="rec-antileak-pro">Pro: <s>$79</s> $63.20 with code</span>') !== -1, 'seller panel Pro price');
  assert.ok(new RegExp('id="rec-antileak-badge"[^>]*data-expires="2026-12-24T00:00:00\\+09:00"').test(HTML), 'rec-antileak-badge expiry');
  assert.ok(HTML.indexOf('<s id="recard-antileak-was">$29</s> $23.20') !== -1, 'recommended card launch price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="recard-antileak-base" hidden>$29 Standard · $79 Pro</span>') !== -1, 'recommended card plain price');
  assert.ok(HTML.indexOf('<span class="offer-extra" id="recard-antileak-pro">Pro: <s>$79</s> $63.20 with code</span>') !== -1, 'recommended card Pro price');
  assert.ok(new RegExp('id="recard-antileak-badge"[^>]*data-expires="2026-12-24T00:00:00\\+09:00"').test(HTML), 'recard-antileak-badge expiry');
  const sellerPanel = HTML.slice(HTML.indexOf('id="panel-seller"'), HTML.indexOf('id="panel-svg"'));
  assert.ok(sellerPanel.indexOf(gumroad) !== -1, 'linked inside the seller panel');
  assert.ok(sellerPanel.indexOf('https://payhip.com/b/krwS7') !== -1, 'Payhip link inside the seller panel');
  assert.ok(sellerPanel.indexOf('https://ko-fi.com/s/56af52ce62') !== -1, 'Ko-fi link inside the seller panel');
  assert.ok(sellerPanel.indexOf('Is your template or e-book being shared for free somewhere?') !== -1, 'scanner card kicker inside the seller panel');
  const recs = HTML.slice(HTML.indexOf('<div class="recs-grid">'));
  assert.ok(recs.indexOf(gumroad) !== -1, 'linked inside the recommended grid');
  assert.ok(recs.indexOf('https://payhip.com/b/krwS7') !== -1, 'Payhip link inside the recommended grid');
  assert.ok(recs.indexOf('https://ko-fi.com/s/56af52ce62') !== -1, 'Ko-fi link inside the recommended grid');
  assert.ok(recs.indexOf('For digital product sellers') !== -1, 'recommended card tag');
});

test('page: every result card and CTA keeps Gumroad and adds a Ko-fi option', () => {
  const resultCards = HTML.split('<div class="result-rec">').slice(1);
  assert.equal(resultCards.length, 15, 'fifteen result cards: eleven calculator cards, the Notion SaaS OS, the Apify 2 bundle, the two Apify 1 bundle cards and the Anti-Leak Scanner');
  const apifyCards = resultCards.filter((block) => block.slice(0, block.indexOf('</div>')).indexOf('apify2-seller-margin-bundle') !== -1);
  assert.equal(apifyCards.length, 1, 'one Apify 2 bundle result card');
  const apify1Cards = resultCards.filter((block) => block.slice(0, block.indexOf('</div>')).indexOf('apify1-seo-audit-bundle') !== -1);
  assert.equal(apify1Cards.length, 2, 'two Apify 1 bundle result cards (SaaS runway and seller margin)');
  resultCards.forEach((block, i) => {
    const card = block.slice(0, block.indexOf('</div>'));
    assert.ok(card.indexOf('hennak6.gumroad.com/l/') !== -1, 'result card ' + (i + 1) + ' lost Gumroad');
    assert.ok(card.indexOf('ko-fi.com') !== -1, 'result card ' + (i + 1) + ' has no Ko-fi link');
  });
  const ctaBlocks = HTML.split('<div class="cta-actions">').slice(1);
  assert.equal(ctaBlocks.length, 9, 'nine calculator CTAs');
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

test('page: the SaaS financial model is linked on Gumroad, Payhip and Ko-fi at $24.90', () => {
  const gumroad = 'https://hennak6.gumroad.com/l/2027-saas-mrr-churn-cohort-runway-model';
  assert.ok(HTML.indexOf(gumroad) !== -1, 'Gumroad SaaS model');
  assert.ok(HTML.indexOf('https://payhip.com/b/M5WGw') !== -1, 'Payhip SaaS model');
  assert.ok(HTML.indexOf('https://ko-fi.com/s/24fa79daf9') !== -1, 'Ko-fi SaaS model');
  assert.ok((HTML.match(new RegExp(gumroad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length >= 5, 'Gumroad link in result card, CTA, rec card, footer');
  assert.ok(HTML.indexOf('2027 Small SaaS, Digital Product &amp; Subscription MRR, Churn, Cohort &amp; Runway Financial Model') !== -1, 'product title');
  assert.ok(HTML.indexOf('<s id="rec-saas-was">$24.90</s> $19.92') !== -1, 'result card launch price');
  assert.ok(HTML.indexOf('<s id="saas-strike">$24.90</s> $19.92') !== -1, 'CTA launch price');
  assert.ok(HTML.indexOf('<s id="recard-saas-was">$24.90</s> $19.92') !== -1, 'rec card launch price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="rec-saas-base" hidden>$24.90</span>') !== -1, 'result card plain price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="saas-base" hidden>$24.90</span>') !== -1, 'CTA plain price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="recard-saas-base" hidden>$24.90</span>') !== -1, 'rec card plain price');
  ['rec-saas-badge', 'saas-badge', 'recard-saas-badge'].forEach((id) => {
    assert.ok(new RegExp('id="' + id + '"[^>]*data-expires="2026-12-24T00:00:00\\+09:00"').test(HTML), id + ' expiry');
  });
  const panel = HTML.slice(HTML.indexOf('id="panel-saas"'), HTML.indexOf('id="recommended"'));
  assert.ok(panel.indexOf(gumroad) !== -1, 'linked inside the SaaS panel');
  assert.ok(panel.indexOf('https://payhip.com/b/M5WGw') !== -1, 'Payhip link inside the panel');
  assert.ok(panel.indexOf('https://ko-fi.com/s/24fa79daf9') !== -1, 'Ko-fi link inside the panel');
});

test('page: the Notion SaaS OS template is linked on Gumroad, Payhip and Ko-fi at $19.90', () => {
  const gumroad = 'https://hennak6.gumroad.com/l/notion-saas-os-mrr-churn-runway';
  const payhip = 'https://payhip.com/b/f4T3k';
  assert.ok(HTML.indexOf(gumroad) !== -1, 'Gumroad Notion SaaS OS');
  assert.ok(HTML.indexOf(payhip) !== -1, 'Payhip Notion SaaS OS');
  assert.ok(HTML.indexOf(KOFI.e3) !== -1, 'Ko-fi Notion SaaS OS');
  assert.ok((HTML.match(new RegExp(gumroad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length >= 5, 'Gumroad link in result card, CTA, rec card, footer');
  assert.ok((HTML.match(new RegExp(payhip.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length >= 4, 'Payhip link in result card, CTA, rec card, footer');
  assert.ok(HTML.indexOf('SaaS OS — MRR, Churn &amp; Runway (2027) · Notion Template') !== -1, 'product title');
  assert.ok(HTML.indexOf('All-in-one SaaS OS (7 DBs · 21 Formulas)') !== -1, 'Notion card descriptor');
  assert.ok(HTML.indexOf('Prefer Notion?') !== -1, 'Notion prompt');
  assert.ok(HTML.indexOf('<s id="rec-saas-notion-was">$19.90</s> $15.92') !== -1, 'result card launch price');
  assert.ok(HTML.indexOf('<s id="saas-notion-was">$19.90</s> $15.92') !== -1, 'CTA launch price');
  assert.ok(HTML.indexOf('<s id="recard-saas-notion-was">$19.90</s> $15.92') !== -1, 'rec card launch price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="rec-saas-notion-base" hidden>$19.90</span>') !== -1, 'result card plain price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="saas-notion-base" hidden>$19.90</span>') !== -1, 'CTA plain price');
  assert.ok(HTML.indexOf('<span class="offer-base" id="recard-saas-notion-base" hidden>$19.90</span>') !== -1, 'rec card plain price');
  ['rec-saas-notion-badge', 'saas-notion-badge', 'recard-saas-notion-badge'].forEach((id) => {
    assert.ok(new RegExp('id="' + id + '"[^>]*data-expires="2026-12-24T00:00:00\\+09:00"').test(HTML), id + ' expiry');
  });
  const panel = HTML.slice(HTML.indexOf('id="panel-saas"'), HTML.indexOf('id="recommended"'));
  assert.ok(panel.indexOf(gumroad) !== -1, 'linked inside the SaaS panel');
  assert.ok(panel.indexOf(payhip) !== -1, 'Payhip link inside the SaaS panel');
  assert.ok(panel.indexOf(KOFI.e3) !== -1, 'Ko-fi link inside the SaaS panel');
  assert.ok(panel.indexOf('Prefer Notion?') !== -1, 'Prefer Notion prompt inside the SaaS panel');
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

test('page: all fifteen recommended cards carry a Ko-fi link and keep Gumroad and Payhip', () => {
  const cards = HTML.split('<article class="rec-card').slice(1);
  assert.equal(cards.length, 15, 'fifteen recommended cards');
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
  const saasCard = cards[10];
  assert.ok(saasCard.indexOf('2027 Small SaaS, Digital Product &amp; Subscription MRR, Churn, Cohort &amp; Runway Financial Model') !== -1, 'SaaS rec card');
  assert.ok(saasCard.indexOf('https://hennak6.gumroad.com/l/2027-saas-mrr-churn-cohort-runway-model') !== -1, 'SaaS card Gumroad link');
  assert.ok(saasCard.indexOf('https://payhip.com/b/M5WGw') !== -1, 'SaaS card Payhip link');
  assert.ok(saasCard.indexOf('https://ko-fi.com/s/24fa79daf9') !== -1, 'SaaS card Ko-fi link');
  const notionSaasCard = cards[11];
  assert.ok(notionSaasCard.indexOf('SaaS OS — MRR, Churn &amp; Runway (2027) · Notion Template') !== -1, 'Notion SaaS rec card');
  assert.ok(notionSaasCard.indexOf('https://hennak6.gumroad.com/l/notion-saas-os-mrr-churn-runway') !== -1, 'Notion SaaS card Gumroad link');
  assert.ok(notionSaasCard.indexOf('https://payhip.com/b/f4T3k') !== -1, 'Notion SaaS card Payhip link');
  assert.ok(notionSaasCard.indexOf(KOFI.e3) !== -1, 'Notion SaaS card Ko-fi link');
  assert.ok(notionSaasCard.indexOf('<s id="recard-saas-notion-was">$19.90</s> $15.92') !== -1, 'Notion SaaS card launch price');
  const bundleCard = cards[12];
  assert.ok(bundleCard.indexOf(KOFI.k1) !== -1, 'bundle card links the Ko-fi bundle');
  const antiLeakCard = cards[13];
  assert.ok(antiLeakCard.indexOf('Digital Product Anti-Leak Scanner &amp; DMCA Takedown Pack (2027)') !== -1, 'Anti-Leak Scanner rec card');
  assert.ok(antiLeakCard.indexOf('https://hennak6.gumroad.com/l/anti-leak-scanner-dmca-pack?code=2027LAUNCH') !== -1, 'Anti-Leak Scanner card Gumroad link');
  assert.ok(antiLeakCard.indexOf('https://payhip.com/b/krwS7') !== -1, 'Anti-Leak Scanner card Payhip link');
  assert.ok(antiLeakCard.indexOf('https://ko-fi.com/s/56af52ce62') !== -1, 'Anti-Leak Scanner card Ko-fi link');
  assert.ok(antiLeakCard.indexOf('For digital product sellers') !== -1, 'Anti-Leak Scanner card tag');
  const samplerCard = cards[14];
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

test('page: all ten lead magnets also offer the free cheat sheet on Ko-fi', () => {
  const leadBlocks = HTML.split('<p class="lead-kofi">').slice(1);
  assert.equal(leadBlocks.length, 10, 'one Ko-fi cheat sheet line under each of the nine asides and the footer');
  leadBlocks.forEach((block) => {
    const line = block.slice(0, block.indexOf('</p>'));
    assert.ok(line.indexOf('href="' + KOFI.k0 + '"') !== -1, 'lead magnet Ko-fi line must point at K0');
    assert.ok(line.indexOf('target="_blank"') !== -1 && line.indexOf('rel="noopener"') !== -1, 'safe new tab');
  });
  const banners = HTML.match(/<a[^>]*data-lead-url="en"[^>]*>/g) || [];
  assert.equal(banners.length, 10, 'Gumroad lead magnet banners unchanged');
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
