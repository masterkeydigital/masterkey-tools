/* /kr/aeo/ 브랜드 AI 검색(AEO·GEO) 노출 준비도 무료 진단기 테스트
   - 채점 단위 테스트(배점·등급·맞춤 액션)
   - DOM 렌더링·상호작용 테스트(기본 56점, 체크 변경, 되돌리기)
   - 구조 QA(메타·JSON-LD·FAQ 일치·라벨·CSS 클래스·내부 링크·사이트맵)
*/
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { test, assert } = require('./harness');
const { createWith, HTML: HUB_HTML, ROOT } = require('./dom-stub');

const AEO = require('../aeo/app.js');
const AEO_HTML = fs.readFileSync(path.join(ROOT, 'aeo', 'index.html'), 'utf8');
const AEO_APP = fs.readFileSync(path.join(ROOT, 'aeo', 'app.js'), 'utf8');
const CSS = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
const WL_CSS = fs.readFileSync(path.join(ROOT, 'aeo', 'whitelabel', 'preview-card.css'), 'utf8');
const SITEMAP = fs.readFileSync(path.join(ROOT, '..', 'sitemap.xml'), 'utf8');
const ORIGIN = 'https://masterkeydigital.github.io/masterkey-tools';
const PAGE_URL = ORIGIN + '/kr/aeo/';
const K_AEO = 'https://masterkeydigital.github.io/k-aeo-data/';
const APIFY = 'https://apify.com/masterkeydigital/naver-ai-visibility';

const SAMPLE = {
  brand: '그린테라피',
  url: 'https://greentherapy.co.kr',
  industry: 'beauty',
  kw1: '비건 선크림',
  kw2: '수분 크림',
  kw3: '진정 토너',
  crawlerGptbot: true,
  crawlerYeti: true,
  crawlerPerplexity: false,
  schemaOrg: true,
  schemaProduct: false,
  schemaFaq: false,
  llmsTxt: false,
  contentCompare: false,
  contentNumbers: true,
  contentFresh: true,
  channelSite: true,
  channelBlog: true,
  channelSmartstore: true,
  channelPress: false,
  channelKin: false
};

const ALL_ON = {
  brand: '그린테라피',
  url: 'https://greentherapy.co.kr',
  industry: 'beauty',
  kw1: '비건 선크림',
  kw2: '수분 크림',
  kw3: '진정 토너',
  crawlerGptbot: true,
  crawlerYeti: true,
  crawlerPerplexity: true,
  schemaOrg: true,
  schemaProduct: true,
  schemaFaq: true,
  llmsTxt: true,
  contentCompare: true,
  contentNumbers: true,
  contentFresh: true,
  channelSite: true,
  channelBlog: true,
  channelSmartstore: true,
  channelPress: true,
  channelKin: true
};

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

function dom() {
  return createWith(AEO_HTML, AEO_APP, '/masterkey-tools/kr/aeo/', '', 'kr/aeo/app.js');
}

/* ---------- 단위: 배점 ---------- */

test('배점 합계가 100점이고 영역별 max 와 신호 합이 같다', () => {
  const maxSum = AEO.AEO_CATEGORIES.reduce((sum, c) => sum + c.max, 0);
  assert.equal(maxSum, 100);
  for (const cat of AEO.AEO_CATEGORIES) {
    const sigSum = AEO.AEO_SIGNALS.filter((s) => s.category === cat.key).reduce((sum, s) => sum + s.points, 0);
    const extra = cat.key === 'base' ? 2 + 4 : 0; /* 브랜드명 2 + 키워드 4 */
    assert.equal(sigSum + extra, cat.max, cat.key);
  }
});

test('기본 예시(그린테라피)는 56점 개선 필요이고 영역별 14/6/15/11/10', () => {
  const r = AEO.aeoScore(SAMPLE);
  assert.equal(r.score, 56);
  assert.equal(r.grade.label, '개선 필요');
  assert.equal(r.grade.cls, 'is-warn');
  assert.deepEqual(r.categories.map((c) => c.score), [14, 6, 15, 11, 10]);
  assert.equal(r.host, 'greentherapy.co.kr');
  assert.equal(r.keywordCount, 3);
  assert.equal(r.urlValid, true);
});

test('모든 신호를 켜면 100점 AI 검색 선도형, 빠진 액션이 없다', () => {
  const r = AEO.aeoScore(ALL_ON);
  assert.equal(r.score, 100);
  assert.equal(r.grade.label, 'AI 검색 선도형');
  assert.equal(r.gaps.length, 0);
  assert.equal(r.strengths.length, AEO.AEO_SIGNALS.length + 2);
});

test('아무것도 없으면 0점 취약 · 기반부터이고 빠진 항목 17개', () => {
  const r = AEO.aeoScore({});
  assert.equal(r.score, 0);
  assert.equal(r.grade.label, '취약 · 기반부터');
  assert.equal(r.gaps.length, 17);
  assert.ok(r.questions.length >= 1);
});

test('등급 경계: 85/84/70/69/50/49', () => {
  assert.equal(AEO.gradeOf(85).label, 'AI 검색 선도형');
  assert.equal(AEO.gradeOf(84).label, '양호 · 보강 단계');
  assert.equal(AEO.gradeOf(70).label, '양호 · 보강 단계');
  assert.equal(AEO.gradeOf(69).label, '개선 필요');
  assert.equal(AEO.gradeOf(50).label, '개선 필요');
  assert.equal(AEO.gradeOf(49).label, '취약 · 기반부터');
  assert.equal(AEO.gradeOf(0).label, '취약 · 기반부터');
});

test('키워드 개수 점수: 0/1/2/3개 → 0/2/3/4점', () => {
  assert.equal(AEO.keywordPoints(0), 0);
  assert.equal(AEO.keywordPoints(1), 2);
  assert.equal(AEO.keywordPoints(2), 3);
  assert.equal(AEO.keywordPoints(3), 4);
  assert.equal(AEO.keywordPoints(5), 4);
  const one = AEO.aeoScore(Object.assign({}, SAMPLE, { kw2: '', kw3: '' }));
  assert.equal(one.categories.find((c) => c.key === 'base').score, 4 + 2 + 2);
  const two = AEO.aeoScore(Object.assign({}, SAMPLE, { kw3: '' }));
  assert.equal(two.categories.find((c) => c.key === 'base').score, 4 + 2 + 3);
  const none = AEO.aeoScore(Object.assign({}, SAMPLE, { kw1: '', kw2: '', kw3: '' }));
  assert.equal(none.categories.find((c) => c.key === 'base').score, 4 + 2 + 0);
  assert.ok(none.gaps.some((g) => g.key === 'base.keywords' && g.points === 4));
});

test('normalizeUrl: 스킴 없음·www·경로·잘못된 값 처리', () => {
  const bare = AEO.normalizeUrl('greentherapy.co.kr');
  assert.equal(bare.valid, true);
  assert.equal(bare.host, 'greentherapy.co.kr');
  const withWww = AEO.normalizeUrl('https://www.Example.com/path?x=1');
  assert.equal(withWww.valid, true);
  assert.equal(withWww.host, 'example.com');
  assert.equal(AEO.normalizeUrl('not a url').valid, false);
  assert.equal(AEO.normalizeUrl('').valid, false);
  assert.equal(AEO.normalizeUrl('http://localhost').valid, false);
});

test('URL 만 있어도 공식 사이트 4점이 붙고, 없으면 base.site 액션이 생긴다', () => {
  const withUrl = AEO.aeoScore(Object.assign({}, SAMPLE, { channelSite: false, url: 'https://greentherapy.co.kr' }));
  assert.equal(withUrl.score, 56);
  assert.equal(withUrl.gaps.some((g) => g.key === 'base.site'), false);
  const withoutUrl = AEO.aeoScore(Object.assign({}, SAMPLE, { channelSite: false, url: '' }));
  assert.equal(withoutUrl.score, 52);
  const gap = withoutUrl.gaps.find((g) => g.key === 'base.site');
  assert.ok(gap && gap.points === 4);
  assert.ok(gap.how.includes('그린테라피'));
});

test('빠진 항목은 배점 큰 순서로 정렬되고 브랜드·키워드·도메인이 문구에 들어간다', () => {
  const r = AEO.aeoScore(SAMPLE);
  const points = r.gaps.map((g) => g.points);
  assert.deepEqual(points, [...points].sort((a, b) => b - a));
  assert.equal(r.gaps[0].key, 'content.compare');
  assert.equal(r.gaps[0].points, 9);
  assert.ok(r.gaps[0].how.includes('비건 선크림'));
  assert.ok(r.gaps[0].how.includes('그린테라피'));
  assert.equal(r.gaps[1].key, 'schema.faq');
  assert.equal(r.gaps[1].points, 8);
  const llms = r.gaps.find((g) => g.key === 'structure.llms');
  assert.ok(llms.how.includes('greentherapy.co.kr/llms.txt'));
  for (const gap of r.gaps) {
    assert.ok(gap.title && gap.how && gap.how.length > 20, gap.key);
  }
});

test('실측 질문 예시는 키워드·브랜드로 5개까지 만든다', () => {
  const r = AEO.aeoScore(SAMPLE);
  assert.equal(r.questions.length, 5);
  assert.equal(r.questions[0], '비건 선크림 추천 브랜드');
  assert.ok(r.questions.slice(0, 3).every((q) => q.includes('비건 선크림')));
  assert.ok(r.questions.includes('그린테라피 비건 선크림 후기'));
  assert.ok(r.questions.includes('비건 선크림 vs 수분 크림 차이'));
});

test('동적 CTA: 필수 문구·브랜드·키워드·상위 격차·K-AEO Data·Apify 링크', () => {
  const r = AEO.aeoScore(SAMPLE);
  const cta = AEO.aeoCta(r);
  assert.ok(cta.title.includes('내 브랜드가 실제 네이버 AI 검색에서 몇 번 인용되는지 실측하려면?'));
  assert.ok(cta.title.includes('56점'));
  assert.ok(cta.note.includes('그린테라피'));
  assert.ok(cta.note.includes('비건 선크림'));
  assert.ok(cta.note.includes('비교표·대안 콘텐츠(+9점)'));
  assert.ok(cta.note.includes('FAQPage JSON-LD(+8점)'));
  assert.equal(cta.url, K_AEO + '#diagnose');
  assert.equal(cta.pricingUrl, K_AEO + '#pricing');
  assert.equal(cta.apifyUrl, APIFY);
  assert.ok(cta.line.includes('그린테라피') && cta.line.includes('56점'));
  const top = AEO.aeoCta(AEO.aeoScore(ALL_ON));
  assert.ok(top.note.includes('실측으로 인용률만 확인'));
  assert.ok(top.line.includes('100점'));
});

test('리포트: UTF-8 BOM·CRLF CSV와 인쇄 HTML에 브랜드·점수·액션·질문·다음 단계가 들어간다', () => {
  const r = AEO.aeoScore(SAMPLE);
  const rep = AEO.aeoReport(r);
  assert.equal(rep.filename, 'masterkey-aeo-readiness-report.csv');
  assert.ok(rep.csv.startsWith('\uFEFF'));
  assert.ok(rep.csv.includes('\r\n'));
  assert.ok(rep.csv.includes('그린테라피'));
  assert.ok(rep.csv.includes('비건 선크림'));
  assert.ok(rep.csv.includes('56'));
  assert.ok(rep.csv.includes('우선 액션 1'));
  assert.ok(rep.csv.includes('실측 질문 1'));
  assert.ok(rep.csv.includes(K_AEO + '#diagnose'));
  const html = AEO.reportHtml(rep);
  assert.ok(html.includes('print-report-doc'));
  assert.ok(html.includes('브랜드 AI 검색(AEO·GEO) 노출 준비도 진단 리포트'));
  assert.ok(html.includes('우선 개선 액션'));
  assert.ok(html.includes('실측해 볼 질문 예시'));
  assert.ok(html.includes('https://masterkeydigital.github.io/k-aeo-data/#diagnose'));
});

test('리포트·CSV는 HTML 특수문자와 쉼표를 안전하게 다룬다', () => {
  const r = AEO.aeoScore(Object.assign({}, SAMPLE, { brand: '<script>alert("x")</script>', kw1: '선크림, 50ml' }));
  const rep = AEO.aeoReport(r);
  const html = AEO.reportHtml(rep);
  assert.ok(!html.includes('<script>alert('));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.equal(AEO.csvCell('선크림, 50ml'), '"선크림, 50ml"');
  assert.ok(rep.csv.includes('선크림, 50ml'));
  assert.ok(rep.csv.includes('""x""'));
});

test('업종 라벨: 알 수 없는 값은 기타 업종', () => {
  assert.equal(AEO.industryLabel('beauty'), '뷰티·화장품');
  assert.equal(AEO.industryLabel('b2b'), 'B2B·SaaS·전문서비스');
  assert.equal(AEO.industryLabel('nope'), '기타 업종');
  assert.equal(AEO.industryLabel(''), '기타 업종');
});

/* ---------- DOM: 렌더링 ---------- */

test('DOM 기본값: 56점·등급·미터·5개 영역·7개 액션·질문 5개를 그린다', () => {
  const { document } = dom();
  assert.equal(document.getElementById('aeo-headline').textContent, '56점');
  assert.ok(document.getElementById('aeo-headline-sub').textContent.includes('그린테라피'));
  const grade = document.getElementById('aeo-grade');
  assert.equal(grade.textContent, '개선 필요');
  assert.equal(grade.className, 'verdict is-warn');
  assert.equal(document.getElementById('aeo-meter').getAttribute('aria-valuenow'), '56');
  assert.equal(document.getElementById('aeo-meter-fill').style.width, '56%');

  const cats = document.getElementById('aeo-cats').innerHTML;
  assert.equal((cats.match(/class="aeo-bar-row"/g) || []).length, 5);
  assert.ok(cats.includes('14/20점'));
  assert.ok(cats.includes('6/26점'));
  assert.ok(cats.includes('10/10점'));

  const actions = document.getElementById('aeo-actions').innerHTML;
  assert.equal((actions.match(/class="aeo-action"/g) || []).length, 7);
  assert.ok(actions.indexOf('비교표·대안 콘텐츠') < actions.indexOf('FAQPage JSON-LD'));
  assert.ok(actions.includes('+9점'));
  assert.ok(actions.includes('비건 선크림'));

  assert.ok(document.getElementById('aeo-strengths').innerHTML.includes('GPTBot 허용'));
  const questions = document.getElementById('aeo-questions').innerHTML;
  assert.equal((questions.match(/<li>/g) || []).length, 5);

  const title = document.getElementById('aeo-dynamic-title').textContent;
  assert.ok(title.includes('내 브랜드가 실제 네이버 AI 검색에서 몇 번 인용되는지 실측하려면?'));
  assert.ok(title.includes('56점'));
  assert.ok(document.getElementById('aeo-dynamic-note').textContent.includes('그린테라피'));
  assert.equal(document.getElementById('aeo-dynamic-link').getAttribute('href'), K_AEO + '#diagnose');
  assert.ok(document.getElementById('aeo-cta-dynamic').textContent.includes('56점'));
  assert.ok(document.getElementById('aeo-live').textContent.includes('56점'));
});

test('DOM 상호작용: 체크를 바꾸면 점수·등급·액션이 즉시 바뀐다', () => {
  const { document } = dom();
  const yeti = document.getElementById('aeo-crawl-yeti');
  assert.equal(yeti.checked, true);
  yeti.checked = false;
  yeti.dispatch('change');
  assert.equal(document.getElementById('aeo-headline').textContent, '48점');
  assert.equal(document.getElementById('aeo-grade').textContent, '취약 · 기반부터');
  assert.equal(document.getElementById('aeo-grade').className, 'verdict is-bad');
  assert.ok(document.getElementById('aeo-actions').innerHTML.includes('네이버 Yeti 허용'));

  document.getElementById('aeo-crawl-perplexity').checked = true;
  document.getElementById('aeo-schema-product').checked = true;
  document.getElementById('aeo-schema-faq').checked = true;
  document.getElementById('aeo-content-compare').checked = true;
  document.getElementById('aeo-schema-faq').dispatch('change');
  /* 56 + 6(Perplexity) + 7(Product) + 8(FAQ) + 9(비교표) - 8(Yeti) = 78 */
  assert.equal(document.getElementById('aeo-headline').textContent, '78점');
  assert.equal(document.getElementById('aeo-grade').textContent, '양호 · 보강 단계');
  assert.ok(document.getElementById('aeo-dynamic-title').textContent.includes('78점'));
});

test('DOM 되돌리기·빈 브랜드·리포트 버튼이 안전하게 동작한다', () => {
  const { document } = dom();
  const brand = document.getElementById('aeo-brand');
  brand.value = '';
  brand.dispatch('input');
  assert.equal(document.getElementById('aeo-headline').textContent, '54점');
  assert.ok(document.getElementById('aeo-headline-sub').textContent.includes('브랜드명을 입력하면'));
  assert.ok(document.getElementById('aeo-actions').innerHTML.includes('브랜드명 입력'));

  document.getElementById('aeo-reset').dispatch('click');
  assert.equal(document.getElementById('aeo-headline').textContent, '56점');
  assert.equal(document.getElementById('aeo-brand').value, '그린테라피');
  assert.equal(document.getElementById('aeo-crawl-yeti').checked, true);

  document.getElementById('aeo-csv').dispatch('click');
  document.getElementById('aeo-print').dispatch('click');
  assert.equal(document.getElementById('aeo-headline').textContent, '56점');
});

/* ---------- 구조 QA ---------- */

test('메타: 제목·설명 길이, canonical·og:url·hreflang, 인증 태그, 뷰포트', () => {
  const title = AEO_HTML.match(/<title>([\s\S]*?)<\/title>/)[1];
  const desc = AEO_HTML.match(/<meta name="description" content="([^"]*)"/)[1];
  assert.ok(title.length <= 70, 'title ' + title.length);
  assert.ok(desc.length >= 80 && desc.length <= 200, 'description ' + desc.length);
  assert.ok(AEO_HTML.includes('<link rel="canonical" href="' + PAGE_URL + '">'));
  assert.ok(AEO_HTML.includes('<meta property="og:url" content="' + PAGE_URL + '">'));
  assert.ok(AEO_HTML.includes('hreflang="ko" href="' + PAGE_URL + '"'));
  assert.ok(AEO_HTML.includes('<meta name="google-site-verification" content="ZY3klOwobrgqCTs2_tSm1zhFT9TwzAeOgo0yMdGoRaY" />'));
  assert.ok(AEO_HTML.includes('name="viewport" content="width=device-width, initial-scale=1"'));
  assert.ok(AEO_HTML.includes('name="theme-color"'));
  assert.ok(/<html lang="ko">/.test(AEO_HTML));
});

test('h1 은 하나이고 AI 검색 문구를 담는다', () => {
  const found = [...AEO_HTML.matchAll(/<h1>([\s\S]*?)<\/h1>/g)].map((m) => decode(m[1]));
  assert.equal(found.length, 1);
  assert.ok(found[0].includes('AI 검색'));
});

test('JSON-LD: WebApplication·FAQPage·BreadcrumbList 가 유효하고 화면 FAQ 와 글자까지 같다', () => {
  const blocks = jsonLd(AEO_HTML);
  assert.ok(blocks.length >= 3);
  for (const block of blocks) {
    assert.equal(block['@context'], 'https://schema.org');
    assert.ok(block['@type']);
  }
  const app = blocks.find((b) => b['@type'] === 'WebApplication');
  assert.ok(app);
  assert.equal(app.url, PAGE_URL);
  assert.equal(app.inLanguage, 'ko');
  assert.equal(app.offers.price, '0');
  assert.equal(app.offers.priceCurrency, 'KRW');
  assert.ok(app.featureList.length >= 8);

  const crumbs = blocks.find((b) => b['@type'] === 'BreadcrumbList');
  assert.ok(crumbs);
  assert.equal(crumbs.itemListElement.length, 3);
  assert.equal(crumbs.itemListElement[1].item, ORIGIN + '/kr/');
  assert.equal(crumbs.itemListElement[2].item, PAGE_URL);

  const faq = blocks.find((b) => b['@type'] === 'FAQPage');
  assert.ok(faq);
  const visible = [...AEO_HTML.matchAll(/<div class="faq-item">\s*<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => ({
    q: decode(m[1].trim()),
    a: decode(m[2].trim())
  }));
  assert.ok(visible.length >= 5);
  assert.equal(visible.length, faq.mainEntity.length);
  visible.forEach((item, index) => {
    assert.equal(faq.mainEntity[index].name, item.q, 'Q' + index);
    assert.equal(faq.mainEntity[index].acceptedAnswer.text, item.a, 'A' + index);
  });
  assert.ok(faq.mainEntity[1].acceptedAnswer.text.includes('그린테라피는 56점'));
});

test('외부 스크립트·추적기가 없고 스타일·스크립트 경로가 존재한다', () => {
  assert.ok(!/<script[^>]+src="https?:/.test(AEO_HTML));
  assert.ok(!/fonts\.googleapis|googletagmanager|google-analytics|cdn\./.test(AEO_HTML));
  assert.ok(fs.existsSync(path.join(ROOT, 'aeo', 'app.js')));
  assert.ok(fs.existsSync(path.join(ROOT, 'style.css')));
  assert.ok(fs.existsSync(path.join(ROOT, '..', 'assets', 'favicon.svg')));
  assert.ok(fs.existsSync(path.join(ROOT, '..', 'assets', 'apple-touch-icon.png')));
  assert.ok(fs.existsSync(path.join(ROOT, '..', 'assets', 'fonts', 'inter-400.woff2')));
  assert.ok(AEO_HTML.includes('href="../style.css?v=20261224a"'));
  assert.ok(AEO_HTML.includes('src="app.js?v=20270101a"'));
});

test('CDN/WAF 403과 User-Agent별 curl 점검 안내가 페이지와 맞춤 액션에 있다', () => {
  assert.ok(AEO_HTML.includes('id="aeo-cdn-waf-tip"'), 'CDN/WAF 팁');
  assert.ok(AEO_HTML.includes('id="aeo-curl-check"'), 'curl 점검 명령');
  assert.ok(AEO_HTML.includes('curl -A "OAI-SearchBot/1.0"'), 'OAI-SearchBot User-Agent');
  assert.ok(AEO_HTML.includes('curl -A "PerplexityBot/1.0"'), 'PerplexityBot User-Agent');
  assert.ok(AEO_HTML.includes('HTTP 403'), '403 안내');
  assert.ok(AEO_HTML.includes('robots.txt에서 허용했는데 AI 크롤러가 403으로 막히기도 하나요?'), 'FAQ 질문');
  assert.ok(AEO_APP.includes('CDN/WAF가 PerplexityBot에 403을 돌려주지 않는지'));
  assert.ok(AEO_APP.includes('CDN/WAF가 OAI-SearchBot에 403을 돌려주지 않는지'));
});

test('id 중복 없음, 모든 입력에 label for 연결, app.js 가 찾는 id 가 페이지에 있다', () => {
  const ids = attrAll(AEO_HTML, 'id');
  const dups = ids.filter((id, index) => ids.indexOf(id) !== index);
  assert.deepEqual([...new Set(dups)], []);
  const labelled = new Set(attrAll(AEO_HTML, 'for'));
  const fields = [...AEO_HTML.matchAll(/<(input|select)\b([^>]*)>/g)]
    .map((m) => attrAll('<x ' + m[2] + '>', 'id')[0])
    .filter(Boolean);
  assert.ok(fields.length >= 20);
  assert.deepEqual(fields.filter((id) => !labelled.has(id)), []);
  const wanted = [...AEO_APP.matchAll(/\$\('([a-z0-9-]+)'\)/g)].map((m) => m[1]);
  const missing = [...new Set(wanted)].filter((id) => !ids.includes(id));
  assert.deepEqual(missing, []);
});

test('CSS(기본·화이트라벨)가 /kr/aeo/ HTML 과 스크립트가 쓰는 클래스를 모두 정의한다', () => {
  const classes = new Set();
  for (const match of AEO_HTML.matchAll(/\sclass="([^"]+)"/g)) {
    match[1].split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
  }
  const jsClasses = ['aeo-bar-row', 'aeo-bar-head', 'aeo-bar-name', 'aeo-bar-val', 'aeo-bar-track', 'aeo-bar-fill', 'aeo-bar-note',
    'aeo-action', 'aeo-action-gain', 'aeo-action-title', 'aeo-action-how', 'verdict', 'is-warn', 'is-bad', 'is-good', 'print-report-doc'];
  jsClasses.forEach((c) => classes.add(c));
  const styles = CSS + '\n' + WL_CSS;
  const missing = [...classes].filter((c) => !new RegExp('\\.' + c + '(?![a-zA-Z0-9_-])').test(styles));
  assert.deepEqual(missing, []);
});

test('화이트라벨 PDF 미리보기 카드: 스니펫 자산·설정·파일이 /kr/aeo/whitelabel/ 에 있다', () => {
  assert.ok(AEO_HTML.includes('<link rel="stylesheet" href="whitelabel/preview-card.css?v=20261228a">'));
  assert.ok(AEO_HTML.includes('<script src="whitelabel/preview-card.js?v=20261228a" defer></script>'));
  assert.ok(AEO_HTML.includes('id="wlPdfPreview"'));
  assert.ok(AEO_HTML.includes('id="wlModal"'));
  assert.ok(/window\.WL_PDF_PREVIEW_CONFIG = \{[\s\S]*?defaultLang: 'ko'[\s\S]*?inquiryEmail: 'hennaktww@gmail\.com'/.test(AEO_HTML));
  const files = [
    'preview-card.css', 'preview-card.js', 'robots.txt',
    'samples/sample-agency-report-ko.pdf', 'samples/sample-agency-report-en.pdf',
    'thumbs/thumb-ko-cover.png', 'thumbs/thumb-ko-summary.png', 'thumbs/thumb-ko-action-plan.png',
    'thumbs/thumb-en-cover.png', 'thumbs/thumb-en-summary.png', 'thumbs/thumb-en-action-plan.png'
  ];
  for (const rel of files) {
    const file = path.join(ROOT, 'aeo', 'whitelabel', rel);
    assert.ok(fs.existsSync(file), 'missing ' + rel);
    assert.ok(fs.statSync(file).size > 0, 'empty ' + rel);
  }
  for (const lang of ['ko', 'en']) {
    assert.ok(AEO_HTML.includes('/masterkey-tools/kr/aeo/whitelabel/samples/sample-agency-report-' + lang + '.pdf'));
    for (const page of ['cover', 'summary', 'action-plan']) {
      assert.ok(AEO_HTML.includes('/masterkey-tools/kr/aeo/whitelabel/thumbs/thumb-' + lang + '-' + page + '.png'));
    }
  }
});

test('링크: K-AEO Data 무료 진단·요금제·샘플 PDF·Apify·래스피드·허브·6개 계산기', () => {
  const hrefs = attrAll(AEO_HTML, 'href');
  assert.ok(hrefs.includes('https://masterkeydigital.github.io/k-aeo-data/#diagnose'));
  assert.ok(hrefs.includes('https://masterkeydigital.github.io/k-aeo-data/#pricing'));
  assert.ok(hrefs.includes(K_AEO));
  assert.ok(hrefs.includes('https://masterkeydigital.github.io/k-aeo-data/assets/sample-report-roundlab.pdf'));
  assert.ok(hrefs.includes(APIFY));
  assert.ok(hrefs.includes('https://www.latpeed.com/stores/1vTgD'));
  assert.ok(hrefs.includes('https://www.latpeed.com/products/EEXmK'), 'paid SEO audit bundle kit card');
  assert.ok(hrefs.includes('https://kmong.com/gig/913775'), 'Kmong #913775 fixed-cost ledger footer link');
  assert.ok(hrefs.includes('../'));
  assert.ok(hrefs.includes('../../'));
  for (const dir of ['tax', 'seller', 'landlord', 'beauty', 'cafe', 'fixed-cost']) {
    assert.ok(hrefs.includes('../' + dir + '/'), dir);
  }
});

test('결과 화면의 동적 CTA 블록과 리포트 버튼이 페이지에 있다', () => {
  for (const id of ['aeo-dynamic-cta', 'aeo-dynamic-title', 'aeo-dynamic-note', 'aeo-dynamic-link', 'aeo-cta-pricing', 'aeo-cta-apify', 'aeo-cta-dynamic', 'aeo-csv', 'aeo-print', 'aeo-headline', 'aeo-grade', 'aeo-meter', 'aeo-cats', 'aeo-actions', 'aeo-questions', 'aeo-live']) {
    assert.ok(AEO_HTML.includes('id="' + id + '"'), id);
  }
  assert.ok(/<div class="dynamic-cta" id="aeo-dynamic-cta">[\s\S]*?k-aeo-data\/#diagnose[\s\S]*?apify\.com\/masterkeydigital\/naver-ai-visibility/.test(AEO_HTML));
  assert.ok(AEO_HTML.includes('내 브랜드가 실제 네이버 AI 검색에서 몇 번 인용되는지 실측하려면?'));
  assert.ok(/<div class="cta-actions">[\s\S]*?k-aeo-data\/#diagnose/.test(AEO_HTML));
  assert.ok(!/id="tabs"/.test(AEO_HTML));
  assert.ok(!/role="tabpanel"/.test(AEO_HTML));
});

test('허브·계산기 6종 페이지·사이트맵이 /kr/aeo/ 로 연결된다', () => {
  assert.ok(HUB_HTML.includes('href="aeo/"'), '허브 → aeo');
  assert.ok(HUB_HTML.includes('class="aeo-banner"'), '허브 배너');
  assert.ok(HUB_HTML.includes('AI 검색 노출 준비도 무료 진단'), '허브 배너 문구');
  assert.ok(HUB_HTML.includes('href="style.css?v=20261224a"'));
  assert.ok(HUB_HTML.includes('src="app.js?v=20261221d"'));
  for (const dir of ['tax', 'seller', 'landlord', 'beauty', 'cafe', 'fixed-cost']) {
    const page = fs.readFileSync(path.join(ROOT, dir, 'index.html'), 'utf8');
    assert.ok(page.includes('href="../aeo/"'), dir + ' → aeo');
    assert.ok(page.includes('브랜드 AI 검색(AEO) 노출 준비도 무료 진단기'), dir + ' footer aeo');
  }
  const block = SITEMAP.match(/<url>\s*<loc>https:\/\/masterkeydigital\.github\.io\/masterkey-tools\/kr\/aeo\/<\/loc>[\s\S]*?<\/url>/);
  assert.ok(block, 'sitemap /kr/aeo/');
  assert.ok(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(block[0]));
  assert.ok(SITEMAP.includes('<loc>https://masterkeydigital.github.io/masterkey-tools/kr/</loc>'));
});

module.exports = true;
