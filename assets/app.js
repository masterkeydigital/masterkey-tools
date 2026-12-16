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
    els.panelSubs = el('panel-subs');
    els.panelFree = el('panel-free');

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

  /* ---------- tabs ---------- */

  function selectTab(name, moveFocus) {
    var isSubs = name !== 'free';
    var tab = isSubs ? els.tabSubs : els.tabFree;
    var panel = isSubs ? els.panelSubs : els.panelFree;

    els.tabSubs.setAttribute('aria-selected', isSubs ? 'true' : 'false');
    els.tabFree.setAttribute('aria-selected', isSubs ? 'false' : 'true');
    els.tabSubs.tabIndex = isSubs ? 0 : -1;
    els.tabFree.tabIndex = isSubs ? -1 : 0;
    els.panelSubs.hidden = !isSubs;
    els.panelFree.hidden = isSubs;

    if (moveFocus) tab.focus();

    var hash = isSubs ? '#subscriptions' : '#freelance-rate';
    try {
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', hash);
      }
    } catch (error) {
      /* file:// or a sandboxed frame: the tab still works without the hash */
    }
  }

  function initTabs() {
    els.tabSubs.addEventListener('click', function () {
      selectTab('subs', false);
    });
    els.tabFree.addEventListener('click', function () {
      selectTab('free', false);
    });

    [els.tabSubs, els.tabFree].forEach(function (tab) {
      tab.addEventListener('keydown', function (event) {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft' || event.key === 'Home' || event.key === 'End') {
          event.preventDefault();
          var toFree = tab === els.tabSubs;
          if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            selectTab(toFree ? 'free' : 'subs', true);
          } else if (event.key === 'Home') {
            selectTab('subs', true);
          } else {
            selectTab('free', true);
          }
        }
      });
    });

    var hash = window.location.hash;
    if (hash === '#freelance-rate' || hash === '#freelance') {
      selectTab('free', false);
    }
    window.addEventListener('hashchange', function () {
      if (window.location.hash === '#freelance-rate') selectTab('free', false);
      if (window.location.hash === '#subscriptions') selectTab('subs', false);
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
    { badge: 'recard-tracker-badge', promo: 'recard-tracker-promo', base: 'recard-tracker-base', strike: 'recard-tracker-was' },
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

    renderSubs();
    renderFreelance();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
