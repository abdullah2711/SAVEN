// Shared inventory valuation recalculation and cancellation safety.
import test from 'node:test';
import assert from 'node:assert/strict';
import {STOCK_MOVES, BATCHES} from '../docs/design/save/ui/ops-model.js';
import {previewInventoryCancellation, applyInventoryCancellation, recalculateItemWarehouse} from '../docs/design/save/ui/recalc-engine.js';

function reset() { STOCK_MOVES.splice(0, STOCK_MOVES.length); }
function add(id, date, qty, value, extra = {}) { STOCK_MOVES.push({id, date, item: 'ITM-TEST', warehouse: 'WH-TEST', qty, value, unitCost: Math.abs(value / qty), ...extra}); return STOCK_MOVES.at(-1); }

test('later issues are recalculated under weighted average after a receipt correction', () => {
  reset();
  add('R1', '2026-11-01', 10, 1000);
  const issue = add('I1', '2026-11-02', -5, -500);
  add('R2', '2026-11-03', 10, 2000);
  const issue2 = add('I2', '2026-11-04', -10, -1666.67);
  const result = recalculateItemWarehouse('ITM-TEST', 'WH-TEST');
  assert.equal(result.negative, null);
  assert.equal(issue.value, -500);
  assert.equal(issue2.value, -1666.67);
});

test('cancelling a receipt that later consumption depends on is refused', () => {
  reset();
  const receipt = add('R1', '2026-11-01', 10, 1000);
  add('I1', '2026-11-02', -5, -500);
  const preview = previewInventoryCancellation(receipt);
  assert.equal(preview.ok, false);
  assert.match(preview.reason, /negative/);
});

test('a receipt can be cancelled when remaining stock is sufficient, and downstream issue values are corrected', () => {
  reset();
  const receipt = add('R1', '2026-11-01', 10, 1000);
  add('R2', '2026-11-01', 20, 4000);
  const issue = add('I1', '2026-11-02', -10, -1666.67);
  const preview = previewInventoryCancellation(receipt);
  assert.equal(preview.ok, true);
  const applied = applyInventoryCancellation(receipt);
  assert.equal(applied.ok, true);
  assert.equal(receipt.cancelled, true);
  assert.equal(issue.value, -2000);
  assert.equal(receipt.qty, 0);
});
