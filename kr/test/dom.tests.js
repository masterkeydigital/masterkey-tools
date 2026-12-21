/* DOM 테스트: 실제 kr/app.js를 작은 DOM 흉내 위에서 돌리고 화면 값을 확인합니다. */
'use strict';

const { test, assert } = require('./harness');
const { createPage } = require('./dom-stub');
const KRCalc = require('../app.js');

function text(page, id) {
  const el = page.document.getElementById(id);
  return el ? el.textContent : null;
}

function setValue(page, id, value, event) {
  const el = page.document.getElementById(id);
  assert.ok(el, 'element #' + id + ' not found');
  el.value = String(value);
  el.dispatch(event || 'input');
}

/* ---------- 첫 화면 ---------- */

const page = createPage('');

test('첫 탭은 부가세·3.3%이고 결과가 바로 계산된다', () => {
  assert.equal(page.document.getElementById('tab-tax').getAttribute('aria-selected'), 'true');
  assert.equal(page.document.getElementById('panel-tax').hidden, false);
  assert.equal(page.document.getElementById('panel-seller').hidden, true);
  assert.equal(page.document.getElementById('panel-landlord').hidden, true);
  assert.equal(page.document.getElementById('panel-beauty').hidden, true);
  assert.equal(page.document.getElementById('panel-cafe').hidden, true);
  assert.equal(page.document.getElementById('panel-fixed-cost').hidden, true);
  assert.equal(text(page, 'tax-headline'), '환급 643,500원');
  assert.ok(text(page, 'tax-headline-sub').includes('기납부 1,980,000원'));
  assert.ok(text(page, 'tax-headline-sub').includes('예상 종소세 1,336,500원'));
});

test('부가세·종소세 통계 행이 채워진다', () => {
  assert.equal(text(page, 'tax-vat-month'), '0원');
  assert.ok(text(page, 'tax-vat-month-note').includes('인적용역'));
  assert.equal(text(page, 'tax-supply'), '60,000,000원');
  assert.equal(text(page, 'tax-income'), '18,000,000원');
  assert.equal(text(page, 'tax-tax-total'), '1,336,500원');
  assert.equal(text(page, 'tax-withheld'), '1,980,000원');
  assert.equal(text(page, 'tax-setaside'), '0원');
  assert.ok(text(page, 'tax-effective').endsWith('%'));
});

test('프리랜서는 간이과세 부가율 칸을 숨긴다', () => {
  assert.ok(page.document.getElementById('tax-business-wrap').className.includes('is-off'));
});

test('매출을 바꾸면 결과가 다시 계산된다', () => {
  setValue(page, 'tax-sales', 3000000);
  assert.equal(text(page, 'tax-headline'), '환급 574,200원');
  setValue(page, 'tax-sales', 5000000);
  assert.equal(text(page, 'tax-headline'), '환급 643,500원');
});

test('원천징수 0%면 추가납부로 바뀐다', () => {
  setValue(page, 'tax-withholding', 0);
  assert.ok(text(page, 'tax-headline').startsWith('추가납부'));
  setValue(page, 'tax-withholding', 3.3);
});

test('과세 유형을 일반과세로 바꾸면 부가세가 생긴다', () => {
  setValue(page, 'tax-type', 'general', 'change');
  assert.notEqual(text(page, 'tax-vat-month'), '0원');
  assert.equal(text(page, 'tax-vat-month'), '381,818원');
  setValue(page, 'tax-type', 'simple', 'change');
  assert.ok(!page.document.getElementById('tax-business-wrap').className.includes('is-off'));
  assert.equal(text(page, 'tax-vat-month'), '71,000원');
  setValue(page, 'tax-type', 'freelance', 'change');
  assert.ok(page.document.getElementById('tax-business-wrap').className.includes('is-off'));
});

test('예시로 되돌리기가 값을 복구한다', () => {
  setValue(page, 'tax-expense-rate', 10);
  page.document.getElementById('tax-reset').dispatch('click');
  assert.equal(page.document.getElementById('tax-expense-rate').value, '70');
  assert.equal(text(page, 'tax-headline'), '환급 643,500원');
});

/* ---------- 탭 이동 ---------- */

test('탭을 누르면 패널이 바뀌고 주소가 ?tool= 로 바뀐다', () => {
  page.document.getElementById('tab-seller').dispatch('click');
  assert.equal(page.document.getElementById('panel-seller').hidden, false);
  assert.equal(page.document.getElementById('panel-tax').hidden, true);
  assert.equal(page.document.getElementById('tab-seller').getAttribute('aria-selected'), 'true');
  assert.equal(page.window.location.search, '?tool=seller');
  assert.deepEqual(page.calls, ['?tool=seller']);
});

test('키보드 화살표로 탭을 옮긴다', () => {
  page.document.getElementById('tab-seller').dispatchKey('ArrowRight');
  assert.equal(page.document.getElementById('panel-landlord').hidden, false);
  assert.equal(page.document.getElementById('tab-landlord').getAttribute('aria-selected'), 'true');
  page.document.getElementById('tab-landlord').dispatchKey('ArrowRight');
  assert.equal(page.document.getElementById('panel-beauty').hidden, false);
  assert.equal(page.document.getElementById('tab-beauty').getAttribute('aria-selected'), 'true');
  page.document.getElementById('tab-beauty').dispatchKey('ArrowRight');
  assert.equal(page.document.getElementById('panel-cafe').hidden, false);
  assert.equal(page.document.getElementById('tab-cafe').getAttribute('aria-selected'), 'true');
  page.document.getElementById('tab-cafe').dispatchKey('ArrowRight');
  assert.equal(page.document.getElementById('panel-fixed-cost').hidden, false);
  assert.equal(page.document.getElementById('tab-fixed-cost').getAttribute('aria-selected'), 'true');
  page.document.getElementById('tab-fixed-cost').dispatchKey('ArrowRight');
  assert.equal(page.document.getElementById('panel-tax').hidden, false);
  page.document.getElementById('tab-fixed-cost').dispatchKey('End');
  assert.equal(page.document.getElementById('panel-fixed-cost').hidden, false);
  page.document.getElementById('tab-fixed-cost').dispatchKey('Home');
  assert.equal(page.document.getElementById('panel-tax').hidden, false);
});

/* ---------- 셀러 ---------- */

test('셀러 기본 예시: 건당 10,564원', () => {
  assert.equal(text(page, 'seller-headline'), '10,564원');
  assert.ok(text(page, 'seller-headline-sub').includes('마진 35.3%'));
  assert.equal(text(page, 'seller-fee'), '1,479원');
  assert.equal(text(page, 'seller-breakeven'), '2.1배 (211%)');
  assert.equal(text(page, 'seller-current'), '7.5배');
  assert.equal(text(page, 'seller-monthly'), '1,056,441원');
  assert.equal(text(page, 'seller-recommend'), '23,000원');
});

test('채널을 쿠팡으로 바꾸면 수수료율과 결과가 따라온다', () => {
  setValue(page, 'seller-channel', 'coupang', 'change');
  assert.equal(page.document.getElementById('seller-rate').value, '10.8');
  assert.ok(page.document.getElementById('seller-fee').textContent !== '1,479원');
  assert.ok(text(page, 'seller-fee-note').includes('부가세 별도'));
});

test('판매가를 올리면 순이익이 는다', () => {
  const before = Number(text(page, 'seller-headline').replace(/[^0-9-]/g, ''));
  setValue(page, 'seller-price', 39900);
  const after = Number(text(page, 'seller-headline').replace(/[^0-9-]/g, ''));
  assert.ok(after > before);
});

test('적자는 경고 목록을 보여 준다', () => {
  setValue(page, 'seller-price', 10000);
  setValue(page, 'seller-cost', 9000);
  setValue(page, 'seller-ad', 2000);
  assert.ok(text(page, 'seller-notes').includes('손해'));
  assert.equal(page.document.getElementById('seller-notes').hidden, false);
  page.document.getElementById('seller-reset').dispatch('click');
  assert.equal(page.document.getElementById('seller-price').value, '29900');
  assert.equal(page.document.getElementById('seller-channel').value, 'smartstore-young');
  assert.equal(page.document.getElementById('seller-rate').value, '4.947');
  assert.equal(page.document.getElementById('seller-notes').hidden, true);
});

/* ---------- 임대 ---------- */

test('임대 기본 예시는 분리과세가 유리하다', () => {
  page.document.getElementById('tab-landlord').dispatch('click');
  assert.equal(text(page, 'rent-headline'), '분리과세');
  assert.ok(text(page, 'rent-headline-sub').includes('1,080,200원'));
  assert.equal(text(page, 'rent-split-total'), '800,800원');
  assert.equal(text(page, 'rent-comb-total'), '1,881,000원');
  assert.equal(text(page, 'rent-saving'), '1,080,200원');
  assert.equal(text(page, 'rent-income'), '14,400,000원');
});

test('다른 소득을 0으로 두면 종합과세가 유리해진다', () => {
  setValue(page, 'rent-other', 0);
  assert.equal(text(page, 'rent-headline'), '종합과세');
  assert.equal(text(page, 'rent-comb-total'), '653,400원');
  setValue(page, 'rent-other', 20000000);
});

test('월세를 2,000만원 초과로 올리면 분리과세 선택 불가', () => {
  setValue(page, 'rent-monthly', 2000000);
  assert.equal(text(page, 'rent-split-total'), '선택 불가');
  assert.ok(text(page, 'rent-notes').includes('2,000만원을 넘어'));
  page.document.getElementById('rent-reset').dispatch('click');
  assert.equal(page.document.getElementById('rent-monthly').value, '1200000');
});

test('등록 주택으로 바꾸면 경비율과 공제가 바뀐다', () => {
  setValue(page, 'rent-registered', 'yes', 'change');
  assert.equal(text(page, 'rent-split-exp'), '8,640,000원');
  assert.equal(text(page, 'rent-split-allow'), '4,000,000원');
  page.document.getElementById('rent-reset').dispatch('click');
});

/* ---------- 1인샵 뷰티 ---------- */

test('뷰티 기본 예시: 시간당 공헌이익 31,128원, 판정 양호, 권장 정가 52,300원', () => {
  page.document.getElementById('tab-beauty').dispatch('click');
  assert.equal(text(page, 'beauty-hourly'), '31,128원');
  assert.equal(text(page, 'beauty-hourly-sub'), '60분 시술 · 1회 공헌이익 31,128원 · 공헌이익률 76.1%');
  assert.equal(text(page, 'beauty-verdict'), '양호');
  assert.ok(page.document.getElementById('beauty-verdict').className.includes('is-ok'));
  assert.equal(text(page, 'beauty-price-val'), '45,000원');
  assert.equal(text(page, 'beauty-price-note'), '부가세 포함 · 고객 결제액');
  assert.equal(text(page, 'beauty-supply'), '40,909원');
  assert.equal(text(page, 'beauty-supply-note'), '45,000원 ÷ 1.1');
  assert.equal(text(page, 'beauty-material-val'), '4,700원');
  assert.equal(text(page, 'beauty-card-val'), '990원');
  assert.equal(text(page, 'beauty-card-note'), '결제액의 2.2%');
  assert.equal(text(page, 'beauty-incentive'), '4,091원');
  assert.equal(text(page, 'beauty-incentive-note'), '순매출의 10% · 원장 1인샵이면 0%');
  assert.equal(text(page, 'beauty-variable'), '9,781원');
  assert.equal(text(page, 'beauty-variable-note'), '재료 4,700원 + 카드 990원 + 인센티브 4,091원');
  assert.equal(text(page, 'beauty-contribution'), '31,128원');
  assert.equal(text(page, 'beauty-contribution-note'), '공헌이익률 76.1%');
  assert.equal(text(page, 'beauty-recommended'), '52,300원');
  assert.equal(text(page, 'beauty-recommended-note'), '목표 마진 25% 기준 · 지금보다 7,300원 높음');
  assert.equal(page.document.getElementById('beauty-notes').hidden, true);
});

test('뷰티: 인센티브를 0%로 두면 원장 기준으로 다시 계산한다', () => {
  setValue(page, 'beauty-incentive-rate', 0);
  assert.equal(text(page, 'beauty-incentive'), '0원');
  assert.equal(text(page, 'beauty-variable'), '5,690원');
  assert.equal(text(page, 'beauty-contribution'), '35,219원');
  assert.equal(text(page, 'beauty-hourly'), '35,219원');
  assert.equal(text(page, 'beauty-verdict'), '양호');
  assert.equal(text(page, 'beauty-recommended'), '45,100원');
  assert.equal(text(page, 'beauty-recommended-note'), '목표 마진 25% 기준 · 지금보다 100원 높음');
});

test('뷰티: 시간과 가격을 바꾸면 판정과 배지 색이 따라온다', () => {
  page.document.getElementById('beauty-reset').dispatch('click');
  setValue(page, 'beauty-minutes', 90);
  assert.equal(text(page, 'beauty-hourly'), '20,752원');
  assert.equal(text(page, 'beauty-verdict'), '주의');
  assert.ok(page.document.getElementById('beauty-verdict').className.includes('is-warn'));
  setValue(page, 'beauty-price', 90000);
  setValue(page, 'beauty-minutes', 60);
  assert.equal(text(page, 'beauty-verdict'), '추천');
  assert.ok(page.document.getElementById('beauty-verdict').className.includes('is-good'));
  setValue(page, 'beauty-price', 45000);
  setValue(page, 'beauty-incentive-rate', 10);
  assert.equal(text(page, 'beauty-verdict'), '양호');
});

test('뷰티: 재료비가 순매출을 넘으면 경고를 띄운다', () => {
  setValue(page, 'beauty-price', 10000);
  setValue(page, 'beauty-material', 9000);
  assert.equal(text(page, 'beauty-verdict'), '적자');
  assert.ok(page.document.getElementById('beauty-verdict').className.includes('is-bad'));
  assert.equal(page.document.getElementById('beauty-notes').hidden, false);
  assert.ok(text(page, 'beauty-notes').includes('손해'), text(page, 'beauty-notes'));
  page.document.getElementById('beauty-reset').dispatch('click');
  assert.equal(page.document.getElementById('beauty-price').value, '45000');
  assert.equal(page.document.getElementById('beauty-material').value, '4700');
  assert.equal(page.document.getElementById('beauty-notes').hidden, true);
  assert.equal(text(page, 'beauty-hourly'), '31,128원');
});

test('뷰티: 부가세 별도로 바꾸면 순매출이 정가가 된다', () => {
  setValue(page, 'beauty-vat', 'exclude', 'change');
  assert.equal(text(page, 'beauty-supply'), '45,000원');
  assert.equal(text(page, 'beauty-supply-note'), '부가세 별도라 정가가 곧 순매출');
  assert.equal(text(page, 'beauty-card-val'), '1,089원');
  page.document.getElementById('beauty-reset').dispatch('click');
  assert.equal(text(page, 'beauty-supply'), '40,909원');
});

test('뷰티: 정가를 비우면 입력 안내가 뜬다', () => {
  setValue(page, 'beauty-price', 0);
  assert.equal(text(page, 'beauty-hourly'), '정가를 입력하세요');
  assert.equal(text(page, 'beauty-verdict'), '–');
  page.document.getElementById('beauty-reset').dispatch('click');
  assert.equal(text(page, 'beauty-hourly'), '31,128원');
});

test('뷰티: 목표 마진이 너무 높으면 권장 정가 대신 경고', () => {
  setValue(page, 'beauty-margin', 95);
  assert.equal(text(page, 'beauty-recommended'), '–');
  assert.equal(text(page, 'beauty-recommended-note'), '목표 마진을 만들 수 없는 구조');
  assert.ok(text(page, 'beauty-notes').includes('만들 수 없습니다'));
  page.document.getElementById('beauty-reset').dispatch('click');
  assert.equal(text(page, 'beauty-recommended'), '52,300원');
});

/* ---------- 카페·베이커리·소형 음식점 원가 ---------- */

test('카페 기본 예시: 건당 공헌이익 1,968원, 판정 양호, 손익분기 월 2,135잔', () => {
  page.document.getElementById('tab-cafe').dispatch('click');
  assert.equal(text(page, 'cafe-headline'), '1,968원');
  assert.equal(text(page, 'cafe-headline-sub'), '판매가 4,500원 · 변동비 2,123원 · 공헌이익률 48.1%');
  assert.equal(text(page, 'cafe-verdict'), '양호');
  assert.ok(page.document.getElementById('cafe-verdict').className.includes('is-ok'));
  assert.equal(text(page, 'cafe-price-val'), '4,500원');
  assert.equal(text(page, 'cafe-price-note'), '부가세 포함 · 고객 결제액');
  assert.equal(text(page, 'cafe-supply'), '4,091원');
  assert.equal(text(page, 'cafe-supply-note'), '4,500원 ÷ 1.1');
  assert.equal(text(page, 'cafe-recipe-val'), '1,200원');
  assert.equal(text(page, 'cafe-material'), '1,333원');
  assert.equal(text(page, 'cafe-material-note'), '로스 10% 반영 · 1,200원 ÷ (1 − 10%)');
  assert.equal(text(page, 'cafe-delivery-fee'), '540원');
  assert.equal(text(page, 'cafe-delivery-note'), '결제액의 12%');
  assert.equal(text(page, 'cafe-packaging-val'), '250원');
  assert.equal(text(page, 'cafe-variable'), '2,123원');
  assert.equal(text(page, 'cafe-variable-note'), '재료 1,333원 + 배달 540원 + 포장 250원');
  assert.equal(text(page, 'cafe-contribution'), '1,968원');
  assert.equal(text(page, 'cafe-contribution-note'), '공헌이익률 48.1%');
  assert.equal(text(page, 'cafe-breakeven'), '2,135잔');
  assert.equal(text(page, 'cafe-breakeven-note'), '월 고정비 4,200,000원 ÷ 1,968원 · 하루 71.2잔');
  assert.equal(text(page, 'cafe-breakeven-revenue'), '9,607,500원');
  assert.equal(text(page, 'cafe-breakeven-revenue-note'), '하루 71.2잔 × 4,500원');
  assert.equal(text(page, 'cafe-target-units'), '3,405잔');
  assert.equal(text(page, 'cafe-target-note'), '목표 월 이익 2,500,000원 포함 · 하루 113.5잔');
  assert.equal(text(page, 'cafe-target-revenue'), '15,322,500원');
  assert.equal(text(page, 'cafe-target-revenue-note'), '월 고정비 4,200,000원 + 목표 이익 2,500,000원');
  assert.equal(page.document.getElementById('cafe-notes').hidden, true);
  assert.equal(text(page, 'cafe-live'), '건당 공헌이익 1,968원, 판정 양호. 손익분기 월 2,135잔, 하루 71.2잔.');
});

test('카페: 배달앱 수수료율을 올리면 판정과 배지 색이 따라온다', () => {
  page.document.getElementById('cafe-reset').dispatch('click');
  setValue(page, 'cafe-delivery', 20);
  assert.equal(text(page, 'cafe-delivery-fee'), '900원');
  assert.equal(text(page, 'cafe-variable'), '2,483원');
  assert.equal(text(page, 'cafe-headline'), '1,608원');
  assert.equal(text(page, 'cafe-verdict'), '주의');
  assert.ok(page.document.getElementById('cafe-verdict').className.includes('is-warn'));
  setValue(page, 'cafe-delivery', 12);
  assert.equal(text(page, 'cafe-verdict'), '양호');
});

test('카페: 공헌이익이 0 이하면 적자로 표시하고 경고를 띄운다', () => {
  setValue(page, 'cafe-price', 2000);
  setValue(page, 'cafe-recipe', 1500);
  setValue(page, 'cafe-loss', 0);
  setValue(page, 'cafe-packaging', 100);
  assert.equal(text(page, 'cafe-headline'), '−22원');
  assert.equal(text(page, 'cafe-verdict'), '적자');
  assert.ok(page.document.getElementById('cafe-verdict').className.includes('is-bad'));
  assert.equal(text(page, 'cafe-breakeven'), '–');
  assert.equal(text(page, 'cafe-breakeven-note'), '공헌이익이 0 이하면 팔수록 손해라 손익분기가 없습니다');
  assert.equal(text(page, 'cafe-target-units'), '–');
  assert.equal(page.document.getElementById('cafe-notes').hidden, false);
  assert.ok(text(page, 'cafe-notes').includes('손해'), text(page, 'cafe-notes'));
  page.document.getElementById('cafe-reset').dispatch('click');
  assert.equal(page.document.getElementById('cafe-price').value, '4500');
  assert.equal(page.document.getElementById('cafe-notes').hidden, true);
  assert.equal(text(page, 'cafe-headline'), '1,968원');
});

test('카페: 부가세 별도로 바꾸면 순매출이 판매가가 된다', () => {
  setValue(page, 'cafe-vat', 'exclude', 'change');
  assert.equal(text(page, 'cafe-supply'), '4,500원');
  assert.equal(text(page, 'cafe-supply-note'), '부가세 별도라 판매가가 곧 순매출');
  assert.equal(text(page, 'cafe-delivery-fee'), '594원');
  assert.equal(text(page, 'cafe-delivery-note'), '결제액의 12% (판매가 × 1.1 기준)');
  assert.equal(text(page, 'cafe-headline'), '2,323원');
  page.document.getElementById('cafe-reset').dispatch('click');
  assert.equal(text(page, 'cafe-supply'), '4,091원');
});

test('카페: 판매가를 비우면 입력 안내가 뜬다', () => {
  setValue(page, 'cafe-price', 0);
  assert.equal(text(page, 'cafe-headline'), '판매가를 입력하세요');
  assert.equal(text(page, 'cafe-headline-sub'), '메뉴 판매가를 넣으면 건당 공헌이익과 손익분기 잔수가 나옵니다');
  assert.equal(text(page, 'cafe-verdict'), '–');
  assert.equal(text(page, 'cafe-breakeven'), '–');
  page.document.getElementById('cafe-reset').dispatch('click');
  assert.equal(text(page, 'cafe-headline'), '1,968원');
});

test('카페: 목표 월 이익을 바꾸면 목표 잔수만 달라진다', () => {
  setValue(page, 'cafe-target', 0);
  assert.equal(text(page, 'cafe-breakeven'), '2,135잔');
  assert.equal(text(page, 'cafe-target-units'), '2,135잔');
  setValue(page, 'cafe-target', 5000000);
  assert.equal(text(page, 'cafe-target-units'), '4,675잔');
  page.document.getElementById('cafe-reset').dispatch('click');
  assert.equal(text(page, 'cafe-target-units'), '3,405잔');
});

/* ---------- 계산 노출 ---------- */

test('KRCalc가 페이지 전역에 노출된다', () => {
  assert.equal(typeof page.context.KRCalc.seller, 'function');
  assert.equal(page.context.KRCalc.won(1000), '1,000원');
});

test('1번 탭 결과가 단위 계산과 일치한다', () => {
  const expected = KRCalc.taxpayer({
    type: 'freelance',
    sales: 5000000,
    purchases: 0,
    salesIncludesVat: true,
    expenseRate: 70,
    withholdingRate: 3.3,
    deduction: 1500000
  });
  assert.equal(text(page, 'tax-headline'), '환급 ' + KRCalc.won(expected.balance));
});



/* ---------- 동적 CTA·개인화 리포트 ---------- */

test('부가세 탭 동적 CTA가 환급액을 문장에 담고 세무 장부로 연결한다', () => {
  assert.ok(text(page, 'tax-dynamic-title').includes('환급 643,500원'), text(page, 'tax-dynamic-title'));
  assert.ok(text(page, 'tax-dynamic-title').includes('환급은 신고해야 받습니다'));
  assert.equal(page.document.getElementById('tax-dynamic-link').getAttribute('href'), 'https://www.latpeed.com/products/73lbv');
  assert.ok(text(page, 'tax-dynamic-link').includes('12,900원'));
  assert.ok(text(page, 'tax-cta-dynamic').includes('643,500원'));
  setValue(page, 'tax-withholding', 0);
  assert.ok(text(page, 'tax-dynamic-title').startsWith('5월에 더 낼 세금'), text(page, 'tax-dynamic-title'));
  assert.ok(text(page, 'tax-dynamic-title').includes('매달 떼어 둘 돈은'), text(page, 'tax-dynamic-title'));
  page.document.getElementById('tax-reset').dispatch('click');
  assert.ok(text(page, 'tax-dynamic-title').includes('환급 643,500원'), text(page, 'tax-dynamic-title'));
});

test('부가세 CSV·인쇄 버튼이 리포트를 만들고 오류 없이 동작한다', () => {
  let printed = 0;
  page.window.print = function () { printed += 1; };
  page.document.getElementById('tax-print').dispatch('click');
  assert.equal(printed, 1);
  const box = page.document.body.children.filter((n) => n.className === 'print-report')[0];
  assert.ok(box, '인쇄 리포트 컨테이너');
  assert.ok(box.innerHTML.includes('2027 부가세·종합소득세·3.3% 정산 리포트'));
  assert.ok(box.innerHTML.includes('643,500원'));
  page.document.getElementById('tax-csv').dispatch('click');
});

test('고정비 절약 탭: 기본 예시 결과와 통계 행이 채워진다', () => {
  assert.equal(text(page, 'fixed-headline'), '156,000원');
  assert.ok(text(page, 'fixed-headline-sub').includes('780,000원 × 20%'));
  assert.ok(text(page, 'fixed-headline-sub').includes('1,872,000원'));
  assert.equal(text(page, 'fixed-monthly-total'), '780,000원');
  assert.equal(text(page, 'fixed-annual-total'), '9,360,000원');
  assert.equal(text(page, 'fixed-monthly-save'), '156,000원');
  assert.equal(text(page, 'fixed-annual-save'), '1,872,000원');
  assert.equal(text(page, 'fixed-after-monthly'), '624,000원');
  assert.equal(text(page, 'fixed-three-year'), '5,616,000원');
  assert.equal(text(page, 'fixed-one-year-fv'), '1,906,077원');
  assert.equal(text(page, 'fixed-three-year-fv'), '5,950,010원');
  assert.equal(text(page, 'fixed-top'), '보험료');
  assert.ok(text(page, 'fixed-top-note').includes('28.2%'));
});

test('고정비 절약 동적 CTA가 방금 계산된 월·연 절감액을 담아 크몽으로 직결한다', () => {
  assert.ok(text(page, 'fixed-dynamic-title').includes('월 15.6만원(연 187.2만원)'), text(page, 'fixed-dynamic-title'));
  assert.ok(text(page, 'fixed-dynamic-title').includes('→ 2027 고정비 절약 엑셀 자동 가계부 (크몽 9,000원)'));
  assert.equal(page.document.getElementById('fixed-dynamic-link').getAttribute('href'), 'https://kmong.com/gig/913775');
  assert.ok(text(page, 'fixed-dynamic-link').includes('9,000원'));
  assert.ok(text(page, 'fixed-cta-dynamic').includes('15.6만원'));
  setValue(page, 'fixed-insurance', 220000 + 200000);
  assert.ok(text(page, 'fixed-dynamic-title').includes('월 19.6만원'), text(page, 'fixed-dynamic-title'));
  assert.ok(text(page, 'fixed-dynamic-title').includes('연 235.2만원'), text(page, 'fixed-dynamic-title'));
  assert.equal(text(page, 'fixed-top'), '보험료');
  assert.ok(text(page, 'fixed-top-note').includes('420,000원'));
  setValue(page, 'fixed-cut', 10);
  assert.ok(text(page, 'fixed-dynamic-title').includes('월 9.8만원'), text(page, 'fixed-dynamic-title'));
  page.document.getElementById('fixed-reset').dispatch('click');
  assert.equal(page.document.getElementById('fixed-insurance').value, '220000');
  assert.ok(text(page, 'fixed-dynamic-title').includes('월 15.6만원'));
  setValue(page, 'fixed-telecom', 0);
  setValue(page, 'fixed-sub', 0);
  setValue(page, 'fixed-insurance', 0);
  setValue(page, 'fixed-debt', 0);
  setValue(page, 'fixed-utility', 0);
  assert.equal(text(page, 'fixed-headline'), '금액을 입력하세요');
  assert.ok(text(page, 'fixed-dynamic-title').includes('금액을 넣으면'));
  page.document.getElementById('fixed-reset').dispatch('click');
  assert.equal(text(page, 'fixed-headline'), '156,000원');
});

test('고정비 CSV·인쇄 버튼이 내 숫자 리포트를 만든다', () => {
  let printed = 0;
  page.window.print = function () { printed += 1; };
  page.document.getElementById('fixed-print').dispatch('click');
  assert.equal(printed, 1);
  const boxes = page.document.body.children.filter((n) => n.className === 'print-report');
  assert.ok(boxes.length >= 1);
  const box = boxes[boxes.length - 1];
  assert.ok(box.innerHTML.includes('2027 고정비 절약 계획'));
  assert.ok(box.innerHTML.includes('156,000'));
  assert.ok(box.innerHTML.includes('보험료'));
  page.document.getElementById('fixed-csv').dispatch('click');
});

module.exports = true;

/* ---------- 프리랜서 화면 정리 ---------- */

test('프리랜서는 반기·연간 부가세 행을 숨기고 적립 안내를 바꾼다', () => {
  const fresh = createPage('');
  assert.ok(fresh.document.getElementById('tax-vat-half-row').className.includes('is-off'));
  assert.ok(fresh.document.getElementById('tax-vat-year-row').className.includes('is-off'));
  assert.ok(text(fresh, 'tax-setaside-note').includes('3.3%로 충당'));

  setValue(fresh, 'tax-type', 'general', 'change');
  assert.ok(!fresh.document.getElementById('tax-vat-half-row').className.includes('is-off'));
  assert.ok(!fresh.document.getElementById('tax-vat-year-row').className.includes('is-off'));
  assert.equal(text(fresh, 'tax-vat-half'), '2,290,909원');
});
