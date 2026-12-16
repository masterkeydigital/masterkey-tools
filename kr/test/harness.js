/* 아주 작은 테스트 하네스 — Node.js 내장 assert만 씁니다. */
'use strict';

const assert = require('node:assert/strict');

let results = [];

function test(name, fn) {
  try {
    fn();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, message: error && error.message ? error.message : String(error) });
  }
}

function approx(actual, expected, tolerance, label) {
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff <= tolerance,
    `${label || 'value'}: got ${actual}, expected ${expected} (±${tolerance})`
  );
}

function near(actual, expected, label) {
  approx(actual, expected, Math.max(0.5, Math.abs(expected) * 1e-9), label);
}

function run(suiteName) {
  const failures = results.filter((r) => !r.ok);
  for (const failure of failures) {
    console.log(`  FAIL [${suiteName}] ${failure.name}\n        ${failure.message}`);
  }
  console.log(`${suiteName}: ${results.length - failures.length}/${results.length} passed`);
  const summary = { total: results.length, failed: failures.length };
  results = [];
  return summary;
}

module.exports = { test, assert, approx, near, run };
