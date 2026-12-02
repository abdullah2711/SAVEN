// Shared inventory valuation recalculation, impact arithmetic, batch integrity,
// destination-aware postings and preserved correction evidence.
import test from 'node:test';
import assert from 'node:assert/strict';
import {STOCK_MOVES, BATCHES} from '../docs/design/save/ui/ops-model.js';
import {SESSION_JOURNALS} from '../docs/design/save/ui/ledger-store.js';
import {previewInventoryCancellationCollection, applyInventoryCancellationCollection, recalculateItemWarehouse} from '../docs/design/save/ui/recalc-engine.js';

function reset() { STOCK_MOVES.splice(0, STOCK_MOVES.length); BATCHES.splice(0, BATCHES.length); SESSION_JOURNALS.splice(0, SESSION_JOURNALS.length); }
function add(id, date, qty, value, extra = {}) { STOCK_MOVES.push({id, date, item: 'ITM-TEST', warehouse: 'WH-TEST', qty, value, unitCost: Math.abs(value / qty), ...extra}); return STOCK_MOVES.at(-1); }

test('closing-value impact compares corrected and original closing inventory, not removed movement value', () => {
  reset();
  const receipt = add('R1', '2026-11-01', 10, 1000, {source: 'Goods receipt'});
  add('R2', '2026-11-01', 20, 4000, {source: 'Goods receipt'});
  const issue = add('I1', '2026-11-02', -10, -1666.67, {source: 'Sales invoice'});
  const preview = previewInventoryCancellationCollection([receipt]);
  assert.equal(preview.ok, true);
  assert.equal(preview.originalClosingValue, 3333.33);
  assert.equal(preview.correctedClosingValue, 2000);
  assert.equal(preview.stockValueDelta, -1333.33);
  assert.equal(preview.cogsDelta, -333.33);
  assert.equal(issue.originalValue, undefined);
  const applied = applyInventoryCancellationCollection([receipt], {date: '2026-11-30', sourceId: 'TEST-CANCEL'});
  assert.equal(applied.ok, true);
  assert.equal(issue.value, -2000);
  assert.equal(issue.originalValue, -1666.67);
  assert.equal(issue.correctionHistory.length, 1);
  assert.equal(issue.correctionHistory[0].before, -1666.67);
  assert.equal(issue.correctionHistory[0].after, -2000);
});

test('destination classification does not automatically treat every issue as COGS', () => {
  reset();
  const receipt = add('R1', '2026-11-01', 10, 1000, {source: 'Goods receipt'});
  add('R2', '2026-11-01', 20, 4000, {source: 'Goods receipt'});
  add('I-COGS', '2026-11-02', -2, -333.33, {source: 'Sales invoice', cogsAccount: '501001'});
  add('I-WIP', '2026-11-03', -2, -333.33, {source: 'Work order issue', cogsAccount: '501001'});
  add('I-TR', '2026-11-04', -2, -333.33, {source: 'Transfer', cogsAccount: '501001'});
  const preview = previewInventoryCancellationCollection([receipt]);
  assert.equal(preview.ok, true);
  assert.ok(Object.keys(preview.destinations).includes('501001'));
  assert.ok(Object.keys(preview.destinations).includes('103002'));
  assert.ok(Object.keys(preview.destinations).includes('103001'));
});

test('batch-level cancellation is refused when the batch has already been consumed', () => {
  reset();
  BATCHES.push({id: 'BAT-TEST', item: 'ITM-TEST', warehouse: 'WH-TEST', qty: 10, remaining: 4, status: 'open', unitCost: 100, received: '2026-11-01'});
  const receipt = add('R1', '2026-11-01', 10, 1000, {batch: 'BAT-TEST', source: 'Goods receipt'});
  const preview = previewInventoryCancellationCollection([receipt]);
  assert.equal(preview.ok, false);
  assert.match(preview.reason, /only 4 remaining/);
});

test('successful cancellation posts balanced inventory/destination adjustments', () => {
  reset();
  const receipt = add('R1', '2026-11-01', 10, 1000, {source: 'Goods receipt'});
  add('R2', '2026-11-01', 20, 4000, {source: 'Goods receipt'});
  add('I1', '2026-11-02', -10, -1666.67, {source: 'Sales invoice'});
  const applied = applyInventoryCancellationCollection([receipt], {date: '2026-11-30', sourceId: 'JOURNAL-CANCEL'});
  assert.equal(applied.ok, true);
  assert.ok(applied.journalId);
  const journal = SESSION_JOURNALS.find((j) => j.id === applied.journalId);
  const debit = journal.lines.reduce((n, l) => n + Number(l.debit || 0), 0);
  const credit = journal.lines.reduce((n, l) => n + Number(l.credit || 0), 0);
  assert.equal(Math.round(debit * 100) / 100, Math.round(credit * 100) / 100);
  assert.ok(journal.lines.some((l) => l.account === '501001'));
  assert.ok(journal.lines.some((l) => l.account === '103001'));
});

test('deterministic numeric sequencing governs same-date movements', () => {
  reset();
  add('R-2', '2026-11-01', 10, 1000, {sequence: 2});
  add('R-10', '2026-11-01', 10, 3000, {sequence: 10});
  add('I-11', '2026-11-02', -5, -500);
  const result = recalculateItemWarehouse('ITM-TEST', 'WH-TEST');
  assert.equal(result.negative, null);
  assert.equal(STOCK_MOVES.find((m) => m.id === 'I-11').value, -1000);
});
