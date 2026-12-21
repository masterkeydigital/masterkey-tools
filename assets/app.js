/* ============================================================
   MasterKey free calculators
   - pure calculation helpers (Calc) are exposed for tests
   - DOM wiring runs only when the page is present
   ============================================================ */
(function () {
  'use strict';

  var PRESETS = [
    { id: 'netflix', name: 'Netflix', price: 15.49, cycle: 'monthly', category: 'Streaming' },
    { id: 'spotify', name: 'Spotify Premium', price: 11.99, cycle: 'monthly', category: 'Streaming' },
    { id: 'youtube', name: 'YouTube Premium', price: 13.99, cycle: 'monthly', category: 'Streaming' },
    { id: 'disney', name: 'Disney+', price: 9.99, cycle: 'monthly', category: 'Streaming' },
    { id: 'prime', name: 'Amazon Prime', price: 14.99, cycle: 'monthly', category: 'Shopping' },
    { id: 'icloud', name: 'iCloud+', price: 2.99, cycle: 'monthly', category: 'Cloud' },
    { id: 'googleone', name: 'Google One', price: 1.99, cycle: 'monthly', category: 'Cloud' },
    { id: 'dropbox', name: 'Dropbox Plus', price: 11.99, cycle: 'monthly', category: 'Cloud' },
    { id: 'chatgpt', name: 'ChatGPT Plus', price: 20, cycle: 'monthly', category: 'AI' },
    { id: 'claude', name: 'Claude Pro', price: 20, cycle: 'monthly', category: 'AI' },
    { id: 'midjourney', name: 'Midjourney', price: 10, cycle: 'monthly', category: 'AI' },
    { id: 'adobe', name: 'Adobe Creative Cloud', price: 59.99, cycle: 'monthly', category: 'Software' },
    { id: 'm365', name: 'Microsoft 365', price: 99.99, cycle: 'annual', category: 'Software' },
    { id: 'notion', name: 'Notion Plus', price: 10, cycle: 'monthly', category: 'Software' },
    { id: 'gym', name: 'Gym membership', price: 45, cycle: 'monthly', category: 'Membership' }
  ];

  /* Marketplace fee presets: percent of the selling price plus a fixed fee per sale.
     Rates are standard late-2026 figures, editable through Custom. */
  var PLATFORMS = [
    { id: 'etsy', name: 'Etsy', percent: 9.5, fixed: 0.45, note: '6.5% transaction + 3% payment + $0.25 payment fee + $0.20 listing fee' },
    { id: 'gumroad', name: 'Gumroad', percent: 10, fixed: 0, note: '10% flat platform fee' },
    { id: 'payhip', name: 'Payhip', percent: 7.9, fixed: 0.3, note: '5% platform + 2.9% payment + $0.30 payment fee' },
    { id: 'shopify', name: 'Shopify', percent: 2.9, fixed: 0.3, note: '2.9% + $0.30 payment processing; the monthly plan fee is not included' },
    { id: 'custom', name: 'Custom', percent: 10, fixed: 0, note: 'Your own percentage and fixed fee per sale' }
  ];

  /* Eight representative themes from the 24-colour UI token pack. */
  var ICON_THEMES = [
    { id: 'paper-ink', name: 'Paper & Ink', color: '#1F2933', surface: '#F7F5F0' },
    { id: 'slate-frost', name: 'Slate Frost', color: '#334155', surface: '#F1F5F9' },
    { id: 'midnight-indigo', name: 'Midnight Indigo', color: '#312E81', surface: '#EEF2FF' },
    { id: 'forest-moss', name: 'Forest Moss', color: '#1F3D2B', surface: '#F3F6EF' },
    { id: 'terracotta-clay', name: 'Terracotta Clay', color: '#7C2D12', surface: '#FBF1E8' },
    { id: 'rose-quartz', name: 'Rose Quartz', color: '#9D174D', surface: '#FDF2F6' },
    { id: 'ocean-teal', name: 'Ocean Teal', color: '#0F4C5C', surface: '#EFF8F7' },
    { id: 'mustard-field', name: 'Mustard Field', color: '#5B4A16', surface: '#FAF6E9' }
  ];

  /* 24 of the 300 icons from the MasterKey SVG pack: 2-3 from each of the 10 categories. */
  var SAMPLE_ICONS = [
    { name: "home", category: "UI & Navigation", body: "<path d=\"M3.2 10.4 12 3.4l8.8 7v7.4a2 2 0 0 1-2 2h-4.3v-6.1H9.5v6.1H5.2a2 2 0 0 1-2-2z\"/>" },
    { name: "search", category: "UI & Navigation", body: "<circle cx=\"10.6\" cy=\"10.6\" r=\"6.3\"/><path d=\"M15.2 15.2L20.4 20.4\"/>" },
    { name: "settings-gear", category: "UI & Navigation", body: "<path d=\"M19.4 13.9a7.9 7.9 0 0 0 0-3.8l2-1.5-2-3.5-2.4 1a7.9 7.9 0 0 0-3.3-1.9L13.4 2h-2.8l-.3 2.2a7.9 7.9 0 0 0-3.3 1.9l-2.4-1-2 3.5 2 1.5a7.9 7.9 0 0 0 0 3.8l-2 1.5 2 3.5 2.4-1a7.9 7.9 0 0 0 3.3 1.9l.3 2.2h2.8l.3-2.2a7.9 7.9 0 0 0 3.3-1.9l2.4 1 2-3.5z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>" },
    { name: "wallet", category: "Finance & Commerce", body: "<rect x=\"2.8\" y=\"5.6\" width=\"18.4\" height=\"12.8\" rx=\"2.8\"/><path d=\"M15.4 10.3h5.8v3.5h-5.8a1.75 1.75 0 0 1 0-3.5z\"/><circle cx=\"17.4\" cy=\"12.05\" r=\"1.05\" fill=\"currentColor\" stroke=\"none\"/>" },
    { name: "shopping-cart", category: "Finance & Commerce", body: "<path d=\"M2.6 4.4h2.6l2.6 10.6h10.6\"/><path d=\"M6.8 8.6h13.4l-1.9 6.4H8.4\"/><circle cx=\"9.2\" cy=\"19.2\" r=\"1.6\"/><circle cx=\"17\" cy=\"19.2\" r=\"1.6\"/>" },
    { name: "credit-card", category: "Finance & Commerce", body: "<rect x=\"2.6\" y=\"5\" width=\"18.8\" height=\"14\" rx=\"2.8\"/><path d=\"M2.6 9.6L21.4 9.6\"/><path d=\"M6 15.4L9.6 15.4\"/><path d=\"M11.8 15.4L13.4 15.4\"/>" },
    { name: "todo-list-check", category: "Productivity & Notion", body: "<rect x=\"2.8\" y=\"3\" width=\"4.2\" height=\"4.2\" rx=\"1.2\"/><path d=\"M9.4 5.1L21 5.1\"/><rect x=\"2.8\" y=\"10\" width=\"4.2\" height=\"4.2\" rx=\"1.2\"/><path d=\"M9.4 12.1L21 12.1\"/><rect x=\"2.8\" y=\"17\" width=\"4.2\" height=\"4.2\" rx=\"1.2\"/><path d=\"M9.4 19.1L21 19.1\"/>" },
    { name: "kanban-board", category: "Productivity & Notion", body: "<rect x=\"2.8\" y=\"3.8\" width=\"4.4\" height=\"11.8\" rx=\"1.3\"/><rect x=\"9.6\" y=\"3.8\" width=\"4.4\" height=\"15.6\" rx=\"1.3\"/><rect x=\"16.4\" y=\"3.8\" width=\"4.4\" height=\"8.4\" rx=\"1.3\"/>" },
    { name: "folder", category: "Media & Files", body: "<path d=\"M3 7.2a2 2 0 0 1 2-2h4.4l2.2 2.6H19a2 2 0 0 1 2 2v9.2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/>" },
    { name: "file-image", category: "Media & Files", body: "<path d=\"M6 2.8h8.2l4 4v14.4H6z\"/><path d=\"M14.2 2.8v4H18\"/><circle cx=\"9.8\" cy=\"12.2\" r=\"1.4\"/><path d=\"M7.6 18 10.8 14.4 13.2 17 14.8 15.2 16.8 17.8\"/>" },
    { name: "arrow-right", category: "Arrows & Controls", body: "<path d=\"M4 12h16\"/><path d=\"M14.4 6.4 20 12l-5.6 5.6\"/>" },
    { name: "refresh", category: "Arrows & Controls", body: "<path d=\"M20.2 12a8.2 8.2 0 1 1-2.4-5.8\"/><path d=\"M20.4 3.8v5.4h-5.4\"/>" },
    { name: "bar-chart", category: "Charts & Analytics", body: "<path d=\"M2.8 20.6L21.2 20.6\"/><path d=\"M4.4 20.6V12.6\"/><path d=\"M9.4 20.6V6.4\"/><path d=\"M14.4 20.6V15.6\"/><path d=\"M19.4 20.6V9.4\"/>" },
    { name: "pie-chart", category: "Charts & Analytics", body: "<circle cx=\"12\" cy=\"12\" r=\"8.4\"/><path d=\"M12 12V3.6A8.4 8.4 0 0 1 20.4 12z\" fill=\"currentColor\" fill-opacity=\"0.42\"/>" },
    { name: "line-chart", category: "Charts & Analytics", body: "<path d=\"M3.4 20.6L21 20.6\"/><path d=\"M4 16.4 9 11 13.4 14.4 19.8 6.6\"/><circle cx=\"19.8\" cy=\"6.6\" r=\"1.15\" fill=\"currentColor\" stroke=\"none\"/>" },
    { name: "code-brackets", category: "Tech & Dev", body: "<path d=\"M8.4 6.6 3 12l5.4 5.4\"/><path d=\"M15.6 6.6 21 12l-5.4 5.4\"/>" },
    { name: "terminal-window", category: "Tech & Dev", body: "<rect x=\"2.8\" y=\"3.8\" width=\"18.4\" height=\"16.4\" rx=\"2.4\"/><path d=\"M6.6 8.6 9.8 11.8 6.6 15\"/><path d=\"M11.4 15.6L17 15.6\"/>" },
    { name: "chat-bubble", category: "Communication", body: "<path d=\"M4.2 4.4h15.6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9.4l-5.2 4v-4H4.2a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z\"/>" },
    { name: "mail-envelope", category: "Communication", body: "<rect x=\"2.8\" y=\"5.4\" width=\"18.4\" height=\"13.2\" rx=\"2.2\"/><path d=\"M3.6 6.8 12 13.4l8.4-6.6\"/>" },
    { name: "clock", category: "Time & Weather", body: "<circle cx=\"12\" cy=\"12\" r=\"8.6\"/><path d=\"M12 6.8V12l3.8 2.4\"/>" },
    { name: "calendar", category: "Time & Weather", body: "<rect x=\"3.2\" y=\"5.2\" width=\"17.6\" height=\"15.2\" rx=\"2.2\"/><path d=\"M3.2 10L20.8 10\"/><path d=\"M8 2.8L8 7\"/><path d=\"M16 2.8L16 7\"/>" },
    { name: "heart", category: "Lifestyle & Misc", body: "<path d=\"M12 20.4S3.4 15 3.4 9.2a4.7 4.7 0 0 1 8.6-2.7 4.7 4.7 0 0 1 8.6 2.7c0 5.8-8.6 11.2-8.6 11.2z\"/>" },
    { name: "coffee-cup", category: "Lifestyle & Misc", body: "<path d=\"M4.4 8h12.2v7.8a4.6 4.6 0 0 1-4.6 4.6H9a4.6 4.6 0 0 1-4.6-4.6z\"/><path d=\"M16.6 9.8h1.6a2.6 2.6 0 0 1 0 5.2h-1.6\"/><path d=\"M8.2 3.4v2.2\"/><path d=\"M12.4 2.8v2.8\"/><path d=\"M3.6 20.8L18 20.8\"/>" },
    { name: "paw-print", category: "Lifestyle & Misc", body: "<ellipse cx=\"12\" cy=\"15.8\" rx=\"4\" ry=\"3.5\"/><ellipse cx=\"7.6\" cy=\"10.2\" rx=\"1.7\" ry=\"2.1\"/><ellipse cx=\"11\" cy=\"8.2\" rx=\"1.7\" ry=\"2.1\"/><ellipse cx=\"14.6\" cy=\"8.2\" rx=\"1.7\" ry=\"2.1\"/><ellipse cx=\"17\" cy=\"10.4\" rx=\"1.7\" ry=\"2.1\"/>" }
  ];

  /* ---------- calculations ---------- */

  function clampNumber(value, min, max, fallback) {
    var n = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(n)) return fallback;
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function monthlyCost(item) {
    var price = clampNumber(item && item.price, 0, 1000000, 0);
    return item && item.cycle === 'annual' ? price / 12 : price;
  }

  function annualCost(item) {
    return monthlyCost(item) * 12;
  }

  /* Future value of paying `annual` spread over twelve months, for `years`,
     at a nominal annual rate compounded monthly. */
  function opportunityCost(annual, rate, years) {
    var total = years * 12;
    var monthly = annual / 12;
    var i = (rate || 0) / 12;
    if (i <= 0) return monthly * total;
    return monthly * ((Math.pow(1 + i, total) - 1) / i);
  }

  function subscriptionTotals(items, rate, years) {
    var list = items || [];
    var span = years || 5;
    var annual = 0;
    var i;
    for (i = 0; i < list.length; i++) {
      annual += annualCost(list[i]);
    }
    return {
      count: list.length,
      annual: annual,
      monthly: annual / 12,
      fiveNominal: annual * span,
      fiveInvested: opportunityCost(annual, rate || 0, span),
      trim: annual * 0.2,
      trimFive: annual * 0.2 * span
    };
  }

  function rankedItems(items) {
    var list = (items || []).map(function (item) {
      return { id: item.id, name: item.name, price: item.price, cycle: item.cycle, category: item.category, _annual: annualCost(item) };
    });
    list.sort(function (a, b) {
      return b._annual - a._annual;
    });
    return list;
  }

  /* Freelance: tax is charged on profit (revenue minus expenses). */
  function freelancePlan(input) {
    var net = clampNumber(input && input.net, 0, 10000000, 0);
    var hours = clampNumber(input && input.hours, 0, 168, 0);
    var weeks = clampNumber(input && input.weeks, 0, 52, 0);
    var exp = clampNumber(input && input.exp, 0, 100, 0) / 100;
    var tax = clampNumber(input && input.tax, 0, 100, 0) / 100;

    var billable = hours * weeks;
    var keepFactor = (1 - exp) * (1 - tax);
    var result = {
      net: net,
      hours: hours,
      weeks: weeks,
      exp: exp,
      tax: tax,
      billable: billable,
      valid: true,
      reason: '',
      revenue: 0,
      hourly: 0,
      hourlyRounded: 0,
      profit: 0,
      taxAnnual: 0,
      taxMonthly: 0,
      expenses: 0,
      netPerHour: 0,
      shares: { exp: 0, tax: 0, net: 0 }
    };

    if (billable <= 0) {
      result.valid = false;
      result.reason = 'hours';
      return result;
    }
    if (keepFactor < 0.02) {
      result.valid = false;
      result.reason = 'rates';
      return result;
    }

    result.revenue = net / keepFactor;
    result.hourly = result.revenue / billable;
    result.hourlyRounded = Math.ceil(result.hourly / 5) * 5;
    result.profit = result.revenue * (1 - exp);
    result.taxAnnual = result.profit * tax;
    result.taxMonthly = result.taxAnnual / 12;
    result.expenses = result.revenue * exp;
    result.netPerHour = net / billable;
    result.shares = {
      exp: exp,
      tax: (1 - exp) * tax,
      net: keepFactor
    };
    return result;
  }

  /* Emergency fund & debt payoff. Month one is January 2027. */
  var MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* Months needed to clear `balance` at `payment` a month, with monthly interest
     `monthlyRate` (APR / 12). Returns null when the payment never covers the
     interest, and 0 when there is nothing to pay. */
  function payoffMonths(balance, payment, monthlyRate) {
    var b = clampNumber(balance, 0, 10000000, 0);
    var m = clampNumber(payment, 0, 1000000, 0);
    var i = clampNumber(monthlyRate, 0, 1, 0);
    if (b <= 0) return 0;
    if (m <= 0) return null;
    if (i <= 0) return b / m;
    if (m <= b * i) return null;
    return -Math.log(1 - (i * b) / m) / Math.log(1 + i);
  }

  function monthAfter(startYear, startMonth, offset) {
    var total = startMonth + offset;
    var year = startYear + Math.floor(total / 12);
    var month = ((total % 12) + 12) % 12;
    return { year: year, month: month, label: MONTH_NAMES[month] + ' ' + year };
  }

  function emergencyPlan(input) {
    var expenses = clampNumber(input && input.expenses, 0, 1000000, 0);
    var cover = clampNumber(input && input.cover, 1, 60, 6);
    var saved = clampNumber(input && input.saved, 0, 10000000, 0);
    var monthly = clampNumber(input && input.monthly, 0, 1000000, 0);
    var debtBalance = clampNumber(input && input.debtBalance, 0, 10000000, 0);
    var debtApr = clampNumber(input && input.debtApr, 0, 100, 0) / 100;

    var target = expenses * cover;
    var shortfall = Math.max(0, target - saved);
    var funded = shortfall <= 1e-9;
    var plan = {
      expenses: expenses,
      cover: cover,
      saved: saved,
      monthly: monthly,
      debtBalance: debtBalance,
      debtApr: debtApr,
      target: target,
      shortfall: shortfall,
      funded: funded,
      progress: target > 0 ? Math.min(1, saved / target) : (funded ? 1 : 0),
      valid: true,
      reason: '',
      monthsToGoal: 0,
      goalYear: 0,
      goalMonth: 0,
      goalLabel: '',
      debt: {
        hasDebt: debtBalance > 0,
        viable: false,
        payoffMonths: 0,
        payoffMonthsCeil: 0,
        debtFirstInterest: 0,
        fundFirstInterest: 0,
        fundFirstViable: false,
        interestSaved: 0,
        totalMonths: 0
      }
    };

    if (expenses <= 0) {
      plan.valid = false;
      plan.reason = 'expenses';
      return plan;
    }
    if (shortfall > 0 && monthly <= 0) {
      plan.valid = false;
      plan.reason = 'monthly';
      return plan;
    }

    if (!funded) {
      plan.monthsToGoal = Math.max(1, Math.ceil(shortfall / monthly - 1e-9));
      var goal = monthAfter(2027, 0, plan.monthsToGoal - 1);
      plan.goalYear = goal.year;
      plan.goalMonth = goal.month;
      plan.goalLabel = goal.label;
    }

    var d = plan.debt;
    if (d.hasDebt && monthly > 0) {
      var i = debtApr / 12;
      var nDebtFirst = payoffMonths(debtBalance, monthly, i);
      if (nDebtFirst !== null) {
        d.viable = true;
        d.payoffMonths = nDebtFirst;
        d.payoffMonthsCeil = Math.ceil(nDebtFirst - 1e-9);
        d.debtFirstInterest = Math.max(0, monthly * nDebtFirst - debtBalance);
        d.totalMonths = nDebtFirst + (funded ? 0 : shortfall / monthly);

        var fundMonths = funded ? 0 : shortfall / monthly;
        var grown = debtBalance * Math.pow(1 + i, fundMonths);
        var nFundFirst = payoffMonths(grown, monthly, i);
        if (nFundFirst !== null) {
          d.fundFirstViable = true;
          d.fundFirstInterest = Math.max(0, monthly * nFundFirst - debtBalance);
          d.interestSaved = Math.max(0, d.fundFirstInterest - d.debtFirstInterest);
        }
      }
    }
    return plan;
  }

  /* ---------- seller margin & platform fees ---------- */

  function platformById(id) {
    for (var i = 0; i < PLATFORMS.length; i++) {
      if (PLATFORMS[i].id === id) return PLATFORMS[i];
    }
    return PLATFORMS[0];
  }

  /* Seller margin model. The list price is what the shop shows; the discount is
     taken off it to get the selling price the buyer pays.
       fee    = selling price x platform % + fixed fee
       profit = selling price - fee - ad spend - product cost
     Working backwards for a target margin m or a target profit T:
       P = (fixed + cost) / (1 - platform % - ad % - m)
       P = (T + fixed + cost) / (1 - platform % - ad %)
       list price = P / (1 - discount %) */
  function sellerPlan(input) {
    var data = input || {};
    var platform = platformById(data.platform || 'etsy');
    var custom = platform.id === 'custom';
    var percent = custom ? clampNumber(data.customPercent, 0, 100, platform.percent) : platform.percent;
    var fixed = custom ? clampNumber(data.customFixed, 0, 1000000, platform.fixed) : platform.fixed;
    var rate = percent / 100;
    var cost = clampNumber(data.cost, 0, 10000000, 0);
    var adRate = clampNumber(data.adPct, 0, 100, 0) / 100;
    var discountRate = clampNumber(data.discountPct, 0, 100, 0) / 100;
    var targetMarginRate = clampNumber(data.targetMarginPct, 0, 100, 0) / 100;
    var mode = data.mode === 'profit' ? 'profit' : 'price';
    var listPrice = clampNumber(data.price, 0, 10000000, 0);
    var targetProfit = clampNumber(data.targetProfit, 0, 10000000, 0);
    var keepAfterDiscount = 1 - discountRate;
    var variableKeep = 1 - rate - adRate;

    var plan = {
      platform: platform.id,
      platformName: platform.name,
      percent: percent,
      fixed: fixed,
      cost: cost,
      adRate: adRate,
      discountRate: discountRate,
      targetMarginRate: targetMarginRate,
      mode: mode,
      valid: true,
      reason: '',
      listPrice: 0,
      sellingPrice: 0,
      discountAmount: 0,
      platformFee: 0,
      adSpend: 0,
      netPayout: 0,
      netProfit: 0,
      netMargin: 0,
      effectiveFeeRate: 0,
      targetProfit: targetProfit,
      recommendedValid: false,
      recommendedReason: '',
      recommendedSellingPrice: 0,
      recommendedListPrice: 0,
      shares: { fee: 0, ad: 0, cost: 0, profit: 0 }
    };

    if (keepAfterDiscount <= 1e-9) {
      plan.valid = false;
      plan.reason = 'discount';
      return plan;
    }
    if (variableKeep <= 1e-9) {
      plan.valid = false;
      plan.reason = 'rates';
      return plan;
    }

    if (mode === 'profit') {
      plan.sellingPrice = (targetProfit + fixed + cost) / variableKeep;
      plan.listPrice = plan.sellingPrice / keepAfterDiscount;
    } else {
      if (listPrice <= 0) {
        plan.valid = false;
        plan.reason = 'price';
        return plan;
      }
      plan.listPrice = listPrice;
      plan.sellingPrice = listPrice * keepAfterDiscount;
    }
    if (!isFinite(plan.sellingPrice) || plan.sellingPrice <= 0) {
      plan.valid = false;
      plan.reason = 'price';
      return plan;
    }

    plan.discountAmount = plan.listPrice - plan.sellingPrice;
    plan.platformFee = plan.sellingPrice * rate + fixed;
    plan.adSpend = plan.sellingPrice * adRate;
    plan.netPayout = plan.sellingPrice - plan.platformFee;
    plan.netProfit = plan.sellingPrice - plan.platformFee - plan.adSpend - cost;
    plan.netMargin = plan.netProfit / plan.sellingPrice;
    plan.effectiveFeeRate = plan.platformFee / plan.sellingPrice;
    plan.shares = {
      fee: plan.platformFee / plan.sellingPrice,
      ad: plan.adSpend / plan.sellingPrice,
      cost: cost / plan.sellingPrice,
      profit: plan.netProfit / plan.sellingPrice
    };

    var marginKeep = 1 - rate - adRate - targetMarginRate;
    if (marginKeep > 1e-9) {
      plan.recommendedValid = true;
      plan.recommendedSellingPrice = (fixed + cost) / marginKeep;
      plan.recommendedListPrice = plan.recommendedSellingPrice / keepAfterDiscount;
    } else {
      plan.recommendedReason = 'margin';
    }
    return plan;
  }

  /* ---------- airbnb & short-term rental profit ----------
     A month of a short-term rental, in the order a host experiences it:
       booked nights = nights open x occupancy
       stays         = booked nights / average stay
       gross         = booked nights x ADR + stays x cleaning fee charged
       platform fee  = gross x platform %
       costs         = stays x cleaning cost + monthly fixed costs
       net profit    = gross - platform fee - costs
     Break-even occupancy solves net profit = 0 for occupancy. Every booked
     night adds ADR x (1 - fee) and its share of the cleaning margin, so with
       c = ADR x (1 - fee) + (cleaning fee x (1 - fee) - cleaning cost) / stay
     the break-even point is fixed costs / (nights open x c). When c is zero or
     negative no occupancy ever covers the fixed costs. */
  function airbnbPlan(input) {
    var data = input || {};
    var adr = clampNumber(data.adr, 0, 100000, 0);
    var occupancyRate = clampNumber(data.occupancyPct, 0, 100, 0) / 100;
    var nightsOpen = clampNumber(data.nightsOpen, 0, 31, 0);
    var feeRate = clampNumber(data.platformFeePct, 0, 100, 0) / 100;
    var cleaningFee = clampNumber(data.cleaningFee, 0, 100000, 0);
    var cleaningCost = clampNumber(data.cleaningCost, 0, 100000, 0);
    var stayNights = clampNumber(data.stayNights, 0, 31, 0);
    var rent = clampNumber(data.rent, 0, 1000000, 0);
    var utilities = clampNumber(data.utilities, 0, 1000000, 0);
    var other = clampNumber(data.other, 0, 1000000, 0);

    var plan = {
      adr: adr,
      occupancyRate: occupancyRate,
      nightsOpen: nightsOpen,
      feeRate: feeRate,
      cleaningFee: cleaningFee,
      cleaningCost: cleaningCost,
      stayNights: stayNights,
      rent: rent,
      utilities: utilities,
      other: other,
      fixedCosts: rent + utilities + other,
      valid: true,
      reason: '',
      bookedNights: 0,
      stays: 0,
      roomRevenue: 0,
      cleaningRevenue: 0,
      gross: 0,
      platformFee: 0,
      cleaningExpense: 0,
      operatingCosts: 0,
      netProfit: 0,
      netMargin: 0,
      profitPerNight: 0,
      annualNet: 0,
      contributionPerNight: 0,
      breakEvenOccupancy: 0,
      breakEvenNights: 0,
      breakEvenValid: false,
      breakEvenReason: '',
      shares: { fee: 0, cleaning: 0, fixed: 0, profit: 0 }
    };

    if (nightsOpen <= 0) {
      plan.valid = false;
      plan.reason = 'nights';
      return plan;
    }
    if (stayNights <= 0) {
      plan.valid = false;
      plan.reason = 'stay';
      return plan;
    }

    plan.bookedNights = nightsOpen * occupancyRate;
    plan.stays = plan.bookedNights / stayNights;
    plan.roomRevenue = plan.bookedNights * adr;
    plan.cleaningRevenue = plan.stays * cleaningFee;
    plan.gross = plan.roomRevenue + plan.cleaningRevenue;
    plan.platformFee = plan.gross * feeRate;
    plan.cleaningExpense = plan.stays * cleaningCost;
    plan.operatingCosts = plan.cleaningExpense + plan.fixedCosts;
    plan.netProfit = plan.gross - plan.platformFee - plan.operatingCosts;
    plan.netMargin = plan.gross > 0 ? plan.netProfit / plan.gross : 0;
    plan.profitPerNight = plan.bookedNights > 0 ? plan.netProfit / plan.bookedNights : 0;
    plan.annualNet = plan.netProfit * 12;

    var keep = 1 - feeRate;
    plan.contributionPerNight = adr * keep + (cleaningFee * keep - cleaningCost) / stayNights;
    var capacity = nightsOpen * plan.contributionPerNight;
    if (capacity > 1e-9) {
      plan.breakEvenValid = true;
      plan.breakEvenOccupancy = plan.fixedCosts / capacity;
      plan.breakEvenNights = plan.breakEvenOccupancy * nightsOpen;
    } else {
      plan.breakEvenReason = 'contribution';
    }

    if (plan.gross > 0) {
      plan.shares = {
        fee: plan.platformFee / plan.gross,
        cleaning: plan.cleaningExpense / plan.gross,
        fixed: plan.fixedCosts / plan.gross,
        profit: plan.netProfit / plan.gross
      };
    }
    return plan;
  }

  /* ---------- estate & probate distribution ----------
     The whole estate, in the order an executor settles it:
       net estate            = probate assets - debts, claims & admin costs
       distributable residue = net estate - prior advances
       beneficiary amount    = max(0, residue) x share %
     Each beneficiary's share is a percentage of the residue, and the shares
     should add up to 100%. Below 100% the gap is unallocated residue; above
     100% the promises exceed the residue and the gap is reported. When debts,
     costs and advances exceed the assets the residue turns negative and
     nothing is distributed until the gap is closed. */
  function estatePlan(input) {
    var data = input || {};
    var assets = clampNumber(data.assets, 0, 1000000000000, 0);
    var debtsAdmin = clampNumber(data.debtsAdmin, 0, 1000000000000, 0);
    var advances = clampNumber(data.advances, 0, 1000000000000, 0);
    var rawBeneficiaries = data.beneficiaries || [];
    var list = [];
    var sharesTotalPct = 0;
    for (var i = 0; i < 4; i++) {
      var raw = rawBeneficiaries[i] || {};
      var sharePct = clampNumber(raw.sharePct, 0, 100, 0);
      var name = String(raw.name === undefined || raw.name === null ? '' : raw.name).trim().slice(0, 40);
      list.push({
        index: i + 1,
        label: name || ('Beneficiary ' + (i + 1)),
        name: name,
        sharePct: sharePct,
        active: name !== '' || sharePct > 0,
        amount: 0
      });
      sharesTotalPct += sharePct;
    }

    var netEstate = assets - debtsAdmin;
    var residue = netEstate - advances;
    var distributable = residue > 0 ? residue : 0;
    var shortfall = residue < 0 ? -residue : 0;
    var unallocated = distributable * (100 - sharesTotalPct) / 100;

    var plan = {
      valid: true,
      assets: assets,
      debtsAdmin: debtsAdmin,
      advances: advances,
      netEstate: netEstate,
      residue: residue,
      distributable: distributable,
      shortfall: shortfall,
      sharesTotalPct: sharesTotalPct,
      unallocated: unallocated,
      balanced: Math.abs(sharesTotalPct - 100) < 1e-9,
      inputWarning: '',
      beneficiaries: list
    };

    for (var j = 0; j < list.length; j++) {
      list[j].amount = distributable * list[j].sharePct / 100;
    }

    if (shortfall > 0) {
      plan.inputWarning = 'shortfall';
    } else if (sharesTotalPct <= 0) {
      plan.inputWarning = 'noshares';
    } else if (Math.abs(sharesTotalPct - 100) > 1e-9) {
      plan.inputWarning = sharesTotalPct < 100 ? 'under' : 'over';
    }
    return plan;
  }

  /* ---------- contractor bid & job margin ----------
     The bid as a small contractor builds it, matching the workbook's
     Estimate Calculator sheet:
       labor cost   = estimated hours x burdened labor cost rate
       base cost    = labor + materials + subcontractor + other
       contingency  = base cost x contingency %
       direct cost  = base cost + contingency
       overhead     = direct cost x overhead %
       total cost   = direct cost + overhead
       recommended  = total cost / (1 - target margin), rounded up to $5
       margin       = (bid - total cost) / bid
     Verdict: margin < 0 Loss; below target Below target; target + 8
     points or more Strong; otherwise On target. */
  function contractorPlan(input) {
    var data = input || {};
    var hours = clampNumber(data.hours, 0, 10000, 0);
    var laborRate = clampNumber(data.laborRate, 0, 10000, 0);
    var materials = clampNumber(data.materials, 0, 1000000000, 0);
    var subcontractor = clampNumber(data.subcontractor, 0, 1000000000, 0);
    var other = clampNumber(data.other, 0, 1000000000, 0);
    var overheadPct = clampNumber(data.overheadPct, 0, 100, 0);
    var contingencyPct = clampNumber(data.contingencyPct, 0, 100, 0);
    var targetMarginPct = clampNumber(data.targetMarginPct, 0, 95, 0);
    var bid = clampNumber(data.bid, 0, 1000000000, 0);

    var laborCost = hours * laborRate;
    var baseCost = laborCost + materials + subcontractor + other;
    var contingency = baseCost * contingencyPct / 100;
    var directCost = baseCost + contingency;
    var overhead = directCost * overheadPct / 100;
    var totalCost = directCost + overhead;

    var targetMargin = targetMarginPct / 100;
    var recommendedBid = null;
    if (targetMargin < 1) {
      recommendedBid = Math.ceil(totalCost / (1 - targetMargin) / 5) * 5;
    }
    if (recommendedBid === 0) recommendedBid = 0;

    var profit = bid - totalCost;
    var margin = bid > 0 ? profit / bid : 0;
    var strongAt = targetMargin + 0.08;
    var verdict;
    if (bid <= 0) verdict = 'nobid';
    else if (margin < 0) verdict = 'loss';
    else if (margin < targetMargin) verdict = 'below';
    else if (margin >= strongAt) verdict = 'strong';
    else verdict = 'ontarget';

    var warnings = [];
    if (bid > 0 && totalCost > 0 && verdict === 'loss') {
      warnings.push('bidloss');
    } else if (bid > 0 && totalCost > 0 && verdict === 'below') {
      warnings.push('belowtarget');
    }
    if (bid <= 0) {
      warnings.push('nobid');
    }

    return {
      valid: true,
      hours: hours,
      laborRate: laborRate,
      materials: materials,
      subcontractor: subcontractor,
      other: other,
      overheadPct: overheadPct,
      contingencyPct: contingencyPct,
      targetMarginPct: targetMarginPct,
      targetMargin: targetMargin,
      bid: bid,
      laborCost: laborCost,
      baseCost: baseCost,
      contingency: contingency,
      directCost: directCost,
      overhead: overhead,
      totalCost: totalCost,
      recommendedBid: recommendedBid,
      profit: profit,
      margin: margin,
      strongAt: strongAt,
      verdict: verdict,
      warnings: warnings
    };
  }

  /* ---------- SaaS MRR, churn, LTV/CAC & runway ----------
     A one-month slice of a small subscription business:
       MRR              = active customers x ARPU
       new MRR          = new customers x ARPU
       churned MRR      = active customers x monthly churn % x ARPU
       net new MRR      = new MRR - churned MRR
       net MRR growth   = net new MRR / MRR
       next customers   = customers x (1 - churn) + new customers
       LTV              = ARPU x gross margin / monthly churn (null if churn is 0)
       CAC payback      = CAC / (ARPU x gross margin)
       LTV:CAC          = LTV / CAC (null if churn or CAC is 0)
       gross profit     = MRR x gross margin
       net monthly burn = operating costs + new customers x CAC - gross profit
       runway           = cash / net burn (null when net burn is 0 or below: cash-flow positive)
     Verdict: positive (burn <= 0), Strong at 18+ months of runway, Watch at 12+,
     Tight at 6+, Critical below 6. */
  function saasPlan(input) {
    var data = input || {};
    var customers = clampNumber(data.customers, 0, 10000000, 0);
    var arpu = clampNumber(data.arpu, 0, 10000000, 0);
    var newCustomers = clampNumber(data.newCustomers, 0, 10000000, 0);
    var churnPct = clampNumber(data.churnPct, 0, 100, 0);
    var grossMarginPct = clampNumber(data.grossMarginPct, 0, 100, 0);
    var cac = clampNumber(data.cac, 0, 100000000, 0);
    var opex = clampNumber(data.opex, 0, 1000000000, 0);
    var cash = clampNumber(data.cash, 0, 10000000000, 0);

    var churn = churnPct / 100;
    var grossMargin = grossMarginPct / 100;

    var mrr = customers * arpu;
    var newMrr = newCustomers * arpu;
    var churnedMrr = customers * churn * arpu;
    var netNewMrr = newMrr - churnedMrr;
    var growth = mrr > 0 ? netNewMrr / mrr : 0;
    var customersNext = customers * (1 - churn) + newCustomers;
    var grossProfitPerCustomer = arpu * grossMargin;
    var ltv = churn > 0 ? grossProfitPerCustomer / churn : null;
    var ltvCac = (ltv !== null && cac > 0) ? ltv / cac : null;
    var payback = grossProfitPerCustomer > 0 ? cac / grossProfitPerCustomer : null;
    var grossProfit = mrr * grossMargin;
    var acquisitionSpend = newCustomers * cac;
    var netBurn = opex + acquisitionSpend - grossProfit;
    var runway = netBurn > 0 ? cash / netBurn : null;

    var verdict;
    if (netBurn <= 0) verdict = 'positive';
    else if (runway >= 18) verdict = 'strong';
    else if (runway >= 12) verdict = 'watch';
    else if (runway >= 6) verdict = 'tight';
    else verdict = 'critical';

    var warnings = [];
    if (netBurn > 0 && runway < 6) warnings.push('critical');

    return {
      valid: true,
      customers: customers,
      arpu: arpu,
      newCustomers: newCustomers,
      churnPct: churnPct,
      grossMarginPct: grossMarginPct,
      cac: cac,
      opex: opex,
      cash: cash,
      churn: churn,
      grossMargin: grossMargin,
      mrr: mrr,
      newMrr: newMrr,
      churnedMrr: churnedMrr,
      netNewMrr: netNewMrr,
      growth: growth,
      customersNext: customersNext,
      grossProfitPerCustomer: grossProfitPerCustomer,
      ltv: ltv,
      ltvCac: ltvCac,
      payback: payback,
      grossProfit: grossProfit,
      acquisitionSpend: acquisitionSpend,
      netBurn: netBurn,
      runway: runway,
      verdict: verdict,
      warnings: warnings
    };
  }

  /* ---------- personalized report (CSV + print) and dynamic CTA ----------
     Everything runs in the browser: the report is built from the numbers the visitor
     just typed, a CSV is saved with a UTF-8 BOM so Excel opens it without mojibake,
     and the print view is a clean one-page summary built on demand. */

  var DEBT_PLANNER = {
    name: '2027 Debt Snowball, Avalanche & Credit Utilization Payoff Planner',
    shortName: '2027 Debt Snowball planner',
    gumroad: 'https://hennak6.gumroad.com/l/2027-debt-snowball-avalanche-payoff-planner?code=2027LAUNCH',
    payhip: 'https://payhip.com/b/73r9p',
    kofi: 'https://ko-fi.com/s/ebbc797f4b'
  };

  var HABIT_PLANNER = {
    name: '2027 Minimalist Weekly & Habit Planner',
    shortName: '2027 Weekly & Habit Planner',
    gumroad: 'https://hennak6.gumroad.com/l/2027-minimalist-weekly-habit-planner?code=2027LAUNCH',
    payhip: 'https://payhip.com/b/JcB5g',
    kofi: 'https://ko-fi.com/s/a383894771'
  };

  var SAAS_MODEL = {
    name: '2027 Small SaaS, Digital Product & Subscription MRR, Churn, Cohort & Runway Financial Model',
    shortName: '2027 SaaS MRR & Runway Financial Model',
    gumroad: 'https://hennak6.gumroad.com/l/2027-saas-mrr-churn-cohort-runway-model?code=2027LAUNCH',
    payhip: 'https://payhip.com/b/M5WGw',
    kofi: 'https://ko-fi.com/s/24fa79daf9'
  };

  var SAAS_VERDICT_LABEL = {
    positive: 'Cash-flow positive',
    strong: 'Strong',
    watch: 'Watch',
    tight: 'Tight',
    critical: 'Critical'
  };

  function round1(value) {
    return Math.round(value * 10) / 10;
  }

  function csvCell(value) {
    var s = value === null || value === undefined ? '' : String(value);
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  /* UTF-8 BOM + CRLF so Excel on Windows and macOS both read Korean and commas right. */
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
    var html = '<table><thead><tr><th>Item</th><th>Value</th><th>Note</th></tr></thead><tbody>';
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      html += '<tr><td>' + escapeHtml(row[0]) + '</td><td>' + escapeHtml(row[1]) +
        '</td><td>' + escapeHtml(row[2] || '') + '</td></tr>';
    }
    return html + '</tbody></table>';
  }

  function reportHtml(report) {
    var html = '<article class="print-report-doc">';
    html += '<p class="print-report-brand">MasterKey · free calculator · runs in your browser, nothing stored</p>';
    html += '<h1>' + escapeHtml(report.title) + '</h1>';
    html += '<p class="print-report-sub">' + escapeHtml(report.subtitle) + '</p>';
    html += '<h2>Your inputs</h2>' + reportTableHtml(report.inputs);
    html += '<h2>Your results</h2>' + reportTableHtml(report.results);
    if (report.nextStep) {
      html += '<div class="print-report-next"><h2>Next step</h2><p>' + escapeHtml(report.nextStep.text) +
        '</p><p class="print-report-url">' + escapeHtml(report.nextStep.url) + '</p></div>';
    }
    html += '<p class="print-report-foot">Estimates for planning only, not financial advice. Source: ' +
      escapeHtml(report.source) + '</p>';
    html += '</article>';
    return html;
  }

  function reportCsv(metaTitle, inputs, results, nextStep) {
    var rows = [[metaTitle + ' — MasterKey free calculator'], ['Section', 'Metric', 'Value', 'Note']];
    var i;
    for (i = 0; i < inputs.length; i++) rows.push(['Input', inputs[i][0], inputs[i][1], inputs[i][2] || '']);
    for (i = 0; i < results.length; i++) rows.push(['Result', results[i][0], results[i][1], results[i][2] || '']);
    if (nextStep) rows.push(['Next step', nextStep.product, '', nextStep.url]);
    return buildCsv(rows);
  }

  /* Dynamic CTA for the emergency fund & debt payoff panel: the sentence and the button
     change with the visitor's own numbers, while the product links keep the same
     Gumroad ?code=2027LAUNCH / Payhip / Ko-fi rules as the static cards. */
  function emergencyCta(plan) {
    var d = plan.debt;
    if (plan.valid === false) {
      return {
        kind: 'idle',
        kicker: 'Your numbers · next step',
        title: plan.reason === 'expenses'
          ? 'Enter your essential monthly expenses to see your personalised next step.'
          : 'Add a monthly amount to see your personalised next step.',
        note: 'This calculator runs in your browser — nothing you enter is sent or stored.',
        ctaLabel: 'See the 2027 Debt Snowball planner',
        offer: 'Gumroad: $19.90 → $15.92 with code 2027LAUNCH · ends Dec 23',
        product: DEBT_PLANNER.name,
        urls: { gumroad: DEBT_PLANNER.gumroad, payhip: DEBT_PLANNER.payhip, kofi: DEBT_PLANNER.kofi }
      };
    }
    if (d.hasDebt && d.viable) {
      var saved = money(d.interestSaved, 0);
      var months = d.payoffMonthsCeil;
      return {
        kind: 'debt',
        kicker: 'Your numbers · next step',
        title: 'Lock in this ' + saved + ' interest savings — track your ' + months + '-month payoff automatically with the ' + DEBT_PLANNER.shortName + '.',
        note: 'At ' + money(plan.monthly, 0) + ' a month, the ' + money(plan.debtBalance, 0) + ' debt at ' + pct(plan.debtApr, 1) +
          ' APR is cleared in ' + months + (months === 1 ? ' month' : ' months') +
          '. The planner runs Snowball and Avalanche schedules for up to 20 accounts, a what-if simulator and a 0% balance-transfer break-even in one workbook.',
        ctaLabel: 'Track my ' + months + '-month payoff automatically',
        offer: 'Gumroad: $19.90 → $15.92 with code 2027LAUNCH · ends Dec 23',
        product: DEBT_PLANNER.name,
        urls: { gumroad: DEBT_PLANNER.gumroad, payhip: DEBT_PLANNER.payhip, kofi: DEBT_PLANNER.kofi }
      };
    }
    if (d.hasDebt) {
      return {
        kind: 'debt',
        kicker: 'Your numbers · next step',
        title: 'A ' + money(plan.monthly, 0) + ' monthly payment does not cover the ' + pct(plan.debtApr, 1) + ' APR interest on ' + money(plan.debtBalance, 0) + '.',
        note: 'At this rate the ' + money(plan.debtBalance, 0) + ' debt never clears. Raise the monthly amount or check the rate — the ' + DEBT_PLANNER.shortName +
          ' tests extra payments and a 0% balance-transfer break-even so you can see what actually pays it off.',
        ctaLabel: 'Plan the payoff with the ' + DEBT_PLANNER.shortName,
        offer: 'Gumroad: $19.90 → $15.92 with code 2027LAUNCH · ends Dec 23',
        product: DEBT_PLANNER.name,
        urls: { gumroad: DEBT_PLANNER.gumroad, payhip: DEBT_PLANNER.payhip, kofi: DEBT_PLANNER.kofi }
      };
    }
    if (!plan.funded) {
      var monthsLeft = plan.monthsToGoal;
      return {
        kind: 'fund',
        kicker: 'Your numbers · next step',
        title: 'You need ' + money(plan.shortfall, 0) + ' more to reach your ' + plan.cover + '-month fund — ' + monthsLeft + (monthsLeft === 1 ? ' month' : ' months') +
          ' of ' + money(plan.monthly, 0) + ' gets you there in ' + plan.goalLabel + '.',
        note: 'The ' + HABIT_PLANNER.name + ' turns that monthly transfer into a weekly habit you keep, on a 34-page hyperlinked PDF.',
        ctaLabel: 'Keep my ' + monthsLeft + '-month transfer on track',
        offer: 'Gumroad: $9.90 → $7.92 with code 2027LAUNCH · ends Dec 23',
        product: HABIT_PLANNER.name,
        urls: { gumroad: HABIT_PLANNER.gumroad, payhip: HABIT_PLANNER.payhip, kofi: HABIT_PLANNER.kofi }
      };
    }
    return {
      kind: 'fund',
      kicker: 'Your numbers · next step',
      title: 'Your ' + plan.cover + '-month fund (' + money(plan.target, 0) + ') is already covered with ' + money(plan.saved, 0) + ' set aside.',
      note: 'Put the next ' + money(plan.monthly, 0) + ' a month to work on your next goal. The ' + HABIT_PLANNER.name + ' keeps the habit on track.',
      ctaLabel: 'Keep the habit on track',
      offer: 'Gumroad: $9.90 → $7.92 with code 2027LAUNCH · ends Dec 23',
      product: HABIT_PLANNER.name,
      urls: { gumroad: HABIT_PLANNER.gumroad, payhip: HABIT_PLANNER.payhip, kofi: HABIT_PLANNER.kofi }
    };
  }

  function emergencyReport(plan) {
    var d = plan.debt;
    var inputs = [
      ['Essential monthly expenses', Math.round(plan.expenses), 'USD per month'],
      ['Months of cover', plan.cover, 'months'],
      ['Current emergency fund', Math.round(plan.saved), 'USD'],
      ['Monthly amount set aside', Math.round(plan.monthly), 'USD per month'],
      ['High-interest debt balance', Math.round(plan.debtBalance), 'USD'],
      ['Debt APR', round1(plan.debtApr * 100), '%']
    ];
    var results = [
      ['Target emergency fund', Math.round(plan.target), 'USD · ' + plan.cover + ' months of essentials'],
      ['Still to save', Math.round(plan.shortfall), plan.funded ? 'Already funded' : 'USD'],
      ['Time to reach the target', plan.funded ? 0 : plan.monthsToGoal, plan.funded ? 'months · already funded' : 'months · reached ' + plan.goalLabel],
      ['Progress toward the target', round1(plan.progress * 100), '%']
    ];
    if (d.hasDebt && d.viable) {
      results.push(['Debt paid off in', d.payoffMonthsCeil, 'months at ' + money(plan.monthly, 0) + ' a month']);
      results.push(['Interest paid — debt first', Math.round(d.debtFirstInterest), 'USD']);
      results.push(['Interest paid — fund first', Math.round(d.fundFirstInterest), 'USD']);
      results.push(['Debt interest saved by paying debt first', Math.round(d.interestSaved), 'USD']);
    } else if (d.hasDebt) {
      results.push(['Debt payoff', 'Not possible', 'monthly amount does not cover the interest']);
    }
    var cta = emergencyCta(plan);
    var nextStep = { product: cta.product, text: cta.title + ' ' + cta.note, url: cta.urls.gumroad };
    var title = '2027 Emergency Fund & Debt Payoff Plan';
    var subtitle = plan.cover + ' months of ' + money(plan.expenses, 0) + ' essentials → ' + money(plan.target, 0) +
      (plan.funded ? ' · already funded' : ' · ' + plan.monthsToGoal + ' months from Jan 2027 (' + plan.goalLabel + ')') +
      (d.hasDebt && d.viable ? ' · ' + money(d.interestSaved, 0) + ' interest saved' : '');
    return {
      filename: 'masterkey-2027-emergency-fund-plan.csv',
      csv: reportCsv(title, inputs, results, nextStep),
      title: title,
      subtitle: subtitle,
      inputs: inputs,
      results: results,
      nextStep: nextStep,
      source: 'masterkeydigital.github.io/masterkey-tools/tools/emergency-fund/'
    };
  }

  function saasCta(plan) {
    var label = SAAS_VERDICT_LABEL[plan.verdict] || 'Watch';
    if (plan.netBurn <= 0) {
      return {
        kind: 'positive',
        kicker: 'Your numbers · next step',
        title: 'You are cash-flow positive — adding ' + money(-plan.netBurn, 0) + ' a month at ' + saasPct(plan.growth, 1) + ' net MRR growth.',
        note: 'Model the next 24 months before you hire or raise: the ' + SAAS_MODEL.shortName +
          ' runs an MRR bridge, 14-cohort retention, LTV:CAC and payback, a P&L with runway and Base / Upside / Downside scenarios in one workbook.',
        ctaLabel: 'Model the next 24 months',
        offer: 'Gumroad: $24.90 → $19.92 with code 2027LAUNCH · ends Dec 23',
        product: SAAS_MODEL.name,
        urls: { gumroad: SAAS_MODEL.gumroad, payhip: SAAS_MODEL.payhip, kofi: SAAS_MODEL.kofi }
      };
    }
    return {
      kind: 'burn',
      kicker: 'Your numbers · next step',
      title: 'At ' + money(plan.netBurn, 0) + ' net monthly burn you have ' + saasDecimal(plan.runway) + ' months of runway (' + label + ').',
      note: 'See what a change in churn, CAC or pricing does to that date — the ' + SAAS_MODEL.shortName +
        ' runs a 24-month MRR bridge, 14-cohort retention, LTV:CAC and payback, and Base / Upside / Downside scenarios in one workbook.',
      ctaLabel: 'See the 24-month runway model',
      offer: 'Gumroad: $24.90 → $19.92 with code 2027LAUNCH · ends Dec 23',
      product: SAAS_MODEL.name,
      urls: { gumroad: SAAS_MODEL.gumroad, payhip: SAAS_MODEL.payhip, kofi: SAAS_MODEL.kofi }
    };
  }

  function saasReport(plan) {
    var label = SAAS_VERDICT_LABEL[plan.verdict] || 'Watch';
    var inputs = [
      ['Active customers', Math.round(plan.customers), 'customers'],
      ['ARPU', plan.arpu, 'USD per month'],
      ['New customers', Math.round(plan.newCustomers), 'per month'],
      ['Monthly churn', round1(plan.churnPct), '% of customers'],
      ['Gross margin', round1(plan.grossMarginPct), '%'],
      ['CAC', plan.cac, 'USD per new customer'],
      ['Monthly operating costs', plan.opex, 'USD per month'],
      ['Cash in the bank', plan.cash, 'USD']
    ];
    var results = [
      ['Starting MRR', Math.round(plan.mrr), 'USD'],
      ['New MRR', Math.round(plan.newMrr), 'USD'],
      ['Churned MRR', Math.round(plan.churnedMrr), 'USD'],
      ['Net new MRR', Math.round(plan.netNewMrr), 'USD'],
      ['Net MRR growth', round1(plan.growth * 100), '%'],
      ['Customers next month', round1(plan.customersNext), 'customers'],
      ['LTV', plan.ltv === null ? '' : Math.round(plan.ltv), plan.ltv === null ? '0% churn — open-ended' : 'USD'],
      ['LTV:CAC', plan.ltvCac === null ? '' : round1(plan.ltvCac), 'ratio · healthy from 3.0x'],
      ['CAC payback', plan.payback === null ? '' : round1(plan.payback), 'months'],
      ['Monthly gross profit', Math.round(plan.grossProfit), 'USD'],
      ['Net monthly burn', Math.round(plan.netBurn), 'USD · negative means cash-flow positive'],
      ['Cash runway', plan.runway === null ? 'Open-ended' : round1(plan.runway), plan.runway === null ? 'cash-flow positive' : 'months'],
      ['Runway verdict', label, 'Strong 18+ mo · Watch 12+ · Tight 6+ · Critical under 6']
    ];
    var cta = saasCta(plan);
    var nextStep = { product: cta.product, text: cta.title + ' ' + cta.note, url: cta.urls.gumroad };
    var title = '2027 SaaS MRR & Runway Plan';
    var subtitle = money(plan.mrr, 0) + ' MRR → net new ' + money(plan.netNewMrr, 0) + ' a month (' + saasPct(plan.growth, 1) + ') · ' +
      (plan.runway === null ? 'cash-flow positive' : saasDecimal(plan.runway) + ' months runway (' + label + ')');
    return {
      filename: 'masterkey-2027-saas-runway-plan.csv',
      csv: reportCsv(title, inputs, results, nextStep),
      title: title,
      subtitle: subtitle,
      inputs: inputs,
      results: results,
      nextStep: nextStep,
      source: 'masterkeydigital.github.io/masterkey-tools/tools/saas-runway/'
    };
  }

  /* ---------- formatting ---------- */

  function group(value) {
    var parts = String(Math.round(value)).split('');
    var out = '';
    var count = 0;
    for (var i = parts.length - 1; i >= 0; i--) {
      out = parts[i] + out;
      count++;
      if (count % 3 === 0 && i > 0) out = ',' + out;
    }
    return out;
  }

  function money(value, decimals) {
    var d = decimals || 0;
    var v = isFinite(value) ? value : 0;
    var negative = v < 0;
    var fixed = Math.abs(v).toFixed(d);
    var halves = fixed.split('.');
    var whole = group(parseFloat(halves[0]));
    var out = '$' + whole + (halves.length > 1 ? '.' + halves[1] : '');
    return negative ? '-' + out : out;
  }

  function pct(fraction, decimals) {
    var d = decimals === undefined ? 0 : decimals;
    return (fraction * 100).toFixed(d).replace(/\.0+$/, '') + '%';
  }

  /* ---------- SVG icon helpers ---------- */

  function escapeXml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function sanitizeColor(value) {
    var raw = String(value === undefined || value === null ? '' : value).trim();
    if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toLowerCase();
    if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
      return ('#' + raw.charAt(1) + raw.charAt(1) + raw.charAt(2) + raw.charAt(2) + raw.charAt(3) + raw.charAt(3)).toLowerCase();
    }
    return '#1f2933';
  }

  function formatStroke(value) {
    var n = Math.round(clampNumber(value, 1.25, 2.5, 1.75) * 100) / 100;
    return String(n);
  }

  /* Builds a standalone 24x24 SVG. `forExport` adds a <title> for the copied or
     downloaded file; grid previews get aria-hidden instead. */
  function svgMarkup(icon, color, strokeWidth, size, forExport) {
    var item = icon || SAMPLE_ICONS[0];
    var c = sanitizeColor(color);
    var sw = formatStroke(strokeWidth);
    var px = Math.round(clampNumber(size, 16, 48, 32));
    var open = '<svg xmlns="http://www.w3.org/2000/svg" width="' + px + '" height="' + px +
      '" viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="' + sw +
      '" stroke-linecap="round" stroke-linejoin="round" style="color:' + c + '"' +
      (forExport ? '' : ' aria-hidden="true"') + '>';
    var title = forExport ? '<title>' + escapeXml(item.name) + '</title>' : '';
    return open + title + item.body + '</svg>';
  }

  var SvgTool = {
    ICONS: SAMPLE_ICONS,
    THEMES: ICON_THEMES,
    sanitizeColor: sanitizeColor,
    formatStroke: formatStroke,
    svgMarkup: svgMarkup
  };

  var Calc = {
    clampNumber: clampNumber,
    monthlyCost: monthlyCost,
    annualCost: annualCost,
    opportunityCost: opportunityCost,
    subscriptionTotals: subscriptionTotals,
    rankedItems: rankedItems,
    freelancePlan: freelancePlan,
    payoffMonths: payoffMonths,
    monthAfter: monthAfter,
    emergencyPlan: emergencyPlan,
    platforms: PLATFORMS,
    platformById: platformById,
    sellerPlan: sellerPlan,
    airbnbPlan: airbnbPlan,
    estatePlan: estatePlan,
    contractorPlan: contractorPlan,
    saasPlan: saasPlan,
    emergencyCta: emergencyCta,
    emergencyReport: emergencyReport,
    saasCta: saasCta,
    saasReport: saasReport,
    reportHtml: reportHtml,
    buildCsv: buildCsv,
    csvCell: csvCell,
    money: money,
    group: group,
    pct: pct
  };

  var root = typeof globalThis !== 'undefined' ? globalThis : {};
  root.Calc = Calc;
  root.SvgTool = SvgTool;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Calc: Calc, SvgTool: SvgTool, PRESETS: PRESETS };
  }

  if (typeof document === 'undefined') return;

  /* ---------- DOM ---------- */

  var state = { items: [], nextId: 1 };
  var els = {};
  var PRESET_NOTE = {};

  function el(id) {
    return document.getElementById(id);
  }

  function h(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function cacheElements() {
    els.tabSubs = el('tab-subs');
    els.tabFree = el('tab-free');
    els.tabFund = el('tab-fund');
    els.tabSeller = el('tab-seller');
    els.tabSvg = el('tab-svg');
    els.tabAirbnb = el('tab-airbnb');
    els.tabEstate = el('tab-estate');
    els.tabContractor = el('tab-contractor');
    els.tabSaas = el('tab-saas');
    els.panelSubs = el('panel-subs');
    els.panelFree = el('panel-free');
    els.panelFund = el('panel-fund');
    els.panelSeller = el('panel-seller');
    els.panelSvg = el('panel-svg');
    els.panelAirbnb = el('panel-airbnb');
    els.panelEstate = el('panel-estate');
    els.panelContractor = el('panel-contractor');
    els.panelSaas = el('panel-saas');

    els.presets = el('sub-presets');
    els.rows = el('sub-rows');
    els.empty = el('sub-empty');
    els.addForm = el('add-form');
    els.addName = el('add-name');
    els.addPrice = el('add-price');
    els.addCycle = el('add-cycle');

    els.totalYear = el('sub-total-year');
    els.monthlyLine = el('sub-monthly-line');
    els.totalFive = el('sub-total-five');
    els.nominalNote = el('sub-nominal-note');
    els.totalTrim = el('sub-total-trim');
    els.trimNote = el('sub-trim-note');
    els.rate = el('sub-return-rate');
    els.bars = el('sub-bars');
    els.barsEmpty = el('sub-bars-empty');
    els.subLive = el('sub-live');

    els.flNet = el('fl-net');
    els.flHours = el('fl-hours');
    els.flWeeks = el('fl-weeks');
    els.flExp = el('fl-exp');
    els.flTax = el('fl-tax');
    els.flReset = el('fl-reset');
    els.flRate = el('fl-rate-value');
    els.flRateLine = el('fl-rate-line');
    els.flReserve = el('fl-reserve');
    els.flRevenue = el('fl-revenue');
    els.flExpenses = el('fl-expenses');
    els.flTaxNote = el('fl-tax-note');
    els.segExp = el('seg-exp');
    els.segTax = el('seg-tax');
    els.segNet = el('seg-net');
    els.legendExp = el('legend-exp');
    els.legendTax = el('legend-tax');
    els.legendNet = el('legend-net');
    els.per100 = el('per100');
    els.flWarning = el('fl-warning');
    els.flLive = el('fl-live');

    els.efExpenses = el('ef-expenses');
    els.efCover = el('ef-cover');
    els.efSaved = el('ef-saved');
    els.efMonthly = el('ef-monthly');
    els.efDebtBalance = el('ef-debt-balance');
    els.efDebtApr = el('ef-debt-apr');
    els.efReset = el('ef-reset');
    els.efTarget = el('ef-target');
    els.efTargetLine = el('ef-target-line');
    els.efShortfall = el('ef-shortfall');
    els.efShortfallNote = el('ef-shortfall-note');
    els.efMonths = el('ef-months');
    els.efGoalDate = el('ef-goal-date');
    els.efSavedInterest = el('ef-saved-interest');
    els.efDebtNote = el('ef-debt-note');
    els.efDebtMonths = el('ef-debt-months');
    els.efDebtPayoffNote = el('ef-debt-payoff-note');
    els.efProgressVal = el('ef-progress-val');
    els.efProgressFill = el('ef-progress-fill');
    els.efWarning = el('ef-warning');
    els.efLive = el('ef-live');
    els.efDynamicKicker = el('ef-dynamic-kicker');
    els.efDynamicTitle = el('ef-dynamic-title');
    els.efDynamicNote = el('ef-dynamic-note');
    els.efDynamicLink = el('ef-dynamic-link');
    els.efDynamicPayhip = el('ef-dynamic-payhip');
    els.efDynamicKofi = el('ef-dynamic-kofi');
    els.efDynamicOffer = el('ef-dynamic-offer');
    els.efCtaDynamic = el('ef-cta-dynamic');
    els.efCsv = el('ef-csv');
    els.efPrint = el('ef-print');

    els.smPlatforms = el('sm-platforms');
    els.smFeeNote = el('sm-fee-note');
    els.smMode = el('sm-mode');
    els.smPrice = el('sm-price');
    els.smPriceField = el('sm-price-field');
    els.smTargetProfit = el('sm-target-profit');
    els.smTargetProfitField = el('sm-target-profit-field');
    els.smCost = el('sm-cost');
    els.smAd = el('sm-ad');
    els.smDiscount = el('sm-discount');
    els.smMargin = el('sm-margin');
    els.smCustomFields = el('sm-custom-fields');
    els.smCustomPercent = el('sm-custom-percent');
    els.smCustomFixed = el('sm-custom-fixed');
    els.smReset = el('sm-reset');
    els.smHeadlineLabel = el('sm-headline-label');
    els.smHeadline = el('sm-headline');
    els.smHeadlineLine = el('sm-headline-line');
    els.smFees = el('sm-fees');
    els.smFeesNote = el('sm-fees-note');
    els.smPayout = el('sm-payout');
    els.smPayoutNote = el('sm-payout-note');
    els.smProfit = el('sm-profit');
    els.smProfitNote = el('sm-profit-note');
    els.smEffRate = el('sm-eff-rate');
    els.smEffRateNote = el('sm-eff-rate-note');
    els.smRecommend = el('sm-recommend');
    els.smRecommendNote = el('sm-recommend-note');
    els.segFee = el('seg-fee');
    els.segAd = el('seg-ad');
    els.segCost = el('seg-cost');
    els.segProfit = el('seg-profit');
    els.legendFee = el('legend-fee');
    els.legendAd = el('legend-ad');
    els.legendCost = el('legend-cost');
    els.legendProfit = el('legend-profit');
    els.smPer100 = el('sm-per100');
    els.smWarning = el('sm-warning');
    els.smLive = el('sm-live');

    els.airAdr = el('air-adr');
    els.airOccupancy = el('air-occupancy');
    els.airNightsOpen = el('air-nights');
    els.airStayNights = el('air-stay');
    els.airCleaningFee = el('air-cleaning-fee');
    els.airCleaningCost = el('air-cleaning-cost');
    els.airFee = el('air-fee');
    els.airRent = el('air-rent');
    els.airUtilities = el('air-utilities');
    els.airOther = el('air-other');
    els.airReset = el('air-reset');
    els.airHeadlineLabel = el('air-headline-label');
    els.airHeadline = el('air-headline');
    els.airHeadlineLine = el('air-headline-line');
    els.airGross = el('air-gross');
    els.airGrossNote = el('air-gross-note');
    els.airFeeValue = el('air-fee-value');
    els.airFeeNote = el('air-fee-note');
    els.airCleaning = el('air-cleaning');
    els.airCleaningNote = el('air-cleaning-note');
    els.airFixed = el('air-fixed');
    els.airFixedNote = el('air-fixed-note');
    els.airPerNight = el('air-per-night');
    els.airPerNightNote = el('air-per-night-note');
    els.airBreakEven = el('air-break-even');
    els.airBreakEvenNote = el('air-break-even-note');
    els.airAnnual = el('air-annual');
    els.airAnnualNote = el('air-annual-note');
    els.segAirFee = el('seg-air-fee');
    els.segAirCleaning = el('seg-air-cleaning');
    els.segAirFixed = el('seg-air-fixed');
    els.segAirProfit = el('seg-air-profit');
    els.legendAirFee = el('legend-air-fee');
    els.legendAirCleaning = el('legend-air-cleaning');
    els.legendAirFixed = el('legend-air-fixed');
    els.legendAirProfit = el('legend-air-profit');
    els.airPer100 = el('air-per100');
    els.airWarning = el('air-warning');
    els.airLive = el('air-live');

    els.estAssets = el('est-assets');
    els.estDebts = el('est-debts');
    els.estAdvances = el('est-advances');
    els.estNames = [el('est-b1-name'), el('est-b2-name'), el('est-b3-name'), el('est-b4-name')];
    els.estShares = [el('est-b1-share'), el('est-b2-share'), el('est-b3-share'), el('est-b4-share')];
    els.estReset = el('est-reset');
    els.estHeadline = el('est-headline');
    els.estHeadlineLine = el('est-headline-line');
    els.estAssetsVal = el('est-assets-val');
    els.estAssetsNote = el('est-assets-note');
    els.estDebtsVal = el('est-debts-val');
    els.estDebtsNote = el('est-debts-note');
    els.estNetVal = el('est-net-val');
    els.estNetNote = el('est-net-note');
    els.estAdvancesVal = el('est-advances-val');
    els.estAdvancesNote = el('est-advances-note');
    els.estSharesVal = el('est-shares-val');
    els.estSharesNote = el('est-shares-note');
    els.estUnallocatedVal = el('est-unallocated-val');
    els.estUnallocatedNote = el('est-unallocated-note');
    els.estBeneRows = [el('est-b1-row'), el('est-b2-row'), el('est-b3-row'), el('est-b4-row')];
    els.estBeneNames = [el('est-b1-out-name'), el('est-b2-out-name'), el('est-b3-out-name'), el('est-b4-out-name')];
    els.estBeneNotes = [el('est-b1-out-note'), el('est-b2-out-note'), el('est-b3-out-note'), el('est-b4-out-note')];
    els.estBeneAmounts = [el('est-b1-out-amount'), el('est-b2-out-amount'), el('est-b3-out-amount'), el('est-b4-out-amount')];
    els.estWarning = el('est-warning');
    els.estLive = el('est-live');

    els.cbHours = el('cb-hours');
    els.cbRate = el('cb-rate');
    els.cbMaterials = el('cb-materials');
    els.cbSub = el('cb-sub');
    els.cbOther = el('cb-other');
    els.cbOverhead = el('cb-overhead');
    els.cbContingency = el('cb-contingency');
    els.cbMargin = el('cb-margin');
    els.cbBid = el('cb-bid');
    els.cbReset = el('cb-reset');
    els.cbHeadlineLabel = el('cb-headline-label');
    els.cbHeadline = el('cb-headline');
    els.cbHeadlineLine = el('cb-headline-line');
    els.cbLabor = el('cb-labor');
    els.cbLaborNote = el('cb-labor-note');
    els.cbBase = el('cb-base');
    els.cbBaseNote = el('cb-base-note');
    els.cbOtherCosts = el('cb-other-costs');
    els.cbOtherCostsNote = el('cb-other-costs-note');
    els.cbContingencyVal = el('cb-contingency-val');
    els.cbContingencyNote = el('cb-contingency-note');
    els.cbOverheadVal = el('cb-overhead-val');
    els.cbOverheadNote = el('cb-overhead-note');
    els.cbTotal = el('cb-total');
    els.cbTotalNote = el('cb-total-note');
    els.cbRecommended = el('cb-recommended');
    els.cbRecommendedNote = el('cb-recommended-note');
    els.cbProfit = el('cb-profit');
    els.cbProfitNote = el('cb-profit-note');
    els.cbMarginVal = el('cb-margin-val');
    els.cbMarginNote = el('cb-margin-note');
    els.cbVerdict = el('cb-verdict');
    els.cbVerdictNote = el('cb-verdict-note');
    els.cbWarning = el('cb-warning');
    els.cbLive = el('cb-live');

    els.saasCustomers = el('saas-customers');
    els.saasArpu = el('saas-arpu');
    els.saasNew = el('saas-new');
    els.saasChurn = el('saas-churn');
    els.saasMargin = el('saas-margin');
    els.saasCac = el('saas-cac');
    els.saasOpex = el('saas-opex');
    els.saasCash = el('saas-cash');
    els.saasReset = el('saas-reset');
    els.saasHeadlineLabel = el('saas-headline-label');
    els.saasHeadline = el('saas-headline');
    els.saasHeadlineLine = el('saas-headline-line');
    els.saasMrr = el('saas-mrr');
    els.saasMrrNote = el('saas-mrr-note');
    els.saasNewMrr = el('saas-new-mrr');
    els.saasNewMrrNote = el('saas-new-mrr-note');
    els.saasChurnedMrr = el('saas-churned-mrr');
    els.saasChurnedMrrNote = el('saas-churned-mrr-note');
    els.saasNetNew = el('saas-net-new');
    els.saasNetNewNote = el('saas-net-new-note');
    els.saasGrowth = el('saas-growth');
    els.saasGrowthNote = el('saas-growth-note');
    els.saasCustomersNext = el('saas-customers-next');
    els.saasCustomersNextNote = el('saas-customers-next-note');
    els.saasLtv = el('saas-ltv');
    els.saasLtvNote = el('saas-ltv-note');
    els.saasLtvCac = el('saas-ltv-cac');
    els.saasLtvCacNote = el('saas-ltv-cac-note');
    els.saasPayback = el('saas-payback');
    els.saasPaybackNote = el('saas-payback-note');
    els.saasGrossProfit = el('saas-gross-profit');
    els.saasGrossProfitNote = el('saas-gross-profit-note');
    els.saasBurn = el('saas-burn');
    els.saasBurnNote = el('saas-burn-note');
    els.saasRunway = el('saas-runway');
    els.saasRunwayNote = el('saas-runway-note');
    els.saasVerdict = el('saas-verdict');
    els.saasVerdictNote = el('saas-verdict-note');
    els.saasWarning = el('saas-warning');
    els.saasDynamicKicker = el('saas-dynamic-kicker');
    els.saasDynamicTitle = el('saas-dynamic-title');
    els.saasDynamicNote = el('saas-dynamic-note');
    els.saasDynamicLink = el('saas-dynamic-link');
    els.saasDynamicPayhip = el('saas-dynamic-payhip');
    els.saasDynamicKofi = el('saas-dynamic-kofi');
    els.saasDynamicOffer = el('saas-dynamic-offer');
    els.saasCtaDynamic = el('saas-cta-dynamic');
    els.saasCsv = el('saas-csv');
    els.saasPrint = el('saas-print');
    els.saasLive = el('saas-live');

    els.launchCopy = el('launch-copy');
    els.launchCopyLive = el('launch-copy-live');

    els.svgColor = el('svg-color');
    els.svgColorHex = el('svg-color-hex');
    els.svgSwatches = el('svg-swatches');
    els.svgStroke = el('svg-stroke');
    els.svgStrokeVal = el('svg-stroke-val');
    els.svgSize = el('svg-size');
    els.svgSizeVal = el('svg-size-val');
    els.svgGrid = el('svg-grid');
    els.svgPreview = el('svg-preview');
    els.svgSelected = el('svg-selected');
    els.svgCode = el('svg-code');
    els.svgCopy = el('svg-copy');
    els.svgDownload = el('svg-download');
    els.svgStatus = el('svg-status');
  }

  /* ---------- subscriptions ---------- */

  function findItem(id) {
    for (var i = 0; i < state.items.length; i++) {
      if (state.items[i].id === id) return state.items[i];
    }
    return null;
  }

  function removeItem(id) {
    state.items = state.items.filter(function (item) {
      return item.id !== id;
    });
    renderRows();
    syncPresets();
    renderSubs();
  }

  function addItem(name, price, cycle, category) {
    var item = {
      id: 'i' + state.nextId++,
      name: String(name).slice(0, 40),
      price: clampNumber(price, 0, 100000, 0),
      cycle: cycle === 'annual' ? 'annual' : 'monthly',
      category: category || 'Custom'
    };
    state.items.push(item);
    renderRows();
    renderSubs();
    return item;
  }

  function itemForPreset(presetId) {
    for (var i = 0; i < state.items.length; i++) {
      if (state.items[i].presetId === presetId) return state.items[i];
    }
    return null;
  }

  function renderPresets() {
    if (!els.presets) return;
    els.presets.innerHTML = '';
    PRESETS.forEach(function (preset) {
      var chip = h('button', 'chip');
      chip.type = 'button';
      chip.dataset.preset = preset.id;
      chip.setAttribute('aria-pressed', 'false');
      chip.appendChild(h('span', null, preset.name));
      chip.appendChild(h('span', 'chip-p', money(preset.price, 2)));
      chip.addEventListener('click', function () {
        var active = itemForPreset(preset.id);
        if (active) {
          removeItem(active.id);
        } else {
          var item = addItem(preset.name, preset.price, preset.cycle, preset.category);
          item.presetId = preset.id;
          syncPresets();
        }
      });
      els.presets.appendChild(chip);
    });
    syncPresets();
  }

  function syncPresets() {
    if (!els.presets) return;
    var chips = els.presets.querySelectorAll('.chip');
    for (var i = 0; i < chips.length; i++) {
      var chip = chips[i];
      var preset = null;
      for (var j = 0; j < PRESETS.length; j++) {
        if (PRESETS[j].id === chip.dataset.preset) preset = PRESETS[j];
      }
      if (!preset) continue;
      var active = itemForPreset(preset.id);
      chip.setAttribute('aria-pressed', active ? 'true' : 'false');
      var label = chip.querySelector('.chip-p');
      if (label) label.textContent = money(active ? active.price : preset.price, 2);
    }
  }

  function renderRows() {
    if (!els.rows) return;
    els.rows.innerHTML = '';

    state.items.forEach(function (item) {
      var li = h('li', 'row');
      li.dataset.id = item.id;

      var nameWrap = h('span', 'row-name', item.name);
      nameWrap.appendChild(h('span', 'row-cat', item.category));
      li.appendChild(nameWrap);

      var price = h('input', 'amount');
      price.type = 'number';
      price.min = '0';
      price.max = '100000';
      price.step = '0.01';
      price.inputMode = 'decimal';
      price.value = String(item.price);
      price.setAttribute('aria-label', (item.cycle === 'annual' ? 'Annual' : 'Monthly') + ' price for ' + item.name);
      price.addEventListener('input', function () {
        item.price = clampNumber(price.value, 0, 100000, 0);
        syncPresets();
        renderSubs();
      });
      price.addEventListener('blur', function () {
        price.value = String(clampNumber(price.value, 0, 100000, 0));
      });
      li.appendChild(price);

      var cycle = h('select', 'cycle');
      ['monthly', 'annual'].forEach(function (value) {
        var option = document.createElement('option');
        option.value = value;
        option.textContent = value === 'annual' ? 'Annual' : 'Monthly';
        cycle.appendChild(option);
      });
      cycle.value = item.cycle;
      cycle.setAttribute('aria-label', 'Billing cycle for ' + item.name);
      cycle.addEventListener('change', function () {
        item.cycle = cycle.value === 'annual' ? 'annual' : 'monthly';
        price.setAttribute('aria-label', (item.cycle === 'annual' ? 'Annual' : 'Monthly') + ' price for ' + item.name);
        renderSubs();
      });
      li.appendChild(cycle);

      var remove = h('button', 'remove', '×');
      remove.type = 'button';
      remove.setAttribute('aria-label', 'Remove ' + item.name);
      remove.addEventListener('click', function () {
        removeItem(item.id);
      });
      li.appendChild(remove);

      els.rows.appendChild(li);
    });

    if (els.empty) els.empty.hidden = state.items.length > 0;
  }

  function renderSubs() {
    if (!els.totalYear) return;
    var rate = els.rate ? parseFloat(els.rate.value) : 0.07;
    var totals = Calc.subscriptionTotals(state.items, rate, 5);

    els.totalYear.textContent = money(totals.annual, 0);
    els.monthlyLine.textContent = totals.count === 0
      ? 'Nothing selected yet'
      : totals.count + (totals.count === 1 ? ' subscription' : ' subscriptions') +
        ' · ' + money(totals.monthly, 0) + ' a month on average';
    els.totalFive.textContent = money(totals.fiveInvested, 0);
    els.nominalNote.textContent = money(totals.fiveNominal, 0) + ' paid plainly over five years';
    els.totalTrim.textContent = money(totals.trim, 0);
    els.trimNote.textContent = money(totals.trimFive, 0) + ' over five years';

    if (els.subLive) {
      els.subLive.textContent = totals.count === 0
        ? 'No subscriptions selected.'
        : 'Annual cost ' + money(totals.annual, 0) + '. Five year opportunity cost ' + money(totals.fiveInvested, 0) + '. Save ' + money(totals.trim, 0) + ' a year by trimming twenty percent.';
    }

    renderBars(totals);
  }

  function renderBars(totals) {
    if (!els.bars) return;
    els.bars.innerHTML = '';
    var ranked = Calc.rankedItems(state.items);

    if (!ranked.length) {
      if (els.barsEmpty) els.barsEmpty.hidden = false;
      return;
    }
    if (els.barsEmpty) els.barsEmpty.hidden = true;

    var shown = ranked.slice(0, 5);
    var rest = ranked.slice(5);
    var max = ranked[0]._annual || 1;

    shown.forEach(function (item) {
      els.bars.appendChild(barRow(item.name, item._annual, item._annual / max, false));
    });

    if (rest.length) {
      var sum = rest.reduce(function (acc, item) {
        return acc + item._annual;
      }, 0);
      els.bars.appendChild(barRow(rest.length + ' more', sum, sum / max, true));
    }
  }

  function barRow(name, value, fraction, muted) {
    var row = h('div', 'bar-row');
    row.appendChild(h('span', 'bar-name', name));
    row.appendChild(h('span', 'bar-val', money(value, 0)));
    var track = h('span', 'bar-track');
    var fill = h('span', 'bar-fill' + (muted ? ' is-muted' : ''));
    fill.style.width = Math.max(2, Math.round(fraction * 100)) + '%';
    track.appendChild(fill);
    row.appendChild(track);
    return row;
  }

  /* ---------- freelance ---------- */

  function readFreelanceInputs() {
    return {
      net: parseFloat(els.flNet.value),
      hours: parseFloat(els.flHours.value),
      weeks: parseFloat(els.flWeeks.value),
      exp: parseFloat(els.flExp.value),
      tax: parseFloat(els.flTax.value)
    };
  }

  function renderFreelance() {
    if (!els.flRate) return;
    var plan = Calc.freelancePlan(readFreelanceInputs());

    if (!plan.valid) {
      els.flRate.textContent = '$0';
      els.flRateLine.textContent = plan.reason === 'hours'
        ? 'Enter at least one billable hour and one working week.'
        : 'Expenses and tax leave nothing over. Lower one of them.';
      els.flReserve.textContent = '$0';
      els.flRevenue.textContent = '$0';
      els.flExpenses.textContent = '$0';
      els.flTaxNote.textContent = 'Set this aside the day you invoice';
      [els.segExp, els.segTax, els.segNet].forEach(function (seg) {
        seg.style.width = '0%';
      });
      els.legendExp.textContent = '0%';
      els.legendTax.textContent = '0%';
      els.legendNet.textContent = '0%';
      els.per100.textContent = 'Every $100 invoiced: nothing kept.';
      if (els.flWarning) {
        els.flWarning.hidden = false;
        els.flWarning.textContent = plan.reason === 'hours'
          ? 'Billable hours and weeks worked must both be above zero before a rate can be worked out.'
          : 'Your expense rate and tax rate add up to nearly everything. One of them is probably too high.';
      }
      if (els.flLive) els.flLive.textContent = 'Check the hours and rates.';
      return;
    }

    if (els.flWarning) els.flWarning.hidden = true;

    els.flRate.textContent = money(plan.hourly, 0);
    els.flRateLine.textContent = 'Over ' + Calc.group(plan.billable) +
      ' billable hours that is ' + money(plan.revenue / 12, 0) + ' a month. Round up to ' +
      money(plan.hourlyRounded, 0) + '/hr.';
    els.flReserve.textContent = money(plan.taxMonthly, 0);
    els.flTaxNote.textContent = 'On ' + money(plan.profit, 0) + ' of profit a year';
    els.flRevenue.textContent = money(plan.revenue, 0);
    els.flExpenses.textContent = money(plan.expenses, 0);

    els.segExp.style.width = pct(plan.shares.exp);
    els.segTax.style.width = pct(plan.shares.tax);
    els.segNet.style.width = pct(plan.shares.net);
    els.legendExp.textContent = pct(plan.shares.exp);
    els.legendTax.textContent = pct(plan.shares.tax);
    els.legendNet.textContent = pct(plan.shares.net);

    els.per100.textContent = 'Every $100 invoiced: ' + money(plan.shares.net * 100, 0) + ' yours, ' +
      money(plan.shares.tax * 100, 0) + ' tax, ' + money(plan.shares.exp * 100, 0) + ' expenses.';
    if (els.flLive) {
      els.flLive.textContent = 'Required rate ' + money(plan.hourly, 0) + ' an hour. Set aside ' +
        money(plan.taxMonthly, 0) + ' a month for tax.';
    }
  }

  /* ---------- report download & print (browser only) ---------- */

  function downloadText(filename, text, mime) {
    try {
      if (typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return false;
      var blob = new Blob([text], { type: mime || 'text/csv;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      if (link.parentNode) link.parentNode.removeChild(link);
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
      if (document.body && typeof document.body.appendChild === 'function') document.body.appendChild(box);
    }
    box.innerHTML = html;
    var body = document.body;
    if (body && body.classList) body.classList.add('is-printing-report');
    else if (body) body.className = (body.className ? body.className + ' ' : '') + 'is-printing-report';
    if (typeof window !== 'undefined' && typeof window.print === 'function') window.print();
  }

  function applyDynamicCta(prefix, cta) {
    var kicker = els[prefix + 'DynamicKicker'];
    var title = els[prefix + 'DynamicTitle'];
    var note = els[prefix + 'DynamicNote'];
    var link = els[prefix + 'DynamicLink'];
    var payhip = els[prefix + 'DynamicPayhip'];
    var kofi = els[prefix + 'DynamicKofi'];
    var offer = els[prefix + 'DynamicOffer'];
    var ctaLine = els[prefix + 'CtaDynamic'];
    if (kicker) kicker.textContent = cta.kicker;
    if (title) title.textContent = cta.title;
    if (note) note.textContent = cta.note;
    if (link) {
      link.textContent = cta.ctaLabel;
      link.setAttribute('href', cta.urls.gumroad);
    }
    if (payhip) payhip.setAttribute('href', cta.urls.payhip);
    if (kofi) kofi.setAttribute('href', cta.urls.kofi);
    if (offer) offer.textContent = cta.offer;
    if (ctaLine) ctaLine.textContent = cta.title + ' ' + cta.note;
  }

  /* ---------- emergency fund ---------- */

  function readEmergencyInputs() {
    return {
      expenses: parseFloat(els.efExpenses.value),
      cover: parseFloat(els.efCover.value),
      saved: parseFloat(els.efSaved.value),
      monthly: parseFloat(els.efMonthly.value),
      debtBalance: parseFloat(els.efDebtBalance.value),
      debtApr: parseFloat(els.efDebtApr.value)
    };
  }

  function renderEmergency() {
    if (!els.efTarget) return;
    var plan = Calc.emergencyPlan(readEmergencyInputs());
    var d = plan.debt;
    var debtLabel = d.hasDebt
      ? money(plan.debtBalance, 0) + ' at ' + pct(plan.debtApr, 1) + ' APR'
      : 'No high-interest debt entered';

    els.efTarget.textContent = money(plan.target, 0);
    els.efTargetLine.textContent = plan.cover + ' months of ' + money(plan.expenses, 0) + ' essential costs';
    els.efShortfall.textContent = money(plan.shortfall, 0);
    els.efShortfallNote.textContent = plan.funded
      ? money(plan.saved, 0) + ' already covers the target'
      : money(plan.saved, 0) + ' of ' + money(plan.target, 0) + ' already set aside';
    els.efProgressVal.textContent = money(Math.min(plan.saved, plan.target), 0) + ' of ' + money(plan.target, 0);
    els.efProgressFill.style.width = Math.round(plan.progress * 100) + '%';

    if (plan.reason === 'expenses' || plan.reason === 'monthly') {
      els.efMonths.textContent = '—';
      els.efGoalDate.textContent = plan.reason === 'expenses'
        ? 'Enter your essential monthly expenses to start'
        : 'Add a monthly amount to see the month';
      els.efSavedInterest.textContent = '—';
      els.efDebtNote.textContent = 'Add a monthly amount to compare the debt';
      els.efDebtMonths.textContent = '—';
      els.efDebtPayoffNote.textContent = debtLabel;
      if (els.efWarning) {
        els.efWarning.hidden = false;
        els.efWarning.textContent = plan.reason === 'expenses'
          ? 'Essential monthly expenses must be above zero before a target can be worked out.'
          : 'Enter how much you can set aside each month. At $0 a month the target is never reached.';
      }
      if (els.efLive) {
        els.efLive.textContent = plan.reason === 'expenses'
          ? 'Enter your essential monthly expenses.'
          : 'Enter a monthly amount to reach the target.';
      }
      applyDynamicCta('ef', emergencyCta(plan));
      return;
    }

    if (plan.funded) {
      els.efMonths.textContent = 'Funded';
      els.efGoalDate.textContent = 'Your saved fund already covers ' + plan.cover + ' months';
    } else {
      els.efMonths.textContent = plan.monthsToGoal + (plan.monthsToGoal === 1 ? ' month' : ' months');
      els.efGoalDate.textContent = 'Reached in ' + plan.goalLabel + ' starting January 2027';
    }

    if (d.hasDebt && d.viable) {
      els.efSavedInterest.textContent = money(d.interestSaved, 0);
      els.efDebtNote.textContent = 'Paying the debt first vs. filling the fund first';
      els.efDebtMonths.textContent = d.payoffMonthsCeil + (d.payoffMonthsCeil === 1 ? ' month' : ' months');
      els.efDebtPayoffNote.textContent = debtLabel;
      if (els.efWarning) els.efWarning.hidden = true;
    } else if (d.hasDebt) {
      els.efSavedInterest.textContent = '—';
      els.efDebtNote.textContent = 'The monthly amount does not cover the interest';
      els.efDebtMonths.textContent = '—';
      els.efDebtPayoffNote.textContent = debtLabel;
      if (els.efWarning) {
        els.efWarning.hidden = false;
        els.efWarning.textContent = 'The monthly amount is smaller than the monthly interest on this debt, so it would never be paid off. Increase the monthly amount or check the rate.';
      }
    } else {
      els.efSavedInterest.textContent = '—';
      els.efDebtNote.textContent = 'Add a debt balance to compare both orders';
      els.efDebtMonths.textContent = '—';
      els.efDebtPayoffNote.textContent = debtLabel;
      if (els.efWarning) els.efWarning.hidden = true;
    }

    if (els.efLive) {
      els.efLive.textContent = 'Target emergency fund ' + money(plan.target, 0) + '. Still to save ' +
        money(plan.shortfall, 0) +
        (plan.funded ? '. Already funded.' : '. Reached in ' + plan.monthsToGoal + ' months, ' + plan.goalLabel + '.') +
        (d.hasDebt && d.viable ? ' Debt interest saved ' + money(d.interestSaved, 0) + '.' : '');
    }
    applyDynamicCta('ef', emergencyCta(plan));
  }

  /* ---------- seller margin & fee ---------- */

  var sellerState = { platform: 'etsy' };

  function platformShort(platform) {
    if (platform.id === 'custom') return 'your rate';
    return pct(platform.percent / 100, 1) + (platform.fixed > 0 ? ' + ' + money(platform.fixed, 2) : '');
  }

  function renderPlatforms() {
    if (!els.smPlatforms) return;
    els.smPlatforms.innerHTML = '';
    PLATFORMS.forEach(function (platform) {
      var chip = h('button', 'chip');
      chip.type = 'button';
      chip.dataset.platform = platform.id;
      chip.setAttribute('aria-pressed', platform.id === sellerState.platform ? 'true' : 'false');
      chip.appendChild(h('span', null, platform.name));
      chip.appendChild(h('span', 'chip-p', platformShort(platform)));
      chip.addEventListener('click', function () {
        sellerState.platform = platform.id;
        syncPlatforms();
        renderSeller();
      });
      els.smPlatforms.appendChild(chip);
    });
    syncPlatforms();
  }

  function syncPlatforms() {
    if (!els.smPlatforms) return;
    var chips = els.smPlatforms.querySelectorAll('.chip');
    for (var i = 0; i < chips.length; i++) {
      chips[i].setAttribute('aria-pressed', chips[i].dataset.platform === sellerState.platform ? 'true' : 'false');
    }
    if (els.smCustomFields) els.smCustomFields.hidden = sellerState.platform !== 'custom';
  }

  function readSellerInputs() {
    return {
      platform: sellerState.platform,
      customPercent: els.smCustomPercent ? parseFloat(els.smCustomPercent.value) : 10,
      customFixed: els.smCustomFixed ? parseFloat(els.smCustomFixed.value) : 0,
      mode: els.smMode ? els.smMode.value : 'price',
      price: els.smPrice ? parseFloat(els.smPrice.value) : 0,
      targetProfit: els.smTargetProfit ? parseFloat(els.smTargetProfit.value) : 0,
      cost: els.smCost ? parseFloat(els.smCost.value) : 0,
      adPct: els.smAd ? parseFloat(els.smAd.value) : 0,
      discountPct: els.smDiscount ? parseFloat(els.smDiscount.value) : 0,
      targetMarginPct: els.smMargin ? parseFloat(els.smMargin.value) : 0
    };
  }

  function zeroSellerResult() {
    els.smFees.textContent = '$0.00';
    els.smFeesNote.textContent = 'No sale to price yet';
    els.smPayout.textContent = '$0.00';
    els.smPayoutNote.textContent = 'After platform fees, before ad spend and cost';
    els.smProfit.textContent = '$0.00';
    els.smProfitNote.textContent = 'Net margin after ads and cost';
    els.smEffRate.textContent = '0%';
    els.smEffRateNote.textContent = 'Platform fee as a share of the selling price';
    els.smRecommend.textContent = '—';
    els.smRecommendNote.textContent = 'Enter your numbers to see the list price for your target margin';
    [els.segFee, els.segAd, els.segCost, els.segProfit].forEach(function (seg) {
      if (seg) seg.style.width = '0%';
    });
    els.legendFee.textContent = '0%';
    els.legendAd.textContent = '0%';
    els.legendCost.textContent = '0%';
    els.legendProfit.textContent = '0%';
    els.smPer100.textContent = 'Every $100 sold: waiting for a price.';
  }

  function renderSeller() {
    if (!els.smHeadline) return;
    var plan = Calc.sellerPlan(readSellerInputs());
    var platform = Calc.platformById(plan.platform);
    var isProfitMode = plan.mode === 'profit';

    if (els.smFeeNote) els.smFeeNote.textContent = platform.name + ': ' + platform.note + '.';
    if (els.smPriceField) els.smPriceField.hidden = isProfitMode;
    if (els.smTargetProfitField) els.smTargetProfitField.hidden = !isProfitMode;

    if (!plan.valid) {
      els.smHeadlineLabel.textContent = isProfitMode ? 'Recommended list price' : 'Net profit per sale';
      els.smHeadline.textContent = '$0.00';
      els.smHeadlineLine.textContent = plan.reason === 'discount'
        ? 'A 100% discount leaves nothing to sell.'
        : plan.reason === 'price'
          ? 'Enter a list price above zero to see a profit.'
          : 'The platform fee and ad spend add up to 100% or more. Lower one of them.';
      zeroSellerResult();
      if (els.smWarning) {
        els.smWarning.hidden = false;
        els.smWarning.textContent = plan.reason === 'discount'
          ? 'A 100% discount leaves nothing to sell. Lower the discount to see a profit.'
          : plan.reason === 'price'
            ? 'Enter a list price above zero before the profit can be worked out.'
            : 'The platform fee and ad spend add up to all of the selling price. Lower the percentage or pick another platform.';
      }
      if (els.smLive) els.smLive.textContent = 'Check the seller inputs.';
      return;
    }

    if (els.smWarning) els.smWarning.hidden = true;

    var rateWord = pct(plan.percent / 100, 1) + (plan.fixed > 0 ? ' + ' + money(plan.fixed, 2) : '');

    if (isProfitMode) {
      els.smHeadlineLabel.textContent = 'Recommended list price';
      els.smHeadline.textContent = money(plan.listPrice, 2);
      els.smHeadlineLine.textContent = 'Sells at ' + money(plan.sellingPrice, 2) + ' after a ' + pct(plan.discountRate, 0) +
        ' discount and clears ' + money(plan.targetProfit, 2) + ' profit';
    } else {
      els.smHeadlineLabel.textContent = 'Net profit per sale';
      els.smHeadline.textContent = money(plan.netProfit, 2);
      els.smHeadlineLine.textContent = money(plan.sellingPrice, 2) + ' sale after a ' + pct(plan.discountRate, 0) +
        ' discount · ' + pct(plan.netMargin, 1) + ' net margin';
    }

    els.smFees.textContent = money(plan.platformFee, 2);
    els.smFeesNote.textContent = rateWord + ' on a ' + money(plan.sellingPrice, 2) + ' sale';
    els.smPayout.textContent = money(plan.netPayout, 2);
    els.smPayoutNote.textContent = 'After platform fees, before ad spend and cost';
    els.smProfit.textContent = money(plan.netProfit, 2);
    els.smProfitNote.textContent = pct(plan.netMargin, 1) + ' net margin after ads and cost';
    els.smEffRate.textContent = pct(plan.effectiveFeeRate, 1);
    els.smEffRateNote.textContent = 'Platform fee as a share of the selling price';

    if (plan.recommendedValid) {
      els.smRecommend.textContent = money(plan.recommendedListPrice, 2);
      els.smRecommendNote.textContent = 'List price for a ' + pct(plan.targetMarginRate, 0) + ' margin, selling at ' +
        money(plan.recommendedSellingPrice, 2) + ' after the discount';
    } else {
      els.smRecommend.textContent = '—';
      els.smRecommendNote.textContent = 'Fees, ads and a ' + pct(plan.targetMarginRate, 0) + ' margin leave nothing over. Lower the target margin.';
    }

    var shares = plan.shares;
    function width(value) {
      return Math.max(0, value * 100).toFixed(1) + '%';
    }
    if (els.segFee) els.segFee.style.width = width(shares.fee);
    if (els.segAd) els.segAd.style.width = width(shares.ad);
    if (els.segCost) els.segCost.style.width = width(shares.cost);
    if (els.segProfit) els.segProfit.style.width = width(Math.max(0, shares.profit));
    els.legendFee.textContent = pct(Math.max(0, shares.fee), 1);
    els.legendAd.textContent = pct(Math.max(0, shares.ad), 1);
    els.legendCost.textContent = pct(Math.max(0, shares.cost), 1);
    els.legendProfit.textContent = pct(shares.profit, 1);
    els.smPer100.textContent = 'Every $100 sold: ' + money(shares.fee * 100, 2) + ' fees, ' +
      money(shares.ad * 100, 2) + ' ads, ' + money(shares.cost * 100, 2) + ' cost, ' +
      money(shares.profit * 100, 2) + ' yours.';

    if (els.smLive) {
      els.smLive.textContent = 'Net profit ' + money(plan.netProfit, 2) + ' per sale. Platform fees ' +
        money(plan.platformFee, 2) + '. Effective fee rate ' + pct(plan.effectiveFeeRate, 1) + '.';
    }
  }

  /* ---------- airbnb & short-term rental profit ---------- */

  function readAirbnbInputs() {
    return {
      adr: els.airAdr ? parseFloat(els.airAdr.value) : 0,
      occupancyPct: els.airOccupancy ? parseFloat(els.airOccupancy.value) : 0,
      nightsOpen: els.airNightsOpen ? parseFloat(els.airNightsOpen.value) : 0,
      stayNights: els.airStayNights ? parseFloat(els.airStayNights.value) : 0,
      cleaningFee: els.airCleaningFee ? parseFloat(els.airCleaningFee.value) : 0,
      cleaningCost: els.airCleaningCost ? parseFloat(els.airCleaningCost.value) : 0,
      platformFeePct: els.airFee ? parseFloat(els.airFee.value) : 0,
      rent: els.airRent ? parseFloat(els.airRent.value) : 0,
      utilities: els.airUtilities ? parseFloat(els.airUtilities.value) : 0,
      other: els.airOther ? parseFloat(els.airOther.value) : 0
    };
  }

  function nights(value) {
    var rounded = Math.round(value * 10) / 10;
    return String(rounded);
  }

  function zeroAirbnbResult() {
    els.airGross.textContent = '$0';
    els.airGrossNote.textContent = 'No nights booked yet';
    els.airFeeValue.textContent = '$0';
    els.airFeeNote.textContent = 'Nothing for the platform to take a share of';
    els.airCleaning.textContent = '$0';
    els.airCleaningNote.textContent = 'No turnovers to pay for';
    els.airFixed.textContent = '$0';
    els.airFixedNote.textContent = 'Rent, utilities and everything else';
    els.airPerNight.textContent = '—';
    els.airPerNightNote.textContent = 'Net profit divided by the nights sold';
    els.airBreakEven.textContent = '—';
    els.airBreakEvenNote.textContent = 'Enter your numbers to see the occupancy you need';
    els.airAnnual.textContent = '$0';
    els.airAnnualNote.textContent = 'Twelve months at this pace';
    [els.segAirFee, els.segAirCleaning, els.segAirFixed, els.segAirProfit].forEach(function (seg) {
      if (seg) seg.style.width = '0%';
    });
    els.legendAirFee.textContent = '0%';
    els.legendAirCleaning.textContent = '0%';
    els.legendAirFixed.textContent = '0%';
    els.legendAirProfit.textContent = '0%';
    els.airPer100.textContent = 'Nothing booked, so there is no booking dollar to split.';
  }

  function renderAirbnb() {
    if (!els.airHeadline) return;
    var plan = Calc.airbnbPlan(readAirbnbInputs());

    if (!plan.valid) {
      els.airHeadlineLabel.textContent = 'Net profit a month';
      els.airHeadline.textContent = '$0';
      els.airHeadlineLine.textContent = plan.reason === 'nights'
        ? 'Enter the nights the listing is open in a month.'
        : 'An average stay has to be at least one night.';
      zeroAirbnbResult();
      if (els.airWarning) {
        els.airWarning.hidden = false;
        els.airWarning.textContent = plan.reason === 'nights'
          ? 'The listing needs at least one night open in the month before a profit can be worked out.'
          : 'An average stay of zero nights would mean no clean between guests. Set it to one night or more.';
      }
      if (els.airLive) els.airLive.textContent = 'Check the rental inputs.';
      return;
    }

    if (els.airWarning) els.airWarning.hidden = true;

    els.airHeadlineLabel.textContent = 'Net profit a month';
    els.airHeadline.textContent = money(plan.netProfit, 0);
    els.airHeadlineLine.textContent = plan.gross > 0
      ? nights(plan.bookedNights) + ' nights booked · ' + money(plan.gross, 0) + ' gross · ' +
        pct(plan.netMargin, 1) + ' margin'
      : 'No nights booked · ' + money(plan.fixedCosts, 0) + ' of fixed costs with nothing coming in';

    els.airGross.textContent = money(plan.gross, 0);
    els.airGrossNote.textContent = plan.bookedNights > 0
      ? nights(plan.bookedNights) + ' nights at ' + money(plan.adr, 0) +
        ' plus ' + nights(plan.stays) + ' cleaning fees at ' + money(plan.cleaningFee, 0)
      : 'No nights booked, so the guest payment is $0';
    els.airFeeValue.textContent = money(plan.platformFee, 0);
    els.airFeeNote.textContent = plan.gross > 0
      ? pct(plan.feeRate, 1) + ' of the ' + money(plan.gross, 0) + ' guest payment'
      : 'Nothing for the platform to take a share of';
    els.airCleaning.textContent = money(plan.cleaningExpense, 0);
    els.airCleaningNote.textContent = plan.stays > 0
      ? nights(plan.stays) + ' stays at ' + money(plan.cleaningCost, 0) + ' each'
      : 'No turnovers to pay for';
    els.airFixed.textContent = money(plan.fixedCosts, 0);
    els.airFixedNote.textContent = money(plan.rent, 0) + ' rent, ' + money(plan.utilities, 0) +
      ' utilities, ' + money(plan.other, 0) + ' everything else';

    if (plan.bookedNights > 0) {
      els.airPerNight.textContent = money(plan.profitPerNight, 0);
      els.airPerNightNote.textContent = 'Net profit divided by the ' + nights(plan.bookedNights) + ' nights sold';
    } else {
      els.airPerNight.textContent = '—';
      els.airPerNightNote.textContent = 'No nights sold yet';
    }

    if (!plan.breakEvenValid) {
      els.airBreakEven.textContent = '—';
      els.airBreakEvenNote.textContent = plan.feeRate >= 1
        ? 'The platform keeps the whole booking, so no occupancy covers the fixed costs.'
        : 'Each booked night earns less than the cleaning it triggers, so no occupancy covers the fixed costs.';
    } else if (plan.breakEvenOccupancy > 1) {
      els.airBreakEven.textContent = 'Over 100%';
      els.airBreakEvenNote.textContent = 'Even every open night falls short of the ' +
        money(plan.fixedCosts, 0) + ' of fixed costs. Raise the nightly rate or cut the fixed costs.';
    } else {
      els.airBreakEven.textContent = pct(plan.breakEvenOccupancy, 1);
      els.airBreakEvenNote.textContent = 'About ' + nights(plan.breakEvenNights) + ' nights a month at ' +
        money(plan.adr, 0) + ' just covers the fixed costs';
    }

    els.airAnnual.textContent = money(plan.annualNet, 0);
    els.airAnnualNote.textContent = 'Twelve months at this pace, before seasonality';

    var shares = plan.shares;
    var widths = {
      fee: shares.fee,
      cleaning: shares.cleaning,
      fixed: shares.fixed,
      profit: Math.max(0, shares.profit)
    };
    var used = widths.fee + widths.cleaning + widths.fixed + widths.profit;
    var scale = used > 1 ? 1 / used : 1;
    if (els.segAirFee) els.segAirFee.style.width = (Math.max(0, widths.fee) * scale * 100).toFixed(1) + '%';
    if (els.segAirCleaning) els.segAirCleaning.style.width = (Math.max(0, widths.cleaning) * scale * 100).toFixed(1) + '%';
    if (els.segAirFixed) els.segAirFixed.style.width = (Math.max(0, widths.fixed) * scale * 100).toFixed(1) + '%';
    if (els.segAirProfit) els.segAirProfit.style.width = (widths.profit * scale * 100).toFixed(1) + '%';
    els.legendAirFee.textContent = pct(shares.fee, 1);
    els.legendAirCleaning.textContent = pct(shares.cleaning, 1);
    els.legendAirFixed.textContent = pct(shares.fixed, 1);
    els.legendAirProfit.textContent = pct(shares.profit, 1);
    els.airPer100.textContent = plan.gross > 0
      ? 'Every $100 booked: ' + money(shares.fee * 100, 2) + ' platform, ' +
        money(shares.cleaning * 100, 2) + ' cleaning, ' + money(shares.fixed * 100, 2) + ' fixed costs, ' +
        money(shares.profit * 100, 2) + ' yours.'
      : 'Nothing booked, so there is no booking dollar to split.';

    if (els.airLive) {
      els.airLive.textContent = 'Net profit ' + money(plan.netProfit, 0) + ' a month. Gross ' +
        money(plan.gross, 0) + '. ' + nights(plan.bookedNights) + ' nights booked. Break-even occupancy ' +
        (plan.breakEvenValid ? pct(plan.breakEvenOccupancy, 1) : 'not reachable') + '.';
    }
  }

  /* ---------- estate & probate distribution ---------- */

  function readEstateInputs() {
    var list = [];
    for (var i = 0; i < 4; i++) {
      var nameInput = els.estNames[i];
      var shareInput = els.estShares[i];
      list.push({
        name: nameInput ? nameInput.value : '',
        sharePct: shareInput ? parseFloat(shareInput.value) : 0
      });
    }
    return {
      assets: els.estAssets ? parseFloat(els.estAssets.value) : 0,
      debtsAdmin: els.estDebts ? parseFloat(els.estDebts.value) : 0,
      advances: els.estAdvances ? parseFloat(els.estAdvances.value) : 0,
      beneficiaries: list
    };
  }

  function estateSharesLine(plan) {
    var parts = [];
    for (var i = 0; i < plan.beneficiaries.length; i++) {
      var b = plan.beneficiaries[i];
      if (!b.active) continue;
      parts.push(b.label + ' ' + pct(b.sharePct / 100, 1));
    }
    return parts.join(' + ');
  }

  function renderEstate() {
    if (!els.estHeadline) return;
    var plan = Calc.estatePlan(readEstateInputs());

    els.estHeadline.textContent = money(plan.residue, 0);
    els.estHeadlineLine.textContent = plan.shortfall > 0
      ? money(plan.shortfall, 0) + ' short: debts, costs and advances exceed the probate assets'
      : money(plan.assets, 0) + ' probate assets − ' + money(plan.debtsAdmin, 0) +
        ' debts & costs − ' + money(plan.advances, 0) + ' prior advances';

    els.estAssetsVal.textContent = money(plan.assets, 0);
    els.estAssetsNote.textContent = 'Everything that passes through the estate';
    els.estDebtsVal.textContent = money(plan.debtsAdmin, 0);
    els.estDebtsNote.textContent = 'Creditor claims, taxes, legal and administration costs';
    els.estNetVal.textContent = money(plan.netEstate, 0);
    els.estNetNote.textContent = money(plan.assets, 0) + ' assets less ' + money(plan.debtsAdmin, 0) + ' of debts and costs';
    els.estAdvancesVal.textContent = money(plan.advances, 0);
    els.estAdvancesNote.textContent = 'Already handed to beneficiaries, deducted before the split';

    els.estSharesVal.textContent = pct(plan.sharesTotalPct / 100, 1);
    var shareLine = estateSharesLine(plan);
    els.estSharesNote.textContent = shareLine
      ? shareLine + (plan.balanced ? ' — adds up to 100%' : '')
      : 'No beneficiary shares entered yet';

    if (plan.inputWarning === 'shortfall') {
      els.estUnallocatedVal.textContent = '$0';
      els.estUnallocatedNote.textContent = 'Nothing to split until the shortfall is closed';
    } else if (plan.inputWarning === 'over') {
      els.estUnallocatedVal.textContent = money(plan.unallocated, 0);
      els.estUnallocatedNote.textContent = 'Negative: the shares promise ' + money(-plan.unallocated, 0) +
        ' more than the residue holds';
    } else if (plan.inputWarning === 'under') {
      els.estUnallocatedVal.textContent = money(plan.unallocated, 0);
      els.estUnallocatedNote.textContent = 'Not assigned to any beneficiary — the shares add up to ' +
        pct(plan.sharesTotalPct / 100, 1);
    } else {
      els.estUnallocatedVal.textContent = '$0';
      els.estUnallocatedNote.textContent = plan.inputWarning === 'noshares'
        ? 'No beneficiary shares entered yet'
        : 'Every dollar of the residue is assigned';
    }

    for (var i = 0; i < plan.beneficiaries.length; i++) {
      var b = plan.beneficiaries[i];
      var row = els.estBeneRows[i];
      if (row) row.hidden = !b.active;
      if (els.estBeneNames[i]) els.estBeneNames[i].textContent = b.label;
      if (els.estBeneNotes[i]) {
        els.estBeneNotes[i].textContent = plan.shortfall > 0
          ? pct(b.sharePct / 100, 1) + ' share · no residue to distribute'
          : pct(b.sharePct / 100, 1) + ' share of the residue';
      }
      if (els.estBeneAmounts[i]) els.estBeneAmounts[i].textContent = money(b.amount, 0);
    }

    if (els.estWarning) {
      if (plan.inputWarning === 'shortfall') {
        els.estWarning.hidden = false;
        els.estWarning.textContent = 'Debts, costs and prior advances exceed the probate assets by ' +
          money(plan.shortfall, 0) + '. There is nothing to distribute until that gap is closed — check the figures before paying anyone.';
      } else if (plan.inputWarning === 'noshares') {
        els.estWarning.hidden = false;
        els.estWarning.textContent = 'Enter a share percentage for at least one beneficiary — the residue is not split yet.';
      } else if (plan.inputWarning === 'under') {
        els.estWarning.hidden = false;
        els.estWarning.textContent = 'Shares add up to ' + pct(plan.sharesTotalPct / 100, 1) + '. ' +
          money(plan.unallocated, 0) + ' of the residue is not assigned to anyone — bring the shares to 100% to distribute the whole estate.';
      } else if (plan.inputWarning === 'over') {
        els.estWarning.hidden = false;
        els.estWarning.textContent = 'Shares add up to ' + pct(plan.sharesTotalPct / 100, 1) + ' — ' +
          money(-plan.unallocated, 0) + ' more than the residue would be promised. Bring the shares down to 100%.';
      } else {
        els.estWarning.hidden = true;
        els.estWarning.textContent = '';
      }
    }

    if (els.estLive) {
      var bits = [];
      for (var j = 0; j < plan.beneficiaries.length; j++) {
        var bj = plan.beneficiaries[j];
        if (bj.active) bits.push(bj.label + ' ' + money(bj.amount, 0));
      }
      els.estLive.textContent = 'Distributable residue ' + money(plan.residue, 0) + '.' +
        (bits.length ? ' ' + bits.join(', ') + '.' : '');
    }
  }

  /* ---------- contractor bid & job margin ---------- */

  function readContractorInputs() {
    return {
      hours: els.cbHours ? parseFloat(els.cbHours.value) : 0,
      laborRate: els.cbRate ? parseFloat(els.cbRate.value) : 0,
      materials: els.cbMaterials ? parseFloat(els.cbMaterials.value) : 0,
      subcontractor: els.cbSub ? parseFloat(els.cbSub.value) : 0,
      other: els.cbOther ? parseFloat(els.cbOther.value) : 0,
      overheadPct: els.cbOverhead ? parseFloat(els.cbOverhead.value) : 0,
      contingencyPct: els.cbContingency ? parseFloat(els.cbContingency.value) : 0,
      targetMarginPct: els.cbMargin ? parseFloat(els.cbMargin.value) : 0,
      bid: els.cbBid ? parseFloat(els.cbBid.value) : 0
    };
  }

  var CONTRACTOR_VERDICT_LABEL = {
    strong: 'Strong',
    ontarget: 'On target',
    below: 'Below target',
    loss: 'Loss',
    nobid: 'Enter a bid'
  };

  /* one decimal is kept even when it is .0, so 26.0% and 25.0% line up */
  function contractorPct(fraction) {
    return (fraction * 100).toFixed(1) + '%';
  }

  function renderContractor() {
    if (!els.cbHeadline) return;
    var plan = Calc.contractorPlan(readContractorInputs());
    var label = CONTRACTOR_VERDICT_LABEL[plan.verdict] || 'On target';

    els.cbHeadlineLabel.textContent = 'Verdict at your bid';
    els.cbHeadline.textContent = label;
    if (plan.verdict === 'nobid') {
      els.cbHeadlineLine.textContent = 'Enter the bid you plan to send — the total cost is ' + money(plan.totalCost, 0) + '.';
    } else {
      els.cbHeadlineLine.textContent = money(plan.bid, 0) + ' bid leaves ' + money(plan.profit, 0) +
        ' profit · ' + contractorPct(plan.margin) + ' margin against a ' + contractorPct(plan.targetMargin) + ' target';
    }

    els.cbLabor.textContent = money(plan.laborCost, 0);
    els.cbLaborNote.textContent = group(plan.hours) + ' hrs × ' + money(plan.laborRate, 2).replace('.00', '') + ' burdened rate';
    els.cbBase.textContent = money(plan.baseCost, 0);
    els.cbBaseNote.textContent = 'Labor ' + money(plan.laborCost, 0) + ' + materials ' + money(plan.materials, 0) +
      ' + subs ' + money(plan.subcontractor, 0) + ' + other ' + money(plan.other, 0);
    els.cbOtherCosts.textContent = money(plan.materials + plan.subcontractor + plan.other, 0);
    els.cbOtherCostsNote.textContent = 'Materials ' + money(plan.materials, 0) + ' · subs ' + money(plan.subcontractor, 0) +
      ' · other ' + money(plan.other, 0);
    els.cbContingencyVal.textContent = money(plan.contingency, 0);
    els.cbContingencyNote.textContent = pct(plan.contingencyPct / 100, 1) + ' of ' + money(plan.baseCost, 0) + ' base cost';
    els.cbOverheadVal.textContent = money(plan.overhead, 0);
    els.cbOverheadNote.textContent = pct(plan.overheadPct / 100, 1) + ' of ' + money(plan.directCost, 0) + ' direct cost';
    els.cbTotal.textContent = money(plan.totalCost, 0);
    els.cbTotalNote.textContent = 'Direct cost ' + money(plan.directCost, 0) + ' + overhead ' + money(plan.overhead, 0);
    els.cbRecommended.textContent = plan.recommendedBid === null ? '—' : money(plan.recommendedBid, 0);
    els.cbRecommendedNote.textContent = 'Total cost ÷ (1 − ' + contractorPct(plan.targetMargin) + ' target), rounded up to $5';
    els.cbProfit.textContent = money(plan.profit, 0);
    els.cbProfitNote.textContent = plan.bid > 0
      ? money(plan.bid, 0) + ' bid − ' + money(plan.totalCost, 0) + ' total cost'
      : 'Enter a bid to see the profit';
    els.cbMarginVal.textContent = plan.bid > 0 ? contractorPct(plan.margin) : '—';
    els.cbMarginNote.textContent = contractorPct(plan.targetMargin) + ' target · Strong from ' + contractorPct(plan.strongAt);
    els.cbVerdict.textContent = label;
    els.cbVerdictNote.textContent = 'Strong ≥ target + 8 · On target ≥ target · Below target ≥ 0 · Loss < 0';

    if (els.cbWarning) {
      if (plan.verdict === 'loss') {
        els.cbWarning.hidden = false;
        els.cbWarning.textContent = 'This bid loses ' + money(-plan.profit, 0) + '. Total cost is ' + money(plan.totalCost, 0) +
          ' — the recommended bid at a ' + contractorPct(plan.targetMargin) + ' margin is ' + money(plan.recommendedBid, 0) + '.';
      } else if (plan.verdict === 'below') {
        els.cbWarning.hidden = false;
        els.cbWarning.textContent = 'This bid leaves ' + money(plan.profit, 0) + ' (' + contractorPct(plan.margin) + '), ' +
          contractorPct(plan.targetMargin - plan.margin) + ' short of your ' + contractorPct(plan.targetMargin) + ' target. The recommended bid is ' +
          money(plan.recommendedBid, 0) + '.';
      } else {
        els.cbWarning.hidden = true;
        els.cbWarning.textContent = '';
      }
    }

    if (els.cbLive) {
      els.cbLive.textContent = label + '. Total cost ' + money(plan.totalCost, 0) + ', recommended bid ' +
        (plan.recommendedBid === null ? '—' : money(plan.recommendedBid, 0)) + ', profit at your bid ' + money(plan.profit, 0) + '.';
    }
  }

  /* ---------- SaaS MRR, churn, LTV/CAC & runway ---------- */

  function readSaaSInputs() {
    return {
      customers: els.saasCustomers ? parseFloat(els.saasCustomers.value) : 0,
      arpu: els.saasArpu ? parseFloat(els.saasArpu.value) : 0,
      newCustomers: els.saasNew ? parseFloat(els.saasNew.value) : 0,
      churnPct: els.saasChurn ? parseFloat(els.saasChurn.value) : 0,
      grossMarginPct: els.saasMargin ? parseFloat(els.saasMargin.value) : 0,
      cac: els.saasCac ? parseFloat(els.saasCac.value) : 0,
      opex: els.saasOpex ? parseFloat(els.saasOpex.value) : 0,
      cash: els.saasCash ? parseFloat(els.saasCash.value) : 0
    };
  }

  /* one decimal is kept even when it is .0, so 4.0% and 15.8 stay aligned */
  function saasPct(fraction, decimals) {
    var d = decimals === undefined ? 1 : decimals;
    return (fraction * 100).toFixed(d) + '%';
  }

  function saasDecimal(value) {
    return (Math.round(value * 10) / 10).toFixed(1);
  }

  function saasWhole(value) {
    return group(value);
  }

  function renderSaaS() {
    if (!els.saasHeadline) return;
    var plan = Calc.saasPlan(readSaaSInputs());
    var label = SAAS_VERDICT_LABEL[plan.verdict] || 'Watch';
    var positive = plan.netBurn <= 0;
    var arpuText = money(plan.arpu, 2).replace('.00', '');
    var cacText = money(plan.cac, 2).replace('.00', '');

    els.saasHeadlineLabel.textContent = 'Cash runway';
    els.saasHeadline.textContent = positive ? 'Cash-flow positive' : saasDecimal(plan.runway) + ' months';
    if (positive) {
      els.saasHeadlineLine.textContent = 'Gross profit covers operating costs and acquisition · adds ' + money(-plan.netBurn, 0) + ' a month before tax';
    } else {
      els.saasHeadlineLine.textContent = money(plan.netBurn, 0) + ' net monthly burn · LTV:CAC ' +
        (plan.ltvCac === null ? '—' : saasDecimal(plan.ltvCac) + '×') + ' · net MRR growth ' + saasPct(plan.growth, 1);
    }

    els.saasMrr.textContent = money(plan.mrr, 0);
    els.saasMrrNote.textContent = saasWhole(plan.customers) + ' customers × ' + arpuText + ' ARPU';
    els.saasNewMrr.textContent = money(plan.newMrr, 0);
    els.saasNewMrrNote.textContent = saasWhole(plan.newCustomers) + ' new customers × ' + arpuText + ' ARPU';
    els.saasChurnedMrr.textContent = money(plan.churnedMrr, 0);
    els.saasChurnedMrrNote.textContent = saasPct(plan.churn, 1) + ' of ' + money(plan.mrr, 0) + ' MRR';
    els.saasNetNew.textContent = money(plan.netNewMrr, 0);
    els.saasNetNewNote.textContent = 'New ' + money(plan.newMrr, 0) + ' − churned ' + money(plan.churnedMrr, 0);
    els.saasGrowth.textContent = saasPct(plan.growth, 1);
    els.saasGrowthNote.textContent = 'Net new MRR ÷ ' + money(plan.mrr, 0) + ' starting MRR';
    els.saasCustomersNext.textContent = saasDecimal(plan.customersNext);
    els.saasCustomersNextNote.textContent = saasWhole(plan.customers) + ' less ' + saasPct(plan.churn, 1) + ' churn + ' + saasWhole(plan.newCustomers) + ' new';

    els.saasLtv.textContent = plan.ltv === null ? '—' : money(plan.ltv, 0);
    els.saasLtvNote.textContent = plan.churn > 0
      ? arpuText + ' ARPU × ' + saasPct(plan.grossMargin, 0) + ' margin ÷ ' + saasPct(plan.churn, 1) + ' churn'
      : '0% churn — lifetime is open-ended';
    els.saasLtvCac.textContent = plan.ltvCac === null ? '—' : saasDecimal(plan.ltvCac) + '×';
    els.saasLtvCacNote.textContent = plan.ltvCac === null
      ? (plan.cac > 0 ? 'Enter churn to see LTV against CAC' : 'Enter a CAC to compare with LTV')
      : money(plan.ltv, 0) + ' LTV ÷ ' + cacText + ' CAC · healthy from 3.0×';
    els.saasPayback.textContent = plan.payback === null ? '—' : saasDecimal(plan.payback) + ' mo';
    els.saasPaybackNote.textContent = plan.payback === null
      ? 'Enter ARPU, margin and CAC'
      : cacText + ' CAC ÷ ' + money(plan.grossProfitPerCustomer, 2) + ' gross profit a month';
    els.saasGrossProfit.textContent = money(plan.grossProfit, 0);
    els.saasGrossProfitNote.textContent = 'MRR ' + money(plan.mrr, 0) + ' × ' + saasPct(plan.grossMargin, 0) + ' margin';
    els.saasBurn.textContent = money(plan.netBurn, 0);
    els.saasBurnNote.textContent = 'Opex ' + money(plan.opex, 0) + ' + new CAC ' + money(plan.acquisitionSpend, 0) + ' − gross profit ' + money(plan.grossProfit, 0);
    els.saasRunway.textContent = plan.runway === null ? 'Open-ended' : saasDecimal(plan.runway) + ' months';
    els.saasRunwayNote.textContent = plan.runway === null
      ? 'Gross profit covers operating costs and acquisition'
      : money(plan.cash, 0) + ' cash ÷ ' + money(plan.netBurn, 0) + ' net burn';
    els.saasVerdict.textContent = label;
    els.saasVerdictNote.textContent = 'Strong ≥ 18 mo · Watch ≥ 12 · Tight ≥ 6 · Critical < 6';

    if (els.saasWarning) {
      if (plan.verdict === 'critical') {
        els.saasWarning.hidden = false;
        els.saasWarning.textContent = 'Cash runway is ' + saasDecimal(plan.runway) + ' months — under 6. Net burn is ' +
          money(plan.netBurn, 0) + ' a month. Cut operating costs or raise cash before the balance runs out.';
      } else {
        els.saasWarning.hidden = true;
        els.saasWarning.textContent = '';
      }
    }

    if (els.saasLive) {
      els.saasLive.textContent = positive
        ? 'Cash-flow positive. ' + money(-plan.netBurn, 0) + ' added a month, net MRR growth ' + saasPct(plan.growth, 1) + '.'
        : 'Cash runway ' + saasDecimal(plan.runway) + ' months. Net burn ' + money(plan.netBurn, 0) + ' a month, LTV:CAC ' +
          (plan.ltvCac === null ? '—' : saasDecimal(plan.ltvCac) + '×') + ', net MRR growth ' + saasPct(plan.growth, 1) + '.';
    }
    applyDynamicCta('saas', saasCta(plan));
  }

  /* ---------- SVG icon colorizer ---------- */

  var svgState = { color: '#1f2933', stroke: 1.75, size: 32, selected: 'home' };
  var svgButtons = [];

  function findSvgIcon(name) {
    for (var i = 0; i < SAMPLE_ICONS.length; i++) {
      if (SAMPLE_ICONS[i].name === name) return SAMPLE_ICONS[i];
    }
    return SAMPLE_ICONS[0];
  }

  function renderSwatches() {
    if (!els.svgSwatches) return;
    els.svgSwatches.innerHTML = '';
    ICON_THEMES.forEach(function (theme) {
      var button = h('button', 'swatch');
      button.type = 'button';
      button.dataset.color = theme.color;
      button.setAttribute('aria-pressed', theme.color.toLowerCase() === svgState.color.toLowerCase() ? 'true' : 'false');
      button.setAttribute('aria-label', theme.name + ' ' + theme.color);
      button.title = theme.name + ' · ' + theme.color;
      var dot = h('i');
      dot.style.background = theme.color;
      button.appendChild(dot);
      button.appendChild(h('span', null, theme.name));
      button.addEventListener('click', function () {
        setSvgColor(theme.color);
      });
      els.svgSwatches.appendChild(button);
    });
  }

  function syncSwatches() {
    if (!els.svgSwatches) return;
    var buttons = els.svgSwatches.querySelectorAll('.swatch');
    for (var i = 0; i < buttons.length; i++) {
      var match = String(buttons[i].dataset.color).toLowerCase() === svgState.color.toLowerCase();
      buttons[i].setAttribute('aria-pressed', match ? 'true' : 'false');
    }
  }

  function setSvgColor(color) {
    svgState.color = sanitizeColor(color);
    if (els.svgColor) els.svgColor.value = svgState.color;
    syncSwatches();
    updateSvg();
  }

  function selectSvg(name) {
    svgState.selected = findSvgIcon(name).name;
    updateSvg();
  }

  function paintCell(cell) {
    var isSelected = cell.dataset.name === svgState.selected;
    cell.className = 'icon-cell' + (isSelected ? ' is-selected' : '') + (cell._flash ? ' is-flash' : '');
  }

  function paintCells() {
    for (var i = 0; i < svgButtons.length; i++) paintCell(svgButtons[i].cell);
  }

  function flashCell(cell, text) {
    if (!cell) return;
    cell._flash = true;
    paintCell(cell);
    var flag = cell.querySelector('.icon-flag');
    if (flag) flag.textContent = text;
    if (cell._flashTimer && typeof clearTimeout === 'function') clearTimeout(cell._flashTimer);
    if (typeof setTimeout === 'function') {
      cell._flashTimer = setTimeout(function () {
        cell._flash = false;
        paintCell(cell);
        if (flag) flag.textContent = '';
      }, 1200);
    }
  }

  function cellFor(name) {
    for (var i = 0; i < svgButtons.length; i++) {
      if (svgButtons[i].icon.name === name) return svgButtons[i].cell;
    }
    return null;
  }

  function renderSvgGrid() {
    if (!els.svgGrid) return;
    els.svgGrid.innerHTML = '';
    svgButtons = [];
    SAMPLE_ICONS.forEach(function (icon) {
      var cell = h('div', 'icon-cell');
      cell.dataset.name = icon.name;

      var btn = h('button', 'icon-btn');
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Copy the SVG code for ' + icon.name);
      btn.title = icon.name + ' — ' + icon.category;
      btn.addEventListener('click', function () {
        selectSvg(icon.name);
        copySelectedSvg();
      });
      cell.appendChild(btn);

      var dl = h('button', 'icon-dl', '↓');
      dl.type = 'button';
      dl.setAttribute('aria-label', 'Download ' + icon.name + '.svg');
      dl.title = 'Download ' + icon.name + '.svg';
      dl.addEventListener('click', function () {
        selectSvg(icon.name);
        downloadSelectedSvg();
      });
      cell.appendChild(dl);

      var flag = h('span', 'icon-flag', '');
      cell.appendChild(flag);

      els.svgGrid.appendChild(cell);
      svgButtons.push({ cell: cell, icon: icon, btn: btn, dl: dl });
    });
    updateSvg();
  }

  function selectedSvgMarkup() {
    var icon = findSvgIcon(svgState.selected);
    return svgMarkup(icon, svgState.color, svgState.stroke, svgState.size, true);
  }

  function updateSvg() {
    for (var i = 0; i < svgButtons.length; i++) {
      var entry = svgButtons[i];
      entry.btn.innerHTML = svgMarkup(entry.icon, svgState.color, svgState.stroke, svgState.size, false) +
        '<span class="icon-name">' + entry.icon.name + '</span>';
    }
    var selected = findSvgIcon(svgState.selected);
    if (els.svgPreview) els.svgPreview.innerHTML = svgMarkup(selected, svgState.color, svgState.stroke, 48, false);
    if (els.svgSelected) els.svgSelected.textContent = selected.name + ' · ' + selected.category;
    if (els.svgCode) els.svgCode.textContent = selectedSvgMarkup();
    if (els.svgStrokeVal) els.svgStrokeVal.textContent = formatStroke(svgState.stroke) + 'px';
    if (els.svgSizeVal) els.svgSizeVal.textContent = Math.round(svgState.size) + 'px';
    if (els.svgColorHex) els.svgColorHex.textContent = svgState.color.toUpperCase();
    paintCells();
  }

  function fallbackCopy(text) {
    try {
      if (typeof document === 'undefined' || typeof document.createElement !== 'function') return false;
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      if (document.body) document.body.appendChild(area);
      if (typeof area.select === 'function') area.select();
      var ok = typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
      if (area.parentNode && typeof area.parentNode.removeChild === 'function') area.parentNode.removeChild(area);
      return !!ok;
    } catch (error) {
      return false;
    }
  }

  function copyText(text, done) {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text)); });
        return;
      }
    } catch (error) {
      /* fall through to the older copy path */
    }
    done(fallbackCopy(text));
  }

  function copyLaunchCode() {
    if (!els.launchCopy) return;
    var code = els.launchCopy.getAttribute('data-code') || '2027LAUNCH';
    copyText(code, function (ok) {
      if (els.launchCopyLive) {
        els.launchCopyLive.textContent = ok
          ? 'Copied the code ' + code + '. Paste it at Gumroad checkout for 20% off.'
          : 'Copying is blocked here. The code is ' + code + '.';
      }
      if (!ok || !els.launchCopy) return;
      els.launchCopy.textContent = 'Copied \u2713';
      els.launchCopy.setAttribute('data-copied', 'true');
      if (typeof setTimeout === 'function') {
        setTimeout(function () {
          if (!els.launchCopy) return;
          els.launchCopy.textContent = code;
          els.launchCopy.setAttribute('data-copied', 'false');
        }, 1800);
      }
    });
  }

  function copySelectedSvg() {
    var icon = findSvgIcon(svgState.selected);
    var cell = cellFor(icon.name);
    copyText(selectedSvgMarkup(), function (ok) {
      if (ok) flashCell(cell, 'Copied');
      if (els.svgStatus) {
        els.svgStatus.textContent = ok
          ? 'Copied the SVG code for ' + icon.name + '.'
          : 'Copying is blocked here. Select the code above and copy it manually.';
      }
    });
  }

  function saveSvgFile(filename, text) {
    try {
      if (typeof document === 'undefined' || !document.body || typeof document.createElement !== 'function') return false;
      var link = document.createElement('a');
      var url = '';
      if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml;charset=utf-8' }));
        link.href = url;
      } else {
        link.href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
      }
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      if (typeof link.click === 'function') link.click();
      if (link.parentNode && typeof link.parentNode.removeChild === 'function') link.parentNode.removeChild(link);
      if (url && typeof URL.revokeObjectURL === 'function' && typeof setTimeout === 'function') {
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      }
      return true;
    } catch (error) {
      return false;
    }
  }

  function downloadSelectedSvg() {
    var icon = findSvgIcon(svgState.selected);
    var cell = cellFor(icon.name);
    var ok = saveSvgFile(icon.name + '.svg', selectedSvgMarkup());
    if (ok) flashCell(cell, 'Saved');
    if (els.svgStatus) {
      els.svgStatus.textContent = ok
        ? 'Downloaded ' + icon.name + '.svg.'
        : 'The download could not start. Copy the SVG code instead.';
    }
  }

  /* ---------- tabs ---------- */

  var TAB_NAMES = ['subs', 'free', 'fund', 'seller', 'svg', 'airbnb', 'estate', 'contractor', 'saas'];
  var TAB_HASHES = { subs: '#subscriptions', free: '#freelance-rate', fund: '#emergency-fund', seller: '#seller-margin', svg: '#svg-icons', airbnb: '#airbnb-profit', estate: '#estate-distribution', contractor: '#contractor-bid', saas: '#saas-runway' };
  var TAB_SLUGS = { subs: 'subscriptions', free: 'freelance-rate', fund: 'emergency-fund', seller: 'seller-margin', svg: 'svg-colorizer', airbnb: 'airbnb-profit', estate: 'estate-distribution', contractor: 'contractor-bid', saas: 'saas-runway' };
  /* Every spelling a shared link might use for a tool, mapped to its tab.
     Used for both the ?tool= query parameter and the #hash deep links. */
  var TOOL_ALIASES = {
    'subscriptions': 'subs', 'subscription': 'subs', 'subs': 'subs', 'subscription-calculator': 'subs',
    'subscription-cost': 'subs', 'subscription-leak': 'subs', 'subscription-leak-calculator': 'subs',
    'freelance-rate': 'free', 'freelance': 'free', 'free': 'free', 'freelance-rate-calculator': 'free',
    'freelance-hourly-rate': 'free', 'hourly-rate': 'free', 'hourly-rate-calculator': 'free',
    'emergency-fund': 'fund', 'emergency': 'fund', 'fund': 'fund', 'emergency-fund-debt': 'fund',
    'emergency-fund-calculator': 'fund', 'emergency-fund-and-debt-payoff': 'fund', 'debt-payoff': 'fund',
    'seller-margin': 'seller', 'seller': 'seller', 'seller-margin-calculator': 'seller',
    'seller-fee-calculator': 'seller', 'seller-fee': 'seller', 'seller-fee-reverse-calculator': 'seller',
    'margin-calculator': 'seller', 'margin': 'seller',
    'svg-colorizer': 'svg', 'svg-icon-colorizer': 'svg', 'svg-icons': 'svg', 'svg': 'svg',
    'svg-icon': 'svg', 'icon-colorizer': 'svg', 'svg-color': 'svg',
    'airbnb': 'airbnb', 'airbnb-profit': 'airbnb', 'airbnb-profit-calculator': 'airbnb',
    'airbnb-calculator': 'airbnb', 'airbnb-revenue': 'airbnb', 'short-term-rental': 'airbnb',
    'short-term-rental-calculator': 'airbnb', 'str': 'airbnb', 'str-profit': 'airbnb',
    'rental-profit': 'airbnb', 'rental-profit-calculator': 'airbnb', 'occupancy': 'airbnb',
    'break-even-occupancy': 'airbnb',
    'estate': 'estate', 'estate-distribution': 'estate', 'estate-distribution-calculator': 'estate',
    'estate-probate': 'estate', 'estate-settlement': 'estate', 'estate-split': 'estate',
    'estate-calculator': 'estate', 'probate': 'estate', 'probate-calculator': 'estate',
    'probate-distribution': 'estate', 'inheritance': 'estate', 'inheritance-calculator': 'estate',
    'inheritance-distribution': 'estate', 'distribution': 'estate',
    'contractor': 'contractor', 'contractor-bid': 'contractor', 'contractor-bid-calculator': 'contractor',
    'contractor-calculator': 'contractor', 'contractor-margin': 'contractor', 'contractor-margin-calculator': 'contractor',
    'job-costing': 'contractor', 'job-costing-calculator': 'contractor', 'job-margin': 'contractor',
    'job-margin-calculator': 'contractor', 'bid': 'contractor', 'bid-calculator': 'contractor',
    'handyman': 'contractor', 'handyman-bid': 'contractor', 'handyman-bid-calculator': 'contractor',
    'construction-bid': 'contractor', 'estimate-calculator': 'contractor',
    'saas': 'saas', 'saas-runway': 'saas', 'saas-mrr': 'saas', 'saas-mrr-runway': 'saas',
    'mrr': 'saas', 'mrr-runway': 'saas', 'runway': 'saas', 'cash-runway': 'saas',
    'saas-metrics': 'saas', 'saas-calculator': 'saas', 'saas-financial-model': 'saas',
    'mrr-churn': 'saas', 'churn': 'saas', 'ltv-cac': 'saas', 'subscription-mrr': 'saas'
  };

  function tabFromValue(value) {
    if (!value) return null;
    var key = String(value).toLowerCase().replace(/^#/, '').replace(/[^a-z0-9-]/g, '');
    return Object.prototype.hasOwnProperty.call(TOOL_ALIASES, key) ? TOOL_ALIASES[key] : null;
  }

  function tabFromSearch(search) {
    var match = /[?&]tool=([^&#]*)/i.exec(search || '');
    if (!match) return null;
    var value = match[1];
    try {
      value = decodeURIComponent(value.replace(/\+/g, ' '));
    } catch (error) {
      /* keep the raw value */
    }
    return tabFromValue(value);
  }

  function tabUrl(name) {
    var slug = TAB_SLUGS[name] || TAB_SLUGS.subs;
    var search = '';
    var path = '';
    try {
      search = window.location.search || '';
      path = window.location.pathname || '';
    } catch (error) {
      search = '';
      path = '';
    }
    if (/(?:^|[?&])tool=/i.test(search)) {
      /* the visitor arrived through a ?tool= link: keep that form as they switch tabs */
      return path + search.replace(/([?&]tool=)[^&#]*/i, '$1' + slug);
    }
    return TAB_HASHES[name] || '#subscriptions';
  }

  function tabElements() {
    return [els.tabSubs, els.tabFree, els.tabFund, els.tabSeller, els.tabSvg, els.tabAirbnb, els.tabEstate, els.tabContractor, els.tabSaas];
  }

  function panelElements() {
    return [els.panelSubs, els.panelFree, els.panelFund, els.panelSeller, els.panelSvg, els.panelAirbnb, els.panelEstate, els.panelContractor, els.panelSaas];
  }

  function selectTab(name, moveFocus) {
    var idx = TAB_NAMES.indexOf(name);
    if (idx === -1) idx = 0;
    var tabs = tabElements();
    var panels = panelElements();
    for (var i = 0; i < TAB_NAMES.length; i++) {
      var selected = i === idx;
      if (tabs[i]) {
        tabs[i].setAttribute('aria-selected', selected ? 'true' : 'false');
        tabs[i].tabIndex = selected ? 0 : -1;
      }
      if (panels[i]) panels[i].hidden = !selected;
    }

    if (moveFocus && tabs[idx]) tabs[idx].focus();

    var url = tabUrl(TAB_NAMES[idx]);
    try {
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', url);
      }
    } catch (error) {
      /* file:// or a sandboxed frame: the tab still works without the URL update */
    }
    syncToolCanonical(TAB_NAMES[idx]);
  }

  /* A ?tool= link on the hub shows one calculator. Point its canonical at that
     calculator's own /tools/<slug>/ page so the shared deep link consolidates
     with the static page. The plain hub (no ?tool=) keeps its own canonical. */
  function syncToolCanonical(name) {
    var search = '';
    try {
      search = window.location.search || '';
    } catch (error) {
      search = '';
    }
    if (!/(?:^|[?&])tool=/i.test(search)) return;
    var link = typeof document.querySelector === 'function' ? document.querySelector('link[rel="canonical"]') : null;
    if (!link) return;
    var slug = TAB_SLUGS[name] || TAB_SLUGS.subs;
    link.setAttribute('href', 'https://masterkeydigital.github.io/masterkey-tools/tools/' + slug + '/');
  }

  function tabFromHash(hash) {
    return tabFromValue(hash) || 'subs';
  }

  function isTabHash(hash) {
    return tabFromValue(hash) !== null;
  }

  function initTabs() {
    var tabs = tabElements();
    var hasTabList = tabs.some(function (tab) { return !!tab; });
    /* dedicated /tools/<slug>/ pages carry one panel and no tab list */
    if (!hasTabList) return;
    tabs.forEach(function (tab, index) {
      if (!tab) return;
      tab.addEventListener('click', function () {
        selectTab(TAB_NAMES[index], false);
      });
      tab.addEventListener('keydown', function (event) {
        var next = -1;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        if (next !== -1) {
          event.preventDefault();
          selectTab(TAB_NAMES[next], true);
        }
      });
    });

    var requested = null;
    try {
      requested = tabFromSearch(window.location.search);
    } catch (error) {
      requested = null;
    }
    var hash = window.location.hash;
    if (requested) {
      /* ?tool=seller-margin (and its aliases) opens that tab straight away */
      selectTab(requested, false);
    } else if (isTabHash(hash)) {
      selectTab(tabFromHash(hash), false);
    }
    window.addEventListener('hashchange', function () {
      var changed = window.location.hash;
      if (isTabHash(changed)) {
        selectTab(tabFromHash(changed), false);
      }
    });
  }

  /* ---------- offer badge ---------- */

  /* Each launch offer pairs a badge (carrying data-expires) with the discounted
     price line, the struck original price and the plain full price. Once the
     Gumroad code expires, the badge and discount disappear and the plain price
     stays on the page. */
  var OFFERS = [
    { badge: 'launch-badge', promo: 'launch-promo', base: 'launch-base', strike: 'launch-strike' },
    { badge: 'rec-tracker-badge', promo: 'rec-tracker-promo', base: 'rec-tracker-base', strike: 'rec-tracker-was' },
    { badge: 'rec-notion-badge', promo: 'rec-notion-promo', base: 'rec-notion-base', strike: 'rec-notion-was' },
    { badge: 'rec-planner-badge', promo: 'rec-planner-promo', base: 'rec-planner-base', strike: 'rec-planner-was' },
    { badge: 'ledger-badge', promo: 'ledger-promo', base: 'ledger-base', strike: 'ledger-strike' },
    { badge: 'rec-debt-badge', promo: 'rec-debt-promo', base: 'rec-debt-base', strike: 'rec-debt-was' },
    { badge: 'debt-badge', promo: 'debt-promo', base: 'debt-base', strike: 'debt-strike' },
    { badge: 'recard-debt-badge', promo: 'recard-debt-promo', base: 'recard-debt-base', strike: 'recard-debt-was' },
    { badge: 'recard-tracker-badge', promo: 'recard-tracker-promo', base: 'recard-tracker-base', strike: 'recard-tracker-was' },
    { badge: 'recard-ledger-badge', promo: 'recard-ledger-promo', base: 'recard-ledger-base', strike: 'recard-ledger-was' },
    { badge: 'recard-planner-badge', promo: 'recard-planner-promo', base: 'recard-planner-base', strike: 'recard-planner-was' },
    { badge: 'recard-notion-badge', promo: 'recard-notion-promo', base: 'recard-notion-base', strike: 'recard-notion-was' },
    { badge: 'rec-seller-badge', promo: 'rec-seller-promo', base: 'rec-seller-base', strike: 'rec-seller-was' },
    { badge: 'rec-apify2-badge', promo: 'rec-apify2-promo', base: 'rec-apify2-base', strike: 'rec-apify2-was' },
    { badge: 'rec-saas-apify1-badge', promo: 'rec-saas-apify1-promo', base: 'rec-saas-apify1-base', strike: 'rec-saas-apify1-was' },
    { badge: 'rec-apify1-badge', promo: 'rec-apify1-promo', base: 'rec-apify1-base', strike: 'rec-apify1-was' },
    { badge: 'rec-antileak-badge', promo: 'rec-antileak-promo', base: 'rec-antileak-base', strike: 'rec-antileak-was', extra: 'rec-antileak-pro' },
    { badge: 'recard-antileak-badge', promo: 'recard-antileak-promo', base: 'recard-antileak-base', strike: 'recard-antileak-was', extra: 'recard-antileak-pro' },
    { badge: 'seller-badge', promo: 'seller-promo', base: 'seller-base', strike: 'seller-strike' },
    { badge: 'rec-svg-badge', promo: 'rec-svg-promo', base: 'rec-svg-base', strike: 'rec-svg-was' },
    { badge: 'svg-badge', promo: 'svg-promo', base: 'svg-base', strike: 'svg-strike' },
    { badge: 'rec-airbnb-badge', promo: 'rec-airbnb-promo', base: 'rec-airbnb-base', strike: 'rec-airbnb-was' },
    { badge: 'airbnb-badge', promo: 'airbnb-promo', base: 'airbnb-base', strike: 'airbnb-strike' },
    { badge: 'recard-airbnb-badge', promo: 'recard-airbnb-promo', base: 'recard-airbnb-base', strike: 'recard-airbnb-was' },
    { badge: 'recard-seller-badge', promo: 'recard-seller-promo', base: 'recard-seller-base', strike: 'recard-seller-was' },
    { badge: 'recard-svg-badge', promo: 'recard-svg-promo', base: 'recard-svg-base', strike: 'recard-svg-was' },
    { badge: 'rec-estate-badge', promo: 'rec-estate-promo', base: 'rec-estate-base', strike: 'rec-estate-was' },
    { badge: 'estate-badge', promo: 'estate-promo', base: 'estate-base', strike: 'estate-strike' },
    { badge: 'recard-estate-badge', promo: 'recard-estate-promo', base: 'recard-estate-base', strike: 'recard-estate-was' },
    { badge: 'rec-contractor-badge', promo: 'rec-contractor-promo', base: 'rec-contractor-base', strike: 'rec-contractor-was' },
    { badge: 'contractor-badge', promo: 'contractor-promo', base: 'contractor-base', strike: 'contractor-strike' },
    { badge: 'recard-contractor-badge', promo: 'recard-contractor-promo', base: 'recard-contractor-base', strike: 'recard-contractor-was' },
    { badge: 'rec-saas-badge', promo: 'rec-saas-promo', base: 'rec-saas-base', strike: 'rec-saas-was' },
    { badge: 'saas-badge', promo: 'saas-promo', base: 'saas-base', strike: 'saas-strike' },
    { badge: 'recard-saas-badge', promo: 'recard-saas-promo', base: 'recard-saas-base', strike: 'recard-saas-was' },
    { badge: 'rec-saas-notion-badge', promo: 'rec-saas-notion-promo', base: 'rec-saas-notion-base', strike: 'rec-saas-notion-was' },
    { badge: 'saas-notion-badge', promo: 'saas-notion-promo', base: 'saas-notion-base', strike: 'saas-notion-was' },
    { badge: 'recard-saas-notion-badge', promo: 'recard-saas-notion-promo', base: 'recard-saas-notion-base', strike: 'recard-saas-notion-was' },
    { badge: 'recard-bundle-badge', promo: 'recard-bundle-promo', base: 'recard-bundle-base', strike: 'recard-bundle-strike', extra: 'recard-bundle-commercial' }
  ];

  function expireLaunchOffer() {
    var now = Date.now();
    OFFERS.forEach(function (ids) {
      var badge = el(ids.badge);
      if (!badge) return;
      var raw = badge.getAttribute('data-expires');
      var expires = raw ? Date.parse(raw) : NaN;
      var expired = isFinite(expires) && now >= expires;
      var promo = el(ids.promo);
      var base = el(ids.base);
      var strike = el(ids.strike);
      var extra = ids.extra ? el(ids.extra) : null;

      if (expired) {
        badge.hidden = true;
        if (promo) promo.hidden = true;
        if (strike) strike.hidden = true;
        if (extra) extra.hidden = true;
        if (base) base.hidden = false;
      } else {
        badge.hidden = false;
        if (promo) promo.hidden = false;
        if (strike) strike.hidden = false;
        if (extra) extra.hidden = false;
        if (base) base.hidden = true;
      }
    });

    var bar = el('launch-bar');
    if (bar) {
      var barRaw = bar.getAttribute('data-expires');
      var barEnds = barRaw ? Date.parse(barRaw) : NaN;
      bar.hidden = isFinite(barEnds) && now >= barEnds;
    }

    ['ef-dynamic-offer', 'saas-dynamic-offer'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      var dynRaw = node.getAttribute('data-expires');
      var dynEnds = dynRaw ? Date.parse(dynRaw) : NaN;
      node.hidden = isFinite(dynEnds) && now >= dynEnds;
    });
  }

  /* ---------- init ---------- */

  /* ---------- 리드 마그넷 링크 ----------
     무료 1장 체크시트의 $0 상품이 Gumroad에 올라오면 아래 한 줄만 그 상품 URL로 바꾸면
     페이지의 모든 [data-lead-url] 배너가 함께 바뀐다. */
  var LEAD_MAGNET_URL = 'https://hennak6.gumroad.com/l/free-freelancer-seller-profit-cheat-sheet';

  function wireLeadMagnets() {
    var banners = document.querySelectorAll('[data-lead-url]');
    for (var i = 0; i < banners.length; i++) {
      banners[i].setAttribute('href', LEAD_MAGNET_URL);
    }
  }

  function init() {
    cacheElements();
    initTabs();
    expireLaunchOffer();
    wireLeadMagnets();

    renderPresets();
    renderRows();
    renderPlatforms();
    renderSwatches();
    renderSvgGrid();

    if (els.rate) {
      els.rate.addEventListener('change', renderSubs);
    }

    if (els.addForm) {
      els.addForm.addEventListener('submit', function (event) {
        event.preventDefault();
        var name = els.addName.value.trim();
        var price = clampNumber(els.addPrice.value, 0, 100000, 0);
        if (!name) {
          els.addName.focus();
          return;
        }
        addItem(name, price, els.addCycle.value, 'Custom');
        els.addName.value = '';
        els.addPrice.value = '';
        els.addCycle.value = 'monthly';
        els.addName.focus();
      });
    }

    [els.flNet, els.flHours, els.flWeeks, els.flExp, els.flTax].forEach(function (input) {
      if (input) input.addEventListener('input', renderFreelance);
    });

    if (els.flReset) {
      els.flReset.addEventListener('click', function () {
        els.flNet.value = '80000';
        els.flHours.value = '25';
        els.flWeeks.value = '48';
        els.flExp.value = '12';
        els.flTax.value = '25';
        renderFreelance();
      });
    }

    [els.efExpenses, els.efSaved, els.efMonthly, els.efDebtBalance, els.efDebtApr].forEach(function (input) {
      if (input) input.addEventListener('input', renderEmergency);
    });
    if (els.efCover) {
      els.efCover.addEventListener('change', renderEmergency);
    }
    if (els.efReset) {
      els.efReset.addEventListener('click', function () {
        els.efExpenses.value = '3200';
        els.efCover.value = '6';
        els.efSaved.value = '4000';
        els.efMonthly.value = '600';
        els.efDebtBalance.value = '5000';
        els.efDebtApr.value = '22';
        renderEmergency();
      });
    }

    renderSubs();
    renderFreelance();
    renderEmergency();

    [els.smPrice, els.smTargetProfit, els.smCost, els.smAd, els.smDiscount, els.smMargin, els.smCustomPercent, els.smCustomFixed].forEach(function (input) {
      if (input) input.addEventListener('input', renderSeller);
    });
    if (els.smMode) els.smMode.addEventListener('change', renderSeller);
    if (els.smReset) {
      els.smReset.addEventListener('click', function () {
        sellerState.platform = 'etsy';
        els.smMode.value = 'price';
        els.smPrice.value = '19.99';
        els.smTargetProfit.value = '8';
        els.smCost.value = '6';
        els.smAd.value = '8';
        els.smDiscount.value = '10';
        els.smMargin.value = '50';
        els.smCustomPercent.value = '10';
        els.smCustomFixed.value = '0';
        syncPlatforms();
        renderSeller();
      });
    }
    renderSeller();

    [els.airAdr, els.airOccupancy, els.airNightsOpen, els.airStayNights, els.airCleaningFee,
      els.airCleaningCost, els.airFee, els.airRent, els.airUtilities, els.airOther].forEach(function (input) {
      if (input) input.addEventListener('input', renderAirbnb);
    });
    if (els.airReset) {
      els.airReset.addEventListener('click', function () {
        els.airAdr.value = '180';
        els.airOccupancy.value = '65';
        els.airNightsOpen.value = '30';
        els.airStayNights.value = '3';
        els.airCleaningFee.value = '60';
        els.airCleaningCost.value = '45';
        els.airFee.value = '3';
        els.airRent.value = '1650';
        els.airUtilities.value = '210';
        els.airOther.value = '140';
        renderAirbnb();
      });
    }
    renderAirbnb();

    [els.estAssets, els.estDebts, els.estAdvances].concat(els.estNames, els.estShares).forEach(function (input) {
      if (input) input.addEventListener('input', renderEstate);
    });
    if (els.estReset) {
      els.estReset.addEventListener('click', function () {
        els.estAssets.value = '480000';
        els.estDebts.value = '60000';
        els.estAdvances.value = '20000';
        els.estNames[0].value = 'Daughter';
        els.estNames[1].value = 'Son';
        els.estNames[2].value = 'Grandchild';
        els.estNames[3].value = '';
        els.estShares[0].value = '40';
        els.estShares[1].value = '40';
        els.estShares[2].value = '20';
        els.estShares[3].value = '0';
        renderEstate();
      });
    }
    renderEstate();

    [els.cbHours, els.cbRate, els.cbMaterials, els.cbSub, els.cbOther,
      els.cbOverhead, els.cbContingency, els.cbMargin, els.cbBid].forEach(function (input) {
      if (input) input.addEventListener('input', renderContractor);
    });
    if (els.cbReset) {
      els.cbReset.addEventListener('click', function () {
        els.cbHours.value = '40';
        els.cbRate.value = '32';
        els.cbMaterials.value = '900';
        els.cbSub.value = '500';
        els.cbOther.value = '150';
        els.cbOverhead.value = '12';
        els.cbContingency.value = '5';
        els.cbMargin.value = '25';
        els.cbBid.value = '4500';
        renderContractor();
      });
    }
    renderContractor();

    [els.saasCustomers, els.saasArpu, els.saasNew, els.saasChurn,
      els.saasMargin, els.saasCac, els.saasOpex, els.saasCash].forEach(function (input) {
      if (input) input.addEventListener('input', renderSaaS);
    });
    if (els.saasReset) {
      els.saasReset.addEventListener('click', function () {
        els.saasCustomers.value = '140';
        els.saasArpu.value = '39';
        els.saasNew.value = '30';
        els.saasChurn.value = '4';
        els.saasMargin.value = '82';
        els.saasCac.value = '150';
        els.saasOpex.value = '9500';
        els.saasCash.value = '150000';
        renderSaaS();
      });
    }
    renderSaaS();

    if (els.efCsv) {
      els.efCsv.addEventListener('click', function () {
        var report = emergencyReport(Calc.emergencyPlan(readEmergencyInputs()));
        downloadText(report.filename, report.csv, 'text/csv;charset=utf-8');
      });
    }
    if (els.efPrint) {
      els.efPrint.addEventListener('click', function () {
        openPrintReport(reportHtml(emergencyReport(Calc.emergencyPlan(readEmergencyInputs()))));
      });
    }
    if (els.saasCsv) {
      els.saasCsv.addEventListener('click', function () {
        var report = saasReport(Calc.saasPlan(readSaaSInputs()));
        downloadText(report.filename, report.csv, 'text/csv;charset=utf-8');
      });
    }
    if (els.saasPrint) {
      els.saasPrint.addEventListener('click', function () {
        openPrintReport(reportHtml(saasReport(Calc.saasPlan(readSaaSInputs()))));
      });
    }
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('afterprint', function () {
        if (document.body && document.body.classList) document.body.classList.remove('is-printing-report');
      });
    }

    if (els.svgColor) {
      els.svgColor.addEventListener('input', function () {
        setSvgColor(els.svgColor.value);
      });
    }
    if (els.svgStroke) {
      els.svgStroke.addEventListener('input', function () {
        svgState.stroke = clampNumber(els.svgStroke.value, 1.25, 2.5, 1.75);
        updateSvg();
      });
    }
    if (els.svgSize) {
      els.svgSize.addEventListener('input', function () {
        svgState.size = Math.round(clampNumber(els.svgSize.value, 16, 48, 32));
        updateSvg();
      });
    }
    if (els.launchCopy) {
      els.launchCopy.addEventListener('click', copyLaunchCode);
    }
    if (els.svgCopy) {
      els.svgCopy.addEventListener('click', copySelectedSvg);
    }
    if (els.svgDownload) {
      els.svgDownload.addEventListener('click', downloadSelectedSvg);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
