// WIP release correction: preserve the original release/output/asset evidence,
// post the difference through 103004, and keep inventory and depreciation linked.
import test from 'node:test';
import assert from 'node:assert/strict';
import {STOCK_MOVES, BATCHES, OPERATIONAL_DOCUMENTS, ASSETS, ASSET_CATEGORIES, ASSET_MOVEMENTS, assetCost, assetAccumulated} from '../docs/design/save/ui/ops-model.js';
import {SESSION_JOURNALS, postJournal} from '../docs/design/save/ui/ledger-store.js';
import {PROJECT_COSTS, PROJECT_WIP_RELEASES} from '../docs/design/save/ui/screens.js';
import {wipBalance, wipSources, wipSourceAvailable} from '../docs/design/save/ui/wip.js';
import {WIP_RECALCULATION_RUNS, WIP_COST_REVERSAL_RUNS, recalculateWipRelease, reverseWipCost} from '../docs/design/save/ui/wip-recalc.js';
import {OPEN_PERIODS} from '../docs/design/save/ui/periods.js';

const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
function reset() {
  SESSION_JOURNALS.splice(0, SESSION_JOURNALS.length);
  PROJECT_COSTS.splice(0, PROJECT_COSTS.length);
  PROJECT_WIP_RELEASES.splice(0, PROJECT_WIP_RELEASES.length);
  STOCK_MOVES.splice(0, STOCK_MOVES.length);
  BATCHES.splice(0, BATCHES.length);
  ASSETS.splice(0, ASSETS.length);
  ASSET_CATEGORIES.splice(0, ASSET_CATEGORIES.length);
  ASSET_MOVEMENTS.splice(0, ASSET_MOVEMENTS.length);
  WIP_RECALCULATION_RUNS.splice(0, WIP_RECALCULATION_RUNS.length);
}
function balance(code) {
  return money(SESSION_JOURNALS.reduce((n, journal) => n + journal.lines.filter((line) => line.account === code).reduce((m, line) => m + Number(line.debit || 0) - Number(line.credit || 0), 0), 0));
}

test('inventory WIP release correction preserves the original and adjusts stock, batch and 103004', () => {
  reset();
  PROJECT_COSTS.push({id: 'WIP-C-1', project: 'PRJ-WIP', date: '2026-11-01', amount: 1000, classification: 'capitalise'});
  BATCHES.push({id: 'BAT-WIP-TEST', item: 'ITM-TEST', warehouse: 'WH-TEST', qty: 10, remaining: 10, unitCost: 60, status: 'open', received: '2026-11-10'});
  STOCK_MOVES.push({id: 'MV-WIP-TEST', date: '2026-11-10', type: 'receipt', item: 'ITM-TEST', warehouse: 'WH-TEST', qty: 10, unitCost: 60, value: 600, source: 'WIP release', sourceType: 'wip-release-output', inventoryAccount: '103001', batch: 'BAT-WIP-TEST'});
  PROJECT_WIP_RELEASES.push({id: 'WIP-R-TEST', project: 'PRJ-WIP', date: '2026-11-10', amount: 600, destinationAccount: '103001', outputMoveId: 'MV-WIP-TEST', outputItem: 'ITM-TEST', outputQty: 10, reference: 'REL-TEST', journalId: 'GL-WIP-R-TEST'});
  postJournal({id: 'GL-WIP-R-TEST', date: '2026-11-10', narrative: 'WIP release', links: {wipRelease: 'WIP-R-TEST', movement: 'MV-WIP-TEST'}, lines: [{account: '103001', debit: 600, credit: 0}, {account: '103004', debit: 0, credit: 600}]});
  assert.equal(wipBalance('PRJ-WIP'), 400);

  const corrected = recalculateWipRelease({releaseId: 'WIP-R-TEST', newAmount: 800, date: '2026-11-30', sourceId: 'WIP-ADJ'});
  assert.equal(corrected.ok, true);
  assert.equal(corrected.previous, 600);
  assert.equal(corrected.amount, 800);
  assert.equal(corrected.difference, 200);
  const release = PROJECT_WIP_RELEASES.find((r) => r.id === 'WIP-R-TEST');
  assert.equal(release.originalAmount, 600);
  assert.equal(release.amount, 800);
  assert.equal(release.history.length, 1);
  const movement = STOCK_MOVES.find((m) => m.id === 'MV-WIP-TEST');
  assert.equal(movement.value, 800);
  assert.equal(movement.originalValue, 600);
  assert.equal(movement.correctionHistory.length, 1);
  assert.equal(BATCHES.find((b) => b.id === 'BAT-WIP-TEST').value, 800);
  assert.equal(balance('103001'), 800);
  assert.equal(balance('103004'), -800);
  assert.equal(wipBalance('PRJ-WIP'), 200);
  const journal = SESSION_JOURNALS.find((j) => j.id === corrected.journalId);
  assert.equal(Number(journal.lines.find((l) => l.account === '103001').debit), 200);
  assert.equal(Number(journal.lines.find((l) => l.account === '103004').credit), 200);

  const replay = recalculateWipRelease({releaseId: 'WIP-R-TEST', newAmount: 800, date: '2026-11-30', sourceId: 'WIP-ADJ'});
  assert.equal(replay.replayed, true);
  const conflict = recalculateWipRelease({releaseId: 'WIP-R-TEST', newAmount: 900, date: '2026-11-30', sourceId: 'WIP-ADJ'});
  assert.equal(conflict.ok, false);
  assert.match(conflict.reason, /already used for a different released amount/);
  assert.equal(SESSION_JOURNALS.filter((j) => j.id === corrected.journalId).length, 1);

  const reduced = recalculateWipRelease({releaseId: 'WIP-R-TEST', newAmount: 700, date: '2026-11-30', sourceId: 'WIP-REDUCE'});
  assert.equal(reduced.ok, true);
  assert.equal(reduced.difference, -100);
  assert.equal(movement.value, 700);
  assert.equal(wipBalance('PRJ-WIP'), 300);
  assert.equal(balance('103001'), 700);
  assert.equal(balance('103004'), -700);
});

test('asset WIP release correction updates asset cost and posts the dependent depreciation correction', () => {
  reset();
  ASSET_CATEGORIES.push({code: 'CAT-WIP', name: 'WIP assets', method: 'straight line', rate: 10, life: 10, assetAccount: '105099', depAccount: '106099', impairAccount: '107099', expenseAccount: '504001'});
  const asset = {code: 'AST-WIP-TEST', name: 'Constructed asset', category: 'CAT-WIP', date: '2026-11-10', inService: '2026-11-10', cost: 600, residual: 0, life: 10, method: 'straight line', rate: 10, status: 'in use'};
  ASSETS.push(asset);
  ASSET_MOVEMENTS.push({id: 'AM-WIP-WIP-R-ASSET', asset: asset.code, date: '2026-11-10', type: 'acquisition', amount: 600, source: 'WIP release', reference: 'WIP-R-ASSET'});
  PROJECT_COSTS.push({id: 'WIP-C-2', project: 'PRJ-ASSET', date: '2026-11-01', amount: 1000, classification: 'capitalise'});
  PROJECT_WIP_RELEASES.push({id: 'WIP-R-ASSET', project: 'PRJ-ASSET', date: '2026-11-10', amount: 600, destinationAccount: '105099', assetCode: asset.code, reference: 'REL-ASSET', journalId: 'GL-WIP-R-ASSET'});
  postJournal({id: 'GL-WIP-R-ASSET', date: '2026-11-10', narrative: 'WIP asset release', links: {wipRelease: 'WIP-R-ASSET', asset: asset.code}, lines: [{account: '105099', debit: 600, credit: 0}, {account: '103004', debit: 0, credit: 600}]});
  assert.equal(assetCost(asset), 600);

  const corrected = recalculateWipRelease({releaseId: 'WIP-R-ASSET', newAmount: 800, date: '2026-11-30', sourceId: 'WIP-ASSET-ADJ'});
  assert.equal(corrected.ok, true);
  assert.equal(corrected.difference, 200);
  assert.ok(corrected.depreciationJournal);
  assert.equal(assetCost(asset), 800);
  assert.equal(ASSET_MOVEMENTS.find((m) => m.id === 'AM-WIP-WIP-R-ASSET').amount, 800);
  assert.equal(ASSET_MOVEMENTS.find((m) => m.id === 'AM-WIP-WIP-R-ASSET').originalAmount, 600);
  assert.equal(balance('105099'), 800);
  assert.equal(balance('103004'), -800);
  assert.ok(assetAccumulated(asset) > 0);
  assert.ok(balance('504001') > 0);
});


test('WIP release correction propagates through subsequent issues and COGS', () => {
  reset();
  PROJECT_COSTS.push({id: 'WIP-C-DEP', project: 'PRJ-DEP', date: '2026-11-01', amount: 1000, classification: 'capitalise'});
  STOCK_MOVES.push({id: 'MV-WIP-DEP', date: '2026-11-10', type: 'receipt', item: 'ITM-WIP-DEP', warehouse: 'WH-WIP', qty: 10, unitCost: 60, value: 600, source: 'WIP release', sourceType: 'wip-release-output', inventoryAccount: '103001', batch: ''});
  const issue = {id: 'MV-WIP-DEP-OUT', date: '2026-11-15', type: 'issue', item: 'ITM-WIP-DEP', warehouse: 'WH-WIP', qty: -10, unitCost: 60, value: -600, source: 'Sales invoice', sourceType: 'sales-invoice', cogsAccount: '501001', inventoryAccount: '103001', batch: ''};
  STOCK_MOVES.push(issue);
  PROJECT_WIP_RELEASES.push({id: 'WIP-R-DEP', project: 'PRJ-DEP', date: '2026-11-10', amount: 600, destinationAccount: '103001', outputMoveId: 'MV-WIP-DEP', outputItem: 'ITM-WIP-DEP', outputQty: 10, reference: 'REL-DEP', journalId: 'GL-WIP-R-DEP'});
  postJournal({id: 'GL-WIP-R-DEP', date: '2026-11-10', narrative: 'WIP release', links: {wipRelease: 'WIP-R-DEP', movement: 'MV-WIP-DEP'}, lines: [{account: '103001', debit: 600, credit: 0}, {account: '103004', debit: 0, credit: 600}]});
  postJournal({id: 'GL-WIP-DEP-COGS', date: '2026-11-15', narrative: 'WIP output sale', links: {stockMove: 'MV-WIP-DEP-OUT'}, lines: [{account: '501001', debit: 600, credit: 0}, {account: '103001', debit: 0, credit: 600}]});

  const corrected = recalculateWipRelease({releaseId: 'WIP-R-DEP', newAmount: 800, date: '2026-11-30', sourceId: 'WIP-DEP-ADJ'});
  assert.equal(corrected.ok, true);
  assert.equal(corrected.difference, 200);
  assert.ok(corrected.dependentJournal);
  assert.equal(STOCK_MOVES.find((m) => m.id === 'MV-WIP-DEP').value, 800);
  assert.equal(issue.value, -800);
  assert.equal(issue.correctionHistory.length, 1);
  assert.equal(balance('103001'), 0);
  assert.equal(balance('501001'), 800);
  assert.equal(balance('103004'), -800);
  assert.equal(wipBalance('PRJ-DEP'), 200);
});

test('independent WIP cost objects reconcile without project dependencies, including general WIP', () => {
  reset();
  PROJECT_COSTS.push({id: 'WIP-CO-A-C', costObject: 'WIP-CO-A', project: '', date: '2026-11-01', amount: 1000, classification: 'capitalise'});
  PROJECT_COSTS.push({id: 'WIP-CO-B-C', costObject: 'WIP-CO-B', project: '', date: '2026-11-01', amount: 500, classification: 'capitalise'});
  PROJECT_COSTS.push({id: 'WIP-GEN-C', project: '', date: '2026-11-01', amount: 300, classification: 'capitalise'});
  PROJECT_WIP_RELEASES.push({id: 'WIP-CO-A-R', costObject: 'WIP-CO-A', project: '', date: '2026-11-10', amount: 400, destinationAccount: '501001'});
  PROJECT_WIP_RELEASES.push({id: 'WIP-GEN-R', project: 'WIP-GENERAL', date: '2026-11-10', amount: 100, destinationAccount: '501001'});
  assert.equal(wipBalance('WIP-CO-A'), 600);
  assert.equal(wipBalance('WIP-CO-B'), 500);
  assert.equal(wipBalance('WIP-GENERAL'), 200);
  assert.equal(wipBalance('WIP-CO-A') + wipBalance('WIP-CO-B') + wipBalance('WIP-GENERAL'), 1300);
});


test('asset WIP correction recalculates all historical depreciation periods, not only the current month', () => {
  reset();
  const originalPeriods = OPEN_PERIODS.splice(0, OPEN_PERIODS.length);
  OPEN_PERIODS.push(['2026-09-01', '2026-09-30'], ['2026-10-01', '2026-10-31'], ['2026-11-01', '2026-11-30']);
  try {
    ASSET_CATEGORIES.push({code: 'CAT-WIP-MULTI', name: 'WIP multi assets', method: 'straight line', rate: 10, life: 10, assetAccount: '105099', depAccount: '106099', impairAccount: '107099', expenseAccount: '504001'});
    const asset = {code: 'AST-WIP-MULTI', name: 'Constructed multi-period asset', category: 'CAT-WIP-MULTI', date: '2026-09-01', inService: '2026-09-01', cost: 600, residual: 0, life: 10, method: 'straight line', rate: 10, status: 'in use'};
    ASSETS.push(asset);
    ASSET_MOVEMENTS.push({id: 'AM-WIP-MULTI-ACQ', asset: asset.code, date: '2026-09-01', type: 'acquisition', amount: 600, source: 'WIP release', reference: 'WIP-R-MULTI'});
    PROJECT_COSTS.push({id: 'WIP-C-MULTI', costObject: 'WIP-MULTI', project: '', date: '2026-09-01', amount: 1000, classification: 'capitalise'});
    PROJECT_WIP_RELEASES.push({id: 'WIP-R-MULTI', costObject: 'WIP-MULTI', project: '', date: '2026-09-01', amount: 600, destinationAccount: '105099', assetCode: asset.code, reference: 'REL-MULTI', journalId: 'GL-WIP-R-MULTI'});
    postJournal({id: 'GL-WIP-R-MULTI', date: '2026-09-01', narrative: 'WIP asset release', links: {wipRelease: 'WIP-R-MULTI', asset: asset.code}, lines: [{account: '105099', debit: 600, credit: 0}, {account: '103004', debit: 0, credit: 600}]});
    const corrected = recalculateWipRelease({releaseId: 'WIP-R-MULTI', newAmount: 800, date: '2026-11-30', sourceId: 'WIP-MULTI-CORR'});
    assert.equal(corrected.ok, true);
    assert.equal(assetCost(asset), 800);
    assert.equal(ASSET_MOVEMENTS.find((m) => m.id === 'AM-WIP-MULTI-ACQ').amount, 800);
    assert.ok(assetAccumulated(asset) >= 20);
    const periods = new Set(ASSET_MOVEMENTS.filter((m) => m.asset === asset.code && m.type === 'depreciation correction').map((m) => m.date.slice(0, 7)));
    assert.deepEqual([...periods].sort(), ['2026-09', '2026-10', '2026-11']);
    assert.equal(wipBalance('WIP-MULTI'), 200);
  } finally {
    OPEN_PERIODS.splice(0, OPEN_PERIODS.length, ...originalPeriods);
  }
});


test('WIP source lines support partial allocations across objects and reversals release the remainder', () => {
  reset();
  const doc = {id: 'BILL-WIP-SRC', kind: 'purchase', docType: 'purchase-bill', state: 'posted', date: '2026-11-10', party: 'Willow Supplies', lines: [{account: '502001', description: 'Eligible service', qty: '1', price: '1000'}]};
  OPERATIONAL_DOCUMENTS.push(doc);
  try {
    const source = wipSources().find((s) => s.key === 'BILL-WIP-SRC|1');
    assert.ok(source);
    assert.equal(source.amount, 1000);
    assert.equal(wipSourceAvailable(source.key), 1000);
    PROJECT_COSTS.push({id: 'WIP-SRC-A', costObject: 'WIP-OBJ-A', date: '2026-11-10', amount: 400, classification: 'capitalise', sourceKey: source.key, sourceAccount: '502001', sourceId: doc.id, sourceLine: '1'});
    assert.equal(wipSourceAvailable(source.key), 600);
    PROJECT_COSTS.push({id: 'WIP-SRC-B', costObject: 'WIP-OBJ-B', date: '2026-11-10', amount: 600, classification: 'capitalise', sourceKey: source.key, sourceAccount: '502001', sourceId: doc.id, sourceLine: '1'});
    assert.equal(wipSourceAvailable(source.key), 0);
    assert.equal(wipBalance('WIP-OBJ-A'), 400);
    assert.equal(wipBalance('WIP-OBJ-B'), 600);
    postJournal({id: 'ORIG-WIP-SRC-A', date: '2026-11-10', narrative: 'WIP source A', lines: [{account: '103004', debit: 400, credit: 0}, {account: '502001', debit: 0, credit: 400}]});
    const reversed = reverseWipCost({costId: 'WIP-SRC-A', date: '2026-11-30', sourceId: 'WIP-SRC-REV-A'});
    assert.equal(reversed.ok, true);
    assert.equal(PROJECT_COSTS.find((c) => c.id === 'WIP-SRC-A').amount, 400);
    assert.equal(PROJECT_COSTS.find((c) => c.id === 'WIP-SRC-A').reversed, true);
    assert.equal(wipBalance('WIP-OBJ-A'), 0);
    assert.equal(wipSourceAvailable(source.key), 400);
    const replay = reverseWipCost({costId: 'WIP-SRC-A', date: '2026-11-30', sourceId: 'WIP-SRC-REV-A'});
    assert.equal(replay.replayed, true);
    assert.equal(WIP_COST_REVERSAL_RUNS.filter((r) => r.costId === 'WIP-SRC-A').length, 1);
  } finally {
    OPERATIONAL_DOCUMENTS.splice(OPERATIONAL_DOCUMENTS.indexOf(doc), 1);
  }
});

test('WIP cost reversal is refused when released costs would become unsupported and allowed only when remaining costs cover them', () => {
  reset();
  const doc = {id: 'BILL-WIP-GUARD', kind: 'purchase', docType: 'purchase-bill', state: 'posted', date: '2026-11-10', party: 'Willow Supplies', lines: [{account: '502001', description: 'Guard source', qty: '1', price: '1000'}]};
  OPERATIONAL_DOCUMENTS.push(doc);
  try {
    const key = 'BILL-WIP-GUARD|1';
    PROJECT_COSTS.push({id: 'WIP-GUARD-A', costObject: 'WIP-GUARD-OBJ', date: '2026-11-10', amount: 600, classification: 'capitalise', sourceKey: key, sourceAccount: '502001', sourceId: doc.id, sourceLine: '1'});
    PROJECT_WIP_RELEASES.push({id: 'WIP-GUARD-R', costObject: 'WIP-GUARD-OBJ', date: '2026-11-15', amount: 400, destinationAccount: '501001'});
    assert.equal(wipBalance('WIP-GUARD-OBJ'), 200);
    const blocked = reverseWipCost({costId: 'WIP-GUARD-A', date: '2026-11-30', sourceId: 'WIP-GUARD-REV-A'});
    assert.equal(blocked.ok, false);
    assert.match(blocked.reason, /negative/);
    assert.equal(blocked.dependencies[0].id, 'WIP-GUARD-R');
    assert.equal(PROJECT_COSTS.find((c) => c.id === 'WIP-GUARD-A').reversed, undefined);
    assert.equal(wipSourceAvailable(key), 400);
    PROJECT_COSTS.push({id: 'WIP-GUARD-B', costObject: 'WIP-GUARD-OBJ', date: '2026-11-11', amount: 400, classification: 'capitalise', sourceKey: key, sourceAccount: '502001', sourceId: doc.id, sourceLine: '1'});
    assert.equal(wipBalance('WIP-GUARD-OBJ'), 600);
    assert.equal(wipSourceAvailable(key), 0);
    const allowed = reverseWipCost({costId: 'WIP-GUARD-A', date: '2026-11-30', sourceId: 'WIP-GUARD-REV-A-2'});
    assert.equal(allowed.ok, true);
    assert.equal(PROJECT_COSTS.find((c) => c.id === 'WIP-GUARD-A').reversed, true);
    assert.equal(wipBalance('WIP-GUARD-OBJ'), 0);
    assert.equal(wipSourceAvailable(key), 600);
  } finally {
    OPERATIONAL_DOCUMENTS.splice(OPERATIONAL_DOCUMENTS.indexOf(doc), 1);
  }
});

test('successive WIP reversals respect partial releases and effective balances', () => {
  reset();
  const doc = {id: 'BILL-WIP-SUCC', kind: 'purchase', docType: 'purchase-bill', state: 'posted', date: '2026-11-10', party: 'Willow Supplies', lines: [{account: '502001', description: 'Successive source', qty: '1', price: '1000'}]};
  OPERATIONAL_DOCUMENTS.push(doc);
  try {
    const key = 'BILL-WIP-SUCC|1';
    PROJECT_COSTS.push({id: 'WIP-SUCC-A', costObject: 'WIP-SUCC-OBJ', date: '2026-11-10', amount: 600, classification: 'capitalise', sourceKey: key, sourceAccount: '502001', sourceId: doc.id, sourceLine: '1'});
    PROJECT_COSTS.push({id: 'WIP-SUCC-B', costObject: 'WIP-SUCC-OBJ', date: '2026-11-10', amount: 400, classification: 'capitalise', sourceKey: key, sourceAccount: '502001', sourceId: doc.id, sourceLine: '1'});
    PROJECT_WIP_RELEASES.push({id: 'WIP-SUCC-R', costObject: 'WIP-SUCC-OBJ', date: '2026-11-15', amount: 200, destinationAccount: '501001'});
    assert.equal(wipBalance('WIP-SUCC-OBJ'), 800);
    const first = reverseWipCost({costId: 'WIP-SUCC-A', date: '2026-11-30', sourceId: 'WIP-SUCC-REV-A'});
    assert.equal(first.ok, true);
    assert.equal(wipBalance('WIP-SUCC-OBJ'), 200);
    assert.equal(wipSourceAvailable(key), 600);
    const second = reverseWipCost({costId: 'WIP-SUCC-B', date: '2026-11-30', sourceId: 'WIP-SUCC-REV-B'});
    assert.equal(second.ok, false);
    assert.match(second.reason, /negative/);
    assert.equal(PROJECT_COSTS.find((c) => c.id === 'WIP-SUCC-B').reversed, undefined);
    assert.equal(wipSourceAvailable(key), 600);
    PROJECT_COSTS.push({id: 'WIP-SUCC-C', costObject: 'WIP-SUCC-OBJ', date: '2026-11-20', amount: 300, classification: 'capitalise', sourceKey: key, sourceAccount: '502001', sourceId: doc.id, sourceLine: '1'});
    assert.equal(wipBalance('WIP-SUCC-OBJ'), 500);
    const third = reverseWipCost({costId: 'WIP-SUCC-B', date: '2026-11-30', sourceId: 'WIP-SUCC-REV-B-2'});
    assert.equal(third.ok, true);
    assert.equal(wipBalance('WIP-SUCC-OBJ'), 100);
    assert.equal(wipSourceAvailable(key), 700);
  } finally {
    OPERATIONAL_DOCUMENTS.splice(OPERATIONAL_DOCUMENTS.indexOf(doc), 1);
  }
});
