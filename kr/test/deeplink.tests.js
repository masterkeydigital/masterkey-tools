/* 딥링크 테스트: ?tool= 으로 들어왔을 때 첫 화면이 맞는지 확인합니다. */
'use strict';

const { test, assert } = require('./harness');
const { createPage } = require('./dom-stub');

function activePanel(page) {
  const keys = ['tax', 'seller', 'landlord', 'beauty', 'cafe', 'fixed-cost'];
  return keys.filter((key) => !page.document.getElementById('panel-' + key).hidden);
}

test('?tool=tax → 1번 탭', () => {
  const page = createPage('?tool=tax');
  assert.deepEqual(activePanel(page), ['tax']);
  assert.equal(page.document.getElementById('tab-tax').getAttribute('aria-selected'), 'true');
});

test('?tool=seller → 2번 탭', () => {
  const page = createPage('?tool=seller');
  assert.deepEqual(activePanel(page), ['seller']);
  assert.equal(page.document.getElementById('tab-seller').getAttribute('aria-selected'), 'true');
  assert.equal(page.document.getElementById('tab-tax').getAttribute('aria-selected'), 'false');
  assert.equal(page.document.getElementById('tab-seller').tabIndex, 0);
  assert.equal(page.document.getElementById('tab-tax').tabIndex, -1);
});

test('?tool=landlord → 3번 탭', () => {
  const page = createPage('?tool=landlord');
  assert.deepEqual(activePanel(page), ['landlord']);
});

test('?tool=beauty → 4번 탭', () => {
  const page = createPage('?tool=beauty');
  assert.deepEqual(activePanel(page), ['beauty']);
  assert.equal(page.document.getElementById('tab-beauty').getAttribute('aria-selected'), 'true');
  assert.equal(page.document.getElementById('beauty-hourly').textContent, '31,128원');
});

test('?tool=cafe → 5번 탭', () => {
  const page = createPage('?tool=cafe');
  assert.deepEqual(activePanel(page), ['cafe']);
  assert.equal(page.document.getElementById('tab-cafe').getAttribute('aria-selected'), 'true');
  assert.equal(page.document.getElementById('tab-beauty').getAttribute('aria-selected'), 'false');
  assert.equal(page.document.getElementById('cafe-headline').textContent, '1,968원');
  assert.equal(page.document.getElementById('cafe-verdict').textContent, '양호');
});

test('?tool=fixed-cost → 6번 탭', () => {
  const page = createPage('?tool=fixed-cost');
  assert.deepEqual(activePanel(page), ['fixed-cost']);
  assert.equal(page.document.getElementById('tab-fixed-cost').getAttribute('aria-selected'), 'true');
  assert.equal(page.document.getElementById('fixed-headline').textContent, '156,000원');
});

test('?tool= 값이 대소문자·오타여도 안전하다', () => {
  const upper = createPage('?tool=SELLER');
  assert.deepEqual(activePanel(upper), ['seller']);
  const unknown = createPage('?tool=nope');
  assert.deepEqual(activePanel(unknown), ['tax']);
});

test('다른 쿼리가 섞여도 tool을 찾는다', () => {
  const page = createPage('?utm_source=naver&tool=landlord&ref=x');
  assert.deepEqual(activePanel(page), ['landlord']);
});

test('딥링크 진입은 주소를 다시 쓰지 않는다', () => {
  const page = createPage('?tool=seller');
  assert.deepEqual(page.calls, []);
  assert.equal(page.window.location.search, '?tool=seller');
});

test('딥링크로 들어와도 결과는 계산되어 있다', () => {
  const seller = createPage('?tool=seller');
  assert.equal(
    seller.document.getElementById('seller-headline').textContent,
    '10,564원'
  );
  const rent = createPage('?tool=landlord');
  assert.equal(rent.document.getElementById('rent-headline').textContent, '분리과세');
  const beauty = createPage('?tool=beauty');
  assert.equal(beauty.document.getElementById('beauty-verdict').textContent, '양호');
  const cafe = createPage('?tool=cafe');
  assert.equal(cafe.document.getElementById('cafe-verdict').textContent, '양호');
});

test('딥링크 상태에서 탭을 바꾸면 주소가 따라온다', () => {
  const page = createPage('?tool=seller');
  page.document.getElementById('tab-landlord').dispatch('click');
  assert.equal(page.window.location.search, '?tool=landlord');
  assert.deepEqual(activePanel(page), ['landlord']);
});

module.exports = true;
