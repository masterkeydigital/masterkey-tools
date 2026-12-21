#!/usr/bin/env node
/* kr/ 계산기 테스트 실행기
   node test/run.js
   단위 · DOM · 딥링크 · 구조 QA를 차례로 돌리고, 하나라도 실패하면 exit 1. */
'use strict';

const { run } = require('./harness');

const suites = [
  ['단위 (계산)', './calc.tests.js'],
  ['DOM (화면)', './dom.tests.js'],
  ['딥링크 (?tool=)', './deeplink.tests.js'],
  ['전용 페이지 (/kr/tax/ 등)', './pages.tests.js'],
  ['AEO 진단 페이지 (/kr/aeo/)', './aeo.tests.js'],
  ['구조 QA', './qa.tests.js']
];

let failed = 0;
let total = 0;
for (const [label, file] of suites) {
  require(file);
  const result = run(label);
  failed += result.failed;
  total += result.total;
}

console.log('');
console.log(`합계: ${total - failed}/${total} 통과`);
process.exit(failed === 0 ? 0 : 1);
