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
    money: money,
    group: group,
    pct: pct
  };

  var root = typeof globalThis !== 'undefined' ? globalThis : {};
  root.Calc = Calc;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Calc: Calc, PRESETS: PRESETS };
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
    els.panelSubs = el('panel-subs');
    els.panelFree = el('panel-free');
    els.panelFund = el('panel-fund');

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
  }

  /* ---------- tabs ---------- */

  var TAB_NAMES = ['subs', 'free', 'fund'];
  var TAB_HASHES = { subs: '#subscriptions', free: '#freelance-rate', fund: '#emergency-fund' };

  function tabElements() {
    return [els.tabSubs, els.tabFree, els.tabFund];
  }

  function panelElements() {
    return [els.panelSubs, els.panelFree, els.panelFund];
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

    var hash = TAB_HASHES[TAB_NAMES[idx]];
    try {
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', hash);
      }
    } catch (error) {
      /* file:// or a sandboxed frame: the tab still works without the hash */
    }
  }

  function tabFromHash(hash) {
    if (hash === '#freelance-rate' || hash === '#freelance') return 'free';
    if (hash === '#emergency-fund' || hash === '#emergency' || hash === '#emergency-fund-debt') return 'fund';
    return 'subs';
  }

  function initTabs() {
    var tabs = tabElements();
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

    var hash = window.location.hash;
    if (hash === '#freelance-rate' || hash === '#freelance' ||
        hash === '#emergency-fund' || hash === '#emergency' || hash === '#emergency-fund-debt') {
      selectTab(tabFromHash(hash), false);
    }
    window.addEventListener('hashchange', function () {
      var changed = window.location.hash;
      if (changed === '#freelance-rate' || changed === '#freelance' || changed === '#subscriptions' ||
          changed === '#emergency-fund' || changed === '#emergency' || changed === '#emergency-fund-debt') {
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
    { badge: 'planner-badge', promo: 'planner-promo', base: 'planner-base', strike: 'planner-strike' },
    { badge: 'recard-tracker-badge', promo: 'recard-tracker-promo', base: 'recard-tracker-base', strike: 'recard-tracker-was' },
    { badge: 'recard-ledger-badge', promo: 'recard-ledger-promo', base: 'recard-ledger-base', strike: 'recard-ledger-was' },
    { badge: 'recard-planner-badge', promo: 'recard-planner-promo', base: 'recard-planner-base', strike: 'recard-planner-was' },
    { badge: 'recard-notion-badge', promo: 'recard-notion-promo', base: 'recard-notion-base', strike: 'recard-notion-was' }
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

      if (expired) {
        badge.hidden = true;
        if (promo) promo.hidden = true;
        if (strike) strike.hidden = true;
        if (base) base.hidden = false;
      } else {
        badge.hidden = false;
        if (promo) promo.hidden = false;
        if (strike) strike.hidden = false;
        if (base) base.hidden = true;
      }
    });
  }

  /* ---------- init ---------- */

  function init() {
    cacheElements();
    initTabs();
    expireLaunchOffer();

    renderPresets();
    renderRows();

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
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
