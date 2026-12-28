/* 전용 페이지 QA: /kr/tax/ · /kr/seller/ · /kr/landlord/ · /kr/beauty/ · /kr/cafe/
   - 허브(kr/index.html)의 패널과 같은 마크업을 쓰는지
   - 페이지마다 고유한 title·description·canonical·JSON-LD를 가지는지
   - 실제 계산이 그 페이지에서도 도는지
   - sitemap.xml 이 세 주소를 담고 ?tool= 쿼리를 싣지 않는지 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { test, assert } = require('./harness');
const { createFrom, HTML: HUB_HTML, ROOT } = require('./dom-stub');

const CSS = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
const SITEMAP = fs.readFileSync(path.join(ROOT, '..', 'sitemap.xml'), 'utf8');
const ORIGIN = 'https://masterkeydigital.github.io/masterkey-tools';

const PAGES = [
  {
    dir: 'tax',
    key: 'tax',
    url: ORIGIN + '/kr/tax/',
    product: 'https://www.latpeed.com/products/73lbv',
    headline: '환급 643,500원',
    word: '3.3%'
  },
  {
    dir: 'seller',
    key: 'seller',
    url: ORIGIN + '/kr/seller/',
    product: 'https://www.latpeed.com/products/tf1t2',
    related: 'https://www.latpeed.com/products/VGqp_',
    headline: '10,564원',
    word: '남는지'
  },
  {
    dir: 'landlord',
    key: 'landlord',
    url: ORIGIN + '/kr/landlord/',
    product: 'https://www.latpeed.com/products/k7WOc',
    headline: '분리과세',
    word: '분리과세'
  },
  {
    dir: 'beauty',
    key: 'beauty',
    url: ORIGIN + '/kr/beauty/',
    product: 'https://www.latpeed.com/products/oaNQj',
    headline: '31,128원',
    word: '시간당'
  },
  {
    dir: 'cafe',
    key: 'cafe',
    url: ORIGIN + '/kr/cafe/',
    product: 'https://www.latpeed.com/products/DuesR',
    headline: '1,968원',
    word: '원가'
  },
  {
    dir: 'fixed-cost',
    key: 'fixed-cost',
    url: ORIGIN + '/kr/fixed-cost/',
    product: 'https://kmong.com/gig/913775',
    headline: '156,000원',
    word: '고정비'
  }
];

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

function attrAll(html, name) {
  return [...html.matchAll(new RegExp('\\s' + name + '="([^"]*)"', 'g'))].map((m) => m[1]);
}

function decode(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function jsonLd(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((block) => JSON.parse(block[1]));
}

/* build/make_pages.py 와 같은 방식으로 허브 패널의 안쪽만 뽑는다.
   허브에만 있는 panel-link('전용 페이지에서 크게 보기')는 전용 페이지에서 빠진다. */
function panelInner(html, key) {
  const open = new RegExp('<section[^>]*class="panel[^"]*"[^>]*id="panel-' + key + '"[^>]*>').exec(html);
  assert.ok(open, 'panel-' + key + ' 여는 태그');
  const body = html.slice(open.index + open[0].length);
  let depth = 1;
  const token = /<(\/?)section\b/g;
  let match;
  while ((match = token.exec(body)) !== null) {
    depth += match[1] ? -1 : 1;
    if (depth === 0) {
      return body
        .slice(0, match.index)
        .replace(/[ \t]*<p class="panel-link">[\s\S]*?<\/p>\n?/g, '')
        .trim();
    }
  }
  return null;
}

const docs = {};

for (const page of PAGES) {
  docs[page.key] = read(path.join(ROOT, page.dir, 'index.html'));
}

test('전용 페이지 여섯 개가 모두 있다', () => {
  for (const page of PAGES) {
    assert.ok(docs[page.key].length > 4000, page.dir);
  }
});

test('/kr/cafe/ 페이지와 허브 5번 탭에 카페 장부 카드와 래피드 링크가 있다', () => {
  const template = read(path.join(ROOT, 'build', 'pages', 'cafe.html'));
  const page = docs.cafe;
  const hub = HUB_HTML;
  const link = 'https://www.latpeed.com/products/DuesR';
  assert.ok(page.includes('href="' + link + '"'), 'cafe page link');
  assert.ok(template.includes('href="' + link + '"'), 'cafe template footer link');
  assert.ok(hub.includes('href="' + link + '"'), 'hub cafe panel link');
  assert.ok(page.includes('2027 카페·베이커리·소형 음식점 레시피 원가·로스율·배달앱 수수료·손익분기 통합 장부 (엑셀 12시트)'), 'cafe card title');
  assert.ok(hub.includes('2027 카페·베이커리·소형 음식점 레시피 원가·로스율·배달앱 수수료·손익분기 통합 장부 (엑셀 12시트)'), 'hub cafe card title');
  assert.ok(page.includes('21,900원'), 'open price');
  assert.ok(page.includes('27,900원'), 'list price');
  assert.ok(/class="result-rec"[\s\S]*?DuesR/.test(page), 'result card link');
  assert.ok(/<p class="cta-links">[\s\S]*?1vTgD[\s\S]*?<\/p>/.test(page), 'cafe cta links');
  const count = (page.match(new RegExp(link.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
  assert.ok(count >= 4, 'cafe page DuesR links: ' + count);
  assert.ok(hub.includes('id="panel-cafe"'), 'hub cafe panel');
  assert.ok(hub.includes('id="tab-cafe"'), 'hub cafe tab');
  assert.ok(hub.includes('href="cafe/"'), 'hub cafe card link');
  assert.ok(page.includes('data-lead-url="kr"'), 'lead magnet stays on TeXQn');
  assert.ok(page.includes('https://www.latpeed.com/products/TeXQn'), 'TeXQn lead magnet link');
});

test('허브와 전용 페이지의 수량 표기가 6종으로 맞다', () => {
  for (const html of [HUB_HTML, docs.tax, docs.seller, docs.landlord, docs.beauty, docs.cafe, docs['fixed-cost']]) {
    assert.ok(!html.includes('계산기 4종'), '4종 표기가 남아 있습니다');
    assert.ok(!html.includes('네 계산기'), '네 계산기 표기가 남아 있습니다');
    assert.ok(!html.includes('계산기 5종'), '5종 표기가 남아 있습니다');
    assert.ok(!html.includes('다섯 계산기'), '다섯 계산기 표기가 남아 있습니다');
  }
  assert.ok(HUB_HTML.includes('무료 계산기 6종'), 'hub hero count');
  assert.ok(HUB_HTML.includes('계산기 6종 — 전용 페이지'), 'hub calc index');
  assert.ok(HUB_HTML.includes('여섯 계산기는 계속 무료입니다'), 'hub recs lede');
  assert.ok(HUB_HTML.includes('href="https://www.latpeed.com/products/pxWxG"'), 'hub bundle card link');
  assert.ok(HUB_HTML.includes('올인원 팩 보기'), 'hub bundle card button');
  for (const page of PAGES) {
    if (page.key !== 'cafe') assert.ok(docs[page.key].includes('../cafe/'), page.key + ' → cafe');
    if (page.key !== 'fixed-cost') assert.ok(docs[page.key].includes('../fixed-cost/'), page.key + ' → fixed-cost');
    assert.ok(docs[page.key].includes('여섯 계산기 한 화면에서 보기'), page.key + ' index count');
    assert.ok(docs[page.key].includes('한국형 계산기 6종'), page.key + ' footer count');
  }
});

test('/kr/fixed-cost/ 페이지와 허브 6번 탭에 크몽 #913775 고정비 가계부 카드와 링크가 있다', () => {
  const template = read(path.join(ROOT, 'build', 'pages', 'fixed-cost.html'));
  const page = docs['fixed-cost'];
  const hub = HUB_HTML;
  const link = 'https://kmong.com/gig/913775';
  assert.ok(page.includes('href="' + link + '"'), 'fixed-cost page link');
  assert.ok(template.includes('href="' + link + '"'), 'fixed-cost template link');
  assert.ok(hub.includes('href="' + link + '"'), 'hub fixed-cost panel link');
  assert.ok(page.includes('2027 고정비 절약 엑셀 자동 가계부 템플릿'), 'fixed-cost card title');
  assert.ok(hub.includes('2027 고정비 절약 엑셀 자동 가계부 템플릿'), 'hub card title');
  assert.ok(page.includes('9,000원'), 'price');
  assert.ok(page.includes('크몽 #913775'), 'kmong id');
  assert.ok(page.includes('id="fixed-csv"') && page.includes('id="fixed-print"'), 'report buttons');
  assert.ok(page.includes('id="fixed-dynamic-title"') && page.includes('id="fixed-dynamic-link"'), 'dynamic CTA');
  assert.ok(/<div class="dynamic-cta" id="fixed-dynamic-cta">[\s\S]*?https:\/\/kmong\.com\/gig\/913775/.test(page), 'dynamic CTA links to kmong');
  assert.ok(/<div class="result-rec">[\s\S]*?https:\/\/kmong\.com\/gig\/913775/.test(page), 'result card links to kmong');
  assert.ok(/<div class="cta-actions">[\s\S]*?https:\/\/kmong\.com\/gig\/913775/.test(page), 'bottom CTA links to kmong');
  const count = (page.match(new RegExp(link.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
  assert.ok(count >= 4, 'fixed-cost page kmong links: ' + count);
  assert.ok(page.includes('data-lead-url="kr"'), 'lead magnet stays on TeXQn');
  assert.ok(hub.includes('id="panel-fixed-cost"'), 'hub fixed-cost panel');
  assert.ok(hub.includes('id="tab-fixed-cost"'), 'hub fixed-cost tab');
  assert.ok(hub.includes('href="fixed-cost/"'), 'hub fixed-cost card link');
});

test('/kr/tax/ 페이지에 개인화 CSV·인쇄 버튼과 동적 CTA가 있다', () => {
  const page = docs.tax;
  const hub = HUB_HTML;
  assert.ok(page.includes('id="tax-csv"') && page.includes('id="tax-print"'), 'report buttons');
  assert.ok(page.includes('id="tax-dynamic-cta"') && page.includes('id="tax-dynamic-link"'), 'dynamic CTA');
  assert.ok(page.includes('id="tax-cta-dynamic"'), 'bottom CTA dynamic line');
  assert.ok(hub.includes('id="tax-csv"') && hub.includes('id="tax-dynamic-cta"'), 'hub tax panel carries the same blocks');
});

test('/kr/seller/ 심화 글에 1688 구매대행 관부가세 글(1085) 카드가 있다', () => {
  const template = read(path.join(ROOT, 'build', 'pages', 'seller.html'));
  const cards = [...docs.seller.matchAll(/<a class="deepdive-card" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  assert.equal(cards.length, 3, 'seller deep-dive cards');
  assert.equal(cards[0][1], 'https://ptcmoney.tistory.com/1079', 'first card');
  assert.equal(cards[1][1], 'https://ptcmoney.tistory.com/1080', 'second card');
  const last = cards[2];
  assert.equal(last[1], 'https://ptcmoney.tistory.com/1085', 'third card link');
  assert.ok(last[2].includes('<span class="deepdive-tag">구매대행 · 관부가세</span>'), 'third card tag');
  assert.ok(last[2].includes('<strong>1688 구매대행 마진, 관세·수입부가세 빼고 계산하면</strong>'), 'third card title');
  assert.ok(last[0].includes('target="_blank" rel="noopener"'), 'third card opens in a new tab');
  assert.ok(template.includes('https://ptcmoney.tistory.com/1085'), 'seller template card');
});

test('셀러 페이지와 허브 셀러 탭에 구매대행·위탁판매 장부 추천 카드가 있다', () => {
  const template = read(path.join(ROOT, 'build', 'pages', 'seller.html'));
  const page = docs.seller;
  const hub = HUB_HTML;
  const link = 'https://www.latpeed.com/products/VGqp_';
  assert.ok(page.includes('href="' + link + '"'), 'seller page link');
  assert.ok(template.includes('href="' + link + '"'), 'seller template footer link');
  assert.ok(hub.includes('href="' + link + '"'), 'hub seller panel link');
  assert.ok(page.includes('2027 구매대행·위탁판매 통합 마진 장부 (엑셀 12시트)'), 'seller card title');
  assert.ok(hub.includes('2027 구매대행·위탁판매 통합 마진 장부 (엑셀 12시트)'), 'hub card title');
  assert.ok(page.includes('19,900원'), 'open price');
  assert.ok(page.includes('24,900원'), 'list price');
  const cards = page.split('<div class="result-rec">').slice(1);
  assert.equal(cards.length, 5, 'seller result cards');
  const second = cards[1].slice(0, cards[1].indexOf('</div>'));
  assert.ok(second.includes(link), 'second result card link');
  assert.ok(second.includes('구매대행·위탁판매 통합 마진 장부'), 'second result card title');
  const third = cards[2].slice(0, cards[2].indexOf('</div>'));
  assert.ok(third.includes('https://www.latpeed.com/products/xG7fh'), 'third result card link');
  assert.ok(third.includes('2027 셀러 가격·재고 무인 모니터 + 마진 자동 계산 번들'), 'third result card title');
  assert.ok(third.includes('29,000원'), 'third result card open price');
  assert.ok(third.includes('대행·멀티스토어 59,000원'), 'third result card agency price');
  const fourth = cards[3].slice(0, cards[3].indexOf('</div>'));
  assert.ok(fourth.includes('https://www.latpeed.com/products/EEXmK'), 'fourth result card link');
  assert.ok(fourth.includes('2027 SEO·OG·가격 페이지 무인 감사 번들 (Apify 1호 + 체크리스트·대시보드)'), 'fourth result card title');
  assert.ok(/<p class="cta-links">[\s\S]*?VGqp_[\s\S]*?<\/p>/.test(page), 'cta links include the new ledger');
  const count = (page.match(new RegExp(link.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
  assert.ok(count >= 4, 'seller page VGqp_ links: ' + count);
});

test('/kr/seller/ 페이지와 허브 셀러 탭에 Apify 2호 번들 업셀 카드가 있다', () => {
  const page = docs.seller;
  const hub = HUB_HTML;
  const link = 'https://www.latpeed.com/products/xG7fh';
  assert.ok(page.includes('href="' + link + '"'), 'seller page bundle link');
  assert.ok(hub.includes('href="' + link + '"'), 'hub seller panel bundle link');
  assert.ok(page.includes('2027 셀러 가격·재고 무인 모니터 + 마진 자동 계산 번들'), 'bundle card title');
  assert.ok(hub.includes('2027 셀러 가격·재고 무인 모니터 + 마진 자동 계산 번들'), 'hub bundle card title');
  assert.ok(page.includes('경쟁가 변동을 매일 자동으로'), 'bundle card kicker');
  assert.ok(page.includes('29,000원') && page.includes('대행·멀티스토어 59,000원'), 'bundle prices');
  const cards = page.split('<div class="result-rec">').slice(1);
  const third = cards[2].slice(0, cards[2].indexOf('</div>'));
  assert.ok(third.includes('29,000원'), 'bundle result card open price');
  assert.ok(third.includes('대행·멀티스토어 59,000원'), 'bundle result card agency price');
  assert.ok(page.includes('가격 모니터 번들 보기'), 'bundle card button');
  assert.ok(page.includes('data-lead-url="kr"') && page.includes('https://www.latpeed.com/products/TeXQn'), 'lead magnet stays on TeXQn');
  const hubSeller = hub.slice(hub.indexOf('id="panel-seller"'), hub.indexOf('id="panel-landlord"'));
  assert.ok(hubSeller.includes(link), 'hub seller panel carries the bundle link');
  assert.ok(page.indexOf('xG7fh') < page.indexOf('EEXmK'), 'Apify 2 card sits before the Apify 1 card');
});

test('/kr/seller/ 페이지와 허브 셀러 탭·추천 카드에 Apify 1호 SEO 감사 번들 카드가 있다', () => {
  const page = docs.seller;
  const hub = HUB_HTML;
  const link = 'https://www.latpeed.com/products/EEXmK';
  const title = '2027 SEO·OG·가격 페이지 무인 감사 번들 (Apify 1호 + 체크리스트·대시보드)';
  assert.ok(page.includes('href="' + link + '"'), 'seller page bundle link');
  assert.ok(hub.includes('href="' + link + '"'), 'hub bundle link');
  assert.ok(page.includes(title), 'seller page bundle card title');
  assert.ok(hub.includes(title), 'hub bundle card title');
  assert.ok(page.includes('상품·가격 페이지가 검색과 공유에서 제대로 보이는지'), 'bundle card kicker');
  assert.ok(page.includes('29,000원') && page.includes('대행·멀티사이트 59,000원'), 'bundle prices');
  assert.ok(page.includes('SEO 감사 번들 보기'), 'bundle card button');
  const cards = page.split('<div class="result-rec">').slice(1);
  assert.equal(cards.length, 5, 'seller result cards');
  const fourth = cards[3].slice(0, cards[3].indexOf('</div>'));
  assert.ok(fourth.includes(link), 'fourth result card link');
  assert.ok(fourth.includes(title), 'fourth result card title');
  assert.ok(fourth.includes('29,000원'), 'fourth result card open price');
  assert.ok(fourth.includes('대행·멀티사이트 59,000원'), 'fourth result card agency price');
  assert.ok(page.indexOf('EEXmK') < page.indexOf('TiCU4'), 'Apify 1 card sits before the Anti-Leak Scanner card');
  const hubSeller = hub.slice(hub.indexOf('id="panel-seller"'), hub.indexOf('id="panel-landlord"'));
  assert.ok(hubSeller.includes(link), 'hub seller panel carries the bundle link');
  const recs = hub.slice(hub.indexOf('<div class="recs-grid">'), hub.indexOf('<p class="recs-store">'));
  assert.ok(recs.includes('href="' + link + '"'), 'hub recommended grid carries the bundle card');
  assert.ok(recs.includes('셀러·랜딩 페이지 점검'), 'hub recommended card tag');
});

test('/kr/seller/ 페이지와 허브 셀러 탭·추천 카드에 유출 감시 스캐너 카드가 있다', () => {
  const page = docs.seller;
  const hub = HUB_HTML;
  const link = 'https://www.latpeed.com/products/TiCU4';
  const title = '마스터키 디지털 상품 유출 감시 스캐너 + DMCA·저작권법 중단요청서 팩 (2027)';
  assert.ok(page.includes('href="' + link + '"'), 'seller page scanner link');
  assert.ok(hub.includes('href="' + link + '"'), 'hub scanner link');
  assert.ok(page.includes(title), 'seller page scanner card title');
  assert.ok(hub.includes(title), 'hub scanner card title');
  assert.ok(page.includes('내 템플릿·전자책이 어디서 무료로 공유되고 있는지'), 'scanner card kicker');
  assert.ok(page.includes('스탠다드 29,000원'), 'standard price');
  assert.ok(page.includes('프로·대행 69,000원'), 'pro price');
  assert.ok(page.includes('유출 감시 스캐너 보기'), 'scanner card button');
  const cards = page.split('<div class="result-rec">').slice(1);
  assert.equal(cards.length, 5, 'seller result cards');
  const fifth = cards[4].slice(0, cards[4].indexOf('</div>'));
  assert.ok(fifth.includes(link), 'fifth result card link');
  assert.ok(fifth.includes(title), 'fifth result card title');
  assert.ok(fifth.includes('스탠다드 29,000원'), 'fifth result card standard price');
  assert.ok(fifth.includes('프로·대행 69,000원'), 'fifth result card pro price');
  assert.ok(/<div class="result-rec">(?:(?!<\/div>)[\s\S])*TiCU4[\s\S]*?<\/div>\s*\n\s*<p class="visually-hidden" role="status" aria-live="polite" id="seller-live">/.test(page), 'scanner card sits right before the lead magnet');
  const hubSeller = hub.slice(hub.indexOf('id="panel-seller"'), hub.indexOf('id="panel-landlord"'));
  assert.ok(hubSeller.includes(link), 'hub seller panel carries the scanner link');
  assert.ok(hubSeller.includes('내 템플릿·전자책이 어디서 무료로 공유되고 있는지'), 'hub seller panel carries the scanner kicker');
  const recs = hub.slice(hub.indexOf('<div class="recs-grid">'), hub.indexOf('<p class="recs-store">'));
  assert.ok(recs.includes('href="' + link + '"'), 'hub recommended grid carries the scanner card');
  assert.ok(recs.includes('디지털 상품 유출 감시'), 'hub recommended card tag');
});

test('/kr/beauty/ 심화 글에 1인샵 시술 원가 글(1086) 카드가 있다', () => {
  const template = read(path.join(ROOT, 'build', 'pages', 'beauty.html'));
  const cards = [...docs.beauty.matchAll(/<a class="deepdive-card" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  assert.equal(cards.length, 3, 'beauty deep-dive cards');
  const first = cards[0];
  assert.equal(first[1], 'https://ptcmoney.tistory.com/1086', 'first card link');
  assert.ok(first[2].includes('<span class="deepdive-tag">1인샵 · 원가</span>'), 'first card tag');
  assert.ok(first[2].includes('<strong>네일·피부 1인샵, 시술비 6만 원인데 남는 돈이 적은 이유</strong>'), 'first card title');
  assert.ok(first[2].includes('47,025원'), 'contribution margin figure');
  assert.ok(first[2].includes('37,620원'), 'hourly figure');
  assert.ok(first[0].includes('target="_blank" rel="noopener"'), 'first card opens in a new tab');
  assert.equal(cards[1][1], 'https://ptcmoney.tistory.com/1079', 'second card link');
  const last = cards[2];
  assert.equal(last[1], 'https://ptcmoney.tistory.com/1092', 'third card link');
  assert.ok(last[2].includes('<span class="deepdive-tag">1인샵 · 노쇼·예약금</span>'), 'third card tag');
  assert.ok(last[2].includes('<strong>노쇼 위약금 부가세 비과세, 1인 미용·네일샵 예약금 계산</strong>'), 'third card title');
  assert.ok(last[2].includes('54,545원') && last[2].includes('5,455원'), 'reservation deposit VAT split');
  assert.ok(last[2].includes('비과세 위약금'), 'no-show penalty exempt from VAT');
  assert.ok(last[0].includes('target="_blank" rel="noopener"'), 'third card opens in a new tab');
  for (const href of ['1086', '1079', '1092']) {
    assert.ok(cards.some((c) => c[1] === 'https://ptcmoney.tistory.com/' + href), 'card ' + href);
  }
  assert.ok(template.includes('https://ptcmoney.tistory.com/1086'), 'beauty template card');
  assert.ok(template.includes('https://ptcmoney.tistory.com/1092'), 'beauty template 1092 card');
});

test('/kr/tax/ 심화 글에 ISA 만기 연금전환 글(1087) 카드가 있다', () => {
  const template = read(path.join(ROOT, 'build', 'pages', 'tax.html'));
  const cards = [...docs.tax.matchAll(/<a class="deepdive-card" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  assert.equal(cards.length, 9, 'tax deep-dive cards');
  const last = cards[5];
  assert.equal(last[1], 'https://ptcmoney.tistory.com/1087', 'sixth card link');
  assert.ok(last[2].includes('<span class="deepdive-tag">ISA 만기 · 연금전환</span>'), 'sixth card tag');
  assert.ok(last[2].includes('<strong>ISA 만기 연금전환, 12월 31일 전에 옮겨야 하나</strong>'), 'sixth card title');
  assert.ok(last[2].includes('300만원'), 'additional limit figure');
  assert.ok(last[2].includes('60일'), '60-day window');
  assert.ok(last[0].includes('target="_blank" rel="noopener"'), 'sixth card opens in a new tab');
  for (const href of ['1071', '1072', '1077', '1082', '1083', '1087']) {
    assert.ok(cards.some((c) => c[1] === 'https://ptcmoney.tistory.com/' + href), 'card ' + href);
  }
  assert.ok(template.includes('https://ptcmoney.tistory.com/1087'), 'tax template card');
});

test('/kr/tax/ 심화 글에 근로장려금 개정 글(1088) 카드가 있다', () => {
  const template = read(path.join(ROOT, 'build', 'pages', 'tax.html'));
  const cards = [...docs.tax.matchAll(/<a class="deepdive-card" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  assert.equal(cards.length, 9, 'tax deep-dive cards');
  const last = cards[6];
  assert.equal(last[1], 'https://ptcmoney.tistory.com/1088', 'seventh card link');
  assert.ok(last[2].includes('<span class="deepdive-tag">근로장려금 · 2027 개정</span>'), 'seventh card tag');
  assert.ok(last[2].includes('<strong>근로장려금 2,600만원, 5월 신청은 아직 2,200만원</strong>'), 'seventh card title');
  assert.ok(last[2].includes('2,600만'), 'income threshold figure');
  assert.ok(last[2].includes('9월 반기신청'), 'first application under the new rules');
  assert.ok(last[0].includes('target="_blank" rel="noopener"'), 'seventh card opens in a new tab');
  for (const href of ['1071', '1072', '1077', '1082', '1083', '1087', '1088']) {
    assert.ok(cards.some((c) => c[1] === 'https://ptcmoney.tistory.com/' + href), 'card ' + href);
  }
  assert.ok(template.includes('https://ptcmoney.tistory.com/1088'), 'tax template card');
});

test('/kr/tax/ 심화 글에 부가세 예정고지 글(1089) 카드가 있다', () => {
  const template = read(path.join(ROOT, 'build', 'pages', 'tax.html'));
  const cards = [...docs.tax.matchAll(/<a class="deepdive-card" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  assert.equal(cards.length, 9, 'tax deep-dive cards');
  const last = cards[7];
  assert.equal(last[1], 'https://ptcmoney.tistory.com/1089', 'eighth card link');
  assert.ok(last[2].includes('<span class="deepdive-tag">부가세 · 예정고지</span>'), 'eighth card tag');
  assert.ok(last[2].includes('<strong>부가세 예정고지 50만원 미만, 고지서가 없어도 신고합니다</strong>'), 'eighth card title');
  assert.ok(last[2].includes('50만원 미만'), 'threshold figure');
  assert.ok(last[2].includes('2027년 1월 25일'), 'filing deadline');
  assert.ok(last[0].includes('target="_blank" rel="noopener"'), 'eighth card opens in a new tab');
  for (const href of ['1071', '1072', '1077', '1082', '1083', '1087', '1088', '1089']) {
    assert.ok(cards.some((c) => c[1] === 'https://ptcmoney.tistory.com/' + href), 'card ' + href);
  }
  assert.ok(template.includes('https://ptcmoney.tistory.com/1089'), 'tax template card');
});

test('/kr/tax/ 심화 글에 3.3% 환급·경비율 글(1090) 카드가 있다', () => {
  const template = read(path.join(ROOT, 'build', 'pages', 'tax.html'));
  const cards = [...docs.tax.matchAll(/<a class="deepdive-card" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  assert.equal(cards.length, 9, 'tax deep-dive cards');
  const last = cards[8];
  assert.equal(last[1], 'https://ptcmoney.tistory.com/1090', 'ninth card link');
  assert.ok(last[2].includes('<span class="deepdive-tag">프리랜서 · 3.3% 환급</span>'), 'ninth card tag');
  assert.ok(last[2].includes('<strong>유튜버·강사 3.3% 환급, 직전해 3,600만원이 갈림길</strong>'), 'ninth card title');
  assert.ok(last[2].includes('3,600만원'), 'prior-year income threshold');
  assert.ok(last[2].includes('2.2%'), 'withholding rate cut');
  assert.ok(last[0].includes('target="_blank" rel="noopener"'), 'ninth card opens in a new tab');
  for (const href of ['1071', '1072', '1077', '1082', '1083', '1087', '1088', '1089', '1090']) {
    assert.ok(cards.some((c) => c[1] === 'https://ptcmoney.tistory.com/' + href), 'card ' + href);
  }
  assert.ok(template.includes('https://ptcmoney.tistory.com/1090'), 'tax template card');
});

test('/kr/landlord/ 심화 글에 월세 분리과세·두 개의 2천만원 글(1091) 카드가 있다', () => {
  const template = read(path.join(ROOT, 'build', 'pages', 'landlord.html'));
  const cards = [...docs.landlord.matchAll(/<a class="deepdive-card" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  assert.equal(cards.length, 3, 'landlord deep-dive cards');
  assert.equal(cards[0][1], 'https://ptcmoney.tistory.com/1071', 'first card');
  assert.equal(cards[1][1], 'https://ptcmoney.tistory.com/1079', 'second card');
  const last = cards[2];
  assert.equal(last[1], 'https://ptcmoney.tistory.com/1091', 'third card link');
  assert.ok(last[2].includes('<span class="deepdive-tag">주택임대 · 분리과세</span>'), 'third card tag');
  assert.ok(last[2].includes('<strong>월세 2천만원 이하 분리과세, 두 개의 2천만원이 갈림길</strong>'), 'third card title');
  assert.ok(last[2].includes('12억원 초과 2주택 전세'), 'expensive two-house jeonse threshold');
  assert.ok(last[2].includes('제22151호') && last[2].includes('제22152호'), '2026-12-22 promulgated laws');
  assert.ok(last[0].includes('target="_blank" rel="noopener"'), 'third card opens in a new tab');
  for (const href of ['1071', '1079', '1091']) {
    assert.ok(cards.some((c) => c[1] === 'https://ptcmoney.tistory.com/' + href), 'card ' + href);
  }
  assert.ok(template.includes('https://ptcmoney.tistory.com/1091'), 'landlord template card');
});

test('/kr/tax/ 페이지와 허브 1번 탭에 3.3% 원천징수·경비율 판정 장부 카드와 래피드 링크가 있다', () => {
  const template = read(path.join(ROOT, 'build', 'pages', 'tax.html'));
  const page = docs.tax;
  const hub = HUB_HTML;
  const link = 'https://www.latpeed.com/products/MgLEb';
  assert.ok(page.includes('href="' + link + '"'), 'tax page link');
  assert.ok(template.includes('href="' + link + '"'), 'tax template footer link');
  assert.ok(hub.includes('href="' + link + '"'), 'hub tax panel link');
  assert.ok(page.includes('2027 프리랜서·유튜버·강사 3.3% 원천징수 환급 &amp; 종합소득세·경비율 자동 판정 장부'), 'tax card title');
  assert.ok(hub.includes('2027 프리랜서·유튜버·강사 3.3% 원천징수 환급 &amp; 종합소득세·경비율 자동 판정 장부'), 'hub card title');
  assert.ok(page.includes('19,900원'), 'open price');
  assert.ok(page.includes('24,900원'), 'list price');
  const cards = page.split('<div class="result-rec">').slice(1);
  assert.equal(cards.length, 2, 'tax result cards');
  const second = cards[1].slice(0, cards[1].indexOf('</div>'));
  assert.ok(second.includes(link), 'second result card link');
  assert.ok(second.includes('3.3% 원천징수'), 'second result card title');
  assert.ok(/<p class="cta-links">[\s\S]*?MgLEb[\s\S]*?<\/p>/.test(page), 'cta links include the new ledger');
  const count = (page.match(new RegExp(link.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
  assert.ok(count >= 4, 'tax page MgLEb links: ' + count);
});

test('/kr/beauty/ 페이지와 허브 4번 탭에 1인샵 장부 카드와 래피드 링크가 있다', () => {
  const template = read(path.join(ROOT, 'build', 'pages', 'beauty.html'));
  const page = docs.beauty;
  const hub = HUB_HTML;
  const link = 'https://www.latpeed.com/products/oaNQj';
  assert.ok(page.includes('href="' + link + '"'), 'beauty page link');
  assert.ok(template.includes('href="' + link + '"'), 'beauty template footer link');
  assert.ok(hub.includes('href="' + link + '"'), 'hub beauty panel link');
  assert.ok(page.includes('2027 1인샵 예약·원가·인센티브·부가세 통합 장부 (엑셀 12시트)'), 'beauty card title');
  assert.ok(hub.includes('2027 1인샵 예약·원가·인센티브·부가세 통합 장부 (엑셀 12시트)'), 'hub beauty card title');
  assert.ok(page.includes('21,900원'), 'open price');
  assert.ok(page.includes('27,900원'), 'list price');
  assert.ok(/<p class="cta-links">[\s\S]*?oaNQj|[\s\S]*?oaNQj[\s\S]*?<\/p>/.test(page), 'beauty cta');
  assert.ok(/class="result-rec"[\s\S]*?oaNQj/.test(page), 'result card link');
  const count = (page.match(new RegExp(link.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
  assert.ok(count >= 4, 'beauty page oaNQj links: ' + count);
  assert.ok(hub.includes('id="panel-beauty"'), 'hub beauty panel');
  assert.ok(hub.includes('id="tab-beauty"'), 'hub beauty tab');
  assert.ok(hub.includes('href="beauty/"'), 'hub beauty card link');
});

test('/kr/beauty/ 페이지와 허브 4번 탭에 노션 1인샵 CRM 템플릿 카드와 래피드 링크가 있다', () => {
  const template = read(path.join(ROOT, 'build', 'pages', 'beauty.html'));
  const page = docs.beauty;
  const hub = HUB_HTML;
  const link = 'https://www.latpeed.com/products/4-v6g';
  const title = '2027 1인샵·프리랜서 올인원 고객 CRM·예약·매출·월말정산 노션 템플릿';
  assert.ok(page.includes('href="' + link + '"'), 'beauty page Notion link');
  assert.ok(template.includes('href="' + link + '"'), 'beauty template footer Notion link');
  assert.ok(hub.includes('href="' + link + '"'), 'hub Notion link');
  assert.ok(page.includes(title), 'beauty Notion card title');
  assert.ok(hub.includes(title), 'hub Notion card title');
  assert.ok(page.includes('17,900원'), 'Notion open price');
  assert.ok(page.includes('24,900원'), 'Notion list price');
  assert.ok(page.includes('노션으로 고객·예약·매출 한 번에 관리하기'), 'beauty Notion kicker');
  assert.equal((page.match(/<div class="result-rec">/g) || []).length, 2, 'beauty page has two result cards');
  assert.ok(/<p class="cta-links">[\s\S]*?4-v6g[\s\S]*?<\/p>/.test(page), 'beauty cta links include Notion');
  assert.ok(/<p class="cta-alt">[\s\S]*?4-v6g[\s\S]*?<\/p>/.test(page), 'beauty cta alt includes Notion');
  const count = (page.match(new RegExp(link.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
  assert.ok(count >= 5, 'beauty page 4-v6g links: ' + count);
  const hubRec = hub.slice(hub.indexOf('id="recommended"'));
  assert.ok(hubRec.includes('href="' + link + '"'), 'hub recommended card Notion link');
  assert.ok(hubRec.includes(title), 'hub recommended card Notion title');
  assert.ok(hubRec.includes('17,900원'), 'hub recommended card Notion price');
});

test('허브 패널과 전용 페이지 패널이 같은 마크업이다', () => {
  for (const page of PAGES) {
    const hub = panelInner(HUB_HTML, page.key);
    const own = panelInner(docs[page.key], page.key);
    assert.ok(hub && own, page.key + ' 패널');
    assert.equal(own, hub, page.key + ' 패널이 허브와 다릅니다 — python3 build/make_pages.py 를 다시 돌리세요');
  }
});

test('페이지마다 title·description 이 다르고 검색 결과 길이에 맞는다', () => {
  const titles = new Set();
  const descs = new Set();
  for (const page of PAGES) {
    const html = docs[page.key];
    const title = html.match(/<title>([\s\S]*?)<\/title>/)[1];
    const desc = html.match(/<meta name="description" content="([^"]*)"/)[1];
    assert.ok(title.length <= 70, page.key + ' title ' + title.length);
    assert.ok(desc.length >= 80 && desc.length <= 200, page.key + ' description ' + desc.length);
    titles.add(title);
    descs.add(desc);
  }
  assert.equal(titles.size, PAGES.length, 'title 중복');
  assert.equal(descs.size, PAGES.length, 'description 중복');
});

test('canonical·og:url 이 자기 주소를 가리킨다', () => {
  for (const page of PAGES) {
    const html = docs[page.key];
    assert.ok(html.includes('<link rel="canonical" href="' + page.url + '">'), page.key + ' canonical');
    assert.ok(html.includes('<meta property="og:url" content="' + page.url + '">'), page.key + ' og:url');
    assert.ok(html.includes('hreflang="ko" href="' + page.url + '"'), page.key + ' hreflang ko');
  }
});

test('구글 서치콘솔 인증 태그가 모든 페이지에 있다', () => {
  const tag = '<meta name="google-site-verification" content="ZY3klOwobrgqCTs2_tSm1zhFT9TwzAeOgo0yMdGoRaY" />';
  assert.ok(HUB_HTML.includes(tag), 'kr/index.html');
  for (const page of PAGES) assert.ok(docs[page.key].includes(tag), page.key);
});

test('h1 이 페이지마다 하나이고 서로 다르다', () => {
  const seen = new Set();
  for (const page of PAGES) {
    const found = [...docs[page.key].matchAll(/<h1>([\s\S]*?)<\/h1>/g)].map((m) => decode(m[1]));
    assert.equal(found.length, 1, page.key + ' h1 개수');
    assert.ok(found[0].includes(page.word), page.key + ' h1 에 ' + page.word);
    seen.add(found[0]);
  }
  assert.equal(seen.size, PAGES.length, 'h1 중복');
});

test('JSON-LD 가 모두 유효하고 WebApplication 이 자기 주소·한국어·무료를 표시한다', () => {
  for (const page of PAGES) {
    const blocks = jsonLd(docs[page.key]);
    assert.ok(blocks.length >= 3, page.key + ' JSON-LD 개수');
    for (const block of blocks) {
      assert.equal(block['@context'], 'https://schema.org');
      assert.ok(block['@type']);
    }
    const app = blocks.find((b) => b['@type'] === 'WebApplication');
    assert.ok(app, page.key + ' WebApplication');
    assert.equal(app.url, page.url);
    assert.equal(app.inLanguage, 'ko');
    assert.equal(app.offers.price, '0');
    assert.equal(app.offers.priceCurrency, 'KRW');
    assert.ok(app.featureList.length >= 5, page.key + ' featureList');
    const crumbs = blocks.find((b) => b['@type'] === 'BreadcrumbList');
    assert.ok(crumbs, page.key + ' BreadcrumbList');
    assert.equal(crumbs.itemListElement.length, 3);
    assert.equal(crumbs.itemListElement[2].item, page.url);
    assert.equal(crumbs.itemListElement[1].item, ORIGIN + '/kr/');
  }
});

test('화면 FAQ 와 FAQPage 스키마가 글자까지 같다', () => {
  for (const page of PAGES) {
    const html = docs[page.key];
    const faq = jsonLd(html).find((b) => b['@type'] === 'FAQPage');
    assert.ok(faq, page.key + ' FAQPage');
    const visible = [...html.matchAll(/<div class="faq-item">\s*<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => ({
      q: decode(m[1].trim()),
      a: decode(m[2].trim())
    }));
    assert.ok(visible.length >= 5, page.key + ' FAQ 개수');
    assert.equal(visible.length, faq.mainEntity.length);
    visible.forEach((item, index) => {
      assert.equal(faq.mainEntity[index].name, item.q, page.key + ' Q' + index);
      assert.equal(faq.mainEntity[index].acceptedAnswer.text, item.a, page.key + ' A' + index);
    });
  }
});

test('자기 계산기와 이웃 계산기, 상품 링크가 들어 있다', () => {
  for (const page of PAGES) {
    const html = docs[page.key];
    const hrefs = attrAll(html, 'href');
    assert.ok(hrefs.includes('../'), page.key + ' 허브 링크');
    assert.ok(hrefs.includes(page.product), page.key + ' 상품 링크');
    assert.ok(hrefs.includes('https://www.latpeed.com/stores/1vTgD'), page.key + ' 스토어 링크');
    for (const other of PAGES.filter((p) => p.key !== page.key)) {
      assert.ok(hrefs.includes('../' + other.dir + '/'), page.key + ' → ' + other.dir);
    }
  }
});

test('외부 스크립트·추적기가 없다', () => {
  for (const page of PAGES) {
    const html = docs[page.key];
    assert.ok(!/<script[^>]+src="https?:/.test(html), page.key + ' 외부 스크립트');
    assert.ok(!/fonts\.googleapis|googletagmanager|google-analytics|cdn\./.test(html), page.key + ' 추적기');
  }
});

test('id 가 중복되지 않고 label 이 모든 입력에 연결된다', () => {
  for (const page of PAGES) {
    const html = docs[page.key];
    const seen = new Set();
    const dups = [];
    for (const id of attrAll(html, 'id')) {
      if (seen.has(id)) dups.push(id);
      seen.add(id);
    }
    assert.deepEqual(dups, [], page.key + ' 중복 id');
    const labelled = new Set(attrAll(html, 'for'));
    const fields = [...html.matchAll(/<(input|select)\b([^>]*)>/g)]
      .map((m) => attrAll('<x ' + m[2] + '>', 'id')[0])
      .filter(Boolean);
    assert.deepEqual(fields.filter((id) => !labelled.has(id)), [], page.key + ' label 누락');
  }
});

test('CSS 가 전용 페이지의 클래스를 모두 정의한다', () => {
  for (const page of PAGES) {
    const classes = new Set();
    for (const match of docs[page.key].matchAll(/\sclass="([^"]+)"/g)) {
      match[1].split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
    }
    const missing = [...classes].filter((c) => !new RegExp('\\.' + c + '(?![a-zA-Z0-9_-])').test(CSS));
    assert.deepEqual(missing, [], page.key + ' CSS 누락');
  }
});

test('전용 페이지에서도 기본 예시 결과가 계산된다', () => {
  for (const page of PAGES) {
    const dom = createFrom(docs[page.key], '');
    const headlineIds = { tax: 'tax-headline', seller: 'seller-headline', landlord: 'rent-headline', beauty: 'beauty-hourly', cafe: 'cafe-headline', 'fixed-cost': 'fixed-headline' };
    const headlineId = headlineIds[page.key];
    assert.equal(dom.document.getElementById(headlineId).textContent, page.headline, page.key + ' 결과');
  }
});

test('전용 페이지에는 탭이 없고 자기 패널만 보인다', () => {
  for (const page of PAGES) {
    const html = docs[page.key];
    assert.ok(!/id="tabs"/.test(html), page.key + ' 탭 목록');
    assert.ok(!/role="tabpanel"/.test(html), page.key + ' tabpanel 역할');
    const panels = [...html.matchAll(/id="panel-(tax|seller|landlord|beauty|cafe|fixed-cost)"/g)].map((m) => m[1]);
    assert.deepEqual(panels, [page.key], page.key + ' 패널');
    assert.ok(!/class="panel panel-standalone" id="panel-[a-z]+"[^>]*\shidden/.test(html), page.key + ' hidden 패널');
  }
});

test('sitemap.xml 이 여섯 전용 주소를 담고 ?tool= 쿼리는 싣지 않는다', () => {
  const locs = attrAll(SITEMAP, 'loc').concat([...SITEMAP.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
  const unique = [...new Set(locs)];
  for (const page of PAGES) {
    assert.ok(unique.includes(page.url), page.url);
    const block = SITEMAP.match(new RegExp('<url>\\s*<loc>' + page.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</loc>[\\s\\S]*?</url>'));
    assert.ok(block, page.url + ' url 블록');
    // 날짜 자체는 갱신될 때마다 바뀌므로 형식만 확인한다.
    assert.ok(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(block[0]), page.url + ' lastmod');
  }
  assert.ok(!unique.some((loc) => loc.includes('?tool=')), 'sitemap 에 ?tool= 이 남아 있습니다');
  assert.ok(unique.includes(ORIGIN + '/kr/'), '허브 /kr/');
  assert.ok(SITEMAP.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'));
});

test('허브가 여섯 전용 페이지로 가는 링크를 제공한다', () => {
  const hrefs = attrAll(HUB_HTML, 'href');
  for (const page of PAGES) {
    assert.ok(hrefs.includes(page.dir + '/'), '허브 → ' + page.dir);
  }
  assert.ok(/class="calc-card" href="tax\/"/.test(HUB_HTML));
});

test('크몽 5건 구매 링크가 결과 카드·CTA에 병기되고 래피드 링크도 남아 있다', () => {
  const items = [
    { key: 'tax', id: '951173', latpeed: 'https://www.latpeed.com/products/MgLEb', price: '19,000원' },
    { key: 'seller', id: '947171', latpeed: 'https://www.latpeed.com/products/VGqp_', price: '19,000원' },
    { key: 'beauty', id: '947413', latpeed: 'https://www.latpeed.com/products/oaNQj', price: '21,000원' },
    { key: 'beauty', id: '957025', latpeed: 'https://www.latpeed.com/products/4-v6g', price: '17,000원' },
    { key: 'cafe', id: '953123', latpeed: 'https://www.latpeed.com/products/DuesR', price: '21,000원' }
  ];
  for (const item of items) {
    const link = 'https://kmong.com/gig/' + item.id;
    for (const page of [HUB_HTML, docs[item.key]]) {
      assert.ok(page.includes('href="' + link + '"'), item.key + ' ' + link);
      assert.ok(page.includes(item.latpeed), item.key + ' keeps ' + item.latpeed);
    }
    const html = docs[item.key];
    const cards = html.split('<div class="result-rec">').slice(1).map((c) => c.slice(0, c.indexOf('</div>')));
    assert.ok(cards.some((c) => c.includes('href="' + link + '"') && c.includes(item.latpeed)), item.key + ' card ' + item.id);
    assert.ok(new RegExp('<p class="cta-alt">[\\s\\S]*?' + link).test(html), item.key + ' CTA ' + item.id);
    const count = (html.match(new RegExp(link.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
    assert.ok(count >= 2, item.key + ' ' + item.id + ' links: ' + count);
    const kmongAlt = html.slice(html.indexOf('href="' + link + '"'));
    assert.ok(kmongAlt.includes(item.price), item.key + ' ' + item.id + ' price ' + item.price);
  }
});

module.exports = true;
