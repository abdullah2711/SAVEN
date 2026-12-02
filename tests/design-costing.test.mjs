// Original-transaction costing policy: weighted average, FIFO and specific identification.
import test from 'node:test';
import assert from 'node:assert/strict';
import {STOCK_MOVES, BATCHES, SERIALS} from '../docs/design/save/ui/ops-model.js';
import {ITEMS} from '../docs/design/save/ui/accounting-model.js';
import {issueValuation, batchIssueCost, costingPolicy} from '../docs/design/save/ui/costing.js';
import {previewValuationRecalculation} from '../docs/design/save/ui/recalc-engine.js';

function reset() {
  STOCK_MOVES.splice(0, STOCK_MOVES.length);
  BATCHES.splice(0, BATCHES.length);
  SERIALS.splice(0, SERIALS.length);
  ITEMS.push({code: 'COST-FIFO', name: 'Cost FIFO', unit: 'piece', costingPolicy: 'fifo'});
  ITEMS.push({code: 'COST-SPEC', name: 'Cost specific', unit: 'piece', costingPolicy: 'specific', batchPolicy: 'required'});
  ITEMS.push({code: 'COST-AVG', name: 'Cost average', unit: 'piece'});
}
function add(id, date, qty, value, extra = {}) {
  STOCK_MOVES.push({id, date, item: 'COST-FIFO', warehouse: 'WH-C', qty, value, unitCost: qty ? Math.abs(value / qty) : 0, ...extra});
  return STOCK_MOVES.at(-1);
}

test('ordinary issue valuation uses weighted average, FIFO layers and specific identification', () => {
  reset();
  add('CF-R1', '2026-11-01', 10, 1000);
  add('CF-R2', '2026-11-01', 10, 3000);
  assert.equal(costingPolicy('COST-FIFO'), 'fifo');
  const fifo = issueValuation({item: 'COST-FIFO', warehouse: 'WH-C', qty: 10, date: '2026-11-02'});
  assert.equal(fifo.method, 'fifo');
  assert.equal(fifo.value, 1000);
  const average = issueValuation({item: 'COST-AVG', warehouse: 'WH-A', qty: 1, date: '2026-11-02'});
  assert.equal(average.method, 'weighted-average');

  BATCHES.push({id: 'BAT-SPEC', item: 'COST-SPEC', warehouse: 'WH-S', qty: 10, remaining: 10, unitCost: 300, received: '2026-11-01', status: 'open'});
  const specific = issueValuation({item: 'COST-SPEC', warehouse: 'WH-S', qty: 10, date: '2026-11-02', batch: 'BAT-SPEC'});
  assert.equal(specific.method, 'specific');
  assert.equal(specific.value, 3000);
  assert.throws(() => issueValuation({item: 'COST-SPEC', warehouse: 'WH-S', qty: 1, date: '2026-11-02'}), /requires a cost layer or batch/);
});

test('batch issues respect weighted-average policy while FIFO retains batch layers', () => {
  reset();
  add('CB-R1', '2026-11-01', 10, 1000);
  add('CB-R2', '2026-11-01', 10, 3000);
  add('CB-A1', '2026-11-01', 10, 1000, {item: 'COST-AVG', warehouse: 'WH-A'});
  add('CB-A2', '2026-11-01', 10, 3000, {item: 'COST-AVG', warehouse: 'WH-A'});
  const picks = [{batch: 'B1', qty: 10, unitCost: 300}, {batch: 'B2', qty: 10, unitCost: 500}];
  const fifo = batchIssueCost({item: 'COST-FIFO', warehouse: 'WH-C', qty: 20, date: '2026-11-02', picks});
  assert.equal(fifo[0].value, 1000);
  assert.equal(fifo[1].value, 3000);
  assert.equal(fifo.reduce((n, p) => n + p.value, 0), 4000);
  const weighted = batchIssueCost({item: 'COST-AVG', warehouse: 'WH-A', qty: 20, date: '2026-11-02', picks});
  assert.equal(weighted[0].unitCost, 200);
  assert.equal(weighted[1].unitCost, 200);
  assert.equal(weighted.reduce((n, p) => n + p.value, 0), 4000);
});


test('original weighted-average valuation is scoped to item, warehouse and transaction date', () => {
  reset();
  add('POOL-A1', '2026-11-01', 10, 1000, {item: 'COST-AVG', warehouse: 'WH-POOL'});
  add('POOL-A2', '2026-11-10', 10, 3000, {item: 'COST-AVG', warehouse: 'WH-POOL'});
  add('POOL-B1', '2026-11-01', 10, 10000, {item: 'COST-AVG', warehouse: 'WH-OTHER'});
  const early = issueValuation({item: 'COST-AVG', warehouse: 'WH-POOL', qty: 5, date: '2026-11-05'});
  assert.equal(early.unitCost, 100);
  assert.equal(early.value, 500);
  const late = issueValuation({item: 'COST-AVG', warehouse: 'WH-POOL', qty: 5, date: '2026-11-15'});
  assert.equal(late.unitCost, 200);
  assert.equal(late.value, 1000);
});


test('original issue valuation produces no correction when the same stream is recalculated', () => {
  reset();
  add('CONS-F1', '2026-11-01', 10, 1000);
  add('CONS-F2', '2026-11-01', 10, 3000);
  const fifo = issueValuation({item: 'COST-FIFO', warehouse: 'WH-C', qty: 10, date: '2026-11-02'});
  add('CONS-FI', '2026-11-02', -10, -fifo.value, {item: 'COST-FIFO', warehouse: 'WH-C', source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001'});
  const fifoPreview = previewValuationRecalculation({item: 'COST-FIFO', warehouse: 'WH-C'});
  assert.equal(fifoPreview.ok, true);
  assert.equal(fifoPreview.changes.length, 0);

  add('CONS-A1', '2026-11-01', 10, 1000, {item: 'COST-AVG', warehouse: 'WH-A'});
  add('CONS-A2', '2026-11-01', 10, 3000, {item: 'COST-AVG', warehouse: 'WH-A'});
  const weighted = issueValuation({item: 'COST-AVG', warehouse: 'WH-A', qty: 10, date: '2026-11-02'});
  add('CONS-AI', '2026-11-02', -10, -weighted.value, {item: 'COST-AVG', warehouse: 'WH-A', source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001'});
  const weightedPreview = previewValuationRecalculation({item: 'COST-AVG', warehouse: 'WH-A'});
  assert.equal(weightedPreview.ok, true);
  assert.equal(weightedPreview.changes.length, 0);

  BATCHES.push({id: 'CONS-SB', item: 'COST-SPEC', warehouse: 'WH-S', qty: 10, remaining: 5, unitCost: 100, received: '2026-11-01', status: 'open'});
  add('CONS-SR', '2026-11-01', 10, 1000, {item: 'COST-SPEC', warehouse: 'WH-S', batch: 'CONS-SB'});
  const specific = issueValuation({item: 'COST-SPEC', warehouse: 'WH-S', qty: 5, date: '2026-11-02', batch: 'CONS-SB'});
  add('CONS-SI', '2026-11-02', -5, -specific.value, {item: 'COST-SPEC', warehouse: 'WH-S', batch: 'CONS-SB', source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001'});
  const specificPreview = previewValuationRecalculation({item: 'COST-SPEC', warehouse: 'WH-S'});
  assert.equal(specificPreview.ok, true);
  assert.equal(specificPreview.changes.length, 0);
});


test('quantity-zero revaluations participate in original FIFO layers and correction consistently', () => {
  reset();
  add('QZ-F1', '2026-11-01', 10, 1000);
  add('QZ-F2', '2026-11-01', 10, 3000);
  add('QZ-REV', '2026-11-02', 0, 100, {item: 'COST-FIFO', warehouse: 'WH-C', source: 'Revaluation', sourceType: 'stock-revaluation'});
  const valuation = issueValuation({item: 'COST-FIFO', warehouse: 'WH-C', qty: 10, date: '2026-11-03'});
  assert.equal(valuation.value, 1050);
  add('QZ-ISSUE', '2026-11-03', -10, -valuation.value, {item: 'COST-FIFO', warehouse: 'WH-C', source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001'});
  const preview = previewValuationRecalculation({item: 'COST-FIFO', warehouse: 'WH-C'});
  assert.equal(preview.ok, true);
  assert.equal(preview.changes.length, 0);
});
