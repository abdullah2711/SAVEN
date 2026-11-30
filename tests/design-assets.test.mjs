// Asset financial structure, life units and period guards.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSETS, ASSET_MOVEMENTS, assetOriginalCost, assetAdditions, assetCost,
  assetDepreciationComponents, assetAccumulated, monthlyDepreciation,
  monthlyDepreciationForPeriod, assetLifeMonths,
} from '../docs/design/save/ui/ops-model.js';
import {ASSET_REGISTER_COLUMNS, depreciationRunProblem, periodEnd} from '../docs/design/save/ui/assets.js';

test('asset register exposes the mandated financial columns in order', () => {
  assert.deepEqual(ASSET_REGISTER_COLUMNS, [
    'Asset code', 'Asset name', 'Asset group', 'Acquisition date', 'In-service date',
    'Location', 'Useful life', 'Depreciation method', 'Depreciation rate',
    'Original cost', 'Capitalised additions', 'Revaluation', 'Gross carrying amount',
    'Accumulated depreciation — original cost', 'Accumulated depreciation — additions',
    'Accumulated depreciation — revaluation', 'Total accumulated depreciation',
    'Accumulated impairment', 'Net book value', 'Status',
  ]);
});

test('original cost, additions and depreciation components stay separate', () => {
  const code = 'AST-TEST-SPLIT';
  const a = {code, name: 'Split test', category: 'CAT-FF', date: '2026-07-01', inService: '2026-07-01', cost: 1000, life: 5, rate: 20, method: 'straight line', status: 'in use', residual: 0};
  ASSETS.push(a);
  ASSET_MOVEMENTS.push(
    {id: 'T-ACQ', asset: code, date: '2026-07-01', type: 'acquisition', amount: 1000, source: 'Test'},
    {id: 'T-ADD', asset: code, date: '2026-09-01', type: 'addition', amount: 200, source: 'Test'},
    {id: 'T-REV', asset: code, date: '2026-09-15', type: 'revaluation', amount: 100, source: 'Test'},
    {id: 'T-DEP1', asset: code, date: '2026-10-31', type: 'depreciation', amount: 70, components: {cost: 50, additions: 10, revaluation: 10}, source: 'Test'},
    {id: 'T-DEP2', asset: code, date: '2026-11-30', type: 'depreciation', amount: 30, component: 'cost', source: 'Test'},
  );
  assert.equal(assetOriginalCost(a), 1000);
  assert.equal(assetAdditions(a), 200);
  assert.equal(assetCost(a), 1200);
  const components = assetDepreciationComponents(a);
  assert.deepEqual(components, {cost: 80, additions: 10, revaluation: 10});
  assert.equal(assetAccumulated(a), 100);
});

test('useful life is measured in years, not months', () => {
  const seven = {life: 7};
  assert.equal(assetLifeMonths(seven), 84);
  const a = {code: 'AST-TEST-LIFE', name: 'Life', category: 'CAT-FF', date: '2026-07-01', inService: '2026-07-01', cost: 100000, residual: 0, life: 7, rate: 15, method: 'straight line', status: 'in use'};
  ASSETS.push(a);
  ASSET_MOVEMENTS.push({id: 'T-LIFE-ACQ', asset: a.code, date: '2026-07-01', type: 'acquisition', amount: 100000, source: 'Test'});
  assert.ok(monthlyDepreciation(a) > 1000);
  assert.ok(monthlyDepreciation(a) < 1500);
});

test('depreciation periods are month ends and cannot run twice with different dates', () => {
  assert.equal(periodEnd('2026-11-30'), true);
  assert.equal(periodEnd('2026-11-29'), false);
  assert.equal(depreciationRunProblem('2026-11-29', []), 'Choose the last day of the accounting period for depreciation.');
  assert.match(depreciationRunProblem('2026-11-30', [{period: '2026-11'}]), /already been run for 2026-11/);
  assert.equal(depreciationRunProblem('2026-12-31', [{period: '2026-11'}]), '');
});

test('period charge is prorated from the in-service date and capped by remaining value', () => {
  const full = {code: 'AST-TEST-FULL', name: 'Full', category: 'CAT-FF', date: '2026-11-01', inService: '2026-11-01', cost: 120000, residual: 0, life: 7, rate: 15, method: 'straight line', status: 'in use'};
  const mid = {...full, code: 'AST-TEST-MID', date: '2026-11-16', inService: '2026-11-16'};
  ASSETS.push(full, mid);
  ASSET_MOVEMENTS.push({id: 'T-FULL-ACQ', asset: full.code, date: '2026-11-01', type: 'acquisition', amount: 120000, source: 'Test'}, {id: 'T-MID-ACQ', asset: mid.code, date: '2026-11-16', type: 'acquisition', amount: 120000, source: 'Test'});
  const fullCharge = monthlyDepreciationForPeriod(full, '2026-11-30');
  const midCharge = monthlyDepreciationForPeriod(mid, '2026-11-30');
  assert.ok(fullCharge > 0);
  assert.ok(midCharge > 0);
  assert.ok(midCharge < fullCharge);
  assert.equal(monthlyDepreciationForPeriod(full, '2026-10-31'), 0);
  assert.equal(monthlyDepreciationForPeriod({...full, inService: '2026-12-01'}, '2026-11-30'), 0);
  const disposedMid = {...full, code: 'AST-TEST-DISP', disposedOn: '2026-11-16'};
  ASSETS.push(disposedMid);
  ASSET_MOVEMENTS.push({id: 'T-DISP-ACQ', asset: disposedMid.code, date: '2026-11-01', type: 'acquisition', amount: 120000, source: 'Test'});
  const disposedCharge = monthlyDepreciationForPeriod(disposedMid, '2026-11-30');
  assert.ok(disposedCharge > 0 && disposedCharge < fullCharge, 'Disposed asset should be charged only to its disposal date');
  const disposedBefore = {...full, code: 'AST-TEST-DISP2', date: '2026-07-01', inService: '2026-07-01', disposedOn: '2026-10-31'};
  ASSETS.push(disposedBefore);
  ASSET_MOVEMENTS.push({id: 'T-DISP2-ACQ', asset: disposedBefore.code, date: '2026-07-01', type: 'acquisition', amount: 120000, source: 'Test'});
  assert.equal(monthlyDepreciationForPeriod(disposedBefore, '2026-11-30'), 0);
});

test('fixture assets keep the seven-year life readable and NBV non-negative', () => {
  const furniture = ASSETS.find((a) => a.code === 'AST-001');
  assert.equal(furniture.life, 7);
  assert.equal(assetLifeMonths(furniture), 84);
  assert.ok(assetAccumulated(furniture) >= 0);
});
