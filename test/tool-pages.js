#!/usr/bin/env node
/* Dedicated English tool pages: node test/tool-pages.js
   Each tools/<slug>/index.html carries one panel and no tab list. This runs the
   real assets/app.js against every page with the DOM shim and checks that it
   starts without errors and renders the same headline figures as the hub.
   Exit code 0 means every page passed. */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const APP = fs.readFileSync(path.join(ROOT, 'assets/app.js'), 'utf8');
const STUB = fs.readFileSync(path.join(__dirname, 'dom-stub.js'), 'utf8');

function idsOf(html) {
  return Array.from(new Set((html.match(/\sid="([^"]+)"/g) || []).map((m) => m.slice(5, -1))));
}

function seedOf(html) {
  const values = {};
  const attrs = {};
  const tagRe = /<(input|select|button|span|div)\b([^>]*)>/g;
  let match;
  while ((match = tagRe.exec(html)) !== null) {
    const tag = match[1];
    const body = match[2];
    const id = /\sid="([^"]+)"/.exec(body);
    if (!id) continue;
    const value = /\svalue="([^"]*)"/.exec(body);
    if (tag !== 'button' && value) values[id[1]] = value[1];
    let attr;
    const attrRe = /\s(data-[a-z-]+)="([^"]*)"/g;
    while ((attr = attrRe.exec(body)) !== null) {
      attrs[id[1]] = attrs[id[1]] || {};
      attrs[id[1]][attr[1]] = attr[2];
    }
  }
  return { values, attrs };
}

function buildDomFrom(html, url) {
  const errors = [];
  const context = {
    console: { log: function () {}, warn: function () {}, error: function () { errors.push(Array.prototype.join.call(arguments, ' ')); } },
    setTimeout: setTimeout,
    clearTimeout: clearTimeout
  };
  vm.createContext(context);
  vm.runInContext(STUB, context);
  vm.runInContext('globalThis.__installDom(' + JSON.stringify(idsOf(html)) + ');', context);
  if (url) vm.runInContext('globalThis.__setLocation(' + JSON.stringify(url) + ');', context);
  const seed = seedOf(html);
  vm.runInContext(
    '(function (seed) {' +
    '  var doc = globalThis.document;' +
    '  Object.keys(seed.values).forEach(function (id) { var n = doc.getElementById(id); if (n) n.value = seed.values[id]; });' +
    '  Object.keys(seed.attrs).forEach(function (id) { var n = doc.getElementById(id); if (!n) return;' +
    '    Object.keys(seed.attrs[id]).forEach(function (k) { n.setAttribute(k, seed.attrs[id][k]); }); });' +
    '})(' + JSON.stringify(seed) + ');',
    context
  );
  vm.runInContext(APP, context);
  return { context: context, errors: errors };
}

const HEADLINES = ['sub-total-year', 'fl-rate-value', 'ef-target', 'sm-headline', 'air-headline', 'est-headline', 'cb-headline', 'saas-headline'];

const hubHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const hub = buildDomFrom(hubHtml);
const hubValues = {};
HEADLINES.forEach(function (id) {
  const node = hub.context.document.getElementById(id);
  hubValues[id] = node ? node.textContent : null;
});

let passed = 0;
const failures = [];
function test(label, fn) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    failures.push(label + ': ' + error.message);
  }
}

const SLUGS = ['subscriptions', 'freelance-rate', 'emergency-fund', 'seller-margin', 'svg-colorizer', 'airbnb-profit', 'estate-distribution', 'contractor-bid', 'saas-runway'];

SLUGS.forEach(function (slug) {
  const file = path.join(ROOT, 'tools', slug, 'index.html');
  test('tool page ' + slug + ' exists with self canonical', function () {
    const html = fs.readFileSync(file, 'utf8');
    if (html.indexOf('<link rel="canonical" href="https://masterkeydigital.github.io/masterkey-tools/tools/' + slug + '/">') === -1) {
      throw new Error('canonical is not the page itself');
    }
    if (html.indexOf('id="tab-subs"') !== -1) throw new Error('dedicated page should not carry the hub tab list');
    const panels = idsOf(html).filter(function (id) { return id.indexOf('panel-') === 0; });
    if (panels.length !== 1) throw new Error('expected one panel, found ' + panels.join(', '));
  });

  test('tool page ' + slug + ' runs app.js and renders the hub figures', function () {
    const html = fs.readFileSync(file, 'utf8');
    const page = buildDomFrom(html, '/masterkey-tools/tools/' + slug + '/');
    if (page.errors.length) throw new Error('console.error: ' + page.errors[0]);
    HEADLINES.forEach(function (id) {
      if (html.indexOf('id="' + id + '"') === -1) return;
      const got = page.context.document.getElementById(id).textContent;
      if (hubValues[id] !== null && got !== hubValues[id]) {
        throw new Error(id + ' rendered ' + got + ' but the hub renders ' + hubValues[id]);
      }
    });
  });
});

test('a ?tool= hub link points its canonical at the dedicated page', function () {
  const fakeLink = { href: 'https://masterkeydigital.github.io/masterkey-tools/', setAttribute: function (k, v) { if (k === 'href') this.href = v; }, getAttribute: function (k) { return k === 'href' ? this.href : null; } };
  const context = {
    console: console,
    setTimeout: setTimeout,
    clearTimeout: clearTimeout
  };
  vm.createContext(context);
  vm.runInContext(STUB, context);
  vm.runInContext('globalThis.__installDom(' + JSON.stringify(idsOf(hubHtml)) + ');', context);
  vm.runInContext('globalThis.__setLocation("?tool=saas-runway");', context);
  context.document.querySelector = function (selector) {
    return selector === 'link[rel="canonical"]' ? fakeLink : null;
  };
  vm.runInContext(APP, context);
  if (fakeLink.href !== 'https://masterkeydigital.github.io/masterkey-tools/tools/saas-runway/') {
    throw new Error('canonical was ' + fakeLink.href);
  }
});

test('the plain hub keeps the root canonical', function () {
  const fakeLink = { href: 'https://masterkeydigital.github.io/masterkey-tools/', setAttribute: function (k, v) { if (k === 'href') this.href = v; }, getAttribute: function (k) { return k === 'href' ? this.href : null; } };
  const context = { console: console, setTimeout: setTimeout, clearTimeout: clearTimeout };
  vm.createContext(context);
  vm.runInContext(STUB, context);
  vm.runInContext('globalThis.__installDom(' + JSON.stringify(idsOf(hubHtml)) + ');', context);
  context.document.querySelector = function (selector) {
    return selector === 'link[rel="canonical"]' ? fakeLink : null;
  };
  vm.runInContext(APP, context);
  if (fakeLink.href !== 'https://masterkeydigital.github.io/masterkey-tools/') {
    throw new Error('canonical was ' + fakeLink.href);
  }
});

test('dedicated emergency-fund and saas-runway pages carry the report export and dynamic CTA blocks', function () {
  const pairs = [['emergency-fund', 'ef'], ['saas-runway', 'saas']];
  pairs.forEach(function (pair) {
    const html = fs.readFileSync(path.join(ROOT, 'tools', pair[0], 'index.html'), 'utf8');
    ['-csv', '-print', '-dynamic-title', '-dynamic-link', '-cta-dynamic'].forEach(function (suffix) {
      if (html.indexOf('id="' + pair[1] + suffix + '"') === -1) throw new Error(pair[0] + ' missing ' + pair[1] + suffix);
    });
    if (html.indexOf('dynamic-cta') === -1) throw new Error(pair[0] + ' missing dynamic CTA block');
  });
});

for (const failure of failures) console.log('  FAIL ' + failure);
console.log('전용 툴 페이지 테스트: ' + passed + '/' + (passed + failures.length) + ' 통과');
process.exit(failures.length === 0 ? 0 : 1);
