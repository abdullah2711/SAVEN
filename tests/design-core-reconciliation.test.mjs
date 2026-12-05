import test from 'node:test';
import assert from 'node:assert/strict';
import {createScreens, INVOICES} from '../docs/design/save/ui/screens.js';
import {chart} from '../docs/design/save/ui/accounting-model.js';
import {setCurrentUser} from '../docs/design/save/ui/access-store.js';
import {cancelPaymentRecord} from '../docs/design/save/ui/payment-lifecycle.js';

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

test('AR reconciles on every date after the invalid cross-party advance application is removed', () => {
  setCurrentUser('u-owner');
  for (const asOf of ['2026-11-10', '2026-11-12', '2026-11-15', '2026-11-22', '2026-11-29', '2026-11-30']) {
    const ar = screens.coreReconciliation(asOf).receivables;
    assert.equal(ar.difference, 0, `AR bridge does not reconcile at ${asOf}`);
  }
});


test('cancelled receipts and invoices remove effects only from their effective date', async () => {
  setCurrentUser('u-owner');
  const created = screens.commands['sales.invoice.create']({party: 'Atlas Studio', date: '2026-11-12', due: '2026-12-12', reference: 'CANCEL-POST', lines: [{item: 'ITM-PACK', qty: 3, price: 100, tax: 0}]});
  postInvoice(created.documents[0].id);
  const receipt = screens.commands['payments.receipt.allocate']({party: 'Atlas Studio', date: '2026-11-15', cashAccount: 'CB-0001', reference: 'CANCEL-PAY', allocations: [{document: created.documents[0].id, amount: 100}]});
  const paymentId = receipt.documents[0].id;
  const record = screens.paymentsForAudit().find((row) => row.id === paymentId);
  const {cancelPaymentRecord} = await import('../docs/design/save/ui/payment-lifecycle.js');
  cancelPaymentRecord(record, {date: '2026-11-20', sourceId: 'CANCEL-EFFECTIVE'});
  assert.equal(screens.journalDocsForLedger('2026-11-18').some((doc) => doc.id === 'GL-' + paymentId), true);
  assert.equal(screens.journalDocsForLedger('2026-11-30').some((doc) => doc.id === 'GL-' + paymentId), false, 'Cancelled receipt retained its ledger effect');
  const cancelled = screens.commands['document.cancel']({document: created.documents[0].id, kind: 'sales', reason: 'Historical posting probe', date: '2026-11-22'});
  assert.equal(cancelled.ok, true, cancelled.reason);
  assert.equal(screens.journalDocsForLedger('2026-11-18').some((doc) => doc.id === 'GL-' + created.documents[0].id), true, 'Later cancellation removed an earlier invoice posting');
  assert.equal(screens.journalDocsForLedger('2026-11-30').some((doc) => doc.id === 'GL-' + created.documents[0].id), false);
});


test('cancelling one invoice keeps the full cash receipt and reclassifies only the released allocation', () => {
  setCurrentUser('u-owner');
  const make = (reference, amount) => {
    const created = screens.commands['sales.invoice.create']({party: 'Atlas Studio', date: '2026-11-12', due: '2026-12-12', reference, lines: [{item: 'ITM-PACK', qty: 1, price: amount, tax: 0}]});
    postInvoice(created.documents[0].id); return created.documents[0].id;
  };
  const a = make('SPLIT-A', 400); const b = make('SPLIT-B', 300);
  const receipt = screens.commands['payments.receipt.allocate']({party: 'Atlas Studio', date: '2026-11-15', cashAccount: 'CB-0001', reference: 'SPLIT-700', allocations: [{document: a, amount: 400}, {document: b, amount: 300}]});
  const paymentId = receipt.documents[0].id;
  assert.equal(screens.commands['document.cancel']({document: a, kind: 'sales', reason: 'Split cancellation', date: '2026-11-20'}).ok, true);
  assert.equal(screens.journalDocsForLedger().some((doc) => doc.id === 'GL-' + a), false, 'Undated ledger retained a cancelled invoice');
  assert.equal(screens.journalDocsForLedger('2026-11-18').some((doc) => doc.id === 'GL-' + a), true);
  const before = screens.journalDocsForLedger('2026-11-18').find((doc) => doc.id === 'GL-' + paymentId);
  const after = screens.journalDocsForLedger('2026-11-30').find((doc) => doc.id === 'GL-' + paymentId);
  const cash = (doc) => doc.lines.filter((line) => ['101001', '101002'].includes(line.account)).reduce((sum, line) => sum + Number(line.debit || 0) - Number(line.credit || 0), 0);
  assert.equal(cash(before), 700, 'Historical cash receipt changed before cancellation');
  assert.equal(cash(after), 700, 'Cancellation reduced the genuine cash receipt');
  assert.equal(after.lines.filter((line) => line.account === '102001').reduce((sum, line) => sum + Number(line.credit || 0), 0), 700, 'Original receipt receivable posting changed');
  const reclasses = screens.journalDocsForLedger('2026-11-30').filter((doc) => doc.id.startsWith('GL-REL-' + paymentId));
  assert.ok(reclasses.length, 'No separately dated reclassification journal exists');
  assert.ok(reclasses.every((doc) => doc.date === '2026-11-20'));
  assert.equal(reclasses.flatMap((doc) => doc.lines).filter((line) => line.account === '102001').reduce((sum, line) => sum + Number(line.debit || 0), 0), 400);
  assert.equal(reclasses.flatMap((doc) => doc.lines).filter((line) => line.account === '203001').reduce((sum, line) => sum + Number(line.credit || 0), 0), 400);
});

test('opening receivable imports post to opening equity, not revenue', () => {
  setCurrentUser('u-owner');
  const id = screens.addImportedInvoice({kind: 'sales', party: 'Atlas Studio', date: '2026-07-01', due: '2026-07-01', amount: 1000, tax: 0, reference: 'OPEN-AR-ORACLE', description: 'Opening receivable', opening: true});
  const journal = screens.journalDocsForLedger('2026-07-01').find((doc) => doc.id === 'GL-' + id);
  assert.ok(journal);
  assert.equal(journal.lines.some((line) => line.account === '301001'), true, 'Opening receivable did not credit opening equity');
  assert.equal(journal.lines.some((line) => String(line.account).startsWith('4')), false, 'Opening receivable incorrectly credited revenue');
});


test('POS split tender preserves each bank/cash account amount independently', () => {
  setCurrentUser('u-owner');
  const sale = screens.addPosSale({date: '2026-11-16', lines: [{item: 'ITM-PACK', qty: 1, price: 700, tax: 0}], tenders: [{method: 'bank', account: 'Standard Bank — current 0123456789', amount: 400}, {method: 'cash', account: 'Front desk — A. Khan', amount: 300}], profile: 'POS-01', reference: 'POS-SPLIT-ORACLE'});
  const paymentId = sale.paymentId;
  assert.ok(paymentId);
  const journal = screens.journalDocsForLedger('2026-11-16').find((doc) => doc.id === 'GL-' + paymentId);
  assert.ok(journal);
  const cashLines = journal.lines.filter((line) => ['101001', '101002'].includes(line.account));
  assert.equal(cashLines.find((line) => line.account === '101002')?.debit, '400.00');
  assert.equal(cashLines.find((line) => line.account === '101001')?.debit, '300.00');
  assert.equal(cashLines.reduce((sum, line) => sum + Number(line.debit || 0), 0), 700);
});


test('POS over-tender with cash change posts net settlement per tender', () => {
  setCurrentUser('u-owner');
  const sale = screens.addPosSale({date: '2026-11-17', lines: [{item: 'ITM-PACK', qty: 1, price: 700, tax: 0}], tenders: [{method: 'bank', account: 'Standard Bank — current 0123456789', amount: 400}, {method: 'cash', account: 'Front desk — A. Khan', amount: 500}], profile: 'POS-01', reference: 'POS-CHANGE-ORACLE'});
  assert.equal(sale.change, 200);
  const journal = screens.journalDocsForLedger('2026-11-17').find((doc) => doc.id === 'GL-' + sale.paymentId);
  assert.ok(journal, 'Over-tendered POS receipt silently disappeared from the ledger');
  const debits = journal.lines.reduce((sum, line) => sum + Number(line.debit || 0), 0);
  const credits = journal.lines.reduce((sum, line) => sum + Number(line.credit || 0), 0);
  assert.equal(debits, 700);
  assert.equal(credits, 700);
  assert.equal(journal.lines.find((line) => line.account === '101002')?.debit, '400.00');
  assert.equal(journal.lines.find((line) => line.account === '101001')?.debit, '300.00');
});


test('POS settled tender amounts are independent of tender input order', () => {
  setCurrentUser('u-owner');
  const sale = screens.addPosSale({date: '2026-11-18', lines: [{item: 'ITM-PACK', qty: 1, price: 700, tax: 0}], tenders: [{method: 'cash', account: 'Front desk — A. Khan', amount: 500}, {method: 'bank', account: 'Standard Bank — current 0123456789', amount: 400}], profile: 'POS-01', reference: 'POS-ORDER-ORACLE'});
  assert.equal(sale.change, 200);
  const journal = screens.journalDocsForLedger('2026-11-18').find((doc) => doc.id === 'GL-' + sale.paymentId);
  assert.ok(journal);
  assert.equal(journal.lines.find((line) => line.account === '101001')?.debit, '300.00');
  assert.equal(journal.lines.find((line) => line.account === '101002')?.debit, '400.00');
  assert.equal(journal.lines.reduce((sum, line) => sum + Number(line.debit || 0), 0), 700);
});


test('receipt cancellation after an earlier allocation release preserves the release history', () => {
  setCurrentUser('u-owner');
  const make = (reference, amount) => {
    const created = screens.commands['sales.invoice.create']({party: 'Atlas Studio', date: '2026-11-12', due: '2026-12-12', reference, lines: [{item: 'ITM-PACK', qty: 1, price: amount, tax: 0}]});
    postInvoice(created.documents[0].id); return created.documents[0].id;
  };
  const a = make('LIFE-A', 400); const b = make('LIFE-B', 300);
  const receipt = screens.commands['payments.receipt.allocate']({party: 'Atlas Studio', date: '2026-11-15', cashAccount: 'CB-0001', reference: 'LIFE-PAY', allocations: [{document: a, amount: 400}, {document: b, amount: 300}]});
  const paymentId = receipt.documents[0].id;
  assert.equal(screens.commands['document.cancel']({document: a, kind: 'sales', reason: 'Release first', date: '2026-11-25'}).ok, true);
  assert.equal(screens.journalDocsForLedger('2026-11-28').some((doc) => doc.id.startsWith('GL-REL-' + paymentId)), true);
  const record = screens.paymentsForAudit().find((row) => row.id === paymentId);
  assert.equal(cancelPaymentRecord(record, {date: '2026-11-29', sourceId: 'LIFE-CANCEL'}).ok, true);
  assert.equal(screens.journalDocsForLedger('2026-11-28').some((doc) => doc.id.startsWith('GL-REL-' + paymentId)), true, 'Later receipt cancellation removed the 25 Nov reclassification from the 28 Nov ledger');
  assert.equal(screens.journalDocsForLedger('2026-11-30').some((doc) => doc.id.startsWith('GL-REL-' + paymentId)), false);
  for (const asOf of ['2026-11-28', '2026-11-30']) assert.equal(screens.coreReconciliation(asOf).receivables.difference, 0, `AR does not reconcile at ${asOf}`);
});


test('advance applications cannot predate the advance or target document', () => {
  setCurrentUser('u-owner');
  const advance = screens.commands['payments.advance.create']({party: 'Atlas Studio', direction: 'receive', date: '2026-11-20', amount: 200, cashAccount: 'CB-0001', method: 'Bank transfer'});
  assert.equal(advance.ok, true, advance.reason);
  const invoice = screens.commands['sales.invoice.create']({party: 'Atlas Studio', date: '2026-11-25', due: '2026-12-25', reference: 'CHRONO-AR', lines: [{item: 'ITM-PACK', qty: 1, price: 500, tax: 0}]});
  postInvoice(invoice.documents[0].id);
  assert.throws(() => screens.commands['payments.advance.apply']({advance: advance.documents?.[0]?.advance || advance.documents?.[0]?.id, document: invoice.documents[0].id, amount: 200, date: '2026-11-10'}), /cannot precede|available as at|not effective/);
  const valid = screens.commands['payments.advance.apply']({advance: advance.documents?.[0]?.advance || advance.documents?.[0]?.id, document: invoice.documents[0].id, amount: 200, date: '2026-11-26'});
  assert.equal(valid.ok, true, valid.reason);
});
