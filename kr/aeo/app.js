/* ============================================================
   MasterKey 브랜드 AI 검색(AEO·GEO) 노출 준비도 무료 진단기 (/kr/aeo/)
   - 순수 채점 함수는 KRCalcAeo 로 노출해 테스트에서 그대로 쓴다
   - 모든 계산은 브라우저 안에서만 하고 서버로 보내는 값은 없다
   ============================================================ */
(function (root) {
  'use strict';

  /* ---------- 숫자·문자 도우미 ---------- */

  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function csvCell(value) {
    var s = value === null || value === undefined ? '' : String(value);
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function buildCsv(rows) {
    var lines = [];
    for (var i = 0; i < rows.length; i++) {
      var cells = [];
      for (var j = 0; j < rows[i].length; j++) cells.push(csvCell(rows[i][j]));
      lines.push(cells.join(','));
    }
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }

  /* ---------- 입력 해석 ---------- */

  function cleanText(value, max) {
    var s = String(value === null || value === undefined ? '' : value).replace(/\s+/g, ' ').trim();
    if (max && s.length > max) s = s.slice(0, max);
    return s;
  }

  function normalizeUrl(value) {
    var raw = cleanText(value, 200);
    if (!raw) return { valid: false, host: '', url: '' };
    var candidate = /^https?:\/\//i.test(raw) ? raw : 'https://' + raw;
    var match = candidate.match(/^https?:\/\/([^\/\s?#]+)/i);
    if (!match) return { valid: false, host: '', url: '' };
    var host = match[1].toLowerCase().replace(/^www\./, '').replace(/:\d+$/, '');
    if (host.length < 4 || host.indexOf('.') === -1 || /[^a-z0-9.-]/.test(host)) {
      return { valid: false, host: '', url: '' };
    }
    if (host.charAt(0) === '.' || host.charAt(host.length - 1) === '.' || host.indexOf('..') !== -1) {
      return { valid: false, host: '', url: '' };
    }
    return { valid: true, host: host, url: 'https://' + host + '/' };
  }

  var AEO_INDUSTRIES = [
    { key: 'beauty', label: '뷰티·화장품' },
    { key: 'food', label: '식품·건강기능식품' },
    { key: 'fashion', label: '패션·잡화' },
    { key: 'living', label: '생활용품·가전' },
    { key: 'clinic', label: '병원·의원·시술' },
    { key: 'edu', label: '학원·교육·자격증' },
    { key: 'b2b', label: 'B2B·SaaS·전문서비스' },
    { key: 'other', label: '기타 업종' }
  ];

  function industryLabel(key) {
    for (var i = 0; i < AEO_INDUSTRIES.length; i++) {
      if (AEO_INDUSTRIES[i].key === key) return AEO_INDUSTRIES[i].label;
    }
    return AEO_INDUSTRIES[AEO_INDUSTRIES.length - 1].label;
  }

  /* ---------- 배점 모델 (합계 100점) ---------- */

  var AEO_CATEGORIES = [
    { key: 'crawler', name: 'AI 크롤러 허용', max: 20 },
    { key: 'structure', name: '구조화 데이터·llms.txt', max: 26 },
    { key: 'content', name: '콘텐츠 인용 신호', max: 24 },
    { key: 'naver', name: '네이버 생태계 인용', max: 20 },
    { key: 'base', name: '브랜드 기반', max: 10 }
  ];

  var AEO_SIGNALS = [
    { id: 'aeo-crawl-gptbot', setting: 'crawlerGptbot', key: 'crawler.gptbot', category: 'crawler', points: 6, title: 'GPTBot 허용' },
    { id: 'aeo-crawl-yeti', setting: 'crawlerYeti', key: 'crawler.yeti', category: 'crawler', points: 8, title: '네이버 Yeti 허용' },
    { id: 'aeo-crawl-perplexity', setting: 'crawlerPerplexity', key: 'crawler.perplexity', category: 'crawler', points: 6, title: 'PerplexityBot 허용' },
    { id: 'aeo-schema-org', setting: 'schemaOrg', key: 'schema.org', category: 'structure', points: 6, title: 'Organization JSON-LD' },
    { id: 'aeo-schema-product', setting: 'schemaProduct', key: 'schema.product', category: 'structure', points: 7, title: 'Product/Offer JSON-LD' },
    { id: 'aeo-schema-faq', setting: 'schemaFaq', key: 'schema.faq', category: 'structure', points: 8, title: 'FAQPage JSON-LD' },
    { id: 'aeo-llms', setting: 'llmsTxt', key: 'structure.llms', category: 'structure', points: 5, title: 'llms.txt 공개' },
    { id: 'aeo-content-compare', setting: 'contentCompare', key: 'content.compare', category: 'content', points: 9, title: '비교표·대안 콘텐츠' },
    { id: 'aeo-content-numbers', setting: 'contentNumbers', key: 'content.numbers', category: 'content', points: 8, title: '숫자·근거 데이터' },
    { id: 'aeo-content-fresh', setting: 'contentFresh', key: 'content.fresh', category: 'content', points: 7, title: '최신 정보 갱신' },
    { id: 'aeo-ch-site', setting: 'channelSite', key: 'base.site', category: 'base', points: 4, title: '공식 웹사이트·도메인' },
    { id: 'aeo-ch-blog', setting: 'channelBlog', key: 'naver.blog', category: 'naver', points: 7, title: '네이버 블로그' },
    { id: 'aeo-ch-smartstore', setting: 'channelSmartstore', key: 'naver.smartstore', category: 'naver', points: 4, title: '스마트스토어·네이버쇼핑' },
    { id: 'aeo-ch-press', setting: 'channelPress', key: 'naver.press', category: 'naver', points: 5, title: '보도자료·뉴스 기사' },
    { id: 'aeo-ch-kin', setting: 'channelKin', key: 'naver.kin', category: 'naver', points: 4, title: '네이버 지식인·카페' }
  ];

  function keywordPoints(count) {
    if (count >= 3) return 4;
    if (count === 2) return 3;
    if (count === 1) return 2;
    return 0;
  }

  function gradeOf(score) {
    if (score >= 85) {
      return { key: 'leader', label: 'AI 검색 선도형', cls: 'is-good', note: '핵심 신호가 대부분 갖춰졌습니다. 이제 실측으로 인용률을 확인할 단계입니다.' };
    }
    if (score >= 70) {
      return { key: 'good', label: '양호 · 보강 단계', cls: 'is-good', note: '기본기는 갖췄습니다. 빠진 구조화·인용 신호 1~2개를 채우면 상위권입니다.' };
    }
    if (score >= 50) {
      return { key: 'needs', label: '개선 필요', cls: 'is-warn', note: '기반은 있으나 AI가 인용할 구조·근거·외부 언급이 부족합니다.' };
    }
    return { key: 'weak', label: '취약 · 기반부터', cls: 'is-bad', note: 'AI 크롤러 허용과 구조화 데이터부터 순서대로 쌓아야 합니다.' };
  }

  /* ---------- 빠진 항목별 맞춤 액션 문구 ---------- */

  function gapCopy(key, ctx) {
    var brand = ctx.brand;
    var kw1 = ctx.kw1;
    var domain = ctx.domain;
    var map = {
      'crawler.gptbot': {
        how: 'robots.txt에서 User-agent: GPTBot 차단 규칙을 지우고 Allow: /로 허용하세요. GPTBot은 OpenAI 학습용 크롤러이고, ChatGPT 답변의 출처 인용은 검색·인용용 OAI-SearchBot이 담당하므로 OAI-SearchBot도 함께 허용해 두세요. robots.txt를 허용했어도 CDN/WAF가 OAI-SearchBot에 403을 돌려주지 않는지, OAI-SearchBot User-Agent로 지정한 curl 응답 코드도 확인하세요.'
      },
      'crawler.yeti': {
        how: 'robots.txt에 User-agent: Yeti / Allow: /가 들어가도록 막힌 규칙을 정리하세요. 네이버 AI 브리핑·AI 탭·쇼핑 AI가 ' + brand + ' 콘텐츠를 수집하는 첫 관문입니다. CDN/WAF가 Yeti에 403을 주지 않는지도 User-Agent로 지정한 curl 응답 코드로 확인하세요.'
      },
      'crawler.perplexity': {
        how: 'robots.txt에서 검색·인용용 User-agent: PerplexityBot을 허용으로 바꾸세요. Perplexity는 인용 출처 링크를 함께 보여 줘서 ‘' + kw1 + '’ 질문에서 출처로 노출되기 좋습니다. robots.txt를 열었어도 CDN/WAF가 PerplexityBot에 403을 돌려주지 않는지, User-Agent를 지정한 curl 응답 코드로 함께 확인하세요.'
      },
      'schema.org': {
        how: brand + ' 공식 사이트 첫 페이지에 Organization JSON-LD를 추가하세요. name·url·logo와 sameAs에 블로그·스마트스토어·SNS URL을 넣으면 같은 브랜드로 묶여 인식됩니다.'
      },
      'schema.product': {
        how: '대표 제품 ‘' + kw1 + '’ 페이지에 Product/Offer JSON-LD(제품명·가격·priceCurrency: KRW·재고·후기 수)를 넣으세요. 쇼핑 AI와 ChatGPT가 가격을 인용할 때 쓰는 표준 형식입니다.'
      },
      'schema.faq': {
        how: '‘' + kw1 + '’ 관련 질문 5~10개를 Q&A로 만들고 FAQPage JSON-LD를 붙이세요. 예: "' + brand + ' ' + kw1 + ' 가격은?", "' + kw1 + ' 하루에 몇 번?" 질문 하나가 AI 답변 후보 하나가 됩니다.'
      },
      'structure.llms': {
        how: (ctx.host ? ctx.host + '/llms.txt' : '내 도메인 주소/llms.txt') + ' 파일에 브랜드 한 줄 소개, 대표 제품 URL, ‘' + kw1 + '’ 관련 페이지를 마크다운 목록으로 정리해 올리세요. 아직 올린 경쟁자가 적어 지금 올리면 먼저 잡힙니다.'
      },
      'content.compare': {
        how: '‘' + kw1 + ' vs 경쟁 제품’ 비교표를 페이지에 넣으세요. 가격·용량·주요 성분·후기 수·추천 대상 5행이면 충분하고, 표 안에 ' + brand + ' 열을 첫 번째로 두세요.'
      },
      'content.numbers': {
        how: '‘' + kw1 + '’의 가격·용량·성분 함량·인증·누적 후기 수처럼 숫자로 적히는 근거를 본문 첫 화면에 넣으세요. "최고·1위"보다 "용량 50ml, 1ml당 480원, 후기 1,200건"이 인용됩니다.'
      },
      'content.fresh': {
        how: '제품 페이지와 블로그 글 상단에 "2026년 12월 기준 가격·구성"처럼 기준일을 표시하고 분기마다 다시 갱신하세요.'
      },
      'base.site': {
        how: brand + '의 공식 도메인을 정하고 홈페이지에 브랜드 소개·대표 제품·연락처를 한 페이지라도 정리하세요. 도메인 주소를 진단 입력값에 넣으면 액션에 바로 반영됩니다.'
      },
      'naver.blog': {
        how: '네이버 블로그에 ‘' + kw1 + '’ 검색 질문에 답하는 글을 월 2~4회 올리세요. 제목과 첫 문단에 "' + brand + '"와 "' + kw1 + '"를 함께 쓰고 공식 사이트 링크를 답니다.'
      },
      'naver.smartstore': {
        how: '네이버 스마트스토어에 ‘' + kw1 + '’ 대표 상품을 등록하고 상품명 앞쪽에 "' + kw1 + '"를 넣으세요. 네이버 쇼핑 AI가 상품을 고를 때 쓰는 기본 조건입니다.'
      },
      'naver.press': {
        how: brand + '의 신제품·수상·성분 변경 소식을 보도자료로 배포해 기사 1~2건을 확보하세요. 네이버 뉴스와 AI 브리핑은 언론 출처를 함께 인용합니다.'
      },
      'naver.kin': {
        how: '네이버 지식인의 ‘' + kw1 + '’ 질문에 브랜드 공식 계정으로 직접 답변하고, 관련 카페 게시판에 사용법·후기 글을 남기세요. 링크는 공식 사이트로 연결합니다.'
      },
      'base.brand': {
        how: '브랜드명을 입력하세요. 결과 문구·우선 개선 액션·리포트 제목에 브랜드명이 그대로 들어갑니다.'
      },
      'base.keywords': {
        how: '실제 고객이 검색하는 제품·서비스 키워드를 3개까지 채워 넣으세요. 키워드마다 실측 질문 예시와 맞춤 액션 문구를 만들어 드립니다.'
      }
    };
    return map[key] ? map[key].how : '';
  }

  function buildQuestions(brand, keywords) {
    var qs = [];
    var b = brand || '브랜드';
    var k1 = keywords[0];
    var k2 = keywords[1];
    var k3 = keywords[2];
    if (k1) {
      qs.push(k1 + ' 추천 브랜드');
      qs.push(k1 + ' 가격 비교');
      qs.push(b + ' ' + k1 + ' 후기');
    }
    if (k2) qs.push(k2 + ' 추천');
    if (k1 && k2) qs.push(k1 + ' vs ' + k2 + ' 차이');
    if (k3 && qs.length < 5) qs.push(k3 + ' 추천');
    if (!qs.length) qs.push('브랜드명과 키워드를 입력하면 실측 질문 예시를 만들어 드립니다.');
    return qs.slice(0, 5);
  }

  /* ---------- 채점 ---------- */

  function aeoScore(options) {
    var o = options || {};
    var brand = cleanText(o.brand, 40);
    var brandLabel = brand || '내 브랜드';
    var industry = cleanText(o.industry, 20) || 'other';
    var indLabel = industryLabel(industry);
    var urlInfo = normalizeUrl(o.url);
    var keywords = [];
    var rawKeywords = [o.kw1, o.kw2, o.kw3];
    for (var k = 0; k < rawKeywords.length; k++) {
      var kw = cleanText(rawKeywords[k], 30);
      if (kw) keywords.push(kw);
    }
    var kwPoints = keywordPoints(keywords.length);
    var ctx = {
      brand: brandLabel,
      host: urlInfo.host,
      domain: urlInfo.host || '내 도메인',
      kw1: keywords[0] || '대표 제품'
    };

    var signals = [];
    var catMap = {};
    var i;
    for (i = 0; i < AEO_CATEGORIES.length; i++) {
      catMap[AEO_CATEGORIES[i].key] = { key: AEO_CATEGORIES[i].key, name: AEO_CATEGORIES[i].name, max: AEO_CATEGORIES[i].max, score: 0, items: [] };
    }

    var gaps = [];
    for (i = 0; i < AEO_SIGNALS.length; i++) {
      var sig = AEO_SIGNALS[i];
      var earned = !!o[sig.setting];
      if (sig.key === 'base.site') earned = !!(o.channelSite || urlInfo.valid);
      var item = { id: sig.id, key: sig.key, category: sig.category, title: sig.title, points: sig.points, earned: earned, order: i };
      signals.push(item);
      catMap[sig.category].items.push(item);
      if (earned) catMap[sig.category].score += sig.points;
      else {
        gaps.push({
          id: sig.id,
          key: sig.key,
          category: sig.category,
          categoryName: catMap[sig.category].name,
          title: sig.title,
          points: sig.points,
          how: gapCopy(sig.key, ctx),
          order: i
        });
      }
    }

    /* 브랜드 기반의 나머지 두 신호: 브랜드명·키워드 개수 */
    var brandEarned = brand.length > 0;
    var brandItem = { id: 'aeo-brand', key: 'base.brand', category: 'base', title: '브랜드명', points: 2, earned: brandEarned, order: 100 };
    catMap.base.items.push(brandItem);
    if (brandEarned) catMap.base.score += 2;
    else {
      gaps.push({ id: 'aeo-brand', key: 'base.brand', category: 'base', categoryName: catMap.base.name, title: '브랜드명 입력', points: 2, how: gapCopy('base.brand', ctx), order: 100 });
    }

    var kwItem = { id: 'aeo-kw3', key: 'base.keywords', category: 'base', title: '주요 키워드 3개', points: 4, earnedPoints: kwPoints, earned: kwPoints === 4, order: 101 };
    catMap.base.items.push(kwItem);
    catMap.base.score += kwPoints;
    if (kwPoints < 4) {
      gaps.push({
        id: 'aeo-kw3',
        key: 'base.keywords',
        category: 'base',
        categoryName: catMap.base.name,
        title: '주요 키워드 3개 채우기',
        points: 4 - kwPoints,
        how: gapCopy('base.keywords', ctx),
        order: 101
      });
    }

    var score = 0;
    var categories = [];
    for (i = 0; i < AEO_CATEGORIES.length; i++) {
      var cat = catMap[AEO_CATEGORIES[i].key];
      score += cat.score;
      var earnedNames = [];
      var missingNames = [];
      for (var j = 0; j < cat.items.length; j++) {
        if (cat.items[j].earned) earnedNames.push(cat.items[j].title);
        else missingNames.push(cat.items[j].title);
      }
      var note = earnedNames.length ? '갖춘 신호: ' + earnedNames.join(' · ') : '갖춘 신호 없음';
      note += missingNames.length ? ' / 빠진 신호: ' + missingNames.join(' · ') : ' / 모든 신호 충족';
      categories.push({ key: cat.key, name: cat.name, score: cat.score, max: cat.max, items: cat.items, note: note });
    }
    score = Math.max(0, Math.min(100, Math.round(score)));

    gaps.sort(function (a, b) {
      if (b.points !== a.points) return b.points - a.points;
      return a.order - b.order;
    });

    var strengths = [];
    for (i = 0; i < signals.length; i++) {
      if (signals[i].earned) strengths.push({ title: signals[i].title, points: signals[i].points });
    }
    if (brandEarned) strengths.push({ title: '브랜드명', points: 2 });
    if (kwPoints > 0) strengths.push({ title: '주요 키워드 ' + keywords.length + '개', points: kwPoints });

    return {
      brand: brand,
      brandLabel: brandLabel,
      industry: industry,
      industryLabel: indLabel,
      url: urlInfo.valid ? urlInfo.url : cleanText(o.url, 200),
      host: urlInfo.host,
      urlValid: urlInfo.valid,
      keywords: keywords,
      keywordCount: keywords.length,
      score: score,
      grade: gradeOf(score),
      categories: categories,
      signals: signals,
      gaps: gaps,
      strengths: strengths,
      questions: buildQuestions(brand, keywords)
    };
  }

  /* ---------- 동적 CTA ---------- */

  var K_AEO_URL = 'https://masterkeydigital.github.io/k-aeo-data/';
  var K_AEO_DIAGNOSE = K_AEO_URL + '#diagnose';
  var K_AEO_PRICING = K_AEO_URL + '#pricing';
  var APIFY_URL = 'https://apify.com/masterkeydigital/naver-ai-visibility';

  function aeoCta(result) {
    var phrase = '내 브랜드가 실제 네이버 AI 검색에서 몇 번 인용되는지 실측하려면?';
    var score = result.score;
    var title = '준비도 ' + score + '점(' + result.grade.label + ') — ' + phrase;
    var kw1 = result.keywords[0] || '대표 제품';
    var top = [];
    for (var i = 0; i < result.gaps.length && i < 2; i++) {
      top.push(result.gaps[i].title + '(+' + result.gaps[i].points + '점)');
    }
    var lead = '‘' + kw1 + '’ 같은 질문 5개를 네이버 AI 브리핑·AI 탭·쇼핑 AI·구글 AI 개요에 던져 ' +
      result.brandLabel + '의 언급 횟수·추천 순위·인용 출처를 실측해 무료 진단 1장(PDF)으로 보내드립니다.';
    var tail = top.length
      ? ' 준비도 ' + score + '점에서 가장 먼저 보강할 항목은 ' + top.join(', ') + '입니다.'
      : ' 준비도 ' + score + '점 — 남은 신호가 없으니 이제 실측으로 인용률만 확인하면 됩니다.';
    var line = result.brandLabel + ' 준비도 ' + score + '점 — ' +
      (top.length ? top.join(', ') + '를 보강하기 전에 ' : '') +
      '‘' + kw1 + '’ 질문 5개로 실제 인용 횟수부터 확인하세요.';
    return {
      kicker: '내 브랜드 · 다음 단계',
      title: title,
      note: lead + tail,
      line: line,
      ctaLabel: '무료 5문항 진단 신청 · K-AEO Data',
      product: 'K-AEO Data 무료 5문항 진단',
      url: K_AEO_DIAGNOSE,
      pricingUrl: K_AEO_PRICING,
      apifyUrl: APIFY_URL
    };
  }

  /* ---------- 개인화 리포트 (CSV·인쇄) ---------- */

  function reportTableHtml(rows) {
    var html = '<table><thead><tr><th>항목</th><th>값</th><th>비고</th></tr></thead><tbody>';
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      html += '<tr><td>' + escapeHtml(row[0]) + '</td><td>' + escapeHtml(row[1]) + '</td><td>' + escapeHtml(row[2] || '') + '</td></tr>';
    }
    return html + '</tbody></table>';
  }

  function aeoReport(result) {
    var inputs = [
      ['브랜드명', result.brand || '(미입력)', ''],
      ['업종', result.industryLabel, ''],
      ['도메인/URL', result.url || '(미입력)', result.urlValid ? '' : '형식 확인 필요'],
      ['주요 키워드', result.keywords.join(', ') || '(미입력)', result.keywordCount + '개 · ' + keywordPoints(result.keywordCount) + '점']
    ];
    var i;
    for (i = 0; i < result.signals.length; i++) {
      var sig = result.signals[i];
      inputs.push(['신호 · ' + sig.title, sig.earned ? '있음' : '없음', '배점 ' + sig.points + '점']);
    }
    var results = [
      ['총점', result.score, '100점 만점'],
      ['등급', result.grade.label, result.grade.note]
    ];
    for (i = 0; i < result.categories.length; i++) {
      var cat = result.categories[i];
      results.push([cat.name, cat.score + '/' + cat.max + '점', cat.note]);
    }
    var actions = [];
    for (i = 0; i < result.gaps.length; i++) {
      actions.push({ title: result.gaps[i].title + ' (+' + result.gaps[i].points + '점)', how: result.gaps[i].how });
    }
    var cta = aeoCta(result);
    var nextStep = { product: cta.product, text: cta.title + ' ' + cta.note, url: cta.url };
    var title = '브랜드 AI 검색(AEO·GEO) 노출 준비도 진단 리포트';
    var subtitle = result.brandLabel + ' · ' + result.industryLabel + ' · ' + result.score + '점/100 (' + result.grade.label + ')' +
      (result.host ? ' · ' + result.host : '');

    var rows = [[title + ' — MasterKey 무료 진단기'], ['구분', '항목', '값', '비고']];
    for (i = 0; i < inputs.length; i++) rows.push(['입력', inputs[i][0], inputs[i][1], inputs[i][2] || '']);
    for (i = 0; i < results.length; i++) rows.push(['결과', results[i][0], results[i][1], results[i][2] || '']);
    for (i = 0; i < actions.length; i++) rows.push(['우선 액션 ' + (i + 1), actions[i].title, '', actions[i].how]);
    for (i = 0; i < result.questions.length; i++) rows.push(['실측 질문 ' + (i + 1), result.questions[i], '', '']);
    rows.push(['다음 단계', nextStep.product, '', nextStep.url]);

    return {
      filename: 'masterkey-aeo-readiness-report.csv',
      csv: buildCsv(rows),
      title: title,
      subtitle: subtitle,
      inputs: inputs,
      results: results,
      actions: actions,
      questions: result.questions,
      nextStep: nextStep,
      source: 'masterkeydigital.github.io/masterkey-tools/kr/aeo/'
    };
  }

  function reportHtml(report) {
    var html = '<article class="print-report-doc">';
    html += '<p class="print-report-brand">MasterKey · 무료 진단기 · 브라우저 안에서만 계산, 서버 전송 없음</p>';
    html += '<h1>' + escapeHtml(report.title) + '</h1>';
    html += '<p class="print-report-sub">' + escapeHtml(report.subtitle) + '</p>';
    html += '<h2>입력한 내용</h2>' + reportTableHtml(report.inputs);
    html += '<h2>진단 결과</h2>' + reportTableHtml(report.results);
    if (report.actions && report.actions.length) {
      html += '<h2>우선 개선 액션</h2><ol class="print-report-list">';
      for (var i = 0; i < report.actions.length; i++) {
        html += '<li><strong>' + escapeHtml(report.actions[i].title) + '</strong> — ' + escapeHtml(report.actions[i].how) + '</li>';
      }
      html += '</ol>';
    }
    if (report.questions && report.questions.length) {
      html += '<h2>실측해 볼 질문 예시</h2><ul class="print-report-list">';
      for (var q = 0; q < report.questions.length; q++) html += '<li>' + escapeHtml(report.questions[q]) + '</li>';
      html += '</ul>';
    }
    if (report.nextStep) {
      html += '<div class="print-report-next"><h2>다음 단계</h2><p>' + escapeHtml(report.nextStep.text) +
        '</p><p class="print-report-url">' + escapeHtml(report.nextStep.url) + '</p></div>';
    }
    html += '<p class="print-report-foot">참고용 셀프 점검이며 검색 순위·인용을 보장하지 않습니다. 출처: ' +
      escapeHtml(report.source) + '</p>';
    html += '</article>';
    return html;
  }

  /* ---------- 노출 ---------- */

  var KRCalcAeo = {
    escapeHtml: escapeHtml,
    csvCell: csvCell,
    buildCsv: buildCsv,
    normalizeUrl: normalizeUrl,
    AEO_INDUSTRIES: AEO_INDUSTRIES,
    industryLabel: industryLabel,
    AEO_CATEGORIES: AEO_CATEGORIES,
    AEO_SIGNALS: AEO_SIGNALS,
    keywordPoints: keywordPoints,
    gradeOf: gradeOf,
    buildQuestions: buildQuestions,
    aeoScore: aeoScore,
    aeoCta: aeoCta,
    aeoReport: aeoReport,
    reportHtml: reportHtml,
    K_AEO_URL: K_AEO_URL,
    APIFY_URL: APIFY_URL
  };

  root.KRCalcAeo = KRCalcAeo;
  if (typeof module !== 'undefined' && module.exports) module.exports = KRCalcAeo;

  if (typeof document === 'undefined') return;

  /* ============================================================
     DOM 연결
     ============================================================ */

  function $(id) {
    return document.getElementById(id);
  }

  function val(id, fallback) {
    var el = $(id);
    return el ? el.value : fallback;
  }

  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = text;
  }

  function setHidden(id, hidden) {
    var el = $(id);
    if (!el) return;
    el.hidden = !!hidden;
    if (hidden) el.setAttribute('hidden', '');
    else el.removeAttribute('hidden');
  }

  var DEFAULT_VALUES = {
    'aeo-brand': '그린테라피',
    'aeo-url': 'https://greentherapy.co.kr',
    'aeo-industry': 'beauty',
    'aeo-kw1': '비건 선크림',
    'aeo-kw2': '수분 크림',
    'aeo-kw3': '진정 토너'
  };

  var DEFAULT_CHECKS = {
    'aeo-crawl-gptbot': true,
    'aeo-crawl-yeti': true,
    'aeo-crawl-perplexity': false,
    'aeo-schema-org': true,
    'aeo-schema-product': false,
    'aeo-schema-faq': false,
    'aeo-llms': false,
    'aeo-content-compare': false,
    'aeo-content-numbers': true,
    'aeo-content-fresh': true,
    'aeo-ch-site': true,
    'aeo-ch-blog': true,
    'aeo-ch-smartstore': true,
    'aeo-ch-press': false,
    'aeo-ch-kin': false
  };

  function readAeoInputs() {
    var input = {
      brand: val('aeo-brand', ''),
      url: val('aeo-url', ''),
      industry: val('aeo-industry', 'other'),
      kw1: val('aeo-kw1', ''),
      kw2: val('aeo-kw2', ''),
      kw3: val('aeo-kw3', '')
    };
    for (var i = 0; i < AEO_SIGNALS.length; i++) {
      var sig = AEO_SIGNALS[i];
      var el = $(sig.id);
      input[sig.setting] = !!(el && el.checked);
    }
    return input;
  }

  function renderCatsHtml(result) {
    var html = '';
    for (var i = 0; i < result.categories.length; i++) {
      var cat = result.categories[i];
      var width = cat.max > 0 ? Math.round((cat.score / cat.max) * 100) : 0;
      html += '<li class="aeo-bar-row">' +
        '<div class="aeo-bar-head"><span class="aeo-bar-name">' + escapeHtml(cat.name) + '</span>' +
        '<span class="aeo-bar-val">' + cat.score + '/' + cat.max + '점</span></div>' +
        '<div class="aeo-bar-track"><span class="aeo-bar-fill" style="width:' + width + '%"></span></div>' +
        '<p class="aeo-bar-note">' + escapeHtml(cat.note) + '</p>' +
        '</li>';
    }
    return html;
  }

  function renderActionsHtml(result) {
    var html = '';
    for (var i = 0; i < result.gaps.length; i++) {
      var gap = result.gaps[i];
      html += '<li class="aeo-action">' +
        '<span class="aeo-action-gain">+' + gap.points + '점</span>' +
        '<strong class="aeo-action-title">' + escapeHtml(gap.title) + '</strong>' +
        '<p class="aeo-action-how">' + escapeHtml(gap.how) + '</p>' +
        '</li>';
    }
    if (!html) html = '<li class="aeo-action"><strong class="aeo-action-title">빠진 신호가 없습니다</strong><p class="aeo-action-how">100점입니다. 이제 실제 AI 검색에서 인용 횟수를 실측해 확인하세요.</p></li>';
    return html;
  }

  function renderStrengthsHtml(result) {
    var html = '';
    for (var i = 0; i < result.strengths.length; i++) {
      html += '<li><strong>' + escapeHtml(result.strengths[i].title) + '</strong> (+' + result.strengths[i].points + '점)</li>';
    }
    return html;
  }

  function renderQuestionsHtml(result) {
    var html = '';
    for (var i = 0; i < result.questions.length; i++) html += '<li>' + escapeHtml(result.questions[i]) + '</li>';
    return html;
  }

  function renderAeo() {
    if (!$('panel-aeo')) return null;
    var result = aeoScore(readAeoInputs());

    setText('aeo-headline', result.score + '점');
    setText(
      'aeo-headline-sub',
      (result.brand ? result.brand + ' · ' : '') + result.industryLabel + ' · 100점 만점에 ' + result.score + '점' +
        (result.brand ? '' : ' — 브랜드명을 입력하면 맞춤 액션이 채워집니다')
    );

    var gradeEl = $('aeo-grade');
    if (gradeEl) {
      gradeEl.textContent = result.grade.label;
      gradeEl.className = 'verdict ' + result.grade.cls;
    }
    setText('aeo-grade-note', result.grade.note);

    var meter = $('aeo-meter');
    if (meter) meter.setAttribute('aria-valuenow', String(result.score));
    var fill = $('aeo-meter-fill');
    if (fill) fill.style.width = result.score + '%';

    var cats = $('aeo-cats');
    if (cats) cats.innerHTML = renderCatsHtml(result);
    var actions = $('aeo-actions');
    if (actions) actions.innerHTML = renderActionsHtml(result);

    var strengths = $('aeo-strengths');
    if (strengths) {
      strengths.innerHTML = renderStrengthsHtml(result);
      setHidden('aeo-strengths', result.strengths.length === 0);
    }
    var questions = $('aeo-questions');
    if (questions) questions.innerHTML = renderQuestionsHtml(result);

    var cta = aeoCta(result);
    setText('aeo-dynamic-kicker', cta.kicker);
    setText('aeo-dynamic-title', cta.title);
    setText('aeo-dynamic-note', cta.note);
    var link = $('aeo-dynamic-link');
    if (link) {
      link.textContent = cta.ctaLabel;
      link.setAttribute('href', cta.url);
    }
    setText('aeo-cta-dynamic', cta.line);

    var topText = result.gaps.length
      ? ' 우선 개선 액션은 ' + result.gaps[0].title + '(+' + result.gaps[0].points + '점)'
      : '';
    setText(
      'aeo-live',
      'AI 검색 노출 준비도 ' + result.score + '점, ' + result.grade.label + '입니다.' + topText
    );

    return result;
  }

  /* ---------- 리포트 내보내기 ---------- */

  function downloadText(filename, text, mime) {
    try {
      if (typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return false;
      var blob = new Blob([text], { type: mime || 'text/csv;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.style.display = 'none';
      if (!document.body || typeof document.body.appendChild !== 'function') return false;
      document.body.appendChild(link);
      if (typeof link.click === 'function') link.click();
      if (link.parentNode && typeof link.parentNode.removeChild === 'function') link.parentNode.removeChild(link);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return true;
    } catch (error) {
      return false;
    }
  }

  function openPrintReport(html) {
    var box = document.getElementById('print-report');
    if (!box) {
      box = document.createElement('div');
      box.id = 'print-report';
      box.className = 'print-report';
      box.setAttribute('aria-hidden', 'true');
      if (document.body && typeof document.body.appendChild === 'function') document.body.appendChild(box);
    }
    box.innerHTML = html;
    var body = document.body;
    if (body) {
      if (body.classList) body.classList.add('is-printing-report');
      else body.className = (body.className ? body.className + ' ' : '') + 'is-printing-report';
    }
    var win = root.window || {};
    if (typeof win.print === 'function') win.print();
  }

  function init() {
    if (!$('panel-aeo')) return;

    var fields = ['aeo-brand', 'aeo-url', 'aeo-industry', 'aeo-kw1', 'aeo-kw2', 'aeo-kw3'];
    for (var i = 0; i < AEO_SIGNALS.length; i++) fields.push(AEO_SIGNALS[i].id);

    for (var f = 0; f < fields.length; f++) {
      (function (el) {
        if (!el) return;
        el.addEventListener('input', renderAeo);
        el.addEventListener('change', renderAeo);
      })($(fields[f]));
    }

    var reset = $('aeo-reset');
    if (reset) {
      reset.addEventListener('click', function () {
        for (var key in DEFAULT_VALUES) {
          if (!Object.prototype.hasOwnProperty.call(DEFAULT_VALUES, key)) continue;
          var el = $(key);
          if (el) el.value = DEFAULT_VALUES[key];
        }
        for (var checkId in DEFAULT_CHECKS) {
          if (!Object.prototype.hasOwnProperty.call(DEFAULT_CHECKS, checkId)) continue;
          var box = $(checkId);
          if (box) box.checked = !!DEFAULT_CHECKS[checkId];
        }
        renderAeo();
      });
    }

    var csvBtn = $('aeo-csv');
    if (csvBtn) {
      csvBtn.addEventListener('click', function () {
        var report = aeoReport(renderAeo());
        downloadText(report.filename, report.csv, 'text/csv;charset=utf-8');
      });
    }
    var printBtn = $('aeo-print');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        var report = aeoReport(renderAeo());
        openPrintReport(reportHtml(report));
      });
    }

    var win = root.window || {};
    if (typeof win.addEventListener === 'function') {
      win.addEventListener('afterprint', function () {
        if (document.body && document.body.classList) document.body.classList.remove('is-printing-report');
      });
    }

    renderAeo();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
