/* 구조 QA: 마크업, 메타태그, JSON-LD, 링크, CSS 연결을 확인합니다. */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { test, assert } = require('./harness');
const { HTML, APP, ROOT } = require('./dom-stub');

const CSS = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');

function decode(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function attrAll(html, name) {
  return [...html.matchAll(new RegExp('\\s' + name + '="([^"]*)"', 'g'))].map((m) => m[1]);
}

function ids(html) {
  return attrAll(html, 'id');
}

const allIds = ids(HTML);

test('id가 중복되지 않는다', () => {
  const seen = new Set();
  const dups = [];
  for (const id of allIds) {
    if (seen.has(id)) dups.push(id);
    seen.add(id);
  }
  assert.deepEqual(dups, []);
});

test('app.js가 찾는 모든 id가 HTML에 있다', () => {
  const wanted = [...APP.matchAll(/\$\('([a-z0-9-]+)'\)/g)].map((m) => m[1]);
  const missing = [...new Set(wanted)].filter((id) => !allIds.includes(id));
  assert.deepEqual(missing, []);
});

test('모든 입력 칸에 label이 연결되어 있다', () => {
  const labelled = new Set(attrAll(HTML, 'for'));
  const fields = [...HTML.matchAll(/<(input|select)\b([^>]*)>/g)]
    .map((m) => attrAll(m[2] ? '<x ' + m[2] + '>' : '', 'id')[0])
    .filter(Boolean);
  const missing = fields.filter((id) => !labelled.has(id));
  assert.deepEqual(missing, []);
});

test('탭과 패널의 aria 연결이 맞는다', () => {
  for (const key of ['tax', 'seller', 'landlord', 'beauty', 'cafe', 'fixed-cost']) {
    const tab = new RegExp('<button[^>]*id="tab-' + key + '"[^>]*aria-controls="panel-' + key + '"');
    assert.ok(tab.test(HTML), 'tab-' + key);
    const panel = new RegExp('<section[^>]*id="panel-' + key + '"[^>]*aria-labelledby="tab-' + key + '"');
    assert.ok(panel.test(HTML), 'panel-' + key);
  }
});

test('lang, canonical, hreflang이 한국어 페이지를 가리킨다', () => {
  assert.ok(/<html lang="ko">/.test(HTML));
  assert.ok(
    HTML.includes('<link rel="canonical" href="https://masterkeydigital.github.io/masterkey-tools/kr/">')
  );
  assert.ok(HTML.includes('hreflang="ko"'));
  assert.ok(HTML.includes('hreflang="en"'));
  assert.ok(HTML.includes('hreflang="x-default"'));
});

test('제목과 설명 길이가 검색 결과에 맞는다', () => {
  const title = HTML.match(/<title>([\s\S]*?)<\/title>/)[1];
  const desc = HTML.match(/<meta name="description" content="([^"]*)"/)[1];
  assert.ok(title.length <= 70, 'title ' + title.length);
  assert.ok(desc.length >= 80 && desc.length <= 200, 'description ' + desc.length);
});

test('OG·트위터 카드가 og-image를 쓴다', () => {
  assert.ok(HTML.includes('property="og:image" content="https://masterkeydigital.github.io/masterkey-tools/kr/og-image.png"'));
  assert.ok(HTML.includes('property="og:locale" content="ko_KR"'));
  assert.ok(HTML.includes('name="twitter:card" content="summary_large_image"'));
  assert.ok(fs.existsSync(path.join(ROOT, 'og-image.png')), 'og-image.png 없음');
});

test('JSON-LD 블록이 모두 유효한 JSON이다', () => {
  const blocks = [...HTML.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.ok(blocks.length >= 3);
  for (const block of blocks) {
    const data = JSON.parse(block[1]);
    assert.ok(data['@context'] === 'https://schema.org');
    assert.ok(data['@type']);
  }
});

test('WebApplication 스키마가 한국어·무료를 표시한다', () => {
  const blocks = [...HTML.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((b) => JSON.parse(b[1]));
  const app = blocks.find((b) => b['@type'] === 'WebApplication');
  assert.ok(app);
  assert.equal(app.inLanguage, 'ko');
  assert.equal(app.offers.price, '0');
  assert.equal(app.offers.priceCurrency, 'KRW');
  assert.ok(app.featureList.length >= 8);
});

test('FAQ 화면 문구와 FAQPage 스키마가 글자까지 같다', () => {
  const blocks = [...HTML.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((b) => JSON.parse(b[1]));
  const faq = blocks.find((b) => b['@type'] === 'FAQPage');
  assert.ok(faq);
  const visible = [...HTML.matchAll(/<div class="faq-item">\s*<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => ({
    q: decode(m[1].trim()),
    a: decode(m[2].trim())
  }));
  assert.equal(visible.length, faq.mainEntity.length);
  visible.forEach((item, index) => {
    assert.equal(faq.mainEntity[index].name, item.q);
    assert.equal(faq.mainEntity[index].acceptedAnswer.text, item.a);
  });
});

test('여덟 상품과 스토어 링크가 모두 들어 있다', () => {
  const links = attrAll(HTML, 'href');
  const products = [
    'https://www.latpeed.com/products/73lbv',
    'https://www.latpeed.com/products/tf1t2',
    'https://www.latpeed.com/products/k7WOc',
    'https://www.latpeed.com/products/r5sx-',
    'https://www.latpeed.com/products/VGqp_',
    'https://www.latpeed.com/products/oaNQj',
    'https://www.latpeed.com/products/4-v6g',
    'https://www.latpeed.com/products/DuesR',
    'https://www.latpeed.com/products/xG7fh',
    'https://www.latpeed.com/products/EEXmK',
    'https://www.latpeed.com/products/TiCU4',
    'https://kmong.com/gig/913775',
    'https://www.latpeed.com/stores/1vTgD'
  ];
  for (const link of products) {
    assert.ok(links.includes(link), link);
  }
});

test('가격 표기가 실제 판매가와 같다', () => {
  const body = decode(HTML);
  assert.ok(body.includes('12,900원'));
  assert.ok(body.includes('16,900원'));
  assert.ok(body.includes('9,900원'));
  assert.ok(body.includes('19,900원'));
  assert.ok(body.includes('21,900원'));
  assert.ok(body.includes('27,900원'));
  assert.ok(body.includes('17,900원'));
  assert.ok(body.includes('24,900원'));
  assert.ok(body.includes('9,000원'));
  assert.ok(body.includes('29,000원'));
  assert.ok(body.includes('69,000원'));
  assert.ok(!body.includes('11,900원') || body.includes('원가 11,900원'));
});

test('외부 스크립트·폰트·추적기가 없다', () => {
  assert.ok(!/<script[^>]+src="https?:/.test(HTML));
  assert.ok(!/fonts\.googleapis|googletagmanager|google-analytics|cdn\./.test(HTML));
  assert.ok(!/__SITE_URL__/.test(HTML));
});

test('CSS가 페이지의 주요 클래스를 모두 정의한다', () => {
  const classes = new Set();
  for (const match of HTML.matchAll(/\sclass="([^"]+)"/g)) {
    match[1].split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
  }
  const missing = [...classes].filter((c) => !new RegExp('\\.' + c + '(?![a-zA-Z0-9_-])').test(CSS));
  assert.deepEqual(missing, []);
});

test('스타일·스크립트 경로가 파일로 존재한다', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'style.css')));
  assert.ok(fs.existsSync(path.join(ROOT, 'app.js')));
  assert.ok(fs.existsSync(path.join(ROOT, '..', 'assets', 'favicon.svg')));
  assert.ok(fs.existsSync(path.join(ROOT, '..', 'assets', 'fonts', 'inter-400.woff2')));
});

test('영문 메인으로 돌아가는 링크가 있다', () => {
  assert.ok(/class="nav-lang" href="\.\.\/"/.test(HTML));
  assert.ok(HTML.includes('English tools'));
});

test('모바일 뷰포트와 테마 색이 있다', () => {
  assert.ok(HTML.includes('name="viewport" content="width=device-width, initial-scale=1"'));
  assert.ok(HTML.includes('name="theme-color"'));
});

test('결과 영역은 스크린리더 알림을 가진다', () => {
  for (const id of ['tax-live', 'seller-live', 'rent-live', 'beauty-live', 'cafe-live', 'fixed-live']) {
    const pattern = new RegExp('aria-live="polite" id="' + id + '"');
    assert.ok(pattern.test(HTML), id);
  }
});

test('기본 예시 값이 HTML과 app.js 리셋에서 같다', () => {
  const reset = APP.match(/'tax-expense-rate': '(\d+)'/);
  assert.equal(reset[1], '70');
  assert.ok(HTML.includes('id="tax-expense-rate" type="number" min="0" max="100" step="1" inputmode="decimal" value="70"'));
  assert.equal(APP.match(/'rent-other': '(\d+)'/)[1], '20000000');
  assert.ok(HTML.includes('id="rent-other" type="number" min="0" max="10000000000" step="1000000" inputmode="numeric" value="20000000"'));
  assert.equal(APP.match(/'beauty-price': '(\d+)'/)[1], '45000');
  assert.equal(APP.match(/'beauty-minutes': '(\d+)'/)[1], '60');
  assert.ok(HTML.includes('id="beauty-price" type="number" min="0" max="100000000" step="1000" inputmode="numeric" value="45000"'));
  assert.ok(HTML.includes('id="beauty-minutes" type="number" min="1" max="600" step="5" inputmode="numeric" value="60"'));
  assert.equal(APP.match(/'cafe-price': '(\d+)'/)[1], '4500');
  assert.equal(APP.match(/'cafe-recipe': '(\d+)'/)[1], '1200');
  assert.equal(APP.match(/'cafe-loss': '(\d+)'/)[1], '10');
  assert.equal(APP.match(/'cafe-delivery': '(\d+)'/)[1], '12');
  assert.equal(APP.match(/'cafe-packaging': '(\d+)'/)[1], '250');
  assert.equal(APP.match(/'cafe-fixed': '(\d+)'/)[1], '4200000');
  assert.equal(APP.match(/'cafe-target': '(\d+)'/)[1], '2500000');
  assert.ok(HTML.includes('id="cafe-price" type="number" min="0" max="100000000" step="100" inputmode="numeric" value="4500"'));
  assert.ok(HTML.includes('id="cafe-recipe" type="number" min="0" max="100000000" step="50" inputmode="numeric" value="1200"'));
  assert.ok(HTML.includes('id="cafe-fixed" type="number" min="0" max="10000000000" step="100000" inputmode="numeric" value="4200000"'));
  assert.equal(APP.match(/'fixed-telecom': '(\d+)'/)[1], '140000');
  assert.equal(APP.match(/'fixed-sub': '(\d+)'/)[1], '60000');
  assert.equal(APP.match(/'fixed-insurance': '(\d+)'/)[1], '220000');
  assert.equal(APP.match(/'fixed-debt': '(\d+)'/)[1], '200000');
  assert.equal(APP.match(/'fixed-utility': '(\d+)'/)[1], '160000');
  assert.equal(APP.match(/'fixed-cut': '(\d+)'/)[1], '20');
  assert.equal(APP.match(/'fixed-return': '(\d+)'/)[1], '4');
  ['140000', '60000', '220000', '200000', '160000'].forEach((v) => {
    assert.ok(HTML.includes('value="' + v + '"'), 'fixed input value ' + v);
  });
  assert.ok(HTML.includes('id="fixed-cut" type="number" min="0" max="100" step="1" inputmode="decimal" value="20"'));
  assert.ok(HTML.includes('id="fixed-return" type="number" min="0" max="30" step="0.5" inputmode="decimal" value="4"'));
});

module.exports = true;
