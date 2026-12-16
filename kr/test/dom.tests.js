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
  assert.equal(page.document.getElementById('panel-tax').hidden, false);
  page.document.getElementById('tab-landlord').dispatchKey('Home');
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
