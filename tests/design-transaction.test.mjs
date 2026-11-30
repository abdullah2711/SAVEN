import test from 'node:test';
import assert from 'node:assert/strict';
import {registerArray, registerObject, registerValue, runTransaction, transactionStoreCount} from '../docs/design/save/ui/transaction.js';
import {postJournal, removeJournals, SESSION_JOURNALS} from '../docs/design/save/ui/ledger-store.js';
import {ASSETS, ASSET_MOVEMENTS, assetCost, assetAccumulated, assetCarrying, STOCK_MOVES, BATCHES, stockBalances} from '../docs/design/save/ui/ops-model.js';

test('transaction rollback restores arrays, objects and scalar values', () => {
  const rows = [{id: 'A', nested: {amount: 1}}];
  const state = {phase: 'before'};
  let seq = 1;
  registerArray(rows, 'test-rows');
  registerObject(state, 'test-state');
  registerValue(() => seq, (v) => { seq = v; }, 'test-sequence');
  assert.throws(() => runTransaction(() => {
    rows.push({id: 'B', nested: {amount: 2}});
    rows[0].nested.amount = 99;
    state.phase = 'after';
    seq = 2;
    throw new Error('intentional failure');
  }), /intentional failure/);
  assert.deepEqual(rows, [{id: 'A', nested: {amount: 1}}]);
  assert.deepEqual(state, {phase: 'before'});
  assert.equal(seq, 1);
  assert.ok(transactionStoreCount() >= 3);
});

test('transaction commits a successful multi-store operation', () => {
  const rows = [];
  registerArray(rows, 'test-success-rows');
  const result = runTransaction(() => {
    rows.push({id: 'OK'});
    return {id: 'OK'};
  });
  assert.deepEqual(result, {id: 'OK'});
  assert.equal(rows.length, 1);
});

test('nested transaction is part of the outer boundary', () => {
  const rows = [];
  registerArray(rows, 'test-nested-rows');
  assert.throws(() => runTransaction(() => {
    runTransaction(() => { rows.push({id: 'inner'}); });
    rows.push({id: 'outer'});
    throw new Error('outer fails');
  }), /outer fails/);
  assert.deepEqual(rows, []);
});

test('posted journals balance and duplicate ids cannot overwrite historical content', () => {
  const id = 'TEST-JV-001';
  const doc = postJournal({id, date: '2026-11-30', narrative: 'Test', lines: [{account: '101001', debit: 10, credit: 0}, {account: '301001', debit: 0, credit: 10}]});
  assert.equal(doc.id, id);
  assert.equal(SESSION_JOURNALS.filter((d) => d.id === id).length, 1);
  assert.equal(postJournal({id, date: '2026-11-30', narrative: 'Test', lines: [{account: '101001', debit: 10, credit: 0}, {account: '301001', debit: 0, credit: 10}]}).id, id);
  assert.throws(() => postJournal({id, date: '2026-11-30', narrative: 'Conflicting retry', lines: [{account: '101001', debit: 10, credit: 0}, {account: '301001', debit: 0, credit: 10}]}), /cannot be overwritten/);
  assert.throws(() => postJournal({id: 'TEST-JV-002', date: '2026-11-30', narrative: 'Bad', lines: [{account: '101001', debit: 10, credit: 0}, {account: '301001', debit: 0, credit: 9}]}), /does not balance/);
  removeJournals((d) => d.id === id);
  assert.equal(SESSION_JOURNALS.some((d) => d.id === id), false);
});

test('asset carrying amount is derived from movement history', () => {
  const asset = ASSETS[0];
  const before = assetCarrying(asset);
  const movement = {id: 'TEST-AM-001', asset: asset.code, date: '2026-11-30', type: 'addition', amount: 100, source: 'Regression test'};
  ASSET_MOVEMENTS.push(movement);
  const afterCost = assetCost(asset);
  const afterCarrying = assetCarrying(asset);
  assert.equal(afterCost, 486100);
  assert.equal(afterCarrying, before + 100);
  assert.equal(assetAccumulated(asset), 24300);
  assert.equal(movement.asset, asset.code);
  const index = ASSET_MOVEMENTS.indexOf(movement);
  if (index >= 0) ASSET_MOVEMENTS.splice(index, 1);
});

test('stock balances ignore malformed legacy line documents', () => {
  const before = JSON.stringify(stockBalances());
  STOCK_MOVES.push({id: 'TEST-BAD', date: '2026-11-30', type: 'issue', item: 'ITM-PACK', warehouse: 'WH-KHI', lines: []});
  try {
    const after = JSON.stringify(stockBalances());
    assert.equal(after, before);
  } finally {
    const i = STOCK_MOVES.findIndex((m) => m.id === 'TEST-BAD');
    if (i >= 0) STOCK_MOVES.splice(i, 1);
  }
  assert.ok(Array.isArray(BATCHES));
});
