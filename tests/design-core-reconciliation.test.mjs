import test from 'node:test';
import assert from 'node:assert/strict';
import {createScreens, INVOICES} from '../docs/design/save/ui/screens.js';
import {chart} from '../docs/design/save/ui/accounting-model.js';
import {setCurrentUser} from '../docs/design/save/ui/access-store.js';

const screens = createScreens({getCompany: () => 'Northstar Trading', range: () => ({from: '2026-11-01', to: '2026-11-30'}), navigate: () => {}, notify: () => {}, accounts: () => chart, trialView: () => ''});

function postInvoice(id) {
  const invoice = INVOICES.find((row) => row.id === id);
  setCurrentUser('u-bookkeeper'); const request = screens.approvalRequest(invoice, 'sales'); setCurrentUser('u-owner');
  assert.equal(screens.decideApprovalRequest({requestId: request.id, action: 'approve', remarks: 'Reconciliation workflow'}).ok, true);
}

test('stock, WIP and asset controls reconcile on the operational fixture', () => {
  setCurrentUser('u-owner');
  for (const asOf of ['2026-11-10', '2026-11-30']) {
    const state = screens.coreReconciliation(asOf);
    assert.equal(state.inventory.difference, 0, `Inventory does not reconcile at ${asOf}`);
    assert.equal(state.wip.difference, 0, `WIP does not reconcile at ${asOf}`);
    assert.equal(state.assets.difference, 0, `Assets do not reconcile at ${asOf}`);
  }
});

test('a canonical receipt posts exactly one balanced journal of the receipt amount', () => {
  setCurrentUser('u-owner');
  const created = screens.commands['sales.invoice.create']({party: 'Atlas Studio', date: '2026-11-12', due: '2026-12-12', reference: 'ONE-POSTING', lines: [{item: 'ITM-PACK', qty: 7, price: 100, tax: 0}]});
  assert.equal(created.ok, true, created.reason);
  postInvoice(created.documents[0].id);
  const receipt = screens.commands['payments.receipt.allocate']({party: 'Atlas Studio', date: '2026-11-18', cashAccount: 'CB-0001', reference: 'ONE-POSTING-PAY', allocations: [{document: created.documents[0].id, amount: 700}]});
  assert.equal(receipt.ok, true, receipt.reason);
  const paymentId = receipt.documents[0].id;
  const entries = screens.journalDocsForLedger('2026-11-20').filter((doc) => doc.id === 'GL-' + paymentId);
  assert.equal(entries.length, 1, `Receipt ${paymentId} generated ${entries.length} ledger entries`);
  const debit = entries[0].lines.reduce((sum, line) => sum + Number(line.debit || 0), 0);
  const credit = entries[0].lines.reduce((sum, line) => sum + Number(line.credit || 0), 0);
  assert.equal(Math.round(debit * 100) / 100, 700);
  assert.equal(Math.round(credit * 100) / 100, 700);
});

test('AR bridge explains the historical 5,000 advance application instead of hiding it', () => {
  setCurrentUser('u-owner');
  for (const asOf of ['2026-11-10', '2026-11-12', '2026-11-15']) {
    const ar = screens.coreReconciliation(asOf).receivables;
    assert.equal(ar.difference, 0, `AR bridge does not reconcile at ${asOf}`);
    if (asOf !== '2026-11-10') assert.equal(ar.advanceApplications, 5000, `Advance application is missing from the ${asOf} bridge`);
  }
});
