import test from 'node:test';
import assert from 'node:assert/strict';
import {createScreens} from '../docs/design/save/ui/screens.js';
import {chart} from '../docs/design/save/ui/accounting-model.js';
import {setCurrentUser} from '../docs/design/save/ui/access-store.js';

const screens = createScreens({getCompany: () => 'Northstar Trading', range: () => ({from: '2026-11-01', to: '2026-11-30'}), navigate: () => {}, notify: () => {}, accounts: () => chart, trialView: () => ''});

test('core reconciliation reports inventory, WIP, assets and AR/AP at independent reporting dates', () => {
  setCurrentUser('u-owner');
  for (const asOf of ['2026-11-10', '2026-11-30']) {
    const state = screens.coreReconciliation(asOf);
    assert.equal(state.inventory.difference, 0, `Inventory does not reconcile at ${asOf}`);
    assert.equal(state.wip.difference, 0, `WIP does not reconcile at ${asOf}`);
    assert.equal(state.assets.difference, 0, `Assets do not reconcile at ${asOf}`);
    assert.equal(state.receivables.control, state.receivables.expected, `AR control bridge is not explicit at ${asOf}`);
    assert.equal(state.payables.control, state.payables.expected, `AP control bridge is not explicit at ${asOf}`);
  }
  assert.equal(screens.coreReconciliation('2026-11-10').receivables.difference, 0);
  assert.equal(screens.coreReconciliation('2026-11-10').payables.difference, 0);
});
