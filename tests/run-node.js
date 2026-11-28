#!/usr/bin/env node
/* Ejecuta las pruebas unitarias en Node, sin dependencias: `npm test` o `node tests/run-node.js`. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const files = [
  'js/ml/utils.js',
  'js/ml/regression.js',
  'js/ml/astar.js',
  'js/ml/kmeans.js',
  'js/ml/dbscan.js',
  'js/ml/decisionTree.js',
  'js/ml/svm.js',
  'js/ml/knn.js',
  'js/data.js',
  'js/services/storage.js',
  'js/ui.js',
  'js/state.js',
  'js/services/notifications.js',
  'js/services/forecast.js',
  'js/services/inventory.js',
  'js/services/analytics.js',
  'js/services/orders.js',
  'js/services/routes.js',
  'js/services/chatbot.js',
  'js/services/export.js',
  'js/services/cart.js',
  'js/services/security.js',
  'js/services/xlsx.js',
  'js/services/reports.js',
  'js/services/tracking.js',
  'tests/specs.js',
  'tests/runner.js',
];

const context = vm.createContext({ console, performance, URLSearchParams });
for (const f of files) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), context, { filename: f });

const results = context.VIL.runTests();
let group = '';
for (const r of results) {
  if (r.group !== group) {
    group = r.group;
    console.log(`\n${group}`);
  }
  console.log(`  ${r.ok ? '✓' : '✗'} ${r.name} (${r.ms.toFixed(1)} ms)${r.ok ? '' : `\n      → ${r.error}`}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} pruebas exitosas`);
process.exit(failed ? 1 : 0);
