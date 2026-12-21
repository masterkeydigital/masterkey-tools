/* ============================================================
   MasterKey 한국형 계산기 (/kr/)
   - 순수 계산 함수는 KRCalc 로 노출해 테스트에서 그대로 쓴다
   - DOM 연결은 페이지가 있을 때만 실행된다
   ============================================================ */
(function (root) {
  'use strict';

  /* ---------- 숫자·문자 도우미 ---------- */

  function clamp(value, min, max) {
    var v = Number(value);
    if (!isFinite(v)) return min != null ? min : 0;
    if (min != null && v < min) v = min;
    if (max != null && v > max) v = max;
    return v;
  }

  function num(value, fallback) {
    if (value === null || value === undefined || value === '') {
      return fallback === undefined ? 0 : fallback;
    }
    var v = Number(String(value).replace(/[,\s원]/g, ''));
    return isFinite(v) ? v : (fallback === undefined ? 0 : fallback);
  }

  function comma(v) {
    var n = Math.round(Math.abs(v));
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function won(v) {
    if (v === null || v === undefined || !isFinite(v)) return '–';
    return (v < 0 ? '−' : '') + comma(v) + '원';
  }

  function pct(v, digits) {
    if (!isFinite(v)) return '–';
    var d = digits === undefined ? 1 : digits;
    return v.toFixed(d) + '%';
  }

  function manwon(v) {
    if (!isFinite(v)) return '–';
    var m = v / 10000;
    var rounded = Math.round(m * 10) / 10;
    return comma(rounded) + '만원';
  }

  /* 소수 한 자리를 살려 15.6만원처럼 읽히게 한다 (동적 CTA·리포트용). */
  function manwon1(v) {
    if (!isFinite(v)) return '–';
    var sign = v < 0 ? '−' : '';
    var rounded = Math.round((Math.abs(v) / 10000) * 10) / 10;
    var whole = Math.floor(rounded);
    var frac = Math.round((rounded - whole) * 10);
    var wholeText = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return sign + wholeText + (frac ? '.' + frac : '') + '만원';
  }

  /* ---------- 종합소득세 기본세율 (2026년 귀속, 소득세법 §55) ---------- */

  var TAX_BRACKETS = [
    { upTo: 14000000, rate: 0.06, progressive: 0 },
    { upTo: 50000000, rate: 0.15, progressive: 1260000 },
    { upTo: 88000000, rate: 0.24, progressive: 5760000 },
    { upTo: 150000000, rate: 0.35, progressive: 15440000 },
    { upTo: 300000000, rate: 0.38, progressive: 19940000 },
    { upTo: 500000000, rate: 0.4, progressive: 25940000 },
    { upTo: 1000000000, rate: 0.42, progressive: 35940000 },
    { upTo: Infinity, rate: 0.45, progressive: 65940000 }
  ];

  function incomeTax(base) {
    var b = clamp(base, 0, 1e13);
    for (var i = 0; i < TAX_BRACKETS.length; i++) {
      var step = TAX_BRACKETS[i];
      if (b <= step.upTo) {
        return {
          tax: Math.max(0, b * step.rate - step.progressive),
          rate: step.rate,
          progressive: step.progressive,
          bracketTop: step.upTo
        };
      }
    }
    return { tax: 0, rate: 0, progressive: 0, bracketTop: 0 };
  }

  /* ---------- 판매 채널 수수료 ----------
     스마트스토어: 판매수수료 3% + Npay 수수료(등급별) — 표시 요율에 부가세 포함
     쿠팡: 카테고리 요율 4~10.9% — 부가세 별도라 정산 때 1.1배가 빠진다
     2026년 12월 공개 요율 기준이며, 화면에서 직접 고칠 수 있다. */

  var CHANNELS = [
    {
      id: 'smartstore-young',
      name: '스마트스토어 · 영세 등급',
      rate: 4.947,
      rateIncludesVat: true,
      note: '판매수수료 3% + Npay 1.947% (부가세 포함 요율)'
    },
    {
      id: 'smartstore-general',
      name: '스마트스토어 · 일반 등급',
      rate: 6.63,
      rateIncludesVat: true,
      note: '판매수수료 3% + Npay 3.630% (부가세 포함 요율)'
    },
    {
      id: 'coupang',
      name: '쿠팡 마켓플레이스',
      rate: 10.8,
      rateIncludesVat: false,
      note: '카테고리 요율 4~10.9%, 기본 10.8% (부가세 별도 → 정산 11.88%)'
    },
    {
      id: 'custom',
      name: '직접 입력',
      rate: 5,
      rateIncludesVat: true,
      note: '내 계약 요율을 직접 넣으세요'
    }
  ];

  /* ---------- 1. 부가세·종소세·3.3% ---------- */

  function taxpayer(options) {
    var o = options || {};
    var type = o.type === 'simple' || o.type === 'freelance' ? o.type : 'general';
    var sales = clamp(num(o.sales), 0, 1e10);
    var purchases = clamp(num(o.purchases), 0, 1e10);
    var includesVat = o.salesIncludesVat !== false;
    var expenseRate = clamp(num(o.expenseRate, 60), 0, 100) / 100;
    var businessRate = clamp(num(o.businessRate, 15), 0, 100) / 100;
    var withholdingRate = clamp(num(o.withholdingRate, 3.3), 0, 20) / 100;
    var deduction = clamp(num(o.deduction, 1500000), 0, 1e10);

    var annualSales = sales * 12;
    var annualPurchases = purchases * 12;
    var supply = type === 'freelance' ? annualSales : (includesVat ? annualSales / 1.1 : annualSales);

    var outputVat = 0;
    var inputVat = 0;
    var vat = 0;
    var vatMethod = '';
    var gross = type === 'freelance' ? annualSales : (includesVat ? annualSales : annualSales * 1.1);

    if (type === 'general') {
      outputVat = supply * 0.1;
      inputVat = (includesVat ? annualPurchases / 1.1 : annualPurchases) * 0.1;
      vat = Math.max(0, outputVat - inputVat);
      vatMethod = '매출세액 − 매입세액';
    } else if (type === 'simple') {
      outputVat = gross * businessRate * 0.1;
      inputVat = annualPurchases * 0.005;
      vat = Math.max(0, outputVat - inputVat);
      vatMethod = '공급대가 × 부가율 × 10% − 매입 공제 0.5%';
    } else {
      vatMethod = '인적용역은 부가세 신고 대상이 아닙니다';
    }

    var expense = supply * expenseRate;
    var businessIncome = Math.max(0, supply - expense);
    var taxBase = Math.max(0, businessIncome - deduction);
    var bracket = incomeTax(taxBase);
    var localTax = bracket.tax * 0.1;
    var incomeTotal = bracket.tax + localTax;
    var withheld = supply * withholdingRate;
    var balance = withheld - incomeTotal;

    var monthlyVat = vat / 12;
    var halfYearVat = vat / 2;
    var monthlyIncomeReserve = Math.max(0, incomeTotal - withheld) / 12;
    var monthlySetAside = monthlyVat + monthlyIncomeReserve;
    var effectiveRate = supply > 0 ? (vat + incomeTotal) / supply : 0;

    var warnings = [];
    if (type === 'simple' && gross >= 104000000) {
      warnings.push('연 매출(공급대가) ' + manwon(gross) + '은 간이과세 기준(1억 400만원)을 넘습니다. 일반과세로 전환해야 합니다.');
    }
    if (type === 'general' && supply > 0 && supply < 104000000) {
      warnings.push('연 매출이 1억 400만원 미만이면 간이과세를 선택할 수 있습니다. 간이과세로 바꿔 계산해 보세요.');
    }
    if (type === 'general' && vat === 0 && outputVat > 0) {
      warnings.push('매입세액이 매출세액보다 커서 이 기간 부가세는 0원입니다. 남은 매입세액은 다음 과세기간으로 넘어갑니다.');
    }
    if (type === 'freelance' && withholdingRate === 0) {
      warnings.push('원천징수 0%로 계산하면 5월에 종합소득세 전액을 직접 냅니다. 보통은 3.3%입니다.');
    }
    if (supply > 0 && expenseRate === 0) {
      warnings.push('경비율 0%면 매출 전액이 소득으로 잡혀 세금이 가장 크게 나옵니다. 실제 경비율을 넣어 보세요.');
    }

    return {
      type: type,
      annualSales: annualSales,
      supply: supply,
      gross: gross,
      annualPurchases: annualPurchases,
      outputVat: outputVat,
      inputVat: inputVat,
      vat: vat,
      vatMethod: vatMethod,
      monthlyVat: monthlyVat,
      halfYearVat: halfYearVat,
      expense: expense,
      businessIncome: businessIncome,
      taxBase: taxBase,
      incomeTax: bracket.tax,
      localTax: localTax,
      incomeTotal: incomeTotal,
      marginalRate: bracket.rate,
      withheld: withheld,
      balance: balance,
      monthlyVatReserve: monthlyVat,
      monthlyIncomeReserve: monthlyIncomeReserve,
      monthlySetAside: monthlySetAside,
      effectiveRate: effectiveRate,
      warnings: warnings
    };
  }

  /* ---------- 2. 셀러 마진·수수료·손익분기 ROAS ---------- */

  function seller(options) {
    var o = options || {};
    var price = clamp(num(o.price), 0, 1e9);
    var cost = clamp(num(o.cost), 0, 1e9);
    var shipping = clamp(num(o.shipping), 0, 1e9);
    var ad = clamp(num(o.adSpend), 0, 1e9);
    var rate = clamp(num(o.channelRate, 5), 0, 100) / 100;
    var rateIncludesVat = o.rateIncludesVat !== false;
    var priceIncludesVat = o.priceIncludesVat !== false;
    var volume = clamp(num(o.volume, 0), 0, 1e7);
    var target = clamp(num(o.targetMargin, 20), 0, 99) / 100;

    var effRate = rate * (rateIncludesVat ? 1 : 1.1);
    var div = priceIncludesVat ? 1.1 : 1;

    var supply = price / div;
    var fee = price * effRate;
    var feeNet = fee / 1.1;
    var costNet = cost / div;
    var shipNet = shipping / div;
    var adNet = ad / div;

    var net = supply - feeNet - costNet - shipNet - adNet;
    var marginRate = price > 0 ? net / price : 0;
    var maxAd = supply - feeNet - costNet - shipNet;
    var breakevenRoas = maxAd > 0 ? price / maxAd : Infinity;
    var currentRoas = ad > 0 ? price / ad : Infinity;
    var vatDue = Math.max(0, net * 0.1);
    var denom = 1 - effRate - target * div;
    var recommendedPrice = denom > 0 ? Math.ceil((cost + shipping + ad) / denom / 100) * 100 : null;

    var warnings = [];
    if (price > 0 && net < 0) {
      warnings.push('이 가격에서는 한 건 팔 때마다 ' + won(-net) + '씩 손해입니다. 광고비를 줄이거나 판매가를 올려야 합니다.');
    }
    if (maxAd <= 0) {
      warnings.push('수수료와 원가·배송비를 빼면 광고비를 낼 여유가 없습니다. 광고를 켜면 무조건 적자입니다.');
    }
    if (recommendedPrice === null) {
      warnings.push('목표 마진 ' + pct(target * 100, 0) + '는 수수료 구조상 판매가로 만들 수 없습니다. 목표를 낮추세요.');
    }
    if (rateIncludesVat === false) {
      warnings.push('이 채널 요율은 부가세 별도입니다. 정산에서는 ' + pct(effRate * 100, 2) + '가 빠집니다.');
    }

    return {
      price: price,
      supply: supply,
      fee: fee,
      feeNet: feeNet,
      feeVat: fee / 11,
      effRate: effRate,
      costNet: costNet,
      shipNet: shipNet,
      adNet: adNet,
      netProfit: net,
      marginRate: marginRate,
      maxAd: maxAd,
      maxAdRate: price > 0 ? maxAd / price : 0,
      breakevenRoas: breakevenRoas,
      currentRoas: currentRoas,
      profitable: net > 0,
      vatDue: vatDue,
      monthlyProfit: net * volume,
      volume: volume,
      recommendedPrice: recommendedPrice,
      targetMargin: target,
      warnings: warnings
    };
  }

  /* ---------- 3. 임대소득세: 분리과세 vs 종합과세 ---------- */

  function rental(options) {
    var o = options || {};
    var monthlyRent = clamp(num(o.monthlyRent), 0, 1e9);
    var monthlyExpense = clamp(num(o.monthlyExpense), 0, 1e9);
    var units = clamp(num(o.units, 1), 1, 100);
    var deposit = clamp(num(o.deposit), 0, 1e12);
    var other = clamp(num(o.otherIncome), 0, 1e12);
    var registered = !!o.registered;
    var useActualExpense = o.useActualExpense !== false;
    var deduction = clamp(num(o.deduction, 1500000), 0, 1e9);

    var annualRent = monthlyRent * 12;
    var annualExpense = monthlyExpense * 12;

    var sepRate = registered ? 0.6 : 0.5;
    var allowanceBase = registered ? 4000000 : 2000000;
    var allowance = other <= 20000000 ? allowanceBase : 0;
    var sepExpense = annualRent * sepRate;
    var sepBase = Math.max(0, annualRent - sepExpense - allowance);
    var sepTax = sepBase * 0.14;
    var sepLocal = sepTax * 0.1;
    var sepTotal = sepTax + sepLocal;

    var rentIncome = useActualExpense
      ? Math.max(0, annualRent - annualExpense)
      : Math.max(0, annualRent * (1 - sepRate));

    var baseOther = Math.max(0, other - deduction);
    var baseTotal = Math.max(0, other + rentIncome - deduction);
    var taxOther = incomeTax(baseOther);
    var taxTotal = incomeTax(baseTotal);
    var combTax = Math.max(0, taxTotal.tax - taxOther.tax);
    var combLocal = combTax * 0.1;
    var combTotal = combTax + combLocal;

    var available = annualRent > 0 && annualRent <= 20000000;
    var separation = {
      available: available,
      expenseRate: sepRate,
      expense: sepExpense,
      allowance: allowance,
      taxBase: sepBase,
      tax: sepTax,
      local: sepLocal,
      total: sepTotal
    };
    var combined = {
      rentIncome: rentIncome,
      expense: annualRent - rentIncome,
      baseOther: baseOther,
      baseTotal: baseTotal,
      tax: combTax,
      local: combLocal,
      total: combTotal,
      marginalRate: available ? taxTotal.rate : null
    };

    var better = available && sepTotal < combTotal ? 'separation' : 'combined';
    var saving = available ? Math.abs(sepTotal - combTotal) : 0;

    var warnings = [];
    if (annualRent > 20000000) {
      warnings.push('연 임대수입이 2,000만원을 넘어 분리과세를 고를 수 없습니다. 종합과세로 계산했습니다.');
    }
    if (units <= 1) {
      warnings.push('1주택(기준시가 12억원 이하)은 주택임대소득이 비과세입니다. 이 계산은 과세된다고 가정한 값입니다.');
    }
    if (allowance === 0 && annualRent > 0) {
      warnings.push('다른 종합소득이 2,000만원을 넘어 분리과세 기본공제(' + manwon(allowanceBase) + ')가 적용되지 않습니다.');
    }
    if (units >= 3 && deposit > 300000000) {
      warnings.push('3주택 이상이고 보증금 합계가 3억원을 넘으면 간주임대료가 수입에 더해질 수 있습니다. 계산에는 넣지 않았습니다.');
    }
    if (deposit > 0) {
      warnings.push('보증금 운용수익(이자)은 수입에 넣지 않았습니다. 간주임대료 대상이면 실제 세액은 더 커집니다.');
    }

    return {
      annualRent: annualRent,
      annualExpense: annualExpense,
      units: units,
      deposit: deposit,
      otherIncome: other,
      separation: separation,
      combined: combined,
      better: better,
      saving: saving,
      monthlyReserve: (available && better === 'separation' ? sepTotal : combTotal) / 12,
      warnings: warnings
    };
  }

  /* ---------- 4. 1인샵 시술 원가·시간당 공헌이익 ----------
     장부의 '3. 시술 메뉴·원가 기준표'와 같은 순서로 계산한다.
       순매출      = 정가 ÷ 1.1 (부가세 포함) 또는 정가 (별도)
       카드수수료  = 고객 결제액 × 카드수수료율
       인센티브    = 순매출 × 인센티브율 (원장 직접 시술이면 0%)
       변동비 합계 = 재료·소모품비 + 카드수수료 + 인센티브
       1회 공헌이익 = 순매출 − 변동비 합계
       시간당 공헌이익 = 1회 공헌이익 ÷ (분 ÷ 60)
       판정        = 45,000원↑ 추천 / 30,000원↑ 양호 / 20,000원↑ 주의 / 그 미만 적자
       권장 정가   = (재료비 + 시간 × 목표 시간당 이익) ÷ (1 − 수수료율×1.1 − 인센티브율 − 목표 마진율) × 부가세배수
     카드수수료는 부가세 포함 결제액에 붙으므로, 순매출 대비로는 항상 수수료율의 1.1배가 된다.
     권장 정가는 재료·수수료·인센티브를 빼고 원장 시간가치와 목표 마진이 같이 남는 정가다. */

  function beauty(options) {
    var o = options || {};
    var price = clamp(num(o.price), 0, 1e9);
    var minutes = clamp(num(o.minutes, 60), 1, 600);
    var material = clamp(num(o.material), 0, 1e9);
    var cardRate = clamp(num(o.cardRate, 2.2), 0, 30) / 100;
    var incentiveRate = clamp(num(o.incentiveRate, 0), 0, 100) / 100;
    var hourlyTarget = clamp(num(o.hourlyTarget, 25000), 0, 1e7);
    var targetMargin = clamp(num(o.targetMargin, 25), 0, 95) / 100;
    var priceIncludesVat = o.priceIncludesVat !== false;

    var hours = minutes / 60;
    var vatFactor = priceIncludesVat ? 1.1 : 1;
    var payment = priceIncludesVat ? price : Math.round(price * 1.1);
    var supply = Math.round(priceIncludesVat ? price / 1.1 : price);
    var cardFee = Math.round(payment * cardRate);
    var incentive = Math.round(supply * incentiveRate);
    var variableCost = material + cardFee + incentive;
    var contribution = supply - variableCost;
    var contributionRate = supply > 0 ? contribution / supply : 0;
    var hourly = Math.round(contribution / hours);

    var verdict;
    if (hourly >= 45000) verdict = '추천';
    else if (hourly >= 30000) verdict = '양호';
    else if (hourly >= 20000) verdict = '주의';
    else verdict = '적자';

    var denom = 1 - 1.1 * cardRate - incentiveRate - targetMargin;
    var recommendedPrice = null;
    if (denom > 0) {
      var targetSupply = (material + hours * hourlyTarget) / denom;
      recommendedPrice = Math.ceil((targetSupply * vatFactor) / 100) * 100;
    }
    var gap = recommendedPrice === null ? null : recommendedPrice - price;

    var warnings = [];
    if (price <= 0) {
      warnings.push('시술 정가를 입력하세요.');
    } else {
      if (contribution < 0) {
        warnings.push('1회 시술할 때마다 ' + won(-contribution) + '씩 손해입니다. 재료비·카드수수료·인센티브가 순매출을 넘습니다.');
      } else if (hourly < 20000) {
        warnings.push('시간당 공헌이익이 ' + won(hourly) + '으로 2만원 미만(적자)입니다. 정가를 올리거나 소요 시간을 줄여 보세요.');
      }
      if (recommendedPrice === null) {
        warnings.push('목표 마진 ' + pct(targetMargin * 100, 0) + '는 카드수수료·인센티브 구조상 만들 수 없습니다. 목표 마진을 낮추세요.');
      }
    }

    return {
      price: price,
      minutes: minutes,
      hours: hours,
      material: material,
      cardRate: cardRate,
      incentiveRate: incentiveRate,
      hourlyTarget: hourlyTarget,
      targetMargin: targetMargin,
      priceIncludesVat: priceIncludesVat,
      vatFactor: vatFactor,
      payment: payment,
      supply: supply,
      cardFee: cardFee,
      incentive: incentive,
      variableCost: variableCost,
      contribution: contribution,
      contributionRate: contributionRate,
      hourly: hourly,
      verdict: verdict,
      recommendedPrice: recommendedPrice,
      gap: gap,
      warnings: warnings
    };
  }

  /* ---------- 5. 카페·베이커리·소형 음식점 메뉴 원가·손익분기 ----------
     메뉴 한 건 기준으로 계산한다.
       순매출        = 판매가 ÷ 1.1 (부가세 포함) 또는 판매가 (별도)
       실질 재료 원가 = 레시피 원가 ÷ (1 − 로스율) — 산 재료 중 실제로 팔리는 비율 기준
       배달앱 수수료  = 고객 결제액 × 배달앱 수수료율
       변동비 합계   = 실질 재료 원가 + 배달앱 수수료 + 포장·부자재
       건당 공헌이익 = 순매출 − 변동비 합계
       공헌이익률    = 건당 공헌이익 ÷ 순매출
       손익분기 잔수 = ⌈월 고정비 ÷ 건당 공헌이익⌉
       손익분기 매출 = 손익분기 잔수 × 판매가 (하루 잔수 = 월 잔수 ÷ 30)
       목표 이익 잔수 = ⌈(월 고정비 + 목표 월 이익) ÷ 건당 공헌이익⌉
     판정: 공헌이익 0 이하 적자, 공헌이익률 60%↑ 여유, 45%↑ 양호, 30%↑ 주의, 그 미만 위험. */

  function cafe(options) {
    var o = options || {};
    var price = clamp(num(o.price), 0, 1e9);
    var recipeCost = clamp(num(o.recipeCost), 0, 1e9);
    var lossRate = clamp(num(o.lossRate, 10), 0, 80) / 100;
    var deliveryRate = clamp(num(o.deliveryRate, 12), 0, 40) / 100;
    var packaging = clamp(num(o.packaging), 0, 1e7);
    var fixedCost = clamp(num(o.fixedCost), 0, 1e10);
    var targetProfit = clamp(num(o.targetProfit), 0, 1e10);
    var priceIncludesVat = o.priceIncludesVat !== false;

    var vatFactor = priceIncludesVat ? 1.1 : 1;
    var payment = priceIncludesVat ? price : Math.round(price * 1.1);
    var supply = Math.round(priceIncludesVat ? price / 1.1 : price);
    var material = Math.round(recipeCost / (1 - lossRate));
    var deliveryFee = Math.round(payment * deliveryRate);
    var variableCost = material + deliveryFee + packaging;
    var contribution = supply - variableCost;
    var contributionRate = supply > 0 ? contribution / supply : 0;

    var verdict;
    if (price <= 0) verdict = '–';
    else if (contribution <= 0) verdict = '적자';
    else if (contributionRate >= 0.6) verdict = '여유';
    else if (contributionRate >= 0.45) verdict = '양호';
    else if (contributionRate >= 0.3) verdict = '주의';
    else verdict = '위험';

    var breakEvenUnits = null;
    var breakEvenRevenue = null;
    var breakEvenPerDay = null;
    var targetUnits = null;
    var targetRevenue = null;
    var targetPerDay = null;
    if (price > 0 && contribution > 0) {
      breakEvenUnits = Math.ceil(fixedCost / contribution);
      breakEvenRevenue = breakEvenUnits * price;
      breakEvenPerDay = breakEvenUnits / 30;
      targetUnits = Math.ceil((fixedCost + targetProfit) / contribution);
      targetRevenue = targetUnits * price;
      targetPerDay = targetUnits / 30;
    }

    var warnings = [];
    if (price <= 0) {
      warnings.push('메뉴 판매가를 입력하세요.');
    } else if (contribution <= 0) {
      warnings.push('1건 팔 때마다 ' + won(-contribution) + '씩 손해입니다. 판매가·레시피 원가·배달앱 수수료를 다시 보세요.');
    } else if (contributionRate < 0.3) {
      warnings.push('건당 공헌이익률이 ' + pct(contributionRate * 100, 1) + '로 낮습니다. 판매가를 올리거나 원가·수수료·로스율을 점검하세요.');
    }

    return {
      price: price,
      recipeCost: recipeCost,
      lossRate: lossRate,
      deliveryRate: deliveryRate,
      packaging: packaging,
      fixedCost: fixedCost,
      targetProfit: targetProfit,
      priceIncludesVat: priceIncludesVat,
      vatFactor: vatFactor,
      payment: payment,
      supply: supply,
      material: material,
      deliveryFee: deliveryFee,
      variableCost: variableCost,
      contribution: contribution,
      contributionRate: contributionRate,
      verdict: verdict,
      breakEvenUnits: breakEvenUnits,
      breakEvenRevenue: breakEvenRevenue,
      breakEvenPerDay: breakEvenPerDay,
      targetUnits: targetUnits,
      targetRevenue: targetRevenue,
      targetPerDay: targetPerDay,
      warnings: warnings
    };
  }

  /* ---------- 6. 2027 고정비 절약 ----------
     월 고정비 합계 × 절감률 = 월 절감액, × 12 = 연 절감액.
     3년 단순 누적 = 연 절감액 × 3.
     운용 누적 = 매달 월 절감액을 연 운용수익률의 월 환산 복리로 적립한 미래가치.
     기본값(월 78만원 · 절감률 20% · 연 4%)에서는 월 15.6만원, 연 187.2만원, 3년 운용 약 600만원이 나온다. */

  var FIXED_CATEGORIES = [
    { key: 'telecom', id: 'fixed-telecom', name: '통신비', hint: '휴대폰·인터넷·TV' },
    { key: 'subscription', id: 'fixed-sub', name: '구독·멤버십', hint: 'OTT·음악·앱·정기배송' },
    { key: 'insurance', id: 'fixed-insurance', name: '보험료', hint: '중복·불필요 점검' },
    { key: 'debt', id: 'fixed-debt', name: '대출·카드 이자', hint: '고금리·할부' },
    { key: 'utility', id: 'fixed-utility', name: '공과금·정기결제', hint: '관리비 고정분·헬스장' }
  ];

  function futureValue(pmt, annualRate, months) {
    if (pmt <= 0) return 0;
    if (annualRate <= 0) return pmt * months;
    var monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
    return pmt * ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate);
  }

  function fixedCost(options) {
    var o = options || {};
    var items = [];
    var monthlyTotal = 0;
    var i;
    for (i = 0; i < FIXED_CATEGORIES.length; i++) {
      var cat = FIXED_CATEGORIES[i];
      var amount = Math.round(clamp(num(o[cat.key]), 0, 1e9));
      monthlyTotal += amount;
      items.push({ key: cat.key, name: cat.name, amount: amount, save: 0, share: 0 });
    }
    var cutRate = clamp(num(o.cutRate, 20), 0, 100) / 100;
    var annualReturn = clamp(num(o.annualReturn, 4), 0, 30) / 100;

    var monthlySave = monthlyTotal * cutRate;
    var annualSave = monthlySave * 12;
    var annualTotal = monthlyTotal * 12;
    var afterMonthly = monthlyTotal - monthlySave;
    var threeYearSimple = annualSave * 3;
    var oneYearGrown = futureValue(monthlySave, annualReturn, 12);
    var threeYearGrown = futureValue(monthlySave, annualReturn, 36);

    var top = null;
    for (i = 0; i < items.length; i++) {
      items[i].share = monthlyTotal > 0 ? items[i].amount / monthlyTotal : 0;
      items[i].save = items[i].amount * cutRate;
      if (!top || items[i].amount > top.amount) top = items[i];
    }
    var topItem = top && top.amount > 0 ? top : null;

    var warnings = [];
    if (monthlyTotal <= 0) {
      warnings.push('월 고정비 항목에 금액을 넣으면 절감액을 계산합니다.');
    }
    if (cutRate <= 0 && monthlyTotal > 0) {
      warnings.push('절감률이 0%면 절감액도 0원입니다. 목표 절감률을 넣어 보세요.');
    }

    return {
      items: items,
      monthlyTotal: monthlyTotal,
      annualTotal: annualTotal,
      cutRate: cutRate,
      annualReturn: annualReturn,
      monthlySave: monthlySave,
      annualSave: annualSave,
      afterMonthly: afterMonthly,
      threeYearSimple: threeYearSimple,
      oneYearGrown: oneYearGrown,
      threeYearGrown: threeYearGrown,
      topKey: topItem ? topItem.key : '',
      topName: topItem ? topItem.name : '',
      topAmount: topItem ? topItem.amount : 0,
      topShare: topItem ? topItem.share : 0,
      warnings: warnings
    };
  }

  /* ---------- 개인화 리포트 (CSV·인쇄)와 동적 CTA ----------
     모두 브라우저 안에서 방금 입력한 숫자로 만든다. 서버로 보내는 값은 없다.
     CSV는 엑셀에서 한글이 깨지지 않도록 UTF-8 BOM을 붙이고 CRLF로 줄을 바꾼다. */

  var TAX_LEDGER = {
    name: '2027 1인 사업자·프리랜서 부가세·종소세·경비 자동 관리 장부',
    shortName: '2027 세무 장부',
    price: '12,900원',
    url: 'https://www.latpeed.com/products/73lbv'
  };

  var KMONG_FIXED = {
    name: '2027 고정비 절약 엑셀 자동 가계부 템플릿',
    shortName: '2027 고정비 절약 엑셀 자동 가계부',
    price: '9,000원',
    url: 'https://kmong.com/gig/913775'
  };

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

  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function reportTableHtml(rows) {
    var html = '<table><thead><tr><th>항목</th><th>값</th><th>비고</th></tr></thead><tbody>';
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      html += '<tr><td>' + escapeHtml(row[0]) + '</td><td>' + escapeHtml(row[1]) +
        '</td><td>' + escapeHtml(row[2] || '') + '</td></tr>';
    }
    return html + '</tbody></table>';
  }

  function reportHtml(report) {
    var html = '<article class="print-report-doc">';
    html += '<p class="print-report-brand">MasterKey · 무료 계산기 · 브라우저 안에서만 계산, 서버 전송 없음</p>';
    html += '<h1>' + escapeHtml(report.title) + '</h1>';
    html += '<p class="print-report-sub">' + escapeHtml(report.subtitle) + '</p>';
    html += '<h2>내가 입력한 숫자</h2>' + reportTableHtml(report.inputs);
    html += '<h2>계산 결과</h2>' + reportTableHtml(report.results);
    if (report.nextStep) {
      html += '<div class="print-report-next"><h2>다음 단계</h2><p>' + escapeHtml(report.nextStep.text) +
        '</p><p class="print-report-url">' + escapeHtml(report.nextStep.url) + '</p></div>';
    }
    html += '<p class="print-report-foot">참고용 추정이며 세무·재무 조언이 아닙니다. 출처: ' +
      escapeHtml(report.source) + '</p>';
    html += '</article>';
    return html;
  }

  function reportCsv(title, inputs, results, nextStep) {
    var rows = [[title + ' — MasterKey 무료 계산기'], ['구분', '항목', '값', '비고']];
    var i;
    for (i = 0; i < inputs.length; i++) rows.push(['입력', inputs[i][0], inputs[i][1], inputs[i][2] || '']);
    for (i = 0; i < results.length; i++) rows.push(['결과', results[i][0], results[i][1], results[i][2] || '']);
    if (nextStep) rows.push(['다음 단계', nextStep.product, '', nextStep.url]);
    return buildCsv(rows);
  }

  /* 1번 탭(부가세·종소세) 동적 CTA: 환급·추가납부·매달 떼어 둘 돈이 문구에 그대로 들어간다. */
  function taxCta(result) {
    var setAside = result.monthlySetAside > 0 ? ' 매달 떼어 둘 돈은 ' + won(result.monthlySetAside) + '.' : '';
    var title;
    if (result.supply <= 0) {
      title = '월 매출을 입력하면 5월 환급·추가납부액과 맞춤 다음 단계를 보여 줍니다.';
    } else if (Math.abs(result.balance) < 1) {
      title = '5월 종합소득세 정산은 0원입니다.' + setAside;
    } else if (result.balance > 0) {
      title = '5월에 돌려받을 환급 ' + won(result.balance) + ' — 환급은 신고해야 받습니다.' + setAside;
    } else {
      title = '5월에 더 낼 세금 ' + won(-result.balance) + '.' + setAside;
    }
    if (result.supply > 0 && result.type !== 'freelance' && result.vat > 0) {
      title += ' 부가세 ' + won(result.vat) + '도 함께 준비하세요.';
    }
    return {
      kicker: '내 숫자 · 다음 단계',
      title: title,
      line: title + ' ' + TAX_LEDGER.shortName + '로 12개월치를 자동으로 챙기세요.',
      note: TAX_LEDGER.name + '(' + TAX_LEDGER.price + ', 시트 8장)는 매출·원천징수·경비 적격증빙을 한 줄씩 받아 부가세와 종소세를 미리 계산하고, 떼인 3.3%가 환급인지 추가납부인지 문장으로 알려 줍니다.',
      ctaLabel: '세무 장부 보기 · ' + TAX_LEDGER.price,
      product: TAX_LEDGER.name,
      url: TAX_LEDGER.url
    };
  }

  function taxReport(result) {
    var typeLabel = result.type === 'simple' ? '간이과세자' : (result.type === 'freelance' ? '프리랜서(3.3% 인적용역)' : '일반과세자');
    var inputs = [
      ['과세 유형', typeLabel, ''],
      ['월 매출', Math.round(result.annualSales / 12), '원 · 부가세 포함 여부 반영'],
      ['연 매출(공급가액)', Math.round(result.supply), '원'],
      ['경비율', Math.round((result.expense > 0 && result.supply > 0 ? result.expense / result.supply : 0) * 1000) / 10, '%'],
      ['3.3% 원천징수', result.supply > 0 ? Math.round((result.withheld / result.supply) * 1000) / 10 : 0, '%']
    ];
    var balanceValue = Math.abs(result.balance) < 1 ? 0 : Math.round(result.balance);
    var balanceLabel = Math.abs(result.balance) < 1 ? '정산 0원' : (result.balance > 0 ? '환급 ' + won(result.balance) : '추가납부 ' + won(-result.balance));
    var results = [
      ['부가세(연간)', Math.round(result.vat), '원'],
      ['월 평균 부가세', Math.round(result.monthlyVat), '원'],
      ['사업소득금액', Math.round(result.businessIncome), '원'],
      ['종합소득세 + 지방소득세', Math.round(result.incomeTotal), '원'],
      ['기납부 3.3%', Math.round(result.withheld), '원'],
      ['5월 정산(환급 + / 추가납부 −)', balanceValue, '원'],
      ['매달 떼어 둘 돈', Math.round(result.monthlySetAside), '원'],
      ['실효 세부담', Math.round(result.effectiveRate * 1000) / 10, '% of 공급가액']
    ];
    var cta = taxCta(result);
    var nextStep = { product: cta.product, text: cta.title + ' ' + cta.note, url: cta.url };
    var title = '2027 부가세·종합소득세·3.3% 정산 리포트';
    var subtitle = typeLabel + ' · 연 매출 ' + won(result.supply) + ' · 5월 ' + balanceLabel + ' · 매달 떼어 둘 돈 ' + won(result.monthlySetAside);
    return {
      filename: 'masterkey-2027-tax-refund-plan.csv',
      csv: reportCsv(title, inputs, results, nextStep),
      title: title,
      subtitle: subtitle,
      inputs: inputs,
      results: results,
      nextStep: nextStep,
      source: 'masterkeydigital.github.io/masterkey-tools/kr/tax/'
    };
  }

  /* 고정비 절약 동적 CTA: 방금 계산한 월/연 절감액을 그대로 문장에 넣어 크몽 #913775로 직결한다. */
  function fixedCta(result) {
    if (result.monthlyTotal <= 0) {
      return {
        kicker: '내 숫자 · 다음 단계',
        title: '월 고정비 항목에 금액을 넣으면 맞춤 절감 계획을 보여 줍니다.',
        line: '통신비·구독·보험·대출이자·공과금을 넣으면 월·연 절감액이 바로 나옵니다.',
        note: KMONG_FIXED.name + '(' + KMONG_FIXED.price + ', 엑셀 5시트 + PDF 가이드 10p)는 고정비를 항목별로 정리하고 연간 누적액과 절감 후 금액을 자동으로 계산합니다.',
        ctaLabel: '크몽에서 고정비 절약 가계부 보기 · ' + KMONG_FIXED.price,
        product: KMONG_FIXED.name,
        url: KMONG_FIXED.url
      };
    }
    var saveLine = '월 ' + manwon1(result.monthlySave) + '(연 ' + manwon1(result.annualSave) + ')';
    var title = '방금 계산된 ' + saveLine + ' 절감을 1년 내내 자동으로 지키려면 → ' + KMONG_FIXED.shortName + ' (크몽 ' + KMONG_FIXED.price + ')';
    return {
      kicker: '내 숫자 · 다음 단계',
      title: title,
      line: '방금 계산된 ' + saveLine + ' 절감 — ' + (result.topName ? '가장 큰 항목은 ' + result.topName + '(' + won(result.topAmount) + ')' : '항목별 절감액') + ', 3년 운용 시 약 ' + manwon1(result.threeYearGrown) + '입니다.',
      note: KMONG_FIXED.name + '(' + KMONG_FIXED.price + ', 엑셀 5시트 + PDF 가이드 10p)의 고정비 다이어트 시트는 통신비·구독·보험·대출이자·공과금을 정리하면 항목별 연간 누적액과 절감 후 금액이 자동으로 계산됩니다. 월 1회 10분 결산 루틴으로 1년 내내 지키게 해 줍니다.',
      ctaLabel: '크몽에서 고정비 절약 가계부 받기 · ' + KMONG_FIXED.price,
      product: KMONG_FIXED.name,
      url: KMONG_FIXED.url
    };
  }

  function fixedReport(result) {
    var inputs = [];
    for (var i = 0; i < result.items.length; i++) {
      var item = result.items[i];
      inputs.push([item.name, item.amount, '원 / 월']);
    }
    inputs.push(['목표 절감률', Math.round(result.cutRate * 1000) / 10, '%']);
    inputs.push(['연 운용수익률', Math.round(result.annualReturn * 1000) / 10, '%']);
    var results = [
      ['월 고정비 합계', Math.round(result.monthlyTotal), '원'],
      ['연 고정비 합계', Math.round(result.annualTotal), '원'],
      ['월 절감액', Math.round(result.monthlySave), '원'],
      ['연 절감액', Math.round(result.annualSave), '원'],
      ['절감 후 월 고정비', Math.round(result.afterMonthly), '원'],
      ['3년 단순 절감액', Math.round(result.threeYearSimple), '원 · 연 절감액 × 3'],
      ['1년 운용 누적', Math.round(result.oneYearGrown), '원 · 매달 절감액 적립, 연 ' + Math.round(result.annualReturn * 1000) / 10 + '% 복리'],
      ['3년 운용 누적', Math.round(result.threeYearGrown), '원 · 매달 절감액 적립, 연 ' + Math.round(result.annualReturn * 1000) / 10 + '% 복리']
    ];
    if (result.topName) {
      results.push(['가장 큰 고정비 항목', result.topName, won(result.topAmount) + ' · ' + pct(result.topShare * 100, 1)]);
    }
    var cta = fixedCta(result);
    var nextStep = { product: cta.product, text: cta.title + ' ' + cta.note, url: cta.url };
    var title = '2027 고정비 절약 계획';
    var subtitle = '월 고정비 ' + won(result.monthlyTotal) + ' × ' + pct(result.cutRate * 100, 0) +
      ' = 월 ' + won(result.monthlySave) + ' · 연 ' + won(result.annualSave) + ' 절감';
    return {
      filename: 'masterkey-2027-fixed-cost-plan.csv',
      csv: reportCsv(title, inputs, results, nextStep),
      title: title,
      subtitle: subtitle,
      inputs: inputs,
      results: results,
      nextStep: nextStep,
      source: 'masterkeydigital.github.io/masterkey-tools/kr/fixed-cost/'
    };
  }

  /* ---------- 노출 ---------- */

  var KRCalc = {
    clamp: clamp,
    num: num,
    won: won,
    comma: comma,
    pct: pct,
    manwon: manwon,
    incomeTax: incomeTax,
    TAX_BRACKETS: TAX_BRACKETS,
    CHANNELS: CHANNELS,
    channel: function (id) {
      for (var i = 0; i < CHANNELS.length; i++) {
        if (CHANNELS[i].id === id) return CHANNELS[i];
      }
      return CHANNELS[0];
    },
    taxpayer: taxpayer,
    seller: seller,
    rental: rental,
    beauty: beauty,
    cafe: cafe,
    fixedCost: fixedCost,
    FIXED_CATEGORIES: FIXED_CATEGORIES,
    taxCta: taxCta,
    taxReport: taxReport,
    fixedCta: fixedCta,
    fixedReport: fixedReport,
    manwon1: manwon1,
    reportHtml: reportHtml,
    buildCsv: buildCsv,
    csvCell: csvCell
  };

  root.KRCalc = KRCalc;
  if (typeof module !== 'undefined' && module.exports) module.exports = KRCalc;

  if (typeof document === 'undefined') return;

  /* ============================================================
     DOM 연결
     ============================================================ */

  var TABS = [
    { key: 'tax', tab: 'tab-tax', panel: 'panel-tax' },
    { key: 'seller', tab: 'tab-seller', panel: 'panel-seller' },
    { key: 'landlord', tab: 'tab-landlord', panel: 'panel-landlord' },
    { key: 'beauty', tab: 'tab-beauty', panel: 'panel-beauty' },
    { key: 'cafe', tab: 'tab-cafe', panel: 'panel-cafe' },
    { key: 'fixed-cost', tab: 'tab-fixed-cost', panel: 'panel-fixed-cost' }
  ];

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

  function setClassHidden(id, cls, on) {
    var el = $(id);
    if (!el) return;
    var parts = (el.className || '').split(/\s+/).filter(Boolean);
    var index = parts.indexOf(cls);
    if (on && index === -1) parts.push(cls);
    if (!on && index !== -1) parts.splice(index, 1);
    el.className = parts.join(' ');
  }

  function renderNotes(id, list) {
    var el = $(id);
    if (!el) return;
    if (!list || !list.length) {
      el.innerHTML = '';
      setHidden(id, true);
      return;
    }
    var html = '';
    for (var i = 0; i < list.length; i++) html += '<li>' + list[i] + '</li>';
    el.innerHTML = html;
    setHidden(id, false);
  }

  function currentTool() {
    var query = (root.location && root.location.search) || '';
    var match = query.match(/[?&]tool=([a-z-]+)/i);
    var key = match ? match[1].toLowerCase() : 'tax';
    for (var i = 0; i < TABS.length; i++) {
      if (TABS[i].key === key) return key;
    }
    return 'tax';
  }

  function activate(key, updateUrl) {
    var target = null;
    for (var i = 0; i < TABS.length; i++) {
      if (TABS[i].key === key) target = TABS[i];
    }
    if (!target) return;
    for (var j = 0; j < TABS.length; j++) {
      var item = TABS[j];
      var on = item.key === key;
      var tabEl = $(item.tab);
      var panelEl = $(item.panel);
      if (tabEl) {
        tabEl.setAttribute('aria-selected', on ? 'true' : 'false');
        tabEl.tabIndex = on ? 0 : -1;
      }
      if (panelEl) {
        panelEl.hidden = !on;
        if (on) panelEl.removeAttribute('hidden');
        else panelEl.setAttribute('hidden', '');
      }
    }
    if (updateUrl !== false) {
      var url = '?tool=' + key;
      try {
        if (root.history && typeof root.history.replaceState === 'function') {
          root.history.replaceState(null, '', url);
        }
      } catch (error) {
        /* file:// 이나 미리보기에서는 주소를 바꾸지 않는다 */
      }
    }
  }

  /* ---------- 개인화 리포트: 다운로드·인쇄·동적 CTA ---------- */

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

  function applyDynamicCta(ids, cta) {
    setText(ids.kicker, cta.kicker);
    setText(ids.title, cta.title);
    setText(ids.note, cta.note);
    setText(ids.link, cta.ctaLabel);
    var link = $(ids.link);
    if (link) link.setAttribute('href', cta.url);
    if (ids.line) setText(ids.line, cta.line || cta.title);
  }

  function applyTaxCta(result) {
    applyDynamicCta({
      kicker: 'tax-dynamic-kicker',
      title: 'tax-dynamic-title',
      note: 'tax-dynamic-note',
      link: 'tax-dynamic-link',
      line: 'tax-cta-dynamic'
    }, KRCalc.taxCta(result));
  }

  /* ---------- 1번 탭 ---------- */

  var TAX_TYPE_LABEL = {
    general: '일반과세자',
    simple: '간이과세자',
    freelance: '프리랜서(3.3% 인적용역)'
  };

  function renderTax() {
    var type = val('tax-type', 'general') || 'general';
    setClassHidden('tax-business-wrap', 'is-off', type !== 'simple');
    setClassHidden('tax-purchase-wrap', 'is-off', type === 'freelance');
    setClassHidden('tax-vat-half-row', 'is-off', type === 'freelance');
    setClassHidden('tax-vat-year-row', 'is-off', type === 'freelance');

    var result = KRCalc.taxpayer({
      type: type,
      sales: val('tax-sales', 0),
      salesIncludesVat: val('tax-sales-vat', 'include') !== 'exclude',
      purchases: val('tax-purchases', 0),
      expenseRate: val('tax-expense-rate', 60),
      businessRate: val('tax-business-rate', 15),
      withholdingRate: val('tax-withholding', 3.3),
      deduction: val('tax-deduction', 1500000)
    });

    var headlineLabel = '5월에 돌려받을 돈';
    var headline;
    if (Math.abs(result.balance) < 1) {
      headline = '0원';
    } else if (result.balance > 0) {
      headline = '환급 ' + won(result.balance);
    } else {
      headline = '추가납부 ' + won(-result.balance);
    }
    if (result.supply <= 0) {
      headlineLabel = '결과';
      headline = '매출을 입력하세요';
    }
    setText('tax-headline-label', headlineLabel);
    setText('tax-headline', headline);
    setText(
      'tax-headline-sub',
      '기납부 ' + won(result.withheld) + ' − 예상 종소세 ' + won(result.incomeTotal) +
        ' (' + TAX_TYPE_LABEL[result.type] + ')'
    );

    setText('tax-vat-month', won(result.monthlyVat));
    setText('tax-vat-month-note', result.type === 'freelance' ? '인적용역은 부가세 없음' : result.vatMethod);
    setText('tax-vat-half', won(result.halfYearVat));
    setText('tax-vat-year', won(result.vat));
    setText('tax-supply', won(result.supply));
    setText('tax-supply-note', '연 매출 ' + won(result.annualSales) + (result.type === 'freelance' ? '' : ' (부가세 포함 기준)'));
    setText('tax-income', won(result.businessIncome));
    setText('tax-income-note', '경비 ' + won(result.expense) + ' 반영');
    setText('tax-tax-total', won(result.incomeTotal));
    setText('tax-tax-note', '소득세 ' + won(result.incomeTax) + ' + 지방소득세 ' + won(result.localTax));
    setText('tax-withheld', won(result.withheld));
    setText('tax-setaside', won(result.monthlySetAside));
    var setAsideNote;
    if (result.monthlyIncomeReserve > 0) {
      setAsideNote = '부가세 ' + won(result.monthlyVatReserve) + ' + 종소세 ' + won(result.monthlyIncomeReserve);
    } else if (result.balance > 0) {
      setAsideNote = '부가세 ' + won(result.monthlyVatReserve) + ' · 종소세는 이미 뗀 3.3%로 충당';
    } else {
      setAsideNote = '부가세 ' + won(result.monthlyVatReserve) + ' + 종소세 0원';
    }
    setText('tax-setaside-note', setAsideNote);
    setText('tax-effective', pct(result.effectiveRate * 100, 1));
    setText('tax-effective-note', '매출 대비 부가세와 종소세 합계');
    renderNotes('tax-notes', result.warnings);

    setText('tax-live', '예상 ' + headline + ', 매달 떼어 둘 돈 ' + won(result.monthlySetAside));
    applyTaxCta(result);

    return result;
  }

  /* ---------- 2번 탭 ---------- */

  function renderSeller() {
    var channel = KRCalc.channel(val('seller-channel', 'smartstore-young'));
    var rate = num(val('seller-rate', channel.rate), channel.rate);
    var result = KRCalc.seller({
      price: val('seller-price', 0),
      cost: val('seller-cost', 0),
      shipping: val('seller-shipping', 0),
      channelRate: rate,
      rateIncludesVat: channel.rateIncludesVat,
      priceIncludesVat: val('seller-vat-mode', 'include') !== 'exclude',
      adSpend: val('seller-ad', 0),
      volume: val('seller-volume', 100),
      targetMargin: val('seller-margin', 20)
    });

    setText('seller-headline', won(result.netProfit));
    setText(
      'seller-headline-sub',
      won(result.price) + ' 판매 · 마진 ' + pct(result.marginRate * 100, 1) +
        ' · 수수료 ' + pct(result.effRate * 100, 2) + ' (' + channel.name + ')'
    );

    setText('seller-fee', won(result.fee));
    setText('seller-fee-note', channel.note);
    setText('seller-supply', won(result.supply));
    setText('seller-supply-note', '수수료·원가를 뺀 기준 금액(부가세 제외)');
    setText('seller-cost-row', won(result.costNet + result.shipNet));
    setText('seller-cost-row-note', '원가 ' + won(result.costNet) + ' + 배송비 ' + won(result.shipNet));
    setText('seller-ad-row', won(result.adNet));
    setText('seller-vat', won(result.vatDue));
    setText('seller-vat-note', '순이익의 10% 수준(매입세액 공제 후)');
    setText('seller-maxad', won(result.maxAd));
    setText('seller-maxad-note', '판매가의 ' + pct(result.maxAdRate * 100, 1) + ' — 이보다 쓰면 적자');
    setText(
      'seller-breakeven',
      isFinite(result.breakevenRoas) ? result.breakevenRoas.toFixed(1) + '배 (' + Math.round(result.breakevenRoas * 100) + '%)' : '–'
    );
    setText('seller-breakeven-note', '이 ROAS 아래로 광고하면 손해');
    setText(
      'seller-current',
      isFinite(result.currentRoas) ? result.currentRoas.toFixed(1) + '배' : '광고 없음'
    );
    setText(
      'seller-current-note',
      isFinite(result.currentRoas)
        ? (result.profitable ? '흑자 구간입니다' : '적자 구간입니다')
        : '광고비를 넣으면 판정합니다'
    );
    setText('seller-monthly', won(result.monthlyProfit));
    setText('seller-monthly-note', result.volume + '건 기준 · 건당 ' + won(result.netProfit));
    setText(
      'seller-recommend',
      result.recommendedPrice === null ? '–' : won(result.recommendedPrice)
    );
    setText(
      'seller-recommend-note',
      result.recommendedPrice === null
        ? '목표 마진을 만들 수 없는 구조'
        : '목표 마진 ' + pct(result.targetMargin * 100, 0) + ' 기준 · 100원 단위'
    );
    renderNotes('seller-notes', result.warnings);

    setText('seller-live', '건당 순이익 ' + won(result.netProfit) + ', 손익분기 ROAS ' +
      (isFinite(result.breakevenRoas) ? result.breakevenRoas.toFixed(1) + '배' : '없음'));

    return result;
  }

  /* ---------- 3번 탭 ---------- */

  function renderRent() {
    var result = KRCalc.rental({
      deposit: val('rent-deposit', 0),
      monthlyRent: val('rent-monthly', 0),
      monthlyExpense: val('rent-expense', 0),
      units: val('rent-units', 2),
      otherIncome: val('rent-other', 0),
      registered: val('rent-registered', 'no') === 'yes',
      useActualExpense: val('rent-expense-mode', 'actual') === 'actual',
      deduction: val('rent-deduction', 1500000)
    });

    var betterName = result.better === 'separation' ? '분리과세' : '종합과세';
    setText('rent-headline-label', '유리한 방법');
    if (result.annualRent <= 0) {
      setText('rent-headline', '월세를 입력하세요');
      setText('rent-headline-sub', '임대수입을 넣으면 두 방법을 비교합니다');
    } else {
      setText('rent-headline', betterName);
      setText(
        'rent-headline-sub',
        result.saving > 0
          ? '다른 쪽보다 ' + won(result.saving) + ' 적습니다 (연 소득세+지방소득세)'
          : '두 방법의 세액이 같습니다'
      );
    }

    var s = result.separation;
    var c = result.combined;
    setText('rent-income', won(result.annualRent));
    setText('rent-income-note', '월세 ' + won(result.annualRent / 12) + ' × 12');
    setText('rent-split-exp', won(s.expense));
    setText('rent-split-allow', won(s.allowance));
    setText('rent-split-base', won(s.taxBase));
    setText('rent-split-tax', won(s.tax));
    setText('rent-split-local', won(s.local));
    setText('rent-split-total', s.available ? won(s.total) : '선택 불가');
    setText('rent-split-note', '필요경비 ' + pct(s.expenseRate * 100, 0) + ' + 기본공제 ' + manwon(s.allowance));

    setText('rent-comb-income', won(c.rentIncome));
    setText('rent-comb-income-note', '매출 − 경비 ' + won(c.expense));
    setText('rent-comb-base', won(c.baseTotal));
    setText('rent-comb-base-note', '다른 소득 ' + won(c.baseOther) + ' 포함');
    setText('rent-comb-tax', won(c.tax));
    setText('rent-comb-local', won(c.local));
    setText('rent-comb-total', won(c.total));
    setText('rent-saving', result.saving > 0 ? won(result.saving) : '0원');
    setText('rent-reserve', won(result.monthlyReserve));
    setText('rent-reserve-note', betterName + ' 세액을 12개월로 나눈 금액');
    renderNotes('rent-notes', result.warnings);

    setText('rent-live', betterName + '가 유리합니다, 연 ' + won(result.saving) + ' 차이');

    return result;
  }

  /* ---------- 4번 탭 ---------- */

  var BEAUTY_VERDICT_CLASS = {
    '추천': 'is-good',
    '양호': 'is-ok',
    '주의': 'is-warn',
    '적자': 'is-bad'
  };

  /* 10.0% 같은 꼬리는 떼고 2.2%처럼 소수가 있을 때만 한 자리를 남긴다 */
  function beautyRate(value) {
    return pct(value, 1).replace('.0%', '%');
  }

  function renderBeauty() {
    var result = KRCalc.beauty({
      price: val('beauty-price', 0),
      minutes: val('beauty-minutes', 60),
      material: val('beauty-material', 0),
      cardRate: val('beauty-card', 2.2),
      incentiveRate: val('beauty-incentive-rate', 10),
      hourlyTarget: val('beauty-hourly-target', 25000),
      targetMargin: val('beauty-margin', 25),
      priceIncludesVat: val('beauty-vat', 'include') !== 'exclude'
    });

    if (result.price <= 0) {
      setText('beauty-hourly', '정가를 입력하세요');
      setText('beauty-hourly-sub', '시술 정가를 넣으면 시간당 공헌이익과 판정이 나옵니다');
    } else {
      setText('beauty-hourly', won(result.hourly));
      setText(
        'beauty-hourly-sub',
        Math.round(result.minutes) + '분 시술 · 1회 공헌이익 ' + won(result.contribution) +
          ' · 공헌이익률 ' + pct(result.contributionRate * 100, 1)
      );
    }
    setText('beauty-verdict', result.price <= 0 ? '–' : result.verdict);
    var verdictEl = $('beauty-verdict');
    if (verdictEl) {
      verdictEl.className = 'verdict' + (result.price <= 0 ? '' : ' ' + (BEAUTY_VERDICT_CLASS[result.verdict] || 'is-bad'));
    }

    setText('beauty-price-val', won(result.price));
    setText('beauty-price-note', result.priceIncludesVat ? '부가세 포함 · 고객 결제액' : '부가세 별도 · 공급가액 기준');
    setText('beauty-supply', won(result.supply));
    setText(
      'beauty-supply-note',
      result.priceIncludesVat ? won(result.price) + ' ÷ 1.1' : '부가세 별도라 정가가 곧 순매출'
    );
    setText('beauty-material-val', won(result.material));
    setText('beauty-card-val', won(result.cardFee));
    setText(
      'beauty-card-note',
      '결제액의 ' + beautyRate(result.cardRate * 100) + (result.priceIncludesVat ? '' : ' (정가 × 1.1 기준)')
    );
    setText('beauty-incentive', won(result.incentive));
    setText(
      'beauty-incentive-note',
      '순매출의 ' + beautyRate(result.incentiveRate * 100) + (result.incentiveRate > 0 ? ' · 원장 1인샵이면 0%' : ' · 원장 직접 시술')
    );
    setText('beauty-variable', won(result.variableCost));
    setText(
      'beauty-variable-note',
      '재료 ' + won(result.material) + ' + 카드 ' + won(result.cardFee) + ' + 인센티브 ' + won(result.incentive)
    );
    setText('beauty-contribution', won(result.contribution));
    setText('beauty-contribution-note', '공헌이익률 ' + pct(result.contributionRate * 100, 1));
    setText('beauty-recommended', result.recommendedPrice === null ? '–' : won(result.recommendedPrice));
    var gapNote;
    if (result.recommendedPrice === null) {
      gapNote = '목표 마진을 만들 수 없는 구조';
    } else if (result.gap > 0) {
      gapNote = '목표 마진 ' + pct(result.targetMargin * 100, 0) + ' 기준 · 지금보다 ' + won(result.gap) + ' 높음';
    } else if (result.gap < 0) {
      gapNote = '목표 마진 ' + pct(result.targetMargin * 100, 0) + ' 기준 · 지금보다 ' + won(-result.gap) + ' 낮음';
    } else {
      gapNote = '목표 마진 ' + pct(result.targetMargin * 100, 0) + ' 기준 · 지금 정가와 같음';
    }
    setText('beauty-recommended-note', gapNote);
    renderNotes('beauty-notes', result.warnings);

    setText(
      'beauty-live',
      (result.price <= 0 ? '정가를 입력하세요.' : '시간당 공헌이익 ' + won(result.hourly) + ', 판정 ' + result.verdict + '.') +
        ' 목표 마진 권장 정가 ' + (result.recommendedPrice === null ? '없음' : won(result.recommendedPrice)) + '.'
    );

    return result;
  }

  /* ---------- 5번 탭 ---------- */

  var CAFE_VERDICT_CLASS = {
    '여유': 'is-good',
    '양호': 'is-ok',
    '주의': 'is-warn',
    '위험': 'is-bad',
    '적자': 'is-bad'
  };

  function cafeDays(value) {
    return (Math.round(value * 10) / 10).toFixed(1);
  }

  function cafeRate(value) {
    return pct(value, 1).replace('.0%', '%');
  }

  function renderCafe() {
    var result = KRCalc.cafe({
      price: val('cafe-price', 0),
      recipeCost: val('cafe-recipe', 0),
      lossRate: val('cafe-loss', 10),
      deliveryRate: val('cafe-delivery', 12),
      packaging: val('cafe-packaging', 0),
      fixedCost: val('cafe-fixed', 0),
      targetProfit: val('cafe-target', 0),
      priceIncludesVat: val('cafe-vat', 'include') !== 'exclude'
    });

    if (result.price <= 0) {
      setText('cafe-headline', '판매가를 입력하세요');
      setText('cafe-headline-sub', '메뉴 판매가를 넣으면 건당 공헌이익과 손익분기 잔수가 나옵니다');
    } else {
      setText('cafe-headline', won(result.contribution));
      setText(
        'cafe-headline-sub',
        '판매가 ' + won(result.price) + ' · 변동비 ' + won(result.variableCost) +
          ' · 공헌이익률 ' + pct(result.contributionRate * 100, 1)
      );
    }
    setText('cafe-verdict', result.verdict);
    var verdictEl = $('cafe-verdict');
    if (verdictEl) {
      verdictEl.className = 'verdict' + (result.verdict === '–' ? '' : ' ' + (CAFE_VERDICT_CLASS[result.verdict] || 'is-bad'));
    }

    setText('cafe-price-val', won(result.price));
    setText('cafe-price-note', result.priceIncludesVat ? '부가세 포함 · 고객 결제액' : '부가세 별도 · 공급가액 기준');
    setText('cafe-supply', won(result.supply));
    setText('cafe-supply-note', result.priceIncludesVat ? won(result.price) + ' ÷ 1.1' : '부가세 별도라 판매가가 곧 순매출');
    setText('cafe-recipe-val', won(result.recipeCost));
    setText('cafe-material', won(result.material));
    setText(
      'cafe-material-note',
      '로스 ' + cafeRate(result.lossRate * 100) + ' 반영 · ' + won(result.recipeCost) +
        ' ÷ (1 − ' + cafeRate(result.lossRate * 100) + ')'
    );
    setText('cafe-delivery-fee', won(result.deliveryFee));
    setText(
      'cafe-delivery-note',
      '결제액의 ' + cafeRate(result.deliveryRate * 100) + (result.priceIncludesVat ? '' : ' (판매가 × 1.1 기준)')
    );
    setText('cafe-packaging-val', won(result.packaging));
    setText('cafe-variable', won(result.variableCost));
    setText(
      'cafe-variable-note',
      '재료 ' + won(result.material) + ' + 배달 ' + won(result.deliveryFee) + ' + 포장 ' + won(result.packaging)
    );
    setText('cafe-contribution', won(result.contribution));
    setText('cafe-contribution-note', '공헌이익률 ' + pct(result.contributionRate * 100, 1));

    if (result.breakEvenUnits === null) {
      setText('cafe-breakeven', '–');
      setText('cafe-breakeven-note', '공헌이익이 0 이하면 팔수록 손해라 손익분기가 없습니다');
      setText('cafe-breakeven-revenue', '–');
      setText('cafe-breakeven-revenue-note', '판매가·원가·수수료를 먼저 조정하세요');
      setText('cafe-target-units', '–');
      setText('cafe-target-note', '공헌이익이 0 이하면 목표 이익도 만들 수 없습니다');
      setText('cafe-target-revenue', '–');
      setText('cafe-target-revenue-note', '월 고정비와 목표 이익 기준');
    } else {
      setText('cafe-breakeven', comma(result.breakEvenUnits) + '잔');
      setText(
        'cafe-breakeven-note',
        '월 고정비 ' + won(result.fixedCost) + ' ÷ ' + won(result.contribution) + ' · 하루 ' + cafeDays(result.breakEvenPerDay) + '잔'
      );
      setText('cafe-breakeven-revenue', won(result.breakEvenRevenue));
      setText('cafe-breakeven-revenue-note', '하루 ' + cafeDays(result.breakEvenPerDay) + '잔 × ' + won(result.price));
      setText('cafe-target-units', comma(result.targetUnits) + '잔');
      setText(
        'cafe-target-note',
        '목표 월 이익 ' + won(result.targetProfit) + ' 포함 · 하루 ' + cafeDays(result.targetPerDay) + '잔'
      );
      setText('cafe-target-revenue', won(result.targetRevenue));
      setText('cafe-target-revenue-note', '월 고정비 ' + won(result.fixedCost) + ' + 목표 이익 ' + won(result.targetProfit));
    }
    renderNotes('cafe-notes', result.warnings);

    setText(
      'cafe-live',
      (result.price <= 0 ? '판매가를 입력하세요.' : '건당 공헌이익 ' + won(result.contribution) + ', 판정 ' + result.verdict + '.') +
        (result.breakEvenUnits === null
          ? ' 손익분기 없음.'
          : ' 손익분기 월 ' + comma(result.breakEvenUnits) + '잔, 하루 ' + cafeDays(result.breakEvenPerDay) + '잔.')
    );

    return result;
  }

  /* ---------- 6번 탭: 고정비 절약 ---------- */

  function readFixedInputs() {
    return {
      telecom: val('fixed-telecom', 0),
      subscription: val('fixed-sub', 0),
      insurance: val('fixed-insurance', 0),
      debt: val('fixed-debt', 0),
      utility: val('fixed-utility', 0),
      cutRate: val('fixed-cut', 20),
      annualReturn: val('fixed-return', 4)
    };
  }

  function renderFixed() {
    if (!$('panel-fixed-cost')) return;
    var result = KRCalc.fixedCost(readFixedInputs());

    if (result.monthlyTotal <= 0) {
      setText('fixed-headline', '금액을 입력하세요');
      setText('fixed-headline-sub', '월 고정비 항목을 넣으면 월·연 절감액을 계산합니다');
    } else {
      setText('fixed-headline', won(result.monthlySave));
      setText(
        'fixed-headline-sub',
        '월 고정비 ' + won(result.monthlyTotal) + ' × ' + pct(result.cutRate * 100, 0) +
          ' · 연 ' + won(result.annualSave) + ' 절감'
      );
    }

    setText('fixed-monthly-total', won(result.monthlyTotal));
    setText('fixed-monthly-total-note', '다섯 항목 합계');
    setText('fixed-annual-total', won(result.annualTotal));
    setText('fixed-annual-total-note', '월 고정비 × 12');
    setText('fixed-monthly-save', won(result.monthlySave));
    setText('fixed-monthly-save-note', '절감률 ' + pct(result.cutRate * 100, 0));
    setText('fixed-annual-save', won(result.annualSave));
    setText('fixed-annual-save-note', '월 절감액 × 12');
    setText('fixed-after-monthly', won(result.afterMonthly));
    setText('fixed-after-monthly-note', '지금 월 고정비에서 ' + won(result.monthlySave) + '을 뺀 금액');
    setText('fixed-three-year', won(result.threeYearSimple));
    setText('fixed-three-year-note', '연 절감액 ' + won(result.annualSave) + ' × 3년');
    setText('fixed-one-year-fv', won(result.oneYearGrown));
    setText('fixed-one-year-fv-note', '매달 절감액 적립 · 연 ' + pct(result.annualReturn * 100, 1) + ' 운용');
    setText('fixed-three-year-fv', won(result.threeYearGrown));
    setText('fixed-three-year-fv-note', '매달 절감액 적립 · 연 ' + pct(result.annualReturn * 100, 1) + ' 운용 3년');

    if (result.topName) {
      setText('fixed-top', result.topName);
      setText('fixed-top-note', won(result.topAmount) + ' · 월 고정비의 ' + pct(result.topShare * 100, 1));
    } else {
      setText('fixed-top', '–');
      setText('fixed-top-note', '금액을 입력하면 가장 큰 항목을 보여 줍니다');
    }

    renderNotes('fixed-notes', result.warnings);
    applyDynamicCta({
      kicker: 'fixed-dynamic-kicker',
      title: 'fixed-dynamic-title',
      note: 'fixed-dynamic-note',
      link: 'fixed-dynamic-link',
      line: 'fixed-cta-dynamic'
    }, KRCalc.fixedCta(result));

    setText(
      'fixed-live',
      result.monthlyTotal <= 0
        ? '월 고정비 금액을 입력하세요.'
        : '월 절감액 ' + won(result.monthlySave) + ', 연 ' + won(result.annualSave) + '. 3년 운용 시 약 ' + won(result.threeYearGrown) + '.'
    );

    return result;
  }

  /* ---------- 초기화 ---------- */

  /* ---------- 리드 마그넷 링크 ----------
     래피드에 0원 무료 자료가 올라오면 아래 한 줄만 그 상품 URL로 바꾸면
     페이지의 모든 [data-lead-url] 배너가 함께 바뀐다. */
  var LEAD_MAGNET_URL = 'https://www.latpeed.com/products/TeXQn';

  function wireLeadMagnets() {
    var banners = document.querySelectorAll('[data-lead-url]');
    for (var i = 0; i < banners.length; i++) {
      banners[i].setAttribute('href', LEAD_MAGNET_URL);
    }
  }

  function init() {
    wireLeadMagnets();
    var tablist = $('tabs');
    var buttons = {};
    for (var i = 0; i < TABS.length; i++) {
      var item = TABS[i];
      var button = $(item.tab);
      buttons[item.key] = button;
      if (!button) continue;
      (function (key) {
        button.addEventListener('click', function () {
          activate(key, true);
        });
        button.addEventListener('keydown', function (event) {
          var keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
          if (!event || keys.indexOf(event.key) === -1) return;
          if (event.preventDefault) event.preventDefault();
          var order = ['tax', 'seller', 'landlord', 'beauty', 'cafe', 'fixed-cost'];
          var index = order.indexOf(key);
          if (event.key === 'ArrowRight') index = (index + 1) % order.length;
          if (event.key === 'ArrowLeft') index = (index - 1 + order.length) % order.length;
          if (event.key === 'Home') index = 0;
          if (event.key === 'End') index = order.length - 1;
          activate(order[index], true);
          if (buttons[order[index]] && buttons[order[index]].focus) buttons[order[index]].focus();
        });
      })(item.key);
    }

    if (tablist) {
      activate(currentTool(), false);
    }

    var liveInputs = [
      'tax-type', 'tax-sales', 'tax-sales-vat', 'tax-purchases', 'tax-expense-rate',
      'tax-business-rate', 'tax-withholding', 'tax-deduction'
    ];
    var sellerInputs = [
      'seller-price', 'seller-cost', 'seller-shipping', 'seller-rate', 'seller-vat-mode',
      'seller-ad', 'seller-volume', 'seller-margin'
    ];
    var rentInputs = [
      'rent-deposit', 'rent-monthly', 'rent-expense', 'rent-units', 'rent-other',
      'rent-registered', 'rent-expense-mode', 'rent-deduction'
    ];
    var beautyInputs = [
      'beauty-price', 'beauty-minutes', 'beauty-material', 'beauty-card',
      'beauty-incentive-rate', 'beauty-hourly-target', 'beauty-margin', 'beauty-vat'
    ];
    var cafeInputs = [
      'cafe-price', 'cafe-vat', 'cafe-recipe', 'cafe-loss', 'cafe-delivery',
      'cafe-packaging', 'cafe-fixed', 'cafe-target'
    ];
    var fixedInputs = [
      'fixed-telecom', 'fixed-sub', 'fixed-insurance', 'fixed-debt', 'fixed-utility',
      'fixed-cut', 'fixed-return'
    ];

    function bind(ids, render) {
      for (var index = 0; index < ids.length; index++) {
        var el = $(ids[index]);
        if (!el) continue;
        el.addEventListener('input', render);
        el.addEventListener('change', render);
      }
    }

    bind(liveInputs, renderTax);
    bind(sellerInputs, renderSeller);
    bind(rentInputs, renderRent);
    bind(beautyInputs, renderBeauty);
    bind(cafeInputs, renderCafe);
    bind(fixedInputs, renderFixed);

    var channelSelect = $('seller-channel');
    if (channelSelect) {
      channelSelect.addEventListener('change', function () {
        var channel = KRCalc.channel(channelSelect.value);
        var rateInput = $('seller-rate');
        if (rateInput) rateInput.value = String(channel.rate);
        renderSeller();
      });
    }

    var resets = [
      {
        id: 'tax-reset',
        values: {
          'tax-type': 'freelance',
          'tax-sales': '5000000',
          'tax-sales-vat': 'include',
          'tax-purchases': '800000',
          'tax-expense-rate': '70',
          'tax-business-rate': '15',
          'tax-withholding': '3.3',
          'tax-deduction': '1500000'
        },
        render: renderTax
      },
      {
        id: 'seller-reset',
        values: {
          'seller-price': '29900',
          'seller-cost': '9800',
          'seller-shipping': '3000',
          'seller-channel': 'smartstore-young',
          'seller-rate': '4.947',
          'seller-vat-mode': 'include',
          'seller-ad': '4000',
          'seller-volume': '100',
          'seller-margin': '20'
        },
        render: renderSeller
      },
      {
        id: 'rent-reset',
        values: {
          'rent-deposit': '100000000',
          'rent-monthly': '1200000',
          'rent-expense': '250000',
          'rent-units': '2',
          'rent-other': '20000000',
          'rent-registered': 'no',
          'rent-expense-mode': 'actual',
          'rent-deduction': '1500000'
        },
        render: renderRent
      },
      {
        id: 'beauty-reset',
        values: {
          'beauty-price': '45000',
          'beauty-minutes': '60',
          'beauty-material': '4700',
          'beauty-card': '2.2',
          'beauty-incentive-rate': '10',
          'beauty-hourly-target': '25000',
          'beauty-margin': '25',
          'beauty-vat': 'include'
        },
        render: renderBeauty
      },
      {
        id: 'cafe-reset',
        values: {
          'cafe-price': '4500',
          'cafe-vat': 'include',
          'cafe-recipe': '1200',
          'cafe-loss': '10',
          'cafe-delivery': '12',
          'cafe-packaging': '250',
          'cafe-fixed': '4200000',
          'cafe-target': '2500000'
        },
        render: renderCafe
      },
      {
        id: 'fixed-reset',
        values: {
          'fixed-telecom': '140000',
          'fixed-sub': '60000',
          'fixed-insurance': '220000',
          'fixed-debt': '200000',
          'fixed-utility': '160000',
          'fixed-cut': '20',
          'fixed-return': '4'
        },
        render: renderFixed
      }
    ];

    for (var r = 0; r < resets.length; r++) {
      (function (spec) {
        var button = $(spec.id);
        if (!button) return;
        button.addEventListener('click', function () {
          for (var key in spec.values) {
            if (!Object.prototype.hasOwnProperty.call(spec.values, key)) continue;
            var el = $(key);
            if (el) el.value = spec.values[key];
          }
          spec.render();
        });
      })(resets[r]);
    }

    /* 전용 페이지(/kr/tax/ 등)에는 한 패널만 있으므로 있는 것만 그린다 */
    if ($('panel-tax')) renderTax();
    if ($('panel-seller')) renderSeller();
    if ($('panel-landlord')) renderRent();
    if ($('panel-beauty')) renderBeauty();
    if ($('panel-cafe')) renderCafe();
    if ($('panel-fixed-cost')) renderFixed();

    /* 개인화 리포트: CSV 다운로드와 인쇄/PDF */
    var taxCsv = $('tax-csv');
    if (taxCsv) {
      taxCsv.addEventListener('click', function () {
        var report = KRCalc.taxReport(renderTax());
        downloadText(report.filename, report.csv, 'text/csv;charset=utf-8');
      });
    }
    var taxPrint = $('tax-print');
    if (taxPrint) {
      taxPrint.addEventListener('click', function () {
        var report = KRCalc.taxReport(renderTax());
        openPrintReport(KRCalc.reportHtml(report));
      });
    }
    var fixedCsv = $('fixed-csv');
    if (fixedCsv) {
      fixedCsv.addEventListener('click', function () {
        var report = KRCalc.fixedReport(renderFixed());
        downloadText(report.filename, report.csv, 'text/csv;charset=utf-8');
      });
    }
    var fixedPrint = $('fixed-print');
    if (fixedPrint) {
      fixedPrint.addEventListener('click', function () {
        var report = KRCalc.fixedReport(renderFixed());
        openPrintReport(KRCalc.reportHtml(report));
      });
    }
    var win = root.window || {};
    if (typeof win.addEventListener === 'function') {
      win.addEventListener('afterprint', function () {
        if (document.body && document.body.classList) document.body.classList.remove('is-printing-report');
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
