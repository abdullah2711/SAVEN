// Exact accounting, reconciliation, dimensions, batches, serials and
// multi-stage cost propagation for the shared recalculation engine.
import test from 'node:test';
import assert from 'node:assert/strict';
import {STOCK_MOVES, BATCHES, SERIALS, quantityPrecision, roundQuantity} from '../docs/design/save/ui/ops-model.js';
import {ITEMS} from '../docs/design/save/ui/accounting-model.js';
import {SESSION_JOURNALS, postJournal} from '../docs/design/save/ui/ledger-store.js';
import {previewInventoryCancellationCollection, previewValuationRecalculation, applyInventoryCancellationCollection, recalculateInventory, RECALCULATION_RUNS, CANCELLATION_RUNS} from '../docs/design/save/ui/recalc-engine.js';

function reset() {
  STOCK_MOVES.splice(0, STOCK_MOVES.length);
  BATCHES.splice(0, BATCHES.length);
  SERIALS.splice(0, SERIALS.length);
  SESSION_JOURNALS.splice(0, SESSION_JOURNALS.length);
  RECALCULATION_RUNS.splice(0, RECALCULATION_RUNS.length);
  CANCELLATION_RUNS.splice(0, CANCELLATION_RUNS.length);
}
function add(id, date, qty, value, extra = {}) {
  STOCK_MOVES.push({id, date, item: 'ITM-TEST', warehouse: 'WH-TEST', qty, value, unitCost: Math.abs(value / qty), ...extra});
  return STOCK_MOVES.at(-1);
}
const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
function balance(code) {
  return money(SESSION_JOURNALS.reduce((n, journal) => n + journal.lines.filter((line) => line.account === code).reduce((m, line) => m + Number(line.debit || 0) - Number(line.credit || 0), 0), 0));
}
function journalTotals(journal) {
  return {
    debit: money(journal.lines.reduce((n, line) => n + Number(line.debit || 0), 0)),
    credit: money(journal.lines.reduce((n, line) => n + Number(line.credit || 0), 0)),
  };
}

test('cancellation reconciles inventory control, clearing and COGS to exact balances', () => {
  reset();
  const r1 = add('R1', '2026-11-01', 10, 1000, {source: 'Goods receipt', sourceType: 'goods-receipt', inventoryAccount: '103001', clearingAccount: '204001'});
  add('R2', '2026-11-01', 20, 4000, {source: 'Goods receipt', sourceType: 'goods-receipt', inventoryAccount: '103001', clearingAccount: '204001'});
  const issue = add('I1', '2026-11-02', -10, -1666.67, {
    source: 'Sales invoice', sourceType: 'sales-invoice', cogsAccount: '501001', inventoryAccount: '103001',
    project: 'PRJ-TEST', location: 'WH-TEST', costCentre: 'CC-SAL', sourceDocument: 'SI-1', sourceLine: 'L1',
  });
  postJournal({id: 'ORIG-R1', date: '2026-11-01', narrative: 'Receipt R1', links: {stockMove: 'R1'}, lines: [{account: '103001', debit: 1000, credit: 0}, {account: '204001', debit: 0, credit: 1000}]});
  postJournal({id: 'ORIG-R2', date: '2026-11-01', narrative: 'Receipt R2', lines: [{account: '103001', debit: 4000, credit: 0}, {account: '204001', debit: 0, credit: 4000}]});
  postJournal({id: 'ORIG-I1', date: '2026-11-02', narrative: 'Issue I1', links: {stockMove: 'I1'}, lines: [{account: '501001', debit: 1666.67, credit: 0, project: 'PRJ-TEST', sourceLine: 'L1'}, {account: '103001', debit: 0, credit: 1666.67, project: 'PRJ-TEST', sourceLine: 'L1'}]});
  assert.equal(balance('103001'), 3333.33);
  assert.equal(balance('501001'), 1666.67);
  assert.equal(balance('204001'), -5000);

  const result = applyInventoryCancellationCollection([r1], {date: '2026-11-30', sourceId: 'CANCEL-GL'});
  assert.equal(result.ok, true);
  assert.equal(result.originalClosingValue, 3333.33);
  assert.equal(result.correctedClosingValue, 2000);
  assert.equal(result.stockValueDelta, -1333.33);
  assert.equal(result.cogsDelta, 333.33);

  assert.equal(balance('103001'), 2000);
  assert.equal(balance('501001'), 2000);
  assert.equal(balance('204001'), -4000);
  assert.equal(issue.value, -2000);
  assert.equal(issue.originalValue, -1666.67);
  assert.equal(issue.correctionHistory.length, 1);
  assert.equal(issue.correctionHistory[0].before, -1666.67);
  assert.equal(issue.correctionHistory[0].after, -2000);
  assert.equal(r1.cancelled, true);
  assert.equal(r1.cancelledSnapshot.value, 1000);
  assert.equal(r1.value, 0);

  const journal = SESSION_JOURNALS.find((j) => j.id === result.journalId);
  assert.deepEqual(journalTotals(journal), {debit: 1333.33, credit: 1333.33});
  const issueCogs = journal.lines.find((l) => l.account === '501001' && l.sourceLine === 'L1');
  const issueInventory = journal.lines.find((l) => l.account === '103001' && l.sourceLine === 'L1');
  const receiptInventory = journal.lines.find((l) => l.account === '103001' && l.sourceLine === 'R1');
  const receiptClearing = journal.lines.find((l) => l.account === '204001' && l.sourceLine === 'R1');
  assert.equal(Number(issueCogs.debit), 333.33);
  assert.equal(Number(issueCogs.credit), 0);
  assert.equal(issueCogs.project, 'PRJ-TEST');
  assert.equal(issueCogs.location, 'WH-TEST');
  assert.equal(issueCogs.costCentre, 'CC-SAL');
  assert.equal(issueCogs.sourceDocument, 'SI-1');
  assert.equal(Number(issueInventory.credit), 333.33);
  assert.equal(Number(receiptInventory.credit), 1000);
  assert.equal(Number(receiptClearing.debit), 1000);
  assert.deepEqual(journal.links.movementIds.sort(), ['I1', 'R1']);
});

test('impact compares corrected closing value with the recorded closing value, not a recalculated baseline', () => {
  reset();
  const r1 = add('R1', '2026-11-01', 10, 1000, {source: 'Goods receipt'});
  add('R2', '2026-11-01', 20, 4000, {source: 'Goods receipt'});
  const issue = add('I1', '2026-11-02', -10, -1800, {source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001'});
  postJournal({id: 'ORIG', date: '2026-11-02', narrative: 'Recorded issue', lines: [{account: '501001', debit: 1800, credit: 0}, {account: '103001', debit: 0, credit: 1800}]});
  const preview = previewInventoryCancellationCollection([r1]);
  assert.equal(preview.ok, true);
  assert.equal(preview.originalClosingValue, 3200);
  assert.equal(preview.baselineClosingValue, 3333.33);
  assert.equal(preview.correctedClosingValue, 2000);
  assert.equal(preview.stockValueDelta, -1200);
  assert.equal(preview.existingValuationDifference, -133.33);
  assert.equal(preview.changes[0].before, -1800);
  assert.equal(preview.changes[0].after, -2000);
  assert.equal(preview.changes[0].impact, 200);
  const result = applyInventoryCancellationCollection([r1], {date: '2026-11-30', sourceId: 'RECORDED'});
  const journal = SESSION_JOURNALS.find((j) => j.id === result.journalId);
  const cogs = journal.lines.find((l) => l.account === '501001' && l.sourceLine === 'I1');
  assert.equal(Number(cogs.debit), 200);
  assert.equal(issue.correctionHistory[0].before, -1800);
  assert.equal(issue.correctionHistory[0].after, -2000);
});

test('destination and dimensions come from recorded source relationships, not source prose', () => {
  reset();
  const r1 = add('R1', '2026-11-01', 10, 1000, {source: 'Goods receipt', sourceType: 'goods-receipt', inventoryAccount: '103005'});
  add('R2', '2026-11-01', 20, 4000, {source: 'Goods receipt', sourceType: 'goods-receipt', inventoryAccount: '103005'});
  add('I1', '2026-11-02', -10, -1666.67, {
    source: 'Work order issue', sourceType: 'work-order-issue', wipAccount: '103003',
    posting: {inventoryAccount: '103005'}, project: 'PRJ-WIP', location: 'WH-TEST', costCentre: 'CC-WIP',
    sourceDocument: 'WO-9', sourceLine: 'MAT-2',
  });
  const preview = previewInventoryCancellationCollection([r1]);
  assert.equal(preview.ok, true);
  assert.equal(preview.changes[0].destination, '103003');
  const result = applyInventoryCancellationCollection([r1], {date: '2026-11-30', sourceId: 'RELATION'});
  const journal = SESSION_JOURNALS.find((j) => j.id === result.journalId);
  const wip = journal.lines.find((l) => l.account === '103003' && l.sourceLine === 'MAT-2');
  const inventory = journal.lines.find((l) => l.account === '103005' && l.sourceLine === 'MAT-2');
  assert.equal(Number(wip.debit), 333.33);
  assert.equal(Number(inventory.credit), 333.33);
  assert.equal(wip.project, 'PRJ-WIP');
  assert.equal(wip.costCentre, 'CC-WIP');
  assert.equal(wip.sourceDocument, 'WO-9');
  assert.equal(wip.dimensions.warehouse, 'WH-TEST');
});

test('combined batch projection allows cancelling a receipt and its issue together but refuses either alone', () => {
  reset();
  BATCHES.push({id: 'BAT-COMBINED', item: 'ITM-TEST', warehouse: 'WH-TEST', qty: 10, remaining: 5, status: 'open', unitCost: 100, received: '2026-11-01'});
  const receipt = add('R1', '2026-11-01', 10, 1000, {source: 'Goods receipt', batch: 'BAT-COMBINED'});
  const issue = add('I1', '2026-11-02', -5, -500, {source: 'Sales invoice', cogsAccount: '501001', batch: 'BAT-COMBINED'});
  const alone = previewInventoryCancellationCollection([receipt]);
  assert.equal(alone.ok, false);
  assert.match(alone.reason, /only 5 remaining/);
  const combined = previewInventoryCancellationCollection([receipt, issue]);
  assert.equal(combined.ok, true);
  const applied = applyInventoryCancellationCollection([receipt, issue], {date: '2026-11-30', sourceId: 'BATCH-COMBINED'});
  assert.equal(applied.ok, true);
  const batch = BATCHES.find((b) => b.id === 'BAT-COMBINED');
  assert.equal(batch.remaining, 0);
  assert.equal(batch.status, 'depleted');
  assert.equal(receipt.cancelled, true);
  assert.equal(issue.cancelled, true);
});

test('serial ownership is checked and updated as part of the same cancellation', () => {
  reset();
  SERIALS.push({serial: 'SN-1', item: 'ITM-TEST', warehouse: 'WH-TEST', status: 'issued', movementId: 'R1'});
  const receipt = add('R1', '2026-11-01', 1, 100, {source: 'Goods receipt', serial: 'SN-1'});
  const blocked = previewInventoryCancellationCollection([receipt]);
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason, /Serial SN-1 is issued/);
  SERIALS.find((s) => s.serial === 'SN-1').status = 'available';
  const applied = applyInventoryCancellationCollection([receipt], {date: '2026-11-30', sourceId: 'SERIAL'});
  assert.equal(applied.ok, true);
  const serial = SERIALS.find((s) => s.serial === 'SN-1');
  assert.equal(serial.status, 'cancelled');
  assert.equal(serial.cancelledAt, '2026-11-30');
});

test('canonical recalculation is period-validated, idempotent and atomic on conflicting evidence', () => {
  reset();
  add('R1', '2026-11-01', 10, 1000, {source: 'Goods receipt'});
  add('R2', '2026-11-01', 20, 4000, {source: 'Goods receipt'});
  const issue = add('I1', '2026-11-02', -10, -1500, {source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001'});
  const first = recalculateInventory({item: 'ITM-TEST', warehouse: 'WH-TEST', date: '2026-11-30', sourceId: 'CANONICAL', reason: 'Cost correction'});
  assert.equal(first.ok, true);
  assert.equal(first.negative, null);
  assert.equal(money(issue.value), -1666.67);
  assert.equal(issue.correctionHistory.length, 1);
  const journal = SESSION_JOURNALS.find((j) => j.id === first.journalId);
  assert.deepEqual(journalTotals(journal), {debit: 166.67, credit: 166.67});
  const cogs = journal.lines.find((l) => l.account === '501001');
  const inventory = journal.lines.find((l) => l.account === '103001');
  assert.equal(Number(cogs.debit), 166.67);
  assert.equal(Number(inventory.credit), 166.67);

  const replay = recalculateInventory({item: 'ITM-TEST', warehouse: 'WH-TEST', date: '2026-11-30', sourceId: 'CANONICAL'});
  assert.equal(replay.replayed, true);
  assert.equal(SESSION_JOURNALS.filter((j) => j.id === first.journalId).length, 1);
  const replayDifferentDate = recalculateInventory({item: 'ITM-TEST', warehouse: 'WH-TEST', date: '2026-11-29', sourceId: 'CANONICAL'});
  assert.equal(replayDifferentDate.replayed, true);
  assert.equal(SESSION_JOURNALS.filter((j) => j.id === first.journalId).length, 1);

  const closed = recalculateInventory({item: 'ITM-TEST', warehouse: 'WH-TEST', date: '2026-10-31', sourceId: 'CLOSED'});
  assert.equal(closed.ok, false);
  assert.match(closed.reason, /outside the open period|locked/);

  add('AR1', '2026-11-03', 10, 1000, {source: 'Goods receipt', item: 'ITM-ATOMIC'});
  const atomicIssue = add('AI1', '2026-11-04', -10, -500, {source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001', item: 'ITM-ATOMIC'});
  postJournal({id: 'RECALC-ATOMIC', date: '2026-11-30', narrative: 'Conflicting retained journal', lines: [{account: '999999', debit: 1, credit: 0}, {account: '999999', debit: 0, credit: 1}]});
  const conflict = recalculateInventory({item: 'ITM-ATOMIC', warehouse: 'WH-TEST', date: '2026-11-30', sourceId: 'ATOMIC'});
  assert.equal(conflict.ok, false);
  assert.match(conflict.reason, /already exists with different content/);
  assert.equal(atomicIssue.value, -500);
  assert.equal(atomicIssue.cancelled, undefined);
  assert.equal(atomicIssue.correctionHistory, undefined);
});

test('multi-stage production propagates a receipt correction through input, output and sale COGS', () => {
  reset();
  const r1 = add('R1', '2026-11-01', 10, 1000, {source: 'Goods receipt', sourceType: 'goods-receipt', inventoryAccount: '103003'});
  add('R1B', '2026-11-01', 10, 2000, {source: 'Goods receipt', sourceType: 'goods-receipt', inventoryAccount: '103003'});
  const input = add('I-IN', '2026-11-02', -10, -1000, {source: 'Simple production input', sourceType: 'simple-production-input', inventoryAccount: '103003'});
  const output = add('O-1', '2026-11-02', 10, 1000, {
    source: 'Simple production', sourceType: 'simple-production-output', inventoryAccount: '103001',
    costLinks: [{movementId: 'I-IN', factor: -1, baseValue: -1000}],
    costBasis: {baseValue: 1000, links: [{movementId: 'I-IN', factor: -1, baseValue: -1000}]},
  });
  const sale = add('I-OUT', '2026-11-03', -10, -1000, {source: 'Sales invoice', sourceType: 'sales-invoice', cogsAccount: '501001', inventoryAccount: '103001'});
  postJournal({id: 'ORIG-R1', date: '2026-11-01', narrative: 'Receipt R1', links: {stockMove: 'R1'}, lines: [{account: '103003', debit: 1000, credit: 0}, {account: '204001', debit: 0, credit: 1000}]});
  postJournal({id: 'ORIG-R1B', date: '2026-11-01', narrative: 'Receipt R1B', lines: [{account: '103003', debit: 2000, credit: 0}, {account: '204001', debit: 0, credit: 2000}]});
  postJournal({id: 'ORIG-PROD', date: '2026-11-02', narrative: 'Production', lines: [{account: '103001', debit: 1000, credit: 0}, {account: '103003', debit: 0, credit: 1000}]});
  postJournal({id: 'ORIG-SALE', date: '2026-11-03', narrative: 'Sale', lines: [{account: '501001', debit: 1000, credit: 0}, {account: '103001', debit: 0, credit: 1000}]});

  const preview = previewInventoryCancellationCollection([r1]);
  assert.equal(preview.ok, true);
  assert.equal(preview.changes.length, 3);
  const byId = new Map(preview.changes.map((c) => [c.movement.id, c]));
  assert.equal(byId.get('I-IN').after, -2000);
  assert.equal(byId.get('I-IN').postingImpact, 0);
  assert.equal(byId.get('O-1').after, 2000);
  assert.equal(byId.get('O-1').impact, 1000);
  assert.equal(byId.get('I-OUT').after, -2000);

  const applied = applyInventoryCancellationCollection([r1], {date: '2026-11-30', sourceId: 'MULTI-STAGE'});
  assert.equal(applied.ok, true);
  assert.equal(input.value, -2000);
  assert.equal(output.value, 2000);
  assert.equal(sale.value, -2000);
  assert.equal(output.correctionHistory.length, 1);
  assert.equal(sale.correctionHistory.length, 1);

  assert.equal(balance('103003'), 0);
  assert.equal(balance('103001'), 0);
  assert.equal(balance('501001'), 2000);
  assert.equal(balance('204001'), -2000);
  const journal = SESSION_JOURNALS.find((j) => j.id === applied.journalId);
  assert.deepEqual(journalTotals(journal), {debit: 3000, credit: 3000});
  const outputAdj = journal.lines.find((l) => l.account === '103001' && l.sourceLine === 'O-1' && Number(l.debit) > 0);
  const materialAdj = journal.lines.find((l) => l.account === '103003' && l.sourceLine === 'O-1' && Number(l.credit) > 0);
  assert.equal(Number(outputAdj.debit), 1000);
  assert.equal(Number(materialAdj.credit), 1000);
  const saleAdj = journal.lines.find((l) => l.account === '501001' && l.sourceLine === 'I-OUT');
  assert.equal(Number(saleAdj.debit), 1000);
});

test('transfer pairs inherit corrected source valuation without inventing a second journal', () => {
  reset();
  const sourceReceipt = add('R1', '2026-11-01', 10, 1000, {source: 'Goods receipt', sourceType: 'goods-receipt', inventoryAccount: '103001', warehouse: 'WH-A'});
  add('R2', '2026-11-01', 10, 3000, {source: 'Goods receipt', sourceType: 'goods-receipt', inventoryAccount: '103001', warehouse: 'WH-A'});
  const transferOut = add('T-OUT', '2026-11-02', -10, -2000, {source: 'Transfer', sourceType: 'transfer-out', warehouse: 'WH-A', inventoryAccount: '103001'});
  const transferIn = add('T-IN', '2026-11-02', 10, 2000, {
    source: 'Transfer', sourceType: 'transfer-in', warehouse: 'WH-B', inventoryAccount: '103001',
    costLinks: [{movementId: 'T-OUT', factor: -1, baseValue: -2000}],
    costBasis: {baseValue: 2000, links: [{movementId: 'T-OUT', factor: -1, baseValue: -2000}]},
  });
  postJournal({id: 'ORIG-TRANSFER-SOURCE', date: '2026-11-01', narrative: 'Source receipt', links: {stockMove: 'R1'}, lines: [{account: '103001', debit: 1000, credit: 0}, {account: '204001', debit: 0, credit: 1000}]});
  const preview = previewInventoryCancellationCollection([sourceReceipt]);
  assert.equal(preview.ok, true);
  const outChange = preview.changes.find((c) => c.movement.id === 'T-OUT');
  const inChange = preview.changes.find((c) => c.movement.id === 'T-IN');
  assert.equal(outChange.after, -3000);
  assert.equal(outChange.postingImpact, 0);
  assert.equal(inChange.after, 3000);
  const applied = applyInventoryCancellationCollection([sourceReceipt], {date: '2026-11-30', sourceId: 'TRANSFER'});
  assert.equal(applied.ok, true);
  assert.equal(transferOut.value, -3000);
  assert.equal(transferIn.value, 3000);
  const sourceValue = STOCK_MOVES.filter((m) => m.warehouse === 'WH-A' && !m.cancelled).reduce((n, m) => n + m.value, 0);
  const destValue = STOCK_MOVES.filter((m) => m.warehouse === 'WH-B' && !m.cancelled).reduce((n, m) => n + m.value, 0);
  assert.equal(money(sourceValue), 0);
  assert.equal(money(destValue), 3000);
});

test('external correction retains the effective date but posts only in the open period with the external reference', () => {
  reset();
  add('E1', '2026-11-05', 10, 1000, {source: 'Goods receipt'});
  const issue = add('E2', '2026-11-06', -10, -800, {source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001'});
  const result = recalculateInventory({item: 'ITM-TEST', warehouse: 'WH-TEST', date: '2026-10-31', external: true, externalReference: 'EXT-ACK-1', sourceId: 'EXTERNAL-1'});
  assert.equal(result.ok, true);
  assert.equal(result.negative, null);
  assert.equal(money(issue.value), -1000);
  const journal = SESSION_JOURNALS.find((j) => j.id === result.journalId);
  assert.equal(journal.date, '2026-11-30');
  assert.equal(Number(journal.lines.find((l) => l.account === '501001').debit), 200);
  const run = RECALCULATION_RUNS.find((r) => r.sourceId === 'EXTERNAL-1');
  assert.equal(run.external, true);
  assert.equal(run.externalReference, 'EXT-ACK-1');
  assert.equal(run.date, '2026-10-31');
  assert.equal(run.postingDate, '2026-11-30');
});


test('quantity rounding follows the recorded unit and item precision', () => {
  assert.equal(quantityPrecision('ITM-PACK'), 2);
  assert.equal(quantityPrecision({unit: 'piece', qtyDecimals: 4}), 4);
  assert.equal(quantityPrecision({unit: 'litre'}), 3);
  assert.equal(quantityPrecision({unit: 'piece', quantityPrecision: 2}), 2);
  assert.equal(roundQuantity(1.23456, {unit: 'piece', quantityPrecision: 2}), 1.23);
  assert.equal(roundQuantity(1.23556, {unit: 'piece', quantityPrecision: 2}), 1.24);
});

test('quantity-zero revaluations remain in the corrected closing value', () => {
  reset();
  const receipt = add('R1', '2026-11-01', 10, 1000, {source: 'Goods receipt', inventoryAccount: '103001'});
  add('R2', '2026-11-01', 10, 3000, {source: 'Goods receipt', inventoryAccount: '103001'});
  add('REV', '2026-11-02', 0, 100, {source: 'Revaluation', sourceType: 'stock-revaluation', inventoryAccount: '103001'});
  add('I1', '2026-11-03', -10, -2000, {source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001'});
  const preview = previewInventoryCancellationCollection([receipt]);
  assert.equal(preview.ok, true);
  assert.equal(preview.originalClosingValue, 2100);
  assert.equal(preview.baselineClosingValue, 2050);
  assert.equal(preview.correctedClosingValue, 0);
  assert.equal(preview.stockValueDelta, -2100);
  assert.equal(preview.existingValuationDifference, 50);
  assert.equal(preview.cogsDelta, 1100);
});


test('successive production corrections post only the incremental output and COGS changes', () => {
  reset();
  add('C-R', '2026-11-01', 10, 1000, {item: 'COMP', warehouse: 'WH-A', source: 'Goods receipt', inventoryAccount: '103003'});
  add('C-IN', '2026-11-02', -10, -1000, {item: 'COMP', warehouse: 'WH-A', source: 'Simple production input', sourceType: 'simple-production-input', inventoryAccount: '103003'});
  const output = add('C-OUT', '2026-11-02', 10, 1000, {
    item: 'FIN', warehouse: 'WH-B', source: 'Simple production', sourceType: 'simple-production-output', inventoryAccount: '103001',
    costLinks: [{movementId: 'C-IN', factor: -1, baseValue: -1000}],
    costBasis: {baseValue: 1000, links: [{movementId: 'C-IN', factor: -1, baseValue: -1000}]},
  });
  const sale = add('C-SALE', '2026-11-03', -10, -1000, {item: 'FIN', warehouse: 'WH-B', source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001'});
  STOCK_MOVES.find((m) => m.id === 'C-R').value = 2000;
  const first = recalculateInventory({item: 'COMP', warehouse: 'WH-A', date: '2026-11-30', sourceId: 'SUCCESSIVE-1'});
  assert.equal(first.ok, true);
  assert.ok(first.scopeIds.includes('C-OUT') && first.scopeIds.includes('C-SALE'));
  assert.equal(STOCK_MOVES.find((m) => m.id === 'C-IN').value, -2000);
  assert.equal(output.value, 2000);
  assert.equal(sale.value, -2000);
  const firstJournal = SESSION_JOURNALS.find((j) => j.id === first.journalId);
  assert.equal(Number(firstJournal.lines.find((l) => l.account === '103001' && l.sourceLine === 'C-OUT').debit), 1000);
  assert.equal(Number(firstJournal.lines.find((l) => l.account === '501001' && l.sourceLine === 'C-SALE').debit), 1000);

  STOCK_MOVES.find((m) => m.id === 'C-R').value = 2500;
  const second = recalculateInventory({item: 'COMP', warehouse: 'WH-A', date: '2026-11-30', sourceId: 'SUCCESSIVE-2'});
  assert.equal(second.ok, true);
  assert.equal(STOCK_MOVES.find((m) => m.id === 'C-IN').value, -2500);
  assert.equal(output.value, 2500);
  assert.equal(sale.value, -2500);
  assert.equal(output.correctionHistory.length, 2);
  assert.equal(sale.correctionHistory.length, 2);
  const secondJournal = SESSION_JOURNALS.find((j) => j.id === second.journalId);
  assert.equal(Number(secondJournal.lines.find((l) => l.account === '103001' && l.sourceLine === 'C-OUT').debit), 500);
  assert.equal(Number(secondJournal.lines.find((l) => l.account === '501001' && l.sourceLine === 'C-SALE').debit), 500);
  const totalDebit = secondJournal.lines.reduce((n, l) => n + Number(l.debit || 0), 0);
  assert.equal(money(totalDebit), 1000);
});

test('a reused correction identity cannot masquerade a different correction as a retry', () => {
  reset();
  add('ID-R', '2026-11-01', 10, 1000, {source: 'Goods receipt', inventoryAccount: '103001'});
  const issue = add('ID-I', '2026-11-02', -10, -800, {source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001'});
  const first = recalculateInventory({item: 'ITM-TEST', warehouse: 'WH-TEST', date: '2026-11-30', sourceId: 'SAME-ID'});
  assert.equal(first.ok, true);
  assert.equal(money(issue.value), -1000);
  STOCK_MOVES.find((m) => m.id === 'ID-R').value = 1200;
  const conflict = recalculateInventory({item: 'ITM-TEST', warehouse: 'WH-TEST', date: '2026-11-30', sourceId: 'SAME-ID'});
  assert.equal(conflict.ok, false);
  assert.match(conflict.reason, /already used for a different payload/);
  assert.equal(SESSION_JOURNALS.filter((j) => j.id === first.journalId).length, 1);
  const second = recalculateInventory({item: 'ITM-TEST', warehouse: 'WH-TEST', date: '2026-11-30', sourceId: 'NEW-ID'});
  assert.equal(second.ok, true);
  assert.equal(money(issue.value), -1200);
});

test('a cancellation identity cannot be reused for different movements', () => {
  reset();
  const first = add('CAN-A', '2026-11-01', 10, 1000, {source: 'Goods receipt'});
  const second = add('CAN-B', '2026-11-01', 10, 1000, {source: 'Goods receipt'});
  assert.equal(applyInventoryCancellationCollection([first], {date: '2026-11-30', sourceId: 'CANCEL-IDENTITY'}).ok, true);
  const conflict = applyInventoryCancellationCollection([second], {date: '2026-11-30', sourceId: 'CANCEL-IDENTITY'});
  assert.equal(conflict.ok, false);
  assert.match(conflict.reason, /already used for different movements/);
  assert.equal(second.cancelled, undefined);
});

test('journals reject negative or two-sided amounts before they can corrupt balances', () => {
  reset();
  assert.throws(() => postJournal({id: 'BAD-NEG', date: '2026-11-30', narrative: 'Negative line', lines: [{account: '501001', debit: -10, credit: 0}, {account: '103001', debit: 0, credit: -10}]}), /non-negative debit/);
  assert.throws(() => postJournal({id: 'BAD-BOTH', date: '2026-11-30', narrative: 'Two-sided line', lines: [{account: '501001', debit: 10, credit: 10}, {account: '103001', debit: 0, credit: 10}]}), /never both/);
  assert.equal(SESSION_JOURNALS.length, 0);
});


test('FIFO and specific identification calculate issue cost from their actual cost layers', () => {
  reset();
  ITEMS.push({code: 'ITM-FIFO-TEST', name: 'FIFO test', unit: 'piece', costingPolicy: 'fifo'});
  ITEMS.push({code: 'ITM-SPEC-TEST', name: 'Specific test', unit: 'piece', costingPolicy: 'specific'});
  add('FIFO-R1', '2026-11-01', 10, 1000, {item: 'ITM-FIFO-TEST', warehouse: 'WH-F', source: 'Goods receipt', inventoryAccount: '103001'});
  add('FIFO-R2', '2026-11-01', 10, 3000, {item: 'ITM-FIFO-TEST', warehouse: 'WH-F', source: 'Goods receipt', inventoryAccount: '103001'});
  const fifoIssue = add('FIFO-I', '2026-11-02', -10, -2000, {item: 'ITM-FIFO-TEST', warehouse: 'WH-F', source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001'});
  const fifo = recalculateInventory({item: 'ITM-FIFO-TEST', warehouse: 'WH-F', date: '2026-11-30', sourceId: 'FIFO-1'});
  assert.equal(fifo.ok, true);
  assert.equal(fifoIssue.value, -1000);
  const fifoJournal = SESSION_JOURNALS.find((j) => j.id === fifo.journalId);
  assert.equal(Number(fifoJournal.lines.find((l) => l.account === '501001').credit), 1000);
  assert.equal(Number(fifoJournal.lines.find((l) => l.account === '103001').debit), 1000);

  add('SPEC-R1', '2026-11-01', 10, 1000, {item: 'ITM-SPEC-TEST', warehouse: 'WH-S', source: 'Goods receipt', inventoryAccount: '103001'});
  add('SPEC-R2', '2026-11-01', 10, 3000, {item: 'ITM-SPEC-TEST', warehouse: 'WH-S', source: 'Goods receipt', inventoryAccount: '103001'});
  const specificIssue = add('SPEC-I', '2026-11-02', -10, -2000, {item: 'ITM-SPEC-TEST', warehouse: 'WH-S', source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001', costLayer: 'SPEC-R2'});
  const specific = recalculateInventory({item: 'ITM-SPEC-TEST', warehouse: 'WH-S', date: '2026-11-30', sourceId: 'SPEC-1'});
  assert.equal(specific.ok, true);
  assert.equal(specificIssue.value, -3000);
  assert.equal(SESSION_JOURNALS.find((j) => j.id === specific.journalId).lines.find((l) => l.account === '501001').debit, '1000.00');

  const missing = add('SPEC-MISSING', '2026-11-03', -1, -100, {item: 'ITM-SPEC-TEST', warehouse: 'WH-S', source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001'});
  const failed = previewValuationRecalculation({item: 'ITM-SPEC-TEST', warehouse: 'WH-S'});
  assert.equal(failed.ok, false);
  assert.match(failed.reason, /no cost layer or batch reference/);
  assert.equal(missing.value, -100);
});

test('cancelling a FIFO receipt revalues the retained issue from the remaining layer', () => {
  reset();
  ITEMS.push({code: 'ITM-FIFO-CANCEL', name: 'FIFO cancellation', unit: 'piece', costingPolicy: 'fifo'});
  const first = add('FC-R1', '2026-11-01', 10, 1000, {item: 'ITM-FIFO-CANCEL', warehouse: 'WH-F2', source: 'Goods receipt', inventoryAccount: '103001'});
  add('FC-R2', '2026-11-01', 10, 3000, {item: 'ITM-FIFO-CANCEL', warehouse: 'WH-F2', source: 'Goods receipt', inventoryAccount: '103001'});
  const issue = add('FC-I', '2026-11-02', -10, -1000, {item: 'ITM-FIFO-CANCEL', warehouse: 'WH-F2', source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001'});
  const preview = previewInventoryCancellationCollection([first]);
  assert.equal(preview.ok, true);
  assert.equal(preview.changes.find((c) => c.movement.id === 'FC-I').after, -3000);
  const applied = applyInventoryCancellationCollection([first], {date: '2026-11-30', sourceId: 'FIFO-CANCEL'});
  assert.equal(applied.ok, true);
  assert.equal(issue.value, -3000);
  assert.equal(issue.correctionHistory.length, 1);
});

test('production correction posts mixed source contributions independently, not from the total sign', () => {
  reset();
  const mixReceiptA = add('MIX-R1', '2026-11-01', 10, 1000, {item: 'MIX-A', warehouse: 'WH-M', source: 'Goods receipt', inventoryAccount: '103003'});
  const mixReceiptB = add('MIX-R2', '2026-11-01', 10, 1000, {item: 'MIX-B', warehouse: 'WH-M', source: 'Goods receipt', inventoryAccount: '103004'});
  const inputA = add('MIX-I1', '2026-11-02', -10, -1000, {item: 'MIX-A', warehouse: 'WH-M', source: 'Simple production input', sourceType: 'simple-production-input', inventoryAccount: '103003'});
  const inputB = add('MIX-I2', '2026-11-02', -10, -1000, {item: 'MIX-B', warehouse: 'WH-M', source: 'Simple production input', sourceType: 'simple-production-input', inventoryAccount: '103004'});
  const output = add('MIX-OUT', '2026-11-02', 10, 2000, {
    item: 'MIX-FIN', warehouse: 'WH-M2', source: 'Simple production', sourceType: 'simple-production-output', inventoryAccount: '103001',
    costLinks: [{movementId: 'MIX-I1', factor: -1, baseValue: -1000}, {movementId: 'MIX-I2', factor: -1, baseValue: -1000}],
    costBasis: {baseValue: 2000, links: [{movementId: 'MIX-I1', factor: -1, baseValue: -1000}, {movementId: 'MIX-I2', factor: -1, baseValue: -1000}]},
  });
  mixReceiptA.value = 1500;
  mixReceiptB.value = 800;
  const result = recalculateInventory({item: 'MIX-A', warehouse: 'WH-M', date: '2026-11-30', sourceId: 'MIXED-CONTRIB'});
  assert.equal(result.ok, true);
  assert.equal(output.value, 2300);
  const journal = SESSION_JOURNALS.find((j) => j.id === result.journalId);
  const finishDebit = journal.lines.filter((l) => l.account === '103001').reduce((n, l) => n + Number(l.debit || 0), 0);
  const finishCredit = journal.lines.filter((l) => l.account === '103001').reduce((n, l) => n + Number(l.credit || 0), 0);
  const aCredit = journal.lines.filter((l) => l.account === '103003').reduce((n, l) => n + Number(l.credit || 0), 0);
  const bDebit = journal.lines.filter((l) => l.account === '103004').reduce((n, l) => n + Number(l.debit || 0), 0);
  assert.equal(money(finishDebit), 500);
  assert.equal(money(finishCredit), 200);
  assert.equal(money(aCredit), 500);
  assert.equal(money(bDebit), 200);
  const debit = journal.lines.reduce((n, l) => n + Number(l.debit || 0), 0);
  const credit = journal.lines.reduce((n, l) => n + Number(l.credit || 0), 0);
  assert.equal(money(debit), 700);
  assert.equal(money(credit), 700);
});

test('scoped correction ignores an unrelated broken stream and preview does not mutate movement state', () => {
  reset();
  const targetReceipt = add('GOOD-R1', '2026-11-01', 10, 1000, {item: 'GOOD', warehouse: 'WH-G', source: 'Goods receipt'});
  add('GOOD-R2', '2026-11-01', 20, 4000, {item: 'GOOD', warehouse: 'WH-G', source: 'Goods receipt'});
  const targetIssue = add('GOOD-I', '2026-11-02', -10, -1500, {item: 'GOOD', warehouse: 'WH-G', source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001'});
  add('BAD-R', '2026-11-01', 10, 1000, {item: 'BAD', warehouse: 'WH-B', source: 'Goods receipt'});
  const badIssue = add('BAD-I', '2026-11-02', -20, -2000, {item: 'BAD', warehouse: 'WH-B', source: 'Sales invoice', cogsAccount: '501001', inventoryAccount: '103001'});
  delete targetIssue.sequence;
  const before = JSON.stringify({good: targetIssue, bad: badIssue});
  const preview = previewInventoryCancellationCollection([targetReceipt]);
  assert.equal(preview.ok, true);
  assert.ok(preview.unrelatedFailures.length >= 1);
  assert.equal(preview.changes[0].movement.id, 'GOOD-I');
  assert.equal(preview.changes[0].after, -2000);
  assert.equal(JSON.stringify({good: targetIssue, bad: badIssue}), before);
  assert.equal(targetIssue.sequence, undefined);
  const applied = applyInventoryCancellationCollection([targetReceipt], {date: '2026-11-30', sourceId: 'SCOPED-GOOD'});
  assert.equal(applied.ok, true);
  assert.equal(targetIssue.value, -2000);
  assert.equal(badIssue.value, -2000);
});
