/* 단위 테스트: 계산 함수만 검증합니다. (DOM 없음) */
'use strict';

const { test, assert, near, approx } = require('./harness');
const KRCalc = require('../app.js');

/* ---------- 종합소득세 기본세율 ---------- */

test('incomeTax: 0원은 0원', () => {
  assert.equal(KRCalc.incomeTax(0).tax, 0);
});

test('incomeTax: 1,400만원은 6%', () => {
  near(KRCalc.incomeTax(14000000).tax, 840000);
  assert.equal(KRCalc.incomeTax(14000000).rate, 0.06);
});

test('incomeTax: 3,200만원은 15% 구간', () => {
  near(KRCalc.incomeTax(32000000).tax, 3540000);
  assert.equal(KRCalc.incomeTax(32000000).rate, 0.15);
});

test('incomeTax: 8,800만원 경계', () => {
  near(KRCalc.incomeTax(88000000).tax, 15360000);
  assert.equal(KRCalc.incomeTax(88000000).rate, 0.24);
});

test('incomeTax: 1억 5,000만원 경계', () => {
  near(KRCalc.incomeTax(150000000).tax, 37060000);
  assert.equal(KRCalc.incomeTax(150000000).rate, 0.35);
});

test('incomeTax: 3억원 경계', () => {
  near(KRCalc.incomeTax(300000000).tax, 94060000);
  assert.equal(KRCalc.incomeTax(300000000).rate, 0.38);
});

test('incomeTax: 5억원 경계', () => {
  near(KRCalc.incomeTax(500000000).tax, 174060000);
  assert.equal(KRCalc.incomeTax(500000000).rate, 0.4);
});

test('incomeTax: 10억원 경계', () => {
  near(KRCalc.incomeTax(1000000000).tax, 384060000);
  assert.equal(KRCalc.incomeTax(1000000000).rate, 0.42);
});

test('incomeTax: 10억원 초과는 45%', () => {
  near(KRCalc.incomeTax(1100000000).tax, 429060000);
  assert.equal(KRCalc.incomeTax(1100000000).rate, 0.45);
});

test('incomeTax: 음수는 0으로 막는다', () => {
  assert.equal(KRCalc.incomeTax(-5000000).tax, 0);
});

/* ---------- 부가세 ---------- */

test('일반과세: 부가세 포함 매출과 매입', () => {
  const r = KRCalc.taxpayer({
    type: 'general',
    sales: 5000000,
    purchases: 800000,
    salesIncludesVat: true,
    expenseRate: 60,
    withholdingRate: 0,
    deduction: 1500000
  });
  near(r.annualSales, 60000000);
  near(r.supply, 60000000 / 1.1);
  near(r.outputVat, 60000000 / 11);
  near(r.inputVat, 9600000 / 11);
  near(r.vat, 60000000 / 11 - 9600000 / 11);
  near(r.monthlyVat, r.vat / 12);
  near(r.halfYearVat, r.vat / 2);
});

test('일반과세: 공급가액으로 넣으면 10%를 그대로 더한다', () => {
  const incl = KRCalc.taxpayer({ type: 'general', sales: 5000000, purchases: 0, salesIncludesVat: true });
  const excl = KRCalc.taxpayer({ type: 'general', sales: 5000000, purchases: 0, salesIncludesVat: false });
  near(excl.supply, 60000000);
  near(excl.vat, 6000000);
  assert.ok(excl.vat > incl.vat);
});

test('일반과세: 매입세액이 더 크면 0원', () => {
  const r = KRCalc.taxpayer({ type: 'general', sales: 1000000, purchases: 3000000, salesIncludesVat: true });
  assert.equal(r.vat, 0);
});

test('간이과세: 공급대가 × 부가율 × 10% − 매입 0.5%', () => {
  const r = KRCalc.taxpayer({
    type: 'simple',
    sales: 5000000,
    purchases: 800000,
    salesIncludesVat: true,
    businessRate: 15
  });
  near(r.gross, 60000000);
  near(r.outputVat, 60000000 * 0.15 * 0.1);
  near(r.inputVat, 9600000 * 0.005);
  near(r.vat, 900000 - 48000);
});

test('간이과세: 공급가액 입력이면 1.1을 곱한다', () => {
  const r = KRCalc.taxpayer({ type: 'simple', sales: 1000000, purchases: 0, salesIncludesVat: false, businessRate: 15 });
  near(r.gross, 13200000);
  near(r.vat, 13200000 * 0.15 * 0.1);
});

test('간이과세: 연 매출 1억 400만원이면 전환 경고', () => {
  const r = KRCalc.taxpayer({ type: 'simple', sales: 9000000, purchases: 0, salesIncludesVat: true });
  assert.ok(r.warnings.some((w) => w.includes('간이과세 기준')));
});

test('프리랜서: 부가세는 0원', () => {
  const r = KRCalc.taxpayer({ type: 'freelance', sales: 5000000, purchases: 800000 });
  assert.equal(r.vat, 0);
  assert.equal(r.monthlyVat, 0);
});

/* ---------- 3.3% 환급 ---------- */

test('프리랜서 기본 예시: 5월 환급 643,500원', () => {
  const r = KRCalc.taxpayer({
    type: 'freelance',
    sales: 5000000,
    purchases: 800000,
    salesIncludesVat: true,
    expenseRate: 70,
    withholdingRate: 3.3,
    deduction: 1500000
  });
  near(r.supply, 60000000, 'supply');
  near(r.expense, 42000000, 'expense');
  near(r.businessIncome, 18000000, 'businessIncome');
  near(r.taxBase, 16500000, 'taxBase');
  near(r.incomeTax, 1215000, 'incomeTax');
  near(r.localTax, 121500, 'localTax');
  near(r.incomeTotal, 1336500, 'incomeTotal');
  near(r.withheld, 1980000, 'withheld');
  near(r.balance, 643500, 'balance');
  near(r.monthlyIncomeReserve, 0, 'monthlyIncomeReserve');
});

test('추가납부: 경비율이 낮으면 음수 잔액', () => {
  const r = KRCalc.taxpayer({
    type: 'freelance',
    sales: 5000000,
    expenseRate: 20,
    withholdingRate: 3.3,
    deduction: 1500000
  });
  assert.ok(r.balance < 0, 'balance=' + r.balance);
  assert.ok(r.monthlyIncomeReserve > 0);
});

test('매달 떼어 둘 돈 = 부가세 적립 + 종소세 적립', () => {
  const r = KRCalc.taxpayer({
    type: 'general',
    sales: 5000000,
    purchases: 800000,
    expenseRate: 60,
    withholdingRate: 3.3,
    deduction: 1500000
  });
  near(r.monthlySetAside, r.monthlyVatReserve + r.monthlyIncomeReserve);
});

test('원천징수 0%면 기납부 0', () => {
  const r = KRCalc.taxpayer({ type: 'freelance', sales: 5000000, expenseRate: 70, withholdingRate: 0 });
  assert.equal(r.withheld, 0);
});

test('매출 0이면 나눗셈 없이 0', () => {
  const r = KRCalc.taxpayer({ type: 'freelance', sales: 0 });
  assert.equal(r.supply, 0);
  assert.equal(r.incomeTotal, 0);
  assert.equal(r.effectiveRate, 0);
});

test('경비율 0% 경고', () => {
  const r = KRCalc.taxpayer({ type: 'freelance', sales: 3000000, expenseRate: 0 });
  assert.ok(r.warnings.some((w) => w.includes('경비율 0%')));
});

/* ---------- 셀러 마진 ---------- */

test('스마트스토어 기본 예시: 건당 순이익 10,564원', () => {
  const r = KRCalc.seller({
    price: 29900,
    cost: 9800,
    shipping: 3000,
    channelRate: 4.947,
    rateIncludesVat: true,
    priceIncludesVat: true,
    adSpend: 4000,
    volume: 100,
    targetMargin: 20
  });
  near(r.supply, 29900 / 1.1, 'supply');
  near(r.fee, 29900 * 0.04947, 'fee');
  near(r.netProfit, 10564.4, 'netProfit');
  approx(r.marginRate, 0.3533, 1e-4, 'marginRate');
  near(r.maxAd, 14200.77, 'maxAd');
  approx(r.breakevenRoas, 2.1055, 1e-4, 'breakevenRoas');
  approx(r.currentRoas, 7.475, 1e-9, 'currentRoas');
  assert.equal(Math.round(r.monthlyProfit), 1056441);
  assert.equal(r.recommendedPrice, 23000);
  assert.equal(r.profitable, true);
});

test('부가세는 순이익의 10%만 남는다(모두 공제 가정)', () => {
  const r = KRCalc.seller({
    price: 30000, cost: 10000, shipping: 3000, channelRate: 5,
    rateIncludesVat: true, priceIncludesVat: true, adSpend: 2000
  });
  near(r.vatDue, r.netProfit * 0.1);
  near(r.netProfit, (30000 - 1500 - 10000 - 3000 - 2000) / 1.1);
});

test('쿠팡 요율은 부가세 별도라 1.1배가 빠진다', () => {
  const r = KRCalc.seller({
    price: 20000, cost: 5000, shipping: 0, channelRate: 10.8,
    rateIncludesVat: false, priceIncludesVat: true, adSpend: 0
  });
  approx(r.effRate, 0.1188, 1e-9);
  near(r.fee, 20000 * 0.1188);
  assert.ok(r.warnings.some((w) => w.includes('부가세 별도')));
});

test('판매가가 부가세 별도면 공급가액이 판매가', () => {
  const r = KRCalc.seller({
    price: 22000, cost: 11000, shipping: 0, channelRate: 5,
    rateIncludesVat: true, priceIncludesVat: false, adSpend: 0
  });
  near(r.supply, 22000);
  near(r.costNet, 11000);
});

test('적자 상품은 경고를 띄운다', () => {
  const r = KRCalc.seller({
    price: 10000, cost: 9000, shipping: 3000, channelRate: 10.8,
    rateIncludesVat: false, priceIncludesVat: true, adSpend: 1500
  });
  assert.ok(r.netProfit < 0);
  assert.equal(r.profitable, false);
  assert.ok(r.warnings.some((w) => w.includes('손해')));
});

test('광고 여력이 없으면 손익분기 ROAS는 무한대', () => {
  const r = KRCalc.seller({
    price: 10000, cost: 9500, shipping: 0, channelRate: 5,
    rateIncludesVat: true, priceIncludesVat: true, adSpend: 0
  });
  assert.ok(r.maxAd <= 0);
  assert.equal(r.breakevenRoas, Infinity);
  assert.ok(r.warnings.some((w) => w.includes('광고비를 낼 여유')));
});

test('목표 마진이 너무 높으면 권장가가 없다', () => {
  const r = KRCalc.seller({
    price: 30000, cost: 10000, shipping: 3000, channelRate: 4.947,
    rateIncludesVat: true, priceIncludesVat: true, adSpend: 0, targetMargin: 95
  });
  assert.equal(r.recommendedPrice, null);
});

test('권장 판매가는 100원 단위로 올림', () => {
  const r = KRCalc.seller({
    price: 30000, cost: 12345, shipping: 3210, channelRate: 4.947,
    rateIncludesVat: true, priceIncludesVat: true, adSpend: 1111, targetMargin: 25
  });
  assert.equal(r.recommendedPrice % 100, 0);
  const check = KRCalc.seller({
    price: r.recommendedPrice, cost: 12345, shipping: 3210, channelRate: 4.947,
    rateIncludesVat: true, priceIncludesVat: true, adSpend: 1111
  });
  assert.ok(check.marginRate >= 0.25);
});

test('건당 최대 광고비는 판매가 대비 비율로도 나온다', () => {
  const r = KRCalc.seller({
    price: 29900, cost: 9800, shipping: 3000, channelRate: 4.947,
    rateIncludesVat: true, priceIncludesVat: true, adSpend: 4000
  });
  near(r.maxAdRate, r.maxAd / 29900);
});

/* ---------- 임대소득세 ---------- */

test('분리과세: 미등록 50%·공제 200만·14%', () => {
  const r = KRCalc.rental({
    monthlyRent: 1200000,
    monthlyExpense: 250000,
    units: 2,
    otherIncome: 20000000,
    registered: false,
    useActualExpense: true,
    deduction: 1500000
  });
  near(r.annualRent, 14400000);
  near(r.separation.expense, 7200000);
  near(r.separation.allowance, 2000000);
  near(r.separation.taxBase, 5200000);
  near(r.separation.tax, 728000);
  near(r.separation.local, 72800);
  near(r.separation.total, 800800);
});

test('분리과세: 등록이면 60%·공제 400만', () => {
  const r = KRCalc.rental({
    monthlyRent: 1200000, monthlyExpense: 250000, units: 2, otherIncome: 10000000,
    registered: true, useActualExpense: true, deduction: 1500000
  });
  near(r.separation.expense, 8640000);
  near(r.separation.allowance, 4000000);
  near(r.separation.taxBase, 1760000);
  near(r.separation.total, 1760000 * 0.14 * 1.1);
});

test('종합과세: 다른 소득 몫을 빼고 증분만 계산', () => {
  const r = KRCalc.rental({
    monthlyRent: 1200000, monthlyExpense: 250000, units: 2, otherIncome: 20000000,
    registered: false, useActualExpense: true, deduction: 1500000
  });
  near(r.combined.rentIncome, 11400000);
  near(r.combined.baseOther, 18500000);
  near(r.combined.baseTotal, 29900000);
  near(r.combined.tax, 1710000);
  near(r.combined.local, 171000);
  near(r.combined.total, 1881000);
});

test('기본 예시는 분리과세가 유리하다', () => {
  const r = KRCalc.rental({
    monthlyRent: 1200000, monthlyExpense: 250000, units: 2, otherIncome: 20000000,
    registered: false, useActualExpense: true, deduction: 1500000
  });
  assert.equal(r.better, 'separation');
  near(r.saving, 1881000 - 800800);
  near(r.monthlyReserve, 800800 / 12);
});

test('다른 소득이 없으면 종합과세가 유리할 수 있다', () => {
  const r = KRCalc.rental({
    monthlyRent: 1200000, monthlyExpense: 250000, units: 2, otherIncome: 0,
    registered: false, useActualExpense: true, deduction: 1500000
  });
  assert.equal(r.better, 'combined');
  near(r.combined.tax, 594000);
});

test('연 임대수입 2,000만원 초과면 분리과세 선택 불가', () => {
  const r = KRCalc.rental({
    monthlyRent: 2000000, monthlyExpense: 0, units: 3, otherIncome: 0,
    registered: false, useActualExpense: true, deduction: 1500000
  });
  assert.equal(r.separation.available, false);
  assert.equal(r.better, 'combined');
  assert.ok(r.warnings.some((w) => w.includes('2,000만원을 넘어')));
});

test('다른 소득 2,000만원 초과면 분리과세 공제 없음', () => {
  const r = KRCalc.rental({
    monthlyRent: 1000000, monthlyExpense: 0, units: 2, otherIncome: 30000000,
    registered: false, useActualExpense: true, deduction: 1500000
  });
  assert.equal(r.separation.allowance, 0);
  assert.ok(r.warnings.some((w) => w.includes('기본공제')));
});

test('1주택은 비과세 안내', () => {
  const r = KRCalc.rental({
    monthlyRent: 800000, monthlyExpense: 100000, units: 1, otherIncome: 0,
    registered: false, useActualExpense: true, deduction: 1500000
  });
  assert.ok(r.warnings.some((w) => w.includes('비과세')));
});

test('3주택 이상·보증금 3억 초과면 간주임대료 안내', () => {
  const r = KRCalc.rental({
    monthlyRent: 1000000, monthlyExpense: 0, units: 3, otherIncome: 0,
    deposit: 400000000, registered: false, useActualExpense: true, deduction: 1500000
  });
  assert.ok(r.warnings.some((w) => w.includes('간주임대료')));
});

test('경비율 추계로 바꾸면 실제 경비 대신 법정 경비율', () => {
  const actual = KRCalc.rental({
    monthlyRent: 1000000, monthlyExpense: 100000, units: 2, otherIncome: 0,
    registered: false, useActualExpense: true, deduction: 1500000
  });
  const rate = KRCalc.rental({
    monthlyRent: 1000000, monthlyExpense: 100000, units: 2, otherIncome: 0,
    registered: false, useActualExpense: false, deduction: 1500000
  });
  near(actual.combined.rentIncome, 10800000);
  near(rate.combined.rentIncome, 6000000);
});

/* ---------- 1인샵 시술 원가·시간당 공헌이익 ---------- */

function beauty(overrides) {
  return KRCalc.beauty(Object.assign({
    price: 45000,
    minutes: 60,
    material: 4700,
    cardRate: 2.2,
    incentiveRate: 10,
    hourlyTarget: 25000,
    targetMargin: 25,
    priceIncludesVat: true
  }, overrides || {}));
}

test('뷰티 기본 예시: 순매출 40,909원, 변동비 9,781원, 공헌이익 31,128원', () => {
  const r = beauty();
  assert.equal(r.supply, 40909);
  assert.equal(r.payment, 45000);
  assert.equal(r.cardFee, 990);
  assert.equal(r.incentive, 4091);
  assert.equal(r.variableCost, 9781);
  assert.equal(r.contribution, 31128);
  approx(r.contributionRate, 31128 / 40909, 1e-9, 'contributionRate');
  assert.equal(r.hourly, 31128);
  assert.equal(r.verdict, '양호');
  assert.equal(r.recommendedPrice, 52300);
  assert.equal(r.gap, 7300);
  assert.deepEqual(r.warnings, []);
});

test('뷰티: 원장 직접 시술(인센티브 0%)이면 권장 정가가 45,100원', () => {
  const r = beauty({ incentiveRate: 0 });
  assert.equal(r.incentive, 0);
  assert.equal(r.variableCost, 5690);
  assert.equal(r.contribution, 35219);
  assert.equal(r.hourly, 35219);
  assert.equal(r.verdict, '양호');
  assert.equal(r.recommendedPrice, 45100);
  assert.equal(r.gap, 100);
});

test('뷰티: 판정은 시간당 공헌이익 4.5만·3만·2만원 기준', () => {
  assert.equal(beauty({ price: 90000 }).verdict, '추천');
  assert.equal(beauty({ price: 60000 }).verdict, '양호');
  assert.equal(beauty({ price: 35000 }).verdict, '주의');
  assert.equal(beauty({ price: 8000, minutes: 20, material: 1000, incentiveRate: 0 }).verdict, '적자');
});

test('뷰티: 90분 시술은 시간당으로 나눠 계산한다', () => {
  const r = beauty({ minutes: 90 });
  assert.equal(r.hourly, Math.round(31128 / 1.5));
  assert.equal(r.verdict, '주의');
  assert.equal(r.hours, 1.5);
});

test('뷰티: 재료비가 순매출을 넘으면 손해 경고', () => {
  const r = beauty({ price: 10000, material: 9000 });
  assert.ok(r.contribution < 0, 'contribution=' + r.contribution);
  assert.equal(r.verdict, '적자');
  assert.ok(r.warnings.some((w) => w.includes('손해')));
});

test('뷰티: 시간당 2만원 미만이면 적자 안내', () => {
  const r = beauty({ price: 8000, minutes: 20, material: 1000, incentiveRate: 0 });
  assert.ok(r.hourly < 20000);
  assert.ok(r.warnings.some((w) => w.includes('2만원 미만')));
});

test('뷰티: 부가세 별도면 정가가 곧 순매출이고 카드수수료는 결제액(×1.1) 기준', () => {
  const r = beauty({ price: 45000, priceIncludesVat: false });
  assert.equal(r.supply, 45000);
  assert.equal(r.payment, 49500);
  assert.equal(r.cardFee, Math.round(49500 * 0.022));
  assert.ok(r.contribution > beauty().contribution);
});

test('뷰티: 목표 마진이 너무 높으면 권장 정가가 없다', () => {
  const r = beauty({ targetMargin: 95 });
  assert.equal(r.recommendedPrice, null);
  assert.equal(r.gap, null);
  assert.ok(r.warnings.some((w) => w.includes('만들 수 없습니다')));
});

test('뷰티: 정가 0이면 입력 안내', () => {
  const r = beauty({ price: 0 });
  assert.equal(r.supply, 0);
  assert.equal(r.verdict, '적자');
  assert.ok(r.warnings.some((w) => w.includes('정가를 입력하세요')));
});

test('뷰티: 권장 정가는 100원 단위로 올림', () => {
  const r = beauty({ price: 40000 });
  assert.equal(r.recommendedPrice % 100, 0);
  const check = beauty({ price: r.recommendedPrice });
  assert.ok(check.contribution / check.hours >= 25000, '시간당 ' + check.hourly);
});

test('뷰티: 입력값은 범위로 막는다', () => {
  const r = KRCalc.beauty({ price: -100, minutes: 0, material: -5, cardRate: 99, incentiveRate: 200, hourlyTarget: -1, targetMargin: 150 });
  assert.equal(r.price, 0);
  assert.equal(r.minutes, 1);
  assert.equal(r.material, 0);
  assert.equal(r.cardRate, 0.3);
  assert.equal(r.incentiveRate, 1);
  assert.equal(r.hourlyTarget, 0);
  assert.equal(r.targetMargin, 0.95);
});

/* ---------- 카페·베이커리·소형 음식점 메뉴 원가·손익분기 ---------- */

function cafe(overrides) {
  return KRCalc.cafe(Object.assign({
    price: 4500,
    recipeCost: 1200,
    lossRate: 10,
    deliveryRate: 12,
    packaging: 250,
    fixedCost: 4200000,
    targetProfit: 2500000,
    priceIncludesVat: true
  }, overrides || {}));
}

test('카페 기본 예시: 공헌이익 1,968원, 손익분기 월 2,135잔·하루 71.2잔', () => {
  const r = cafe();
  assert.equal(r.supply, 4091);
  assert.equal(r.payment, 4500);
  assert.equal(r.material, 1333);
  assert.equal(r.deliveryFee, 540);
  assert.equal(r.variableCost, 2123);
  assert.equal(r.contribution, 1968);
  approx(r.contributionRate, 1968 / 4091, 1e-9, 'contributionRate');
  assert.equal(r.verdict, '양호');
  assert.equal(r.breakEvenUnits, 2135);
  assert.equal(r.breakEvenRevenue, 2135 * 4500);
  assert.equal(r.breakEvenRevenue, 9607500);
  approx(r.breakEvenPerDay, 2135 / 30, 1e-9, 'breakEvenPerDay');
  assert.equal(r.targetUnits, 3405);
  assert.equal(r.targetRevenue, 15322500);
  approx(r.targetPerDay, 3405 / 30, 1e-9, 'targetPerDay');
  assert.deepEqual(r.warnings, []);
});

test('카페: 판정은 공헌이익률 60%·45%·30% 기준', () => {
  assert.equal(cafe({ recipeCost: 500, lossRate: 0, deliveryRate: 0, packaging: 0 }).verdict, '여유');
  assert.equal(cafe().verdict, '양호');
  assert.equal(cafe({ deliveryRate: 20 }).verdict, '주의');
  assert.equal(cafe({ deliveryRate: 30 }).verdict, '위험');
  assert.equal(cafe({ price: 2000, recipeCost: 1500, lossRate: 0, packaging: 100 }).verdict, '적자');
});

test('카페: 로스율은 레시피 원가를 (1 − 로스율)로 나눠 반영한다', () => {
  assert.equal(cafe({ lossRate: 0 }).material, 1200);
  assert.equal(cafe({ lossRate: 20 }).material, 1500);
  assert.equal(cafe({ lossRate: 10 }).material, 1333);
  assert.ok(cafe({ lossRate: 50 }).material > cafe({ lossRate: 10 }).material);
});

test('카페: 부가세 별도면 판매가가 곧 순매출이고 수수료는 결제액(×1.1) 기준', () => {
  const r = cafe({ price: 4500, priceIncludesVat: false });
  assert.equal(r.supply, 4500);
  assert.equal(r.payment, 4950);
  assert.equal(r.deliveryFee, Math.round(4950 * 0.12));
  assert.equal(r.contribution, 4500 - (1333 + 594 + 250));
  assert.ok(r.contribution > cafe().contribution);
});

test('카페: 목표 이익이 0이면 목표 잔수는 손익분기와 같다', () => {
  const r = cafe({ targetProfit: 0 });
  assert.equal(r.targetUnits, r.breakEvenUnits);
  assert.equal(r.targetRevenue, r.breakEvenRevenue);
});

test('카페: 공헌이익이 0 이하면 손익분기가 없고 손해 경고를 띄운다', () => {
  const r = cafe({ price: 2000, recipeCost: 1500, lossRate: 0, packaging: 100 });
  assert.ok(r.contribution <= 0);
  assert.equal(r.verdict, '적자');
  assert.equal(r.breakEvenUnits, null);
  assert.equal(r.breakEvenRevenue, null);
  assert.equal(r.targetUnits, null);
  assert.ok(r.warnings.some((w) => w.includes('손해')));
});

test('카페: 공헌이익률이 30% 미만이면 점검 안내를 띄운다', () => {
  const r = cafe({ deliveryRate: 30 });
  assert.equal(r.verdict, '위험');
  assert.ok(r.warnings.some((w) => w.includes('공헌이익률이')));
});

test('카페: 판매가 0이면 입력 안내', () => {
  const r = cafe({ price: 0 });
  assert.equal(r.verdict, '–');
  assert.equal(r.breakEvenUnits, null);
  assert.ok(r.warnings.some((w) => w.includes('판매가를 입력하세요')));
});

test('카페: 입력값은 범위로 막는다', () => {
  const r = KRCalc.cafe({ price: -100, recipeCost: -5, lossRate: 99, deliveryRate: 99, packaging: -1, fixedCost: -100, targetProfit: -1 });
  assert.equal(r.price, 0);
  assert.equal(r.recipeCost, 0);
  assert.equal(r.lossRate, 0.8);
  assert.equal(r.deliveryRate, 0.4);
  assert.equal(r.packaging, 0);
  assert.equal(r.fixedCost, 0);
  assert.equal(r.targetProfit, 0);
});

/* ---------- 표시 도우미 ---------- */

test('won: 천 단위 쉼표와 원', () => {
  assert.equal(KRCalc.won(1234567), '1,234,567원');
  assert.equal(KRCalc.won(-4500), '−4,500원');
  assert.equal(KRCalc.won(0), '0원');
});

test('pct: 소수 자리', () => {
  assert.equal(KRCalc.pct(35.33, 1), '35.3%');
  assert.equal(KRCalc.pct(4.947, 2), '4.95%');
});

test('manwon: 만원 단위', () => {
  assert.equal(KRCalc.manwon(104000000), '10,400만원');
});

test('channel: 모르는 id는 첫 채널', () => {
  assert.equal(KRCalc.channel('nope').id, 'smartstore-young');
  assert.equal(KRCalc.channel('coupang').rateIncludesVat, false);
});

module.exports = true;

/* ---------- 무작위 교차 검증 (같은 값을 두 경로로 계산해 비교) ---------- */

function rng(seed) {
  let state = seed;
  return function () {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

const rand = rng(20261217);

test('임의 입력 200건: 부가세·종소세·환급이 서로 맞는다', () => {
  for (let i = 0; i < 200; i++) {
    const type = ['general', 'simple', 'freelance'][i % 3];
    const sales = Math.round(rand() * 20000000);
    const purchases = Math.round(rand() * 8000000);
    const r = KRCalc.taxpayer({
      type,
      sales,
      purchases,
      salesIncludesVat: rand() > 0.5,
      expenseRate: Math.round(rand() * 100),
      businessRate: [15, 20, 25, 30, 40][Math.floor(rand() * 5)],
      withholdingRate: Math.round(rand() * 33) / 10,
      deduction: 1500000
    });
    assert.ok(r.vat >= 0, 'vat negative');
    assert.ok(r.incomeTotal >= 0, 'tax negative');
    assert.ok(Math.abs(r.monthlyVat * 12 - r.vat) < 0.01, 'monthly vat');
    assert.ok(Math.abs(r.incomeTotal - (r.incomeTax + r.localTax)) < 1e-6, 'tax sum');
    assert.ok(Math.abs(r.balance - (r.withheld - r.incomeTotal)) < 1e-6, 'balance');
    assert.ok(r.effectiveRate >= 0, 'effective rate');
    if (type === 'freelance') assert.equal(r.vat, 0);
  }
});

test('임의 입력 200건: 셀러 마진 구성 요소 합이 순이익과 맞는다', () => {
  for (let i = 0; i < 200; i++) {
    const price = Math.round(rand() * 200000);
    const cost = Math.round(rand() * price);
    const shipping = Math.round(rand() * 5000);
    const ad = Math.round(rand() * 30000);
    const channel = KRCalc.CHANNELS[i % KRCalc.CHANNELS.length];
    const r = KRCalc.seller({
      price,
      cost,
      shipping,
      channelRate: channel.rate,
      rateIncludesVat: channel.rateIncludesVat,
      priceIncludesVat: rand() > 0.3,
      adSpend: ad,
      volume: 10,
      targetMargin: Math.round(rand() * 60)
    });
    const rebuilt = r.supply - r.feeNet - r.costNet - r.shipNet - r.adNet;
    assert.ok(Math.abs(rebuilt - r.netProfit) < 1e-6, 'net rebuild');
    assert.ok(Math.abs(r.monthlyProfit - r.netProfit * 10) < 1e-6, 'monthly');
    if (r.recommendedPrice !== null) {
      const check = KRCalc.seller({
        price: r.recommendedPrice,
        cost,
        shipping,
        channelRate: channel.rate,
        rateIncludesVat: channel.rateIncludesVat,
        priceIncludesVat: rand() > 0.3,
        adSpend: ad
      });
      assert.ok(check.marginRate >= 0.0, 'recommended margin positive');
    }
  }
});

test('임의 입력 200건: 분리과세·종합과세 합계가 구성 요소와 맞는다', () => {
  for (let i = 0; i < 200; i++) {
    const rent = Math.round(rand() * 2000000);
    const r = KRCalc.rental({
      monthlyRent: rent,
      monthlyExpense: Math.round(rand() * 500000),
      units: 1 + Math.floor(rand() * 6),
      deposit: Math.round(rand() * 600000000),
      otherIncome: Math.round(rand() * 60000000),
      registered: rand() > 0.5,
      useActualExpense: rand() > 0.5,
      deduction: 1500000
    });
    assert.ok(Math.abs(r.separation.total - (r.separation.tax + r.separation.local)) < 1e-6, 'separation sum');
    assert.ok(Math.abs(r.combined.total - (r.combined.tax + r.combined.local)) < 1e-6, 'combined sum');
    assert.ok(Math.abs(r.combined.local - r.combined.tax * 0.1) < 1e-6, 'local 10%');
    if (r.separation.available) {
      assert.equal(r.better, r.separation.total < r.combined.total ? 'separation' : 'combined');
      assert.ok(Math.abs(r.saving - Math.abs(r.separation.total - r.combined.total)) < 1e-6, 'saving');
    } else {
      assert.equal(r.better, 'combined');
      assert.equal(r.saving, 0);
    }
  }
});

test('임의 입력 200건: 뷰티 공헌이익과 시간당 공헌이익이 구성 요소와 맞는다', () => {
  for (let i = 0; i < 200; i++) {
    const price = Math.round(rand() * 200000);
    const minutes = 10 + Math.floor(rand() * 180);
    const material = Math.round(rand() * price);
    const r = KRCalc.beauty({
      price,
      minutes,
      material,
      cardRate: Math.round(rand() * 500) / 100,
      incentiveRate: Math.round(rand() * 40),
      hourlyTarget: Math.round(rand() * 60000),
      targetMargin: Math.round(rand() * 80),
      priceIncludesVat: rand() > 0.3
    });
    assert.ok(Math.abs(r.supply - (r.priceIncludesVat ? Math.round(r.price / 1.1) : r.price)) < 1e-9, 'supply');
    assert.ok(Math.abs(r.variableCost - (r.material + r.cardFee + r.incentive)) < 1e-9, 'variable');
    assert.ok(Math.abs(r.contribution - (r.supply - r.variableCost)) < 1e-9, 'contribution');
    assert.ok(Math.abs(r.hourly - Math.round(r.contribution / (r.minutes / 60))) < 1e-9, 'hourly');
    assert.ok(['추천', '양호', '주의', '적자'].indexOf(r.verdict) !== -1, 'verdict');
    if (r.recommendedPrice !== null) {
      assert.equal(r.recommendedPrice % 100, 0, '100원 단위');
      const check = KRCalc.beauty({
        price: r.recommendedPrice,
        minutes,
        material,
        cardRate: r.cardRate * 100,
        incentiveRate: r.incentiveRate * 100,
        hourlyTarget: r.hourlyTarget,
        targetMargin: r.targetMargin * 100,
        priceIncludesVat: r.priceIncludesVat
      });
      const marginAfterTime = check.supply > 0
        ? (check.supply - check.material - check.cardFee - check.incentive - check.hours * check.hourlyTarget) / check.supply
        : 0;
      /* 원 단위 반올림 때문에 목표 마진에 0.01%포인트 안쪽으로 못 미칠 수 있다 */
      if (check.supply > 0) assert.ok(marginAfterTime >= check.targetMargin - 1e-4, '권장 정가 마진 ' + marginAfterTime);
    }
  }
});

test('임의 입력 200건: 카페 공헌이익과 손익분기 잔수가 구성 요소와 맞는다', () => {
  for (let i = 0; i < 200; i++) {
    const price = Math.round(rand() * 20000);
    const recipeCost = Math.round(rand() * price);
    const lossRate = Math.round(rand() * 60);
    const deliveryRate = Math.round(rand() * 300) / 10;
    const packaging = Math.round(rand() * 1000);
    const fixedCost = Math.round(rand() * 20000000);
    const targetProfit = Math.round(rand() * 5000000);
    const r = KRCalc.cafe({
      price,
      recipeCost,
      lossRate,
      deliveryRate,
      packaging,
      fixedCost,
      targetProfit,
      priceIncludesVat: rand() > 0.3
    });
    assert.ok(Math.abs(r.supply - (r.priceIncludesVat ? Math.round(r.price / 1.1) : r.price)) < 1e-9, 'supply');
    assert.ok(Math.abs(r.material - Math.round(r.recipeCost / (1 - r.lossRate))) < 1e-9, 'material');
    assert.ok(Math.abs(r.deliveryFee - Math.round(r.payment * r.deliveryRate)) < 1e-9, 'deliveryFee');
    assert.ok(Math.abs(r.variableCost - (r.material + r.deliveryFee + r.packaging)) < 1e-9, 'variable');
    assert.ok(Math.abs(r.contribution - (r.supply - r.variableCost)) < 1e-9, 'contribution');
    assert.ok(['여유', '양호', '주의', '위험', '적자', '–'].indexOf(r.verdict) !== -1, 'verdict');
    if (r.contribution > 0 && r.price > 0) {
      assert.equal(r.breakEvenUnits, Math.ceil(fixedCost / r.contribution), 'breakEvenUnits');
      assert.equal(r.targetUnits, Math.ceil((fixedCost + targetProfit) / r.contribution), 'targetUnits');
      assert.equal(r.breakEvenRevenue, r.breakEvenUnits * r.price, 'breakEvenRevenue');
      assert.ok(r.targetUnits >= r.breakEvenUnits, 'target >= breakEven');
    } else {
      assert.equal(r.breakEvenUnits, null, 'no breakEven');
      assert.equal(r.targetUnits, null, 'no target');
    }
  }
});

/* ---------- 6. 고정비 절약 ---------- */

test('fixedCost: 기본 예시(월 78만원 · 20% · 연 4%)', () => {
  const r = KRCalc.fixedCost({
    telecom: 140000, subscription: 60000, insurance: 220000, debt: 200000, utility: 160000,
    cutRate: 20, annualReturn: 4
  });
  assert.equal(r.monthlyTotal, 780000);
  assert.equal(r.annualTotal, 9360000);
  near(r.monthlySave, 156000);
  near(r.annualSave, 1872000);
  near(r.afterMonthly, 624000);
  near(r.threeYearSimple, 5616000);
  near(r.oneYearGrown, 1906076.6, 'one year future value', 1);
  near(r.threeYearGrown, 5950010, 'three year future value', 5);
  assert.equal(r.topName, '보험료');
  near(r.topShare, 220000 / 780000, 'top share');
});

test('fixedCost: 절감률·운용수익률 0이면 그만큼만 계산한다', () => {
  const zero = KRCalc.fixedCost({ telecom: 100000, cutRate: 20, annualReturn: 0 });
  near(zero.monthlySave, 20000);
  near(zero.oneYearGrown, 240000);
  near(zero.threeYearGrown, 720000);
  const none = KRCalc.fixedCost({ telecom: 100000, cutRate: 0, annualReturn: 4 });
  near(none.monthlySave, 0);
  near(none.threeYearGrown, 0);
});

test('fixedCost: 금액이 없으면 경고하고 가장 큰 항목은 없다', () => {
  const r = KRCalc.fixedCost({});
  assert.equal(r.monthlyTotal, 0);
  assert.equal(r.topName, '');
  assert.ok(r.warnings.length >= 1);
});

test('fixedCta: 방금 계산된 월·연 절감액을 문장에 담고 크몽 9,000원으로 연결한다', () => {
  const r = KRCalc.fixedCost({ telecom: 140000, subscription: 60000, insurance: 220000, debt: 200000, utility: 160000, cutRate: 20, annualReturn: 4 });
  const cta = KRCalc.fixedCta(r);
  assert.equal(cta.title, '방금 계산된 월 15.6만원(연 187.2만원) 절감을 1년 내내 자동으로 지키려면 → 2027 고정비 절약 엑셀 자동 가계부 (크몽 9,000원)');
  assert.equal(cta.url, 'https://kmong.com/gig/913775');
  assert.ok(cta.ctaLabel.includes('9,000원'));
  assert.ok(cta.line.includes('가장 큰 항목은 보험료(220,000원)'));
  const empty = KRCalc.fixedCta(KRCalc.fixedCost({}));
  assert.ok(empty.title.includes('금액을 넣으면'));
});

test('fixedReport: CSV는 UTF-8 BOM으로 시작하고 입력·결과·다음 단계가 들어간다', () => {
  const r = KRCalc.fixedCost({ telecom: 140000, subscription: 60000, insurance: 220000, debt: 200000, utility: 160000, cutRate: 20, annualReturn: 4 });
  const report = KRCalc.fixedReport(r);
  assert.equal(report.csv.charCodeAt(0), 0xFEFF, 'BOM');
  ['입력,통신비,140000', '입력,보험료,220000', '입력,목표 절감률,20', '결과,월 고정비 합계,780000',
    '결과,월 절감액,156000', '결과,연 절감액,1872000', '결과,3년 운용 누적,5950010',
    '다음 단계,2027 고정비 절약 엑셀 자동 가계부 템플릿,', 'https://kmong.com/gig/913775'].forEach((row) => {
    assert.ok(report.csv.includes(row), 'missing row: ' + row);
  });
  assert.equal(report.filename, 'masterkey-2027-fixed-cost-plan.csv');
  const html = KRCalc.reportHtml(report);
  assert.ok(html.includes('2027 고정비 절약 계획'));
  assert.ok(html.includes('156,000원'));
  assert.ok(html.includes('https://kmong.com/gig/913775'));
});

test('taxCta: 환급·추가납부·매달 떼어 둘 돈을 문장에 담는다', () => {
  const refund = KRCalc.taxpayer({ type: 'freelance', sales: 5000000, purchases: 800000, expenseRate: 70, withholdingRate: 3.3, deduction: 1500000 });
  const cta = KRCalc.taxCta(refund);
  assert.ok(cta.title.includes('환급 643,500원'), cta.title);
  assert.ok(cta.title.includes('환급은 신고해야 받습니다'));
  assert.equal(cta.url, 'https://www.latpeed.com/products/73lbv');
  const extra = KRCalc.taxpayer({ type: 'freelance', sales: 5000000, purchases: 800000, expenseRate: 70, withholdingRate: 0, deduction: 1500000 });
  const extraCta = KRCalc.taxCta(extra);
  assert.ok(extraCta.title.startsWith('5월에 더 낼 세금'), extraCta.title);
  assert.ok(extraCta.title.includes('매달 떼어 둘 돈은'), extraCta.title);
  const general = KRCalc.taxpayer({ type: 'general', sales: 5000000, purchases: 800000, expenseRate: 70, withholdingRate: 3.3 });
  assert.ok(KRCalc.taxCta(general).title.includes('부가세'), 'VAT mentioned for general taxpayers');
});

test('taxReport: CSV는 UTF-8 BOM으로 시작하고 매출·환급·세금 항목이 들어간다', () => {
  const r = KRCalc.taxpayer({ type: 'freelance', sales: 5000000, purchases: 800000, expenseRate: 70, withholdingRate: 3.3, deduction: 1500000 });
  const report = KRCalc.taxReport(r);
  assert.equal(report.csv.charCodeAt(0), 0xFEFF, 'BOM');
  ['입력,과세 유형,프리랜서(3.3% 인적용역)', '입력,월 매출,5000000', '입력,경비율,70',
    '결과,종합소득세 + 지방소득세,1336500', '결과,기납부 3.3%,1980000', '결과,5월 정산(환급 + / 추가납부 −),643500',
    '다음 단계,2027 1인 사업자·프리랜서 부가세·종소세·경비 자동 관리 장부,'].forEach((row) => {
    assert.ok(report.csv.includes(row), 'missing row: ' + row);
  });
  assert.equal(report.filename, 'masterkey-2027-tax-refund-plan.csv');
  assert.ok(KRCalc.reportHtml(report).includes('643,500원'));
});

test('buildCsv: 쉼표와 따옴표를 이스케이프한다', () => {
  assert.equal(KRCalc.buildCsv([['a,b', 'say "hi"', '보통']]), '\uFEFF"a,b","say ""hi""",보통\r\n');
});
