// Asset/depreciation and commission correction workflows: linked movements,
// preserved originals, exact postings and idempotent replay.
import test from 'node:test';
import assert from 'node:assert/strict';
import {STOCK_MOVES, BATCHES, ASSETS, ASSET_CATEGORIES, ASSET_MOVEMENTS, assetCost, assetRevaluation, assetAccumulated, assetCarrying} from '../docs/design/save/ui/ops-model.js';
import {SESSION_JOURNALS, postJournal} from '../docs/design/save/ui/ledger-store.js';
import {applyInventoryCancellationCollection} from '../docs/design/save/ui/recalc-engine.js';
import {COMMISSIONS, COMMISSION_PLANS} from '../docs/design/save/ui/hrm.js';
import {ASSET_RECALCULATION_RUNS, recalculateAssetDepreciation, recalculateAssetDepreciationRange, adjustAssetCost} from '../docs/design/save/ui/asset-recalc.js';
import {OPEN_PERIODS} from '../docs/design/save/ui/periods.js';
import {COMMISSION_RECALCULATION_RUNS, recalculateCommission, reverseCommissionForSource} from '../docs/design/save/ui/commission-recalc.js';

const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
function resetJournals() { SESSION_JOURNALS.splice(0, SESSION_JOURNALS.length); }
function balance(code) {
  return money(SESSION_JOURNALS.reduce((n, journal) => n + journal.lines.filter((line) => line.account === code).reduce((m, line) => m + Number(line.debit || 0) - Number(line.credit || 0), 0), 0));
}
function totals(journal) {
  return {
    debit: money(journal.lines.reduce((n, line) => n + Number(line.debit || 0), 0)),
    credit: money(journal.lines.reduce((n, line) => n + Number(line.credit || 0), 0)),
  };
}

test('asset cost is not rewritten and depreciation corrections post exact linked adjustments', () => {
  resetJournals();
  ASSETS.splice(0, ASSETS.length);
  ASSET_MOVEMENTS.splice(0, ASSET_MOVEMENTS.length);
  ASSET_RECALCULATION_RUNS.splice(0, ASSET_RECALCULATION_RUNS.length);
  ASSET_CATEGORIES.push({code: 'CAT-TEST', name: 'Test assets', method: 'straight line', rate: 10, life: 10, assetAccount: '105099', depAccount: '106099', impairAccount: '107099', expenseAccount: '504001'});
  const asset = {code: 'AST-TEST', name: 'Test asset', category: 'CAT-TEST', location: 'HQ', custodian: 'A. Rehman', date: '2026-11-01', inService: '2026-11-01', cost: 12000, residual: 0, life: 10, method: 'straight line', rate: 10, status: 'in use'};
  ASSETS.push(asset);
  ASSET_MOVEMENTS.push({id: 'AM-TEST-ACQ', asset: 'AST-TEST', date: '2026-11-01', type: 'acquisition', amount: 12000, source: 'Opening register', reference: 'OPENING'});
  ASSET_MOVEMENTS.push({id: 'AM-TEST-DEP', asset: 'AST-TEST', date: '2026-11-30', type: 'depreciation', amount: 80, component: 'cost', source: 'Depreciation run', reference: 'DEP-2026-11'});
  postJournal({id: 'ORIG-ASSET', date: '2026-11-01', narrative: 'Asset acquisition', lines: [{account: '105099', debit: 12000, credit: 0}, {account: '301002', debit: 0, credit: 12000}]});
  postJournal({id: 'ORIG-DEP', date: '2026-11-30', narrative: 'Depreciation', lines: [{account: '504001', debit: 80, credit: 0}, {account: '106099', debit: 0, credit: 80}]});
  assert.equal(assetCost(asset), 12000);
  assert.equal(assetAccumulated(asset), 80);
  assert.equal(assetCarrying(asset), 11920);

  const first = recalculateAssetDepreciation({assetCode: 'AST-TEST', periodEnd: '2026-11-30', date: '2026-11-30', sourceId: 'DEP-1'});
  assert.equal(first.ok, true);
  assert.equal(first.expected, 100);
  assert.equal(first.existing, 80);
  assert.equal(first.difference, 20);
  assert.equal(assetAccumulated(asset), 100);
  const depJournal = SESSION_JOURNALS.find((j) => j.id === first.journalId);
  assert.deepEqual(totals(depJournal), {debit: 20, credit: 20});
  assert.equal(Number(depJournal.lines.find((l) => l.account === '504001').debit), 20);
  assert.equal(Number(depJournal.lines.find((l) => l.account === '106099').credit), 20);
  assert.equal(ASSET_MOVEMENTS.find((m) => m.id === 'AM-TEST-DEP').amount, 80);

  const replay = recalculateAssetDepreciation({assetCode: 'AST-TEST', periodEnd: '2026-11-30', date: '2026-11-30', sourceId: 'DEP-1'});
  assert.equal(replay.replayed, true);
  assert.equal(SESSION_JOURNALS.filter((j) => j.id === first.journalId).length, 1);

  const cost = adjustAssetCost({assetCode: 'AST-TEST', newCost: 13200, date: '2026-11-30', sourceId: 'COST-1'});
  assert.equal(cost.ok, true);
  assert.equal(cost.difference, 1200);
  assert.equal(assetCost(asset), 13200);
  assert.equal(balance('105099'), 13200);
  assert.equal(balance('301002'), -13200);
  const costJournal = SESSION_JOURNALS.find((j) => j.id === cost.journalId);
  assert.deepEqual(totals(costJournal), {debit: 1200, credit: 1200});
  const costConflict = adjustAssetCost({assetCode: 'AST-TEST', newCost: 14000, date: '2026-11-30', sourceId: 'COST-1'});
  assert.equal(costConflict.ok, false);
  assert.match(costConflict.reason, /already used for a different cost/);

  const next = recalculateAssetDepreciation({assetCode: 'AST-TEST', periodEnd: '2026-11-30', date: '2026-11-30', sourceId: 'DEP-2'});
  assert.equal(next.ok, true);
  assert.equal(next.expected, 110);
  assert.equal(next.existing, 100);
  assert.equal(next.difference, 10);
  assert.equal(assetAccumulated(asset), 110);
  assert.equal(assetCost(asset), 13200);
  assert.equal(assetCarrying(asset), 13090);
  assert.equal(balance('504001'), 110);
  assert.equal(balance('106099'), -110);
  const depConflict = recalculateAssetDepreciation({assetCode: 'AST-TEST', periodEnd: '2026-11-30', date: '2026-11-30', sourceId: 'DEP-1'});
  assert.equal(depConflict.ok, false);
  assert.match(depConflict.reason, /already used for a different expected charge/);
});

test('commission recalculates from its plan and reversal preserves the original while posting a linked clawback', () => {
  resetJournals();
  COMMISSION_RECALCULATION_RUNS.splice(0, COMMISSION_RECALCULATION_RUNS.length);
  COMMISSION_PLANS.push({code: 'CP-TEST', name: 'Test sales commission', metric: 'sales', basis: 'percent', rate: 2, source: 'Invoices', active: true});
  const original = {id: 'COM-TEST', employee: 'EMP-003', plan: 'CP-TEST', period: '2026-11', metric: 'sales', base: 100000, amount: 2000, source: 'SI-TEST', sourceDocId: 'SI-TEST', eventType: 'invoice', date: '2026-11-30', status: 'approved', approvedBy: 'A. Rehman', notes: ''};
  COMMISSIONS.push(original);
  postJournal({id: 'ORIG-COMM', date: '2026-11-30', narrative: 'Commission accrual', lines: [{account: '502001', debit: 2000, credit: 0}, {account: '205003', debit: 0, credit: 2000}]});

  const recalculated = recalculateCommission({commissionId: 'COM-TEST', base: 150000, date: '2026-11-30', sourceId: 'COMM-RECALC'});
  assert.equal(recalculated.ok, true);
  assert.equal(recalculated.previous, 2000);
  assert.equal(recalculated.amount, 3000);
  assert.equal(recalculated.difference, 1000);
  assert.equal(original.originalAmount, 2000);
  assert.equal(original.originalBase, 100000);
  assert.equal(original.amount, 3000);
  assert.equal(original.history.length, 1);
  assert.equal(balance('502001'), 3000);
  assert.equal(balance('205003'), -3000);

  const replay = recalculateCommission({commissionId: 'COM-TEST', base: 150000, date: '2026-11-30', sourceId: 'COMM-RECALC'});
  assert.equal(replay.replayed, true);
  assert.equal(SESSION_JOURNALS.filter((j) => j.id === recalculated.journalId).length, 1);

  const reversed = reverseCommissionForSource({sourceDocId: 'SI-TEST', date: '2026-11-30', sourceId: 'SI-CANCEL'});
  assert.equal(reversed.ok, true);
  assert.equal(reversed.reversed, 1);
  const reversal = COMMISSIONS.find((c) => c.id === 'COM-TEST-REV-SI-TEST');
  assert.ok(reversal);
  assert.equal(reversal.amount, -3000);
  assert.equal(reversal.clawbackOf, 'COM-TEST');
  assert.equal(original.status, 'approved');
  assert.equal(original.reversedBy, 'COM-TEST-REV-SI-TEST');
  assert.equal(original.amount, 3000);
  assert.equal(balance('502001'), 0);
  assert.equal(balance('205003'), 0);
  const reversalJournal = SESSION_JOURNALS.find((j) => j.id === 'COMM-REV-COM-TEST-SI-TEST');
  assert.deepEqual(totals(reversalJournal), {debit: 3000, credit: 3000});
  assert.equal(Number(reversalJournal.lines.find((l) => l.account === '205003').debit), 3000);
  assert.equal(Number(reversalJournal.lines.find((l) => l.account === '502001').credit), 3000);

  const repeated = reverseCommissionForSource({sourceDocId: 'SI-TEST', date: '2026-11-30', sourceId: 'SI-CANCEL'});
  assert.equal(repeated.replayed, true);
  assert.equal(SESSION_JOURNALS.filter((j) => j.id === 'COMM-REV-COM-TEST-SI-TEST').length, 1);
});


test('a stock issue capitalised to an asset updates asset cost and depreciation in the same correction', () => {
  resetJournals();
  STOCK_MOVES.splice(0, STOCK_MOVES.length);
  BATCHES.splice(0, BATCHES.length);
  ASSETS.splice(0, ASSETS.length);
  ASSET_CATEGORIES.splice(0, ASSET_CATEGORIES.length);
  ASSET_MOVEMENTS.splice(0, ASSET_MOVEMENTS.length);
  ASSET_RECALCULATION_RUNS.splice(0, ASSET_RECALCULATION_RUNS.length);
  ASSET_CATEGORIES.push({code: 'CAT-CAP', name: 'Capitalised assets', method: 'straight line', rate: 10, life: 10, assetAccount: '105099', depAccount: '106099', impairAccount: '107099', expenseAccount: '504001'});
  const asset = {code: 'AST-CAP', name: 'Capitalised equipment', category: 'CAT-CAP', date: '2026-11-01', inService: '2026-11-01', cost: 500, residual: 0, life: 10, method: 'straight line', rate: 10, status: 'in use'};
  ASSETS.push(asset);
  ASSET_MOVEMENTS.push({id: 'AM-CAP-ACQ', asset: asset.code, date: '2026-11-01', type: 'acquisition', amount: 500, source: 'Inventory capitalisation', reference: 'A-CAP'});
  const add = (id, date, qty, value, extra = {}) => { STOCK_MOVES.push({id, date, item: 'ITM-CAP', warehouse: 'WH-TEST', qty, value, unitCost: Math.abs(value / qty), ...extra}); return STOCK_MOVES.at(-1); };
  const receipt = add('R1', '2026-11-01', 5, 500, {source: 'Goods receipt', sourceType: 'goods-receipt', inventoryAccount: '103005'});
  add('R2', '2026-11-01', 5, 1500, {source: 'Goods receipt', sourceType: 'goods-receipt', inventoryAccount: '103005'});
  add('A-CAP', '2026-11-02', -5, -500, {source: 'Asset capitalisation', sourceType: 'asset-capitalisation', assetCode: 'AST-CAP', destinationAccount: '105099', inventoryAccount: '103005'});
  postJournal({id: 'ORIG-CAP-R1', date: '2026-11-01', narrative: 'Receipt R1', links: {stockMove: 'R1'}, lines: [{account: '103005', debit: 500, credit: 0}, {account: '204001', debit: 0, credit: 500}]});
  postJournal({id: 'ORIG-CAP-R2', date: '2026-11-01', narrative: 'Receipt R2', lines: [{account: '103005', debit: 1500, credit: 0}, {account: '204001', debit: 0, credit: 1500}]});
  postJournal({id: 'ORIG-CAP-A', date: '2026-11-02', narrative: 'Asset capitalisation', links: {stockMove: 'A-CAP'}, lines: [{account: '105099', debit: 500, credit: 0}, {account: '103005', debit: 0, credit: 500}]});
  assert.equal(assetCost(asset), 500);

  const applied = applyInventoryCancellationCollection([receipt], {date: '2026-11-30', sourceId: 'CAP-CANCEL'});
  assert.equal(applied.ok, true);
  assert.equal(applied.assetImpacts.length, 1);
  assert.equal(applied.assetImpacts[0].amount, 1000);
  assert.equal(assetCost(asset), 1500);
  assert.equal(assetAccumulated(asset), 12.5);
  assert.equal(balance('103005'), 0);
  assert.equal(balance('105099'), 1500);
  assert.equal(balance('106099'), -12.5);
  assert.equal(balance('504001'), 12.5);
  const costCorrection = ASSET_MOVEMENTS.find((m) => m.type === 'cost correction' && m.asset === 'AST-CAP');
  assert.equal(costCorrection.amount, 1000);
  assert.equal(ASSET_MOVEMENTS.find((m) => m.id === 'AM-CAP-ACQ').amount, 500);
});


test('multi-period depreciation uses dated additions, revaluation, impairment and disposal', () => {
  resetJournals();
  ASSETS.splice(0, ASSETS.length);
  ASSET_CATEGORIES.splice(0, ASSET_CATEGORIES.length);
  ASSET_MOVEMENTS.splice(0, ASSET_MOVEMENTS.length);
  ASSET_RECALCULATION_RUNS.splice(0, ASSET_RECALCULATION_RUNS.length);
  const originalPeriods = OPEN_PERIODS.splice(0, OPEN_PERIODS.length);
  OPEN_PERIODS.push(['2026-09-01', '2026-09-30'], ['2026-10-01', '2026-10-31'], ['2026-11-01', '2026-11-30']);
  try {
    ASSET_CATEGORIES.push({code: 'CAT-LIFE', name: 'Lifecycle assets', method: 'straight line', rate: 10, life: 10, assetAccount: '105099', depAccount: '106099', impairAccount: '107099', expenseAccount: '504001'});
    const asset = {code: 'AST-LIFE', name: 'Lifecycle asset', category: 'CAT-LIFE', date: '2026-09-01', inService: '2026-09-01', cost: 12000, residual: 0, life: 10, method: 'straight line', rate: 10, status: 'in use', disposedOn: '2026-11-15'};
    ASSETS.push(asset);
    ASSET_MOVEMENTS.push(
      {id: 'AM-LIFE-ACQ', asset: 'AST-LIFE', date: '2026-09-01', type: 'acquisition', amount: 12000},
      {id: 'AM-LIFE-ADD', asset: 'AST-LIFE', date: '2026-10-01', type: 'addition', amount: 1200},
      {id: 'AM-LIFE-IMP', asset: 'AST-LIFE', date: '2026-10-15', type: 'impairment', amount: 300},
      {id: 'AM-LIFE-REV', asset: 'AST-LIFE', date: '2026-11-01', type: 'revaluation', amount: 600},
      {id: 'AM-LIFE-DEP-SEP', asset: 'AST-LIFE', date: '2026-09-30', type: 'depreciation', amount: 100, component: 'cost'},
      {id: 'AM-LIFE-DEP-OCT', asset: 'AST-LIFE', date: '2026-10-31', type: 'depreciation', amount: 100, component: 'cost'},
      {id: 'AM-LIFE-DEP-NOV', asset: 'AST-LIFE', date: '2026-11-30', type: 'depreciation', amount: 100, component: 'cost'},
    );
    for (const month of ['09', '10', '11']) postJournal({id: 'ORIG-DEP-' + month, date: `2026-${month}-30`, narrative: 'Original depreciation', lines: [{account: '504001', debit: 100, credit: 0}, {account: '106099', debit: 0, credit: 100}]});
    const result = recalculateAssetDepreciationRange({assetCode: 'AST-LIFE', throughPeriod: '2026-11-30', date: '2026-11-30', sourceId: 'LIFE-RANGE'});
    assert.equal(result.ok, true);
    assert.equal(result.adjustments.length, 2);
    const october = result.adjustments.find((a) => a.period === '2026-10');
    const november = result.adjustments.find((a) => a.period === '2026-11');
    assert.equal(october.expected, 110);
    assert.equal(october.existing, 100);
    assert.equal(october.difference, 10);
    assert.equal(november.expected, 57.5);
    assert.equal(november.existing, 100);
    assert.equal(november.difference, -42.5);
    assert.equal(assetCost(asset), 13200);
    assert.equal(assetCost(asset) + assetRevaluation(asset), 13800);
    assert.equal(assetAccumulated(asset), 267.5);
    assert.equal(assetCarrying(asset), 13232.5);
    assert.equal(balance('504001'), 267.5);
    assert.equal(balance('106099'), -267.5);
    const replay = recalculateAssetDepreciationRange({assetCode: 'AST-LIFE', throughPeriod: '2026-11-30', date: '2026-11-30', sourceId: 'LIFE-RANGE'});
    assert.equal(replay.replayed, true);
  } finally {
    OPEN_PERIODS.splice(0, OPEN_PERIODS.length, ...originalPeriods);
  }
});

test('historical depreciation correction is refused unless an explicit external authority is retained', () => {
  resetJournals();
  ASSETS.splice(0, ASSETS.length);
  ASSET_CATEGORIES.splice(0, ASSET_CATEGORIES.length);
  ASSET_MOVEMENTS.splice(0, ASSET_MOVEMENTS.length);
  ASSET_RECALCULATION_RUNS.splice(0, ASSET_RECALCULATION_RUNS.length);
  const originalPeriods = OPEN_PERIODS.splice(0, OPEN_PERIODS.length);
  try {
    OPEN_PERIODS.push(['2026-11-01', '2026-11-30']);
    ASSET_CATEGORIES.push({code: 'CAT-HIST', name: 'Historical assets', method: 'straight line', rate: 10, life: 10, assetAccount: '105099', depAccount: '106099', impairAccount: '107099', expenseAccount: '504001'});
    const asset = {code: 'AST-HIST', name: 'Historical asset', category: 'CAT-HIST', date: '2026-09-01', inService: '2026-09-01', cost: 1200, residual: 0, life: 10, method: 'straight line', rate: 10, status: 'in use'};
    ASSETS.push(asset);
    ASSET_MOVEMENTS.push({id: 'AM-HIST-ACQ', asset: 'AST-HIST', date: '2026-09-01', type: 'acquisition', amount: 1200});
    ASSET_MOVEMENTS.push({id: 'AM-HIST-DEP', asset: 'AST-HIST', date: '2026-09-30', type: 'depreciation', amount: 5, component: 'cost'});
    const before = JSON.stringify(ASSET_MOVEMENTS);
    const refused = recalculateAssetDepreciationRange({assetCode: 'AST-HIST', throughPeriod: '2026-09-30', date: '2026-11-30', sourceId: 'HIST-CLOSED'});
    assert.equal(refused.ok, false);
    assert.match(refused.reason, /outside the open period|locked/);
    assert.equal(JSON.stringify(ASSET_MOVEMENTS), before);
    const external = recalculateAssetDepreciationRange({assetCode: 'AST-HIST', throughPeriod: '2026-09-30', date: '2026-10-31', sourceId: 'HIST-EXT', external: true, externalReference: 'AUDIT-ADJ-1'});
    assert.equal(external.ok, true);
    const movement = ASSET_MOVEMENTS.find((m) => m.type === 'depreciation correction' && m.asset === 'AST-HIST');
    assert.equal(movement.amount, 5);
    assert.equal(movement.effectivePeriod, '2026-09');
    assert.equal(movement.externalReference, 'AUDIT-ADJ-1');
    const journal = SESSION_JOURNALS.find((j) => j.id === external.journalIds[0]);
    assert.equal(journal.date, '2026-11-30');
  } finally {
    OPEN_PERIODS.splice(0, OPEN_PERIODS.length, ...originalPeriods);
  }
});

test('historical depreciation uses the policy version effective in each period', () => {
  resetJournals();
  ASSETS.splice(0, ASSETS.length);
  ASSET_CATEGORIES.splice(0, ASSET_CATEGORIES.length);
  ASSET_MOVEMENTS.splice(0, ASSET_MOVEMENTS.length);
  ASSET_RECALCULATION_RUNS.splice(0, ASSET_RECALCULATION_RUNS.length);
  const originalPeriods = OPEN_PERIODS.splice(0, OPEN_PERIODS.length);
  OPEN_PERIODS.push(['2026-09-01', '2026-09-30'], ['2026-10-01', '2026-10-31'], ['2026-11-01', '2026-11-30']);
  try {
    ASSET_CATEGORIES.push({code: 'CAT-POLICY', name: 'Policy assets', method: 'straight line', rate: 10, life: 10, assetAccount: '105099', depAccount: '106099', impairAccount: '107099', expenseAccount: '504001'});
    const asset = {code: 'AST-POLICY', name: 'Policy asset', category: 'CAT-POLICY', date: '2026-09-01', inService: '2026-09-01', cost: 1200, residual: 0, life: 10, method: 'straight line', rate: 20, status: 'in use', policyHistory: [{from: '2026-09-01', to: '2026-10-01', life: 10, method: 'straight line', rate: 10, residual: 0}, {from: '2026-10-01', life: 10, method: 'straight line', rate: 20, residual: 0}]};
    ASSETS.push(asset);
    ASSET_MOVEMENTS.push({id: 'AM-POLICY-ACQ', asset: asset.code, date: '2026-09-01', type: 'acquisition', amount: 1200});
    const result = recalculateAssetDepreciationRange({assetCode: asset.code, throughPeriod: '2026-11-30', date: '2026-11-30', sourceId: 'POLICY-RANGE'});
    assert.equal(result.ok, true);
    const expected = Object.fromEntries(result.adjustments.map((a) => [a.period, a.expected]));
    assert.deepEqual(expected, {'2026-09': 10, '2026-10': 20, '2026-11': 20});
    assert.equal(assetAccumulated(asset), 50);
    assert.equal(balance('504001'), 50);
    assert.equal(balance('106099'), -50);
  } finally {
    OPEN_PERIODS.splice(0, OPEN_PERIODS.length, ...originalPeriods);
  }
});
