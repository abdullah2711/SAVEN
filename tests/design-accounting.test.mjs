import test from 'node:test';
import assert from 'node:assert/strict';
import {runTransaction} from '../docs/design/save/ui/transaction.js';
import {postJournal, SESSION_JOURNALS} from '../docs/design/save/ui/ledger-store.js';
import {ITEM_ACCOUNT_RULES, itemAccountFor} from '../docs/design/save/ui/item-accounts.js';
import {ASSETS, ASSET_MOVEMENTS, assetCarrying, assetCost, assetRevaluation, assetImpairment, assetAccumulated, STOCK_MOVES, BATCHES, stockBalances} from '../docs/design/save/ui/ops-model.js';

test('item account defaults honour specific group rules without mutating the base rule', () => {
  const original = ITEM_ACCOUNT_RULES.slice();
  try {
    ITEM_ACCOUNT_RULES.push({event: 'cogs', group: 'Packaging', account: '509999'});
    assert.equal(itemAccountFor('cogs', {group: 'Packaging'}), '509999');
    assert.equal(itemAccountFor('cogs', {group: 'Services'}), '501001');
    assert.equal(itemAccountFor('inventory', {group: 'Packaging'}), '103001');
  } finally {
    ITEM_ACCOUNT_RULES.splice(0, ITEM_ACCOUNT_RULES.length, ...original);
  }
});

test('asset history separates revaluation, impairment and accumulated depreciation', () => {
  const asset = ASSETS[0];
  const baseCost = assetCost(asset);
  const baseCarrying = assetCarrying(asset);
  const baseAccumulated = assetAccumulated(asset);
  const movements = [
    {id: 'TEST-AM-R', asset: asset.code, date: '2026-11-30', type: 'revaluation', amount: 500, source: 'Regression test'},
    {id: 'TEST-AM-I', asset: asset.code, date: '2026-11-30', type: 'impairment', amount: 100, source: 'Regression test'},
    {id: 'TEST-AM-RV', asset: asset.code, date: '2026-11-30', type: 'impairment reversal', amount: -20, source: 'Regression test'},
  ];
  movements.forEach((m) => ASSET_MOVEMENTS.push(m));
  try {
    assert.equal(assetCost(asset), baseCost);
    assert.equal(assetRevaluation(asset), 500);
    assert.equal(assetImpairment(asset), 80);
    assert.equal(assetAccumulated(asset), baseAccumulated);
    assert.equal(assetCarrying(asset), baseCarrying + 500 - 80);
  } finally {
    for (const m of movements) {
      const i = ASSET_MOVEMENTS.indexOf(m);
      if (i >= 0) ASSET_MOVEMENTS.splice(i, 1);
    }
  }
});

test('failed transaction restores stock, batches and ledger journals together', () => {
  const stockBefore = JSON.stringify(stockBalances());
  const batchBefore = JSON.stringify(BATCHES);
  const journalBefore = SESSION_JOURNALS.length;
  assert.throws(() => runTransaction(() => {
    STOCK_MOVES.push({id: 'TEST-STOCK-FAIL', date: '2026-11-30', type: 'receipt', item: 'ITM-PACK', warehouse: 'WH-KHI', qty: 5, unitCost: 10, value: 50, source: 'Regression test'});
    postJournal({id: 'TEST-JV-FAIL', date: '2026-11-30', narrative: 'Failure test', lines: [{account: '103001', debit: 50, credit: 0}, {account: '204001', debit: 0, credit: 50}]});
    throw new Error('simulated failure after effects');
  }), /simulated failure/);
  assert.equal(JSON.stringify(stockBalances()), stockBefore);
  assert.equal(SESSION_JOURNALS.length, journalBefore);
  assert.equal(JSON.stringify(BATCHES), batchBefore);
  assert.equal(STOCK_MOVES.some((m) => m.id === 'TEST-STOCK-FAIL'), false);
});

test('posted journal is immutable history and a reversal is a linked record', () => {
  const original = postJournal({id: 'TEST-JV-HISTORY', date: '2026-11-30', narrative: 'Original', source: 'Regression', lines: [{account: '101001', debit: 7, credit: 0}, {account: '301001', debit: 0, credit: 7}]});
  const snapshot = JSON.stringify(original);
  postJournal({id: 'TEST-JV-REVERSAL', date: '2026-11-30', narrative: 'Reversal of TEST-JV-HISTORY', source: 'Regression', reference: 'TEST-JV-HISTORY', lines: [{account: '301001', debit: 7, credit: 0}, {account: '101001', debit: 0, credit: 7}]});
  assert.equal(JSON.stringify(SESSION_JOURNALS.find((d) => d.id === 'TEST-JV-HISTORY')), snapshot);
  assert.equal(SESSION_JOURNALS.filter((d) => d.reference === 'TEST-JV-HISTORY').length, 1);
});
