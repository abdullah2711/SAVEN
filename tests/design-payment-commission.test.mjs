// Payment cancellation/logical deletion and commission settlement/recovery.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {cancelPaymentRecord, deletePaymentRecord, effectiveAllocations, visiblePayments, PAYMENT_LIFECYCLE_RUNS} from '../docs/design/save/ui/payment-lifecycle.js';
import {accrueCommissionForInvoice, applyCommissionForPayment, settleCommissionsForPayment, reverseCommissionsForPayment, recoverCommissionForReturn, reverseCommissionForSource, payCommissionToRecipient, COMMISSION_RECALCULATION_RUNS, commissionEntitlementReport, recalculateCommission} from '../docs/design/save/ui/commission-recalc.js';
import {COMMISSIONS, COMMISSION_PLANS} from '../docs/design/save/ui/hrm.js';
import {SESSION_JOURNALS} from '../docs/design/save/ui/ledger-store.js';

const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
function reset() {
  SESSION_JOURNALS.splice(0, SESSION_JOURNALS.length);
  PAYMENT_LIFECYCLE_RUNS.splice(0, PAYMENT_LIFECYCLE_RUNS.length);
  COMMISSION_RECALCULATION_RUNS.splice(0, COMMISSION_RECALCULATION_RUNS.length);
}
function balance(code) {
  return money(SESSION_JOURNALS.reduce((n, journal) => n + journal.lines.filter((line) => line.account === code).reduce((m, line) => m + Number(line.debit || 0) - Number(line.credit || 0), 0), 0));
}

test('payments cancel and delete logically while retaining allocations and audit', () => {
  reset();
  const payment = {id: 'PAY-TEST', state: 'posted', party: 'Atlas Studio', direction: 'receive', amount: 100, allocations: [{id: 'SI-TEST', amount: 100}], history: []};
  const beforeDelete = deletePaymentRecord(payment, {date: '2026-11-30', sourceId: 'DEL-1'});
  assert.equal(beforeDelete.ok, false);
  assert.match(beforeDelete.reason, /Cancel the payment before deleting/);
  const cancelled = cancelPaymentRecord(payment, {date: '2026-11-30', sourceId: 'CANCEL-1', reason: 'Customer payment reversed'});
  assert.equal(cancelled.ok, true);
  assert.equal(payment.state, 'cancelled');
  assert.equal(payment.cancelledBy, 'CANCEL-1');
  assert.equal(payment.allocations.length, 1);
  assert.equal(payment.allocations[0].releasedAt, '2026-11-30');
  assert.equal(effectiveAllocations([payment], 'SI-TEST').length, 0);
  assert.equal(visiblePayments([payment]).length, 1);
  const replay = cancelPaymentRecord(payment, {date: '2026-11-30', sourceId: 'CANCEL-1'});
  assert.equal(replay.replayed, true);
  const deleted = deletePaymentRecord(payment, {date: '2026-11-30', sourceId: 'DEL-1'});
  assert.equal(deleted.ok, true);
  assert.equal(payment.deleted, true);
  assert.equal(visiblePayments([payment]).length, 0);
  assert.equal(payment.allocations.length, 1);
  assert.equal(payment.history.some((h) => h.action === 'deleted'), true);
});

test('invoice accrual, customer collection and recipient payment are separate mechanisms', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-PAY-TEST', name: 'Payment test', metric: 'sales', basis: 'percent', rate: 2, source: 'Invoices', active: true});
  const accrued = accrueCommissionForInvoice({invoiceId: 'SI-COMM-1', base: 100000, date: '2026-11-30', employee: 'EMP-003', planCode: 'CP-PAY-TEST', sourceId: 'ACC-1'});
  assert.equal(accrued.ok, true);
  assert.equal(accrued.amount, 2000);
  const commission = COMMISSIONS.find((c) => c.id === accrued.commissionId);
  assert.equal(commission.recognition, 'accrued');
  assert.equal(commission.settlementStatus, 'unsettled');
  assert.equal(commission.payrollTreatment, 'earning');
  assert.equal(commission.planVersion, 1);
  assert.equal(commission.recipientAccount, '205003');
  assert.equal(balance('502001'), 2000);
  assert.equal(balance('205003'), -2000);

  const collected = applyCommissionForPayment({paymentId: 'PAY-COMM-1', allocations: [{invoiceId: 'SI-COMM-1', amount: 40000}], date: '2026-11-30', sourceId: 'PAY-COMM-1', planCodes: ['NO-COLLECTION-PLAN']});
  assert.equal(collected.ok, true);
  assert.equal(commission.settlementStatus, 'partly-earned');
  assert.equal(commission.collectedAmount, 40000);
  assert.equal(commission.settlementLinks.length, 1);
  const second = applyCommissionForPayment({paymentId: 'PAY-COMM-2', allocations: [{invoiceId: 'SI-COMM-1', amount: 60000}], date: '2026-11-30', sourceId: 'PAY-COMM-2', planCodes: ['NO-COLLECTION-PLAN']});
  assert.equal(second.ok, true);
  assert.equal(commission.settlementStatus, 'earned');
  assert.equal(commission.collectedAmount, 100000);

  const released = reverseCommissionsForPayment({paymentId: 'PAY-COMM-1', date: '2026-11-30', sourceId: 'PAY-CANCEL-1', reason: 'Customer receipt cancelled'});
  assert.equal(released.ok, true);
  assert.equal(commission.settlementStatus, 'partly-earned');
  assert.equal(commission.collectedAmount, 60000);
  assert.equal(commission.settlementLinks.find((l) => l.paymentId === 'PAY-COMM-1').releasedAt, '2026-11-30');
  assert.equal(balance('205003'), -2000);

  const paid = payCommissionToRecipient({commissionId: commission.id, amount: 1000, date: '2026-11-30', cashAccount: '101001', sourceId: 'COMM-PAY-1'});
  assert.equal(paid.ok, true);
  assert.equal(commission.paymentStatus, 'partly-paid');
  assert.equal(commission.paidAmount, 1000);
  assert.equal(balance('205003'), -1000);
  assert.equal(balance('101001'), -1000);
  const paidRest = payCommissionToRecipient({commissionId: commission.id, amount: 1000, date: '2026-11-30', cashAccount: '101001', sourceId: 'COMM-PAY-2'});
  assert.equal(paidRest.ok, true);
  assert.equal(commission.paymentStatus, 'paid');
  assert.equal(balance('205003'), 0);
  assert.equal(payCommissionToRecipient({commissionId: commission.id, amount: 1, date: '2026-11-30', cashAccount: '101001', sourceId: 'COMM-PAY-3'}).ok, false);
});

test('collection commission is earned from each actual receipt allocation, including partial and multiple receipts', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-COLLECT-TEST', name: 'Collection test', metric: 'collections', basis: 'percent', rate: 2, source: 'Receipts', active: true, employees: ['EMP-003']});
  const first = applyCommissionForPayment({paymentId: 'PAY-COL-1', allocations: [{invoiceId: 'SI-COL-1', amount: 30000}, {invoiceId: 'SI-COL-2', amount: 10000}], assignments: [{invoiceId: 'SI-COL-1', planCode: 'CP-COLLECT-TEST', employee: 'EMP-003'}, {invoiceId: 'SI-COL-2', planCode: 'CP-COLLECT-TEST', employee: 'EMP-003'}], date: '2026-11-30', sourceId: 'PAY-COL-1', planCodes: ['CP-COLLECT-TEST']});
  assert.equal(first.ok, true);
  assert.equal(first.collectionIds.length, 1);
  const firstCommission = COMMISSIONS.find((c) => c.id === first.collectionIds[0]);
  assert.equal(firstCommission.base, 40000);
  assert.equal(firstCommission.amount, 800);
  assert.equal(firstCommission.recognition, 'earned');
  assert.equal(firstCommission.settlementStatus, 'earned');
  const second = applyCommissionForPayment({paymentId: 'PAY-COL-2', allocations: [{invoiceId: 'SI-COL-2', amount: 60000}], assignments: [{invoiceId: 'SI-COL-2', planCode: 'CP-COLLECT-TEST', employee: 'EMP-003'}], date: '2026-11-30', sourceId: 'PAY-COL-2', planCodes: ['CP-COLLECT-TEST']});
  assert.equal(second.ok, true);
  const secondCommission = COMMISSIONS.find((c) => c.id === second.collectionIds[0]);
  assert.equal(secondCommission.base, 60000);
  assert.equal(secondCommission.amount, 1200);
  assert.equal(money(COMMISSIONS.filter((c) => c.eventType === 'collection').reduce((n, c) => n + c.amount, 0)), 2000);
  const reversed = reverseCommissionsForPayment({paymentId: 'PAY-COL-1', date: '2026-11-30', sourceId: 'PAY-COL-CANCEL', reason: 'Receipt cancelled'});
  assert.equal(reversed.ok, true);
  assert.equal(reversed.recovered, 1);
  assert.equal(COMMISSIONS.find((c) => c.id === first.collectionIds[0] + '-REC').amount, -800);
  assert.equal(money(COMMISSIONS.filter((c) => c.plan === 'CP-COLLECT-TEST').reduce((n, c) => n + c.amount, 0)), 1200);
});

test('posted source stores are not physically removed by any module', () => {
  const files = [
    fileURLToPath(new URL('../docs/design/save/ui/screens.js', import.meta.url)),
    fileURLToPath(new URL('../docs/design/save/ui/hrm.js', import.meta.url)),
    fileURLToPath(new URL('../docs/design/save/ui/orders.js', import.meta.url)),
    fileURLToPath(new URL('../docs/design/save/ui/drive-store.js', import.meta.url)),
  ];
  const forbidden = [/PAYMENTS\.splice\s*\(/, /PAYROLL_RUNS\.splice\s*\(/, /LEAVE_REQUESTS\.splice\s*\(/, /ORDERS\.splice\s*\(/, /QUOTES\.splice\s*\(/, /RFQS\.splice\s*\(/, /DRIVE_FILES\.splice\s*\(/, /RECONCILIATIONS\[kind\]\.splice\s*\(/, /INVOICES\.splice\s*\(/, /ADVANCE_APPLIED\.splice\s*\(/];
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    for (const pattern of forbidden) assert.equal(pattern.test(source), false, `${file} still physically removes a source record with ${pattern}`);
  }
});


test('return recoveries and invoice cancellation cannot recover more than the accrued commission', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-RETURN-TEST', name: 'Return test', metric: 'sales', basis: 'percent', rate: 2, source: 'Invoices', active: true});
  const accrued = accrueCommissionForInvoice({invoiceId: 'SI-RETURN-1', base: 100000, date: '2026-11-30', employee: 'EMP-003', planCode: 'CP-RETURN-TEST', sourceId: 'ACC-RETURN'});
  assert.equal(accrued.ok, true);
  assert.equal(accrued.amount, 2000);
  const first = recoverCommissionForReturn({invoiceId: 'SI-RETURN-1', returnId: 'SR-1', base: 40000, date: '2026-11-30', sourceId: 'SR-1'});
  assert.equal(first.ok, true);
  assert.equal(first.recovered, 800);
  const second = recoverCommissionForReturn({invoiceId: 'SI-RETURN-1', returnId: 'SR-2', base: 50000, date: '2026-11-30', sourceId: 'SR-2'});
  assert.equal(second.ok, true);
  assert.equal(second.recovered, 1000);
  const cancelled = reverseCommissionForSource({sourceDocId: 'SI-RETURN-1', date: '2026-11-30', sourceId: 'CANCEL-RETURN'});
  assert.equal(cancelled.ok, true);
  const recoveries = COMMISSIONS.filter((c) => c.recoveryOf === accrued.commissionId || c.clawbackOf === accrued.commissionId);
  assert.equal(money(recoveries.reduce((n, c) => n + Math.abs(Number(c.amount) || 0), 0)), 2000);
  assert.equal(balance('502001'), 0);
  assert.equal(balance('205003'), 0);
});


test('external agents accrue commissions without entering employee payroll', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-AGENT-TEST', name: 'Agent test', metric: 'sales', basis: 'percent', rate: 2, source: 'Invoices', active: true});
  const accrued = accrueCommissionForInvoice({invoiceId: 'SI-AGENT-1', base: 50000, date: '2026-11-30', externalAgent: 'Harbor Agents', planCode: 'CP-AGENT-TEST', sourceId: 'AGENT-ACC'});
  assert.equal(accrued.ok, true);
  assert.equal(accrued.amount, 1000);
  const commission = COMMISSIONS.find((c) => c.id === accrued.commissionId);
  assert.equal(commission.employee, '');
  assert.equal(commission.externalAgent, 'Harbor Agents');
  assert.equal(commission.payrollTreatment, 'external-payable');
  assert.equal(balance('502001'), 1000);
  assert.equal(balance('205003'), -1000);
});


test('payment cancellation recovery is capped by a prior return recovery on collection commission', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-CAP-TEST', name: 'Cap test', metric: 'collections', basis: 'percent', rate: 2, source: 'Receipts', active: true, employees: ['EMP-003']});
  const collected = applyCommissionForPayment({paymentId: 'PAY-CAP-1', allocations: [{invoiceId: 'SI-CAP-1', amount: 100000}], assignments: [{invoiceId: 'SI-CAP-1', planCode: 'CP-CAP-TEST', employee: 'EMP-003'}], date: '2026-11-30', sourceId: 'PAY-CAP-1', planCodes: ['CP-CAP-TEST']});
  assert.equal(collected.ok, true);
  const commission = COMMISSIONS.find((c) => c.id === collected.collectionIds[0]);
  assert.equal(commission.amount, 2000);
  const returned = recoverCommissionForReturn({invoiceId: 'SI-CAP-1', returnId: 'SR-CAP-1', base: 40000, date: '2026-11-30', sourceId: 'SR-CAP-1'});
  assert.equal(returned.recovered, 800);
  const recovered = reverseCommissionsForPayment({paymentId: 'PAY-CAP-1', date: '2026-11-30', sourceId: 'PAY-CAP-CANCEL', reason: 'Payment cancelled after partial return'});
  assert.equal(recovered.ok, true);
  assert.equal(recovered.recovered, 1);
  const paymentRecovery = COMMISSIONS.find((c) => c.id === commission.id + '-REC');
  assert.equal(paymentRecovery.amount, -1200);
  const total = COMMISSIONS.filter((c) => c.recoveryOf === commission.id).reduce((n, c) => n + Math.abs(Number(c.amount) || 0), 0);
  assert.equal(money(total), 2000);
});

test('collection plans defer invoice accrual and unrelated plans or default employees never earn', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-COLLECT-ONLY', name: 'Collection only', metric: 'collections', basis: 'percent', rate: 2, source: 'Receipts', active: true});
  COMMISSION_PLANS.push({code: 'CP-OTHER-ACTIVE', name: 'Unrelated active', metric: 'sales', basis: 'percent', rate: 5, source: 'Invoices', active: true});
  const before = COMMISSIONS.length;
  const deferred = accrueCommissionForInvoice({invoiceId: 'SI-DEFER-1', base: 100000, date: '2026-11-30', employee: 'EMP-003', planCode: 'CP-COLLECT-ONLY', sourceId: 'DEFER-1'});
  assert.equal(deferred.ok, true);
  assert.equal(deferred.deferred, true);
  assert.equal(COMMISSIONS.length, before);

  const noAssignment = applyCommissionForPayment({paymentId: 'PAY-NO-ASSIGN', allocations: [{invoiceId: 'SI-DEFER-1', amount: 50000}], date: '2026-11-30', sourceId: 'PAY-NO-ASSIGN'});
  assert.equal(noAssignment.ok, true);
  assert.equal(noAssignment.collectionIds.length, 0);
  assert.equal(COMMISSIONS.length, before);

  const noRecipient = applyCommissionForPayment({paymentId: 'PAY-NO-RECIP', allocations: [{invoiceId: 'SI-DEFER-1', amount: 50000}], assignments: [{invoiceId: 'SI-DEFER-1', planCode: 'CP-COLLECT-ONLY', employee: '', externalAgent: ''}], date: '2026-11-30', sourceId: 'PAY-NO-RECIP'});
  assert.equal(noRecipient.collectionIds.length, 0);
  assert.equal(COMMISSIONS.length, before);

  const assigned = applyCommissionForPayment({paymentId: 'PAY-ASSIGNED', allocations: [{invoiceId: 'SI-DEFER-1', amount: 50000}], assignments: [{invoiceId: 'SI-DEFER-1', planCode: 'CP-COLLECT-ONLY', employee: 'EMP-003'}], date: '2026-11-30', sourceId: 'PAY-ASSIGNED'});
  assert.equal(assigned.collectionIds.length, 1);
  const collection = COMMISSIONS.find((c) => c.id === assigned.collectionIds[0]);
  assert.equal(collection.amount, 1000);
  assert.equal(collection.employee, 'EMP-003');
  assert.equal(collection.plan, 'CP-COLLECT-ONLY');
  assert.equal(COMMISSIONS.filter((c) => c.plan === 'CP-OTHER-ACTIVE').length, 0);
});

test('collection commission respects the assigned customer and transaction scope', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-CUSTOMER', name: 'Customer scope', metric: 'collections', basis: 'percent', rate: 2, source: 'Receipts', active: true, customerCodes: ['Atlas Studio']});
  const wrong = applyCommissionForPayment({paymentId: 'PAY-CUST-WRONG', allocations: [{invoiceId: 'SI-CUST-1', amount: 10000}], assignments: [{invoiceId: 'SI-CUST-1', planCode: 'CP-CUSTOMER', employee: 'EMP-003', party: 'Other Customer'}], date: '2026-11-30', sourceId: 'PAY-CUST-WRONG'});
  assert.equal(wrong.ok, true);
  assert.equal(wrong.collectionIds.length, 0);
  const right = applyCommissionForPayment({paymentId: 'PAY-CUST-RIGHT', allocations: [{invoiceId: 'SI-CUST-2', amount: 10000}], assignments: [{invoiceId: 'SI-CUST-2', planCode: 'CP-CUSTOMER', employee: 'EMP-003', party: 'Atlas Studio'}], date: '2026-11-30', sourceId: 'PAY-CUST-RIGHT'});
  assert.equal(right.ok, true);
  assert.equal(right.collectionIds.length, 1);
  assert.equal(COMMISSIONS.find((c) => c.id === right.collectionIds[0]).amount, 200);
});

test('return recovery is allocated across multiple receipts and multiple invoices without double recovery', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-MULTI-RET', name: 'Multi return', metric: 'collections', basis: 'percent', rate: 2, source: 'Receipts', active: true});
  const assignments = [{invoiceId: 'SI-MULTI-1', planCode: 'CP-MULTI-RET', employee: 'EMP-003', party: 'Atlas Studio'}];
  const first = applyCommissionForPayment({paymentId: 'PAY-MULTI-1', allocations: [{invoiceId: 'SI-MULTI-1', amount: 50000}], assignments, date: '2026-11-30', sourceId: 'PAY-MULTI-1'});
  const second = applyCommissionForPayment({paymentId: 'PAY-MULTI-2', allocations: [{invoiceId: 'SI-MULTI-1', amount: 50000}], assignments, date: '2026-11-30', sourceId: 'PAY-MULTI-2'});
  const commissions = first.collectionIds.concat(second.collectionIds).map((id) => COMMISSIONS.find((c) => c.id === id));
  assert.equal(commissions.length, 2);
  assert.equal(money(commissions.reduce((n, c) => n + c.amount, 0)), 2000);
  const firstReturn = recoverCommissionForReturn({invoiceId: 'SI-MULTI-1', returnId: 'SR-MULTI-1', base: 40000, date: '2026-11-30', sourceId: 'SR-MULTI-1'});
  assert.equal(firstReturn.recovered, 800);
  const firstRecoveries = COMMISSIONS.filter((c) => c.recoveryOf && commissions.some((x) => x.id === c.recoveryOf));
  assert.equal(firstRecoveries.length, 2);
  assert.equal(money(firstRecoveries.reduce((n, c) => n + Math.abs(c.amount), 0)), 800);
  const secondReturn = recoverCommissionForReturn({invoiceId: 'SI-MULTI-1', returnId: 'SR-MULTI-2', base: 30000, date: '2026-11-30', sourceId: 'SR-MULTI-2'});
  assert.equal(secondReturn.recovered, 600);
  const thirdReturn = recoverCommissionForReturn({invoiceId: 'SI-MULTI-1', returnId: 'SR-MULTI-3', base: 40000, date: '2026-11-30', sourceId: 'SR-MULTI-3'});
  assert.equal(thirdReturn.recovered, 600);
  const totalRecovered = COMMISSIONS.filter((c) => c.recoveryOf && commissions.some((x) => x.id === c.recoveryOf)).reduce((n, c) => n + Math.abs(c.amount), 0);
  assert.equal(money(totalRecovered), 2000);

  reset();
  COMMISSION_PLANS.push({code: 'CP-MULTI-INV', name: 'Multi invoice', metric: 'collections', basis: 'percent', rate: 2, source: 'Receipts', active: true});
  const payment = applyCommissionForPayment({paymentId: 'PAY-MULTI-INV', allocations: [{invoiceId: 'SI-MI-A', amount: 30000}, {invoiceId: 'SI-MI-B', amount: 20000}], assignments: [{invoiceId: 'SI-MI-A', planCode: 'CP-MULTI-INV', employee: 'EMP-003', party: 'Atlas Studio'}, {invoiceId: 'SI-MI-B', planCode: 'CP-MULTI-INV', employee: 'EMP-003', party: 'Atlas Studio'}], date: '2026-11-30', sourceId: 'PAY-MULTI-INV'});
  assert.equal(payment.collectionIds.length, 1);
  const collection = COMMISSIONS.find((c) => c.id === payment.collectionIds[0]);
  assert.equal(collection.base, 50000);
  const returnA = recoverCommissionForReturn({invoiceId: 'SI-MI-A', returnId: 'SR-MI-A', base: 30000, date: '2026-11-30', sourceId: 'SR-MI-A'});
  assert.equal(returnA.recovered, 600);
  assert.equal(collection.recoveredAmount, 600);
});

test('cancelling one invoice from a multi-invoice collection commission does not block the other', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-MULTI-CANCEL', name: 'Multi cancel', metric: 'collections', basis: 'percent', rate: 2, source: 'Receipts', active: true});
  const payment = applyCommissionForPayment({paymentId: 'PAY-MC-1', allocations: [{invoiceId: 'SI-MC-A', amount: 30000}, {invoiceId: 'SI-MC-B', amount: 20000}], assignments: [{invoiceId: 'SI-MC-A', planCode: 'CP-MULTI-CANCEL', employee: 'EMP-003', party: 'Atlas Studio'}, {invoiceId: 'SI-MC-B', planCode: 'CP-MULTI-CANCEL', employee: 'EMP-003', party: 'Atlas Studio'}], date: '2026-11-30', sourceId: 'PAY-MC-1'});
  assert.equal(payment.collectionIds.length, 1);
  const original = COMMISSIONS.find((c) => c.id === payment.collectionIds[0]);
  assert.equal(original.amount, 1000);
  const first = reverseCommissionForSource({sourceDocId: 'SI-MC-A', date: '2026-11-30', sourceId: 'CANCEL-A'});
  assert.equal(first.ok, true);
  const firstReversal = COMMISSIONS.find((c) => c.id === original.id + '-REV-SI-MC-A');
  assert.equal(firstReversal.amount, -600);
  assert.equal(original.reversedBy, undefined);
  const second = reverseCommissionForSource({sourceDocId: 'SI-MC-B', date: '2026-11-30', sourceId: 'CANCEL-B'});
  assert.equal(second.ok, true);
  const secondReversal = COMMISSIONS.find((c) => c.id === original.id + '-REV-SI-MC-B');
  assert.equal(secondReversal.amount, -400);
  assert.equal(original.reversedBy, original.id + '-REV-SI-MC-B');
  assert.equal(money(Math.abs(firstReversal.amount) + Math.abs(secondReversal.amount)), 1000);
});

test('a partial return before invoice cancellation reduces only that invoice allocation recovery', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-PART-CANCEL', name: 'Partial cancel', metric: 'collections', basis: 'percent', rate: 2, source: 'Receipts', active: true});
  const payment = applyCommissionForPayment({paymentId: 'PAY-PC-1', allocations: [{invoiceId: 'SI-PC-A', amount: 30000}, {invoiceId: 'SI-PC-B', amount: 20000}], assignments: [{invoiceId: 'SI-PC-A', planCode: 'CP-PART-CANCEL', employee: 'EMP-003', party: 'Atlas Studio'}, {invoiceId: 'SI-PC-B', planCode: 'CP-PART-CANCEL', employee: 'EMP-003', party: 'Atlas Studio'}], date: '2026-11-30', sourceId: 'PAY-PC-1'});
  const original = COMMISSIONS.find((c) => c.id === payment.collectionIds[0]);
  const returned = recoverCommissionForReturn({invoiceId: 'SI-PC-A', returnId: 'SR-PC-A', base: 10000, date: '2026-11-30', sourceId: 'SR-PC-A'});
  assert.equal(returned.recovered, 200);
  const cancelled = reverseCommissionForSource({sourceDocId: 'SI-PC-A', date: '2026-11-30', sourceId: 'CANCEL-PC-A'});
  assert.equal(cancelled.ok, true);
  const reversal = COMMISSIONS.find((c) => c.id === original.id + '-REV-SI-PC-A');
  assert.equal(reversal.amount, -400);
  const totalA = COMMISSIONS.filter((c) => (c.recoveryOf === original.id || c.clawbackOf === original.id) && c.correctionSource === 'SI-PC-A').reduce((n, c) => n + Math.abs(c.amount), 0);
  assert.equal(money(totalA), 600);
  const cancelB = reverseCommissionForSource({sourceDocId: 'SI-PC-B', date: '2026-11-30', sourceId: 'CANCEL-PC-B'});
  assert.equal(cancelB.ok, true);
  assert.equal(COMMISSIONS.find((c) => c.id === original.id + '-REV-SI-PC-B').amount, -400);
});

import {clawbackCommission, commissionSummary as entitlementSummary, recoverCommissionEvent} from '../docs/design/save/ui/commission-entitlement.js';

function allocationsOf(commission) {
  return commissionSummaryOf(commission).allocations;
}
function commissionSummaryOf(commission) {
  return entitlementSummary(commission);
}

test('one allocation ledger reconciles collection, return and payment unallocation across invoices', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-AUTH-1', name: 'Authoritative one', metric: 'collections', basis: 'percent', rate: 2, source: 'Receipts', active: true});
  const payment = applyCommissionForPayment({paymentId: 'PAY-AUTH-1', allocations: [{invoiceId: 'SI-AUTH-A', amount: 30000}, {invoiceId: 'SI-AUTH-B', amount: 20000}], assignments: [{invoiceId: 'SI-AUTH-A', planCode: 'CP-AUTH-1', employee: 'EMP-003', party: 'Atlas Studio'}, {invoiceId: 'SI-AUTH-B', planCode: 'CP-AUTH-1', employee: 'EMP-003', party: 'Atlas Studio'}], date: '2026-11-30', sourceId: 'PAY-AUTH-1'});
  const original = COMMISSIONS.find((c) => c.id === payment.collectionIds[0]);
  assert.equal(original.amount, 1000);
  const allocations = allocationsOf(original);
  assert.equal(allocations.length, 2);
  assert.equal(money(allocations.reduce((n, a) => n + a.entitlement, 0)), 1000);
  assert.equal(allocations.find((a) => a.invoiceId === 'SI-AUTH-A').entitlement, 600);
  assert.equal(allocations.find((a) => a.invoiceId === 'SI-AUTH-B').entitlement, 400);

  const returned = recoverCommissionForReturn({invoiceId: 'SI-AUTH-A', returnId: 'SR-AUTH-A', base: 20000, date: '2026-11-30', sourceId: 'SR-AUTH-A'});
  assert.equal(returned.recovered, 400);
  assert.equal(commissionSummaryOf(original).allocations.find((a) => a.invoiceId === 'SI-AUTH-A').recovered, 400);
  assert.equal(commissionSummaryOf(original).allocations.find((a) => a.invoiceId === 'SI-AUTH-B').recovered, 0);

  const released = reverseCommissionsForPayment({paymentId: 'PAY-AUTH-1', date: '2026-11-30', sourceId: 'PAY-AUTH-CANCEL', reason: 'Receipt cancelled after return'});
  assert.equal(released.ok, true);
  const summary = commissionSummaryOf(original);
  assert.equal(summary.entitlement, 1000);
  assert.equal(summary.recovered, 1000);
  assert.equal(summary.remaining, 0);
  assert.equal(summary.allocations.find((a) => a.invoiceId === 'SI-AUTH-A').recovered, 600);
  assert.equal(summary.allocations.find((a) => a.invoiceId === 'SI-AUTH-B').recovered, 400);

  const report = commissionEntitlementReport();
  const row = report.rows.find((r) => r.commissionId === original.id);
  assert.equal(row.entitlement, 1000);
  assert.equal(row.recovered, 1000);
  assert.equal(row.remaining, 0);
  assert.equal(report.unallocatedRecovery, 0);
  for (const event of row.recoveryEvents) {
    assert.equal(money(event.allocations.reduce((n, a) => n + a.amount, 0)), event.amount);
  }
});

test('repeated partial returns consume only the returned invoice allocation, including prior recoveries', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-AUTH-2', name: 'Authoritative two', metric: 'collections', basis: 'percent', rate: 2, source: 'Receipts', active: true});
  const payment = applyCommissionForPayment({paymentId: 'PAY-AUTH-2', allocations: [{invoiceId: 'SI-AUTH2-A', amount: 30000}, {invoiceId: 'SI-AUTH2-B', amount: 20000}], assignments: [{invoiceId: 'SI-AUTH2-A', planCode: 'CP-AUTH-2', employee: 'EMP-003', party: 'Atlas Studio'}, {invoiceId: 'SI-AUTH2-B', planCode: 'CP-AUTH-2', employee: 'EMP-003', party: 'Atlas Studio'}], date: '2026-11-30', sourceId: 'PAY-AUTH-2'});
  const original = COMMISSIONS.find((c) => c.id === payment.collectionIds[0]);
  assert.equal(recoverCommissionForReturn({invoiceId: 'SI-AUTH2-A', returnId: 'SR-AUTH2-1', base: 10000, date: '2026-11-30', sourceId: 'SR-AUTH2-1'}).recovered, 200);
  assert.equal(recoverCommissionForReturn({invoiceId: 'SI-AUTH2-A', returnId: 'SR-AUTH2-2', base: 10000, date: '2026-11-30', sourceId: 'SR-AUTH2-2'}).recovered, 200);
  assert.equal(recoverCommissionForReturn({invoiceId: 'SI-AUTH2-A', returnId: 'SR-AUTH2-3', base: 20000, date: '2026-11-30', sourceId: 'SR-AUTH2-3'}).recovered, 200);
  let summary = commissionSummaryOf(original);
  assert.equal(summary.allocations.find((a) => a.invoiceId === 'SI-AUTH2-A').recovered, 600);
  assert.equal(summary.allocations.find((a) => a.invoiceId === 'SI-AUTH2-A').remaining, 0);
  assert.equal(summary.allocations.find((a) => a.invoiceId === 'SI-AUTH2-B').recovered, 0);
  assert.equal(summary.allocations.find((a) => a.invoiceId === 'SI-AUTH2-B').remaining, 400);
  assert.equal(original.reversedBy, undefined);
  const repeated = recoverCommissionForReturn({invoiceId: 'SI-AUTH2-A', returnId: 'SR-AUTH2-4', base: 10000, date: '2026-11-30', sourceId: 'SR-AUTH2-4'});
  assert.equal(repeated.recovered, 0);
  assert.equal(reverseCommissionForSource({sourceDocId: 'SI-AUTH2-B', date: '2026-11-30', sourceId: 'CANCEL-AUTH2-B'}).reversed, 1);
  summary = commissionSummaryOf(original);
  assert.equal(summary.recovered, 1000);
  assert.equal(summary.remaining, 0);
  assert.equal(original.reversedBy, original.id + '-REV-SI-AUTH2-B');
});

test('multiple receipts for one invoice share the return recovery without cross-consuming a second payment', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-AUTH-3', name: 'Authoritative three', metric: 'collections', basis: 'percent', rate: 2, source: 'Receipts', active: true});
  const first = applyCommissionForPayment({paymentId: 'PAY-AUTH3-1', allocations: [{invoiceId: 'SI-AUTH3-A', amount: 30000}], assignments: [{invoiceId: 'SI-AUTH3-A', planCode: 'CP-AUTH-3', employee: 'EMP-003', party: 'Atlas Studio'}], date: '2026-11-30', sourceId: 'PAY-AUTH3-1'});
  const second = applyCommissionForPayment({paymentId: 'PAY-AUTH3-2', allocations: [{invoiceId: 'SI-AUTH3-A', amount: 20000}], assignments: [{invoiceId: 'SI-AUTH3-A', planCode: 'CP-AUTH-3', employee: 'EMP-003', party: 'Atlas Studio'}], date: '2026-11-30', sourceId: 'PAY-AUTH3-2'});
  const c1 = COMMISSIONS.find((c) => c.id === first.collectionIds[0]);
  const c2 = COMMISSIONS.find((c) => c.id === second.collectionIds[0]);
  assert.equal(c1.amount, 600);
  assert.equal(c2.amount, 400);
  assert.equal(recoverCommissionForReturn({invoiceId: 'SI-AUTH3-A', returnId: 'SR-AUTH3-1', base: 20000, date: '2026-11-30', sourceId: 'SR-AUTH3-1'}).recovered, 400);
  let s1 = commissionSummaryOf(c1);
  let s2 = commissionSummaryOf(c2);
  assert.equal(money(s1.recovered + s2.recovered), 400);
  assert.equal(money(s1.remaining + s2.remaining), 600);
  const released = reverseCommissionsForPayment({paymentId: 'PAY-AUTH3-1', date: '2026-11-30', sourceId: 'PAY-AUTH3-CANCEL', reason: 'First receipt cancelled'});
  assert.equal(released.ok, true);
  s1 = commissionSummaryOf(c1);
  s2 = commissionSummaryOf(c2);
  assert.equal(s1.remaining, 0);
  assert.equal(s2.recovered, 160);
  assert.equal(s2.remaining, 240);
  assert.equal(money(s1.recovered + s2.recovered), 760);
  assert.equal(released.recovered, 1);
});

test('recalculation cannot reduce an entitlement below an already recovered allocation', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-AUTH-4', name: 'Authoritative four', metric: 'sales', basis: 'percent', rate: 1, source: 'Invoices', active: true});
  const accrued = accrueCommissionForInvoice({invoiceId: 'SI-AUTH4-1', base: 100000, date: '2026-11-30', employee: 'EMP-003', planCode: 'CP-AUTH-4', sourceId: 'ACC-AUTH4'});
  const original = COMMISSIONS.find((c) => c.id === accrued.commissionId);
  assert.equal(original.amount, 1000);
  assert.equal(recoverCommissionForReturn({invoiceId: 'SI-AUTH4-1', returnId: 'SR-AUTH4-1', base: 30000, date: '2026-11-30', sourceId: 'SR-AUTH4-1'}).recovered, 300);
  const refused = recalculateCommission({commissionId: original.id, base: 20000, date: '2026-11-30', sourceId: 'RECALC-AUTH4-LOW'});
  assert.equal(refused.ok, false);
  assert.match(refused.reason, /already been recovered/i);
  assert.equal(original.amount, 1000);
  const accepted = recalculateCommission({commissionId: original.id, base: 50000, date: '2026-11-30', sourceId: 'RECALC-AUTH4-MID'});
  assert.equal(accepted.ok, true);
  assert.equal(accepted.amount, 500);
  assert.equal(accepted.difference, -500);
  const summary = commissionSummaryOf(original);
  assert.equal(summary.entitlement, 500);
  assert.equal(summary.recovered, 300);
  assert.equal(summary.remaining, 200);
  assert.equal(balance('502001'), 200);
  assert.equal(balance('205003'), -200);
});

test('manual clawbacks and recipient payments use the remaining allocation entitlement', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-AUTH-5', name: 'Authoritative five', metric: 'collections', basis: 'percent', rate: 2, source: 'Receipts', active: true});
  const payment = applyCommissionForPayment({paymentId: 'PAY-AUTH5-1', allocations: [{invoiceId: 'SI-AUTH5-A', amount: 30000}, {invoiceId: 'SI-AUTH5-B', amount: 20000}], assignments: [{invoiceId: 'SI-AUTH5-A', planCode: 'CP-AUTH-5', employee: 'EMP-003', party: 'Atlas Studio'}, {invoiceId: 'SI-AUTH5-B', planCode: 'CP-AUTH-5', employee: 'EMP-003', party: 'Atlas Studio'}], date: '2026-11-30', sourceId: 'PAY-AUTH5-1'});
  const original = COMMISSIONS.find((c) => c.id === payment.collectionIds[0]);
  const paid = payCommissionToRecipient({commissionId: original.id, amount: 400, date: '2026-11-30', cashAccount: '101001', sourceId: 'PAY-RECIP-AUTH5'});
  assert.equal(paid.ok, true);
  assert.equal(commissionSummaryOf(original).outstanding, 600);
  assert.equal(clawbackCommission({commissionId: original.id, amount: 300, date: '2026-11-30', sourceId: 'CLAWBACK-AUTH5-1', reason: 'Partial recovery'}).recovered, 300);
  let summary = commissionSummaryOf(original);
  assert.equal(summary.recovered, 300);
  assert.equal(summary.outstanding, 300);
  assert.equal(allocationsOf(original).find((a) => a.invoiceId === 'SI-AUTH5-A').recovered, 180);
  assert.equal(allocationsOf(original).find((a) => a.invoiceId === 'SI-AUTH5-B').recovered, 120);
  assert.equal(clawbackCommission({commissionId: original.id, amount: 800, date: '2026-11-30', sourceId: 'CLAWBACK-AUTH5-2', reason: 'Excess attempt'}).ok, false);
  assert.equal(clawbackCommission({commissionId: original.id, amount: 700, date: '2026-11-30', sourceId: 'CLAWBACK-AUTH5-3', reason: 'Final recovery'}).recovered, 700);
  summary = commissionSummaryOf(original);
  assert.equal(summary.recovered, 1000);
  assert.equal(summary.paid, 400);
  assert.equal(summary.outstanding, 0);
  assert.equal(payCommissionToRecipient({commissionId: original.id, amount: 1, date: '2026-11-30', cashAccount: '101001', sourceId: 'PAY-RECIP-AUTH5-2'}).ok, false);
});

test('recovery event identities replay instead of paying or recovering twice, and reject conflicting payloads', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-AUTH-6', name: 'Authoritative six', metric: 'collections', basis: 'percent', rate: 2, source: 'Receipts', active: true});
  const payment = applyCommissionForPayment({paymentId: 'PAY-AUTH6-1', allocations: [{invoiceId: 'SI-AUTH6-A', amount: 30000}], assignments: [{invoiceId: 'SI-AUTH6-A', planCode: 'CP-AUTH-6', employee: 'EMP-003', party: 'Atlas Studio'}], date: '2026-11-30', sourceId: 'PAY-AUTH6-1'});
  const original = COMMISSIONS.find((c) => c.id === payment.collectionIds[0]);
  const allocation = allocationsOf(original)[0];
  const first = recoverCommissionEvent({commission: original, eventType: 'return', eventId: 'SR-AUTH6-1', correctionSource: 'SI-AUTH6-A', date: '2026-11-30', sourceId: 'SR-AUTH6-1', requests: [{allocationId: allocation.id, amount: 200}], id: original.id + '-RET-SR-AUTH6-1', journalId: 'COMM-RET-SR-AUTH6-1-' + original.id});
  assert.equal(first.ok, true);
  assert.equal(first.recovered, 200);
  const replay = recoverCommissionEvent({commission: original, eventType: 'return', eventId: 'SR-AUTH6-1', correctionSource: 'SI-AUTH6-A', date: '2026-11-30', sourceId: 'SR-AUTH6-1', requests: [{allocationId: allocation.id, amount: 200}], id: original.id + '-RET-SR-AUTH6-1'});
  assert.equal(replay.replayed, true);
  assert.equal(replay.recovered, 200);
  assert.equal(COMMISSIONS.filter((c) => c.eventKey === `${original.id}|return|SR-AUTH6-1`).length, 1);
  const conflict = recoverCommissionEvent({commission: original, eventType: 'return', eventId: 'SR-AUTH6-1', correctionSource: 'SI-AUTH6-A', date: '2026-11-30', requests: [{allocationId: allocation.id, amount: 300}], id: original.id + '-RET-SR-AUTH6-1'});
  assert.equal(conflict.ok, false);
  assert.match(conflict.reason, /different allocation payload/);
  assert.equal(commissionSummaryOf(original).recovered, 200);
});

test('a zero-recovery return identity cannot later consume a recalculated entitlement', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-AUTH-7', name: 'Authoritative seven', metric: 'sales', basis: 'percent', rate: 1, source: 'Invoices', active: true});
  const accrued = accrueCommissionForInvoice({invoiceId: 'SI-AUTH7-1', base: 100000, date: '2026-11-30', employee: 'EMP-003', planCode: 'CP-AUTH-7', sourceId: 'ACC-AUTH7'});
  const original = COMMISSIONS.find((c) => c.id === accrued.commissionId);
  assert.equal(recoverCommissionForReturn({invoiceId: 'SI-AUTH7-1', returnId: 'SR-AUTH7-1', base: 100000, date: '2026-11-30', sourceId: 'SR-AUTH7-1'}).recovered, 1000);
  assert.equal(commissionSummaryOf(original).remaining, 0);
  assert.equal(recoverCommissionForReturn({invoiceId: 'SI-AUTH7-1', returnId: 'SR-AUTH7-2', base: 50000, date: '2026-11-30', sourceId: 'SR-AUTH7-2'}).recovered, 0);
  const increased = recalculateCommission({commissionId: original.id, base: 200000, date: '2026-11-30', sourceId: 'RECALC-AUTH7'});
  assert.equal(increased.ok, true);
  assert.equal(commissionSummaryOf(original).remaining, 1000);
  const retried = recoverCommissionForReturn({invoiceId: 'SI-AUTH7-1', returnId: 'SR-AUTH7-2', base: 50000, date: '2026-11-30', sourceId: 'SR-AUTH7-2'});
  assert.equal(retried.recovered, 0);
  assert.equal(commissionSummaryOf(original).remaining, 1000);
  assert.equal(recoverCommissionForReturn({invoiceId: 'SI-AUTH7-1', returnId: 'SR-AUTH7-3', base: 50000, date: '2026-11-30', sourceId: 'SR-AUTH7-3'}).recovered, 500);
  assert.equal(commissionSummaryOf(original).remaining, 500);
});

test('a zero payment-unallocation identity cannot recover a later recalculated collection entitlement', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-AUTH-8', name: 'Authoritative eight', metric: 'collections', basis: 'percent', rate: 2, source: 'Receipts', active: true});
  const payment = applyCommissionForPayment({paymentId: 'PAY-AUTH8-1', allocations: [{invoiceId: 'SI-AUTH8-1', amount: 50000}], assignments: [{invoiceId: 'SI-AUTH8-1', planCode: 'CP-AUTH-8', employee: 'EMP-003', party: 'Atlas Studio'}], date: '2026-11-30', sourceId: 'PAY-AUTH8-1'});
  const original = COMMISSIONS.find((c) => c.id === payment.collectionIds[0]);
  assert.equal(recoverCommissionForReturn({invoiceId: 'SI-AUTH8-1', returnId: 'SR-AUTH8-1', base: 50000, date: '2026-11-30', sourceId: 'SR-AUTH8-1'}).recovered, 1000);
  const firstRelease = reverseCommissionsForPayment({paymentId: 'PAY-AUTH8-1', date: '2026-11-30', sourceId: 'PAY-AUTH8-CANCEL-1', reason: 'Receipt cancelled after full return'});
  assert.equal(firstRelease.ok, true);
  assert.equal(commissionSummaryOf(original).remaining, 0);
  const increased = recalculateCommission({commissionId: original.id, base: 100000, date: '2026-11-30', sourceId: 'RECALC-AUTH8'});
  assert.equal(increased.ok, true);
  assert.equal(commissionSummaryOf(original).remaining, 1000);
  const retry = reverseCommissionsForPayment({paymentId: 'PAY-AUTH8-1', date: '2026-11-30', sourceId: 'PAY-AUTH8-CANCEL-2', reason: 'Duplicate cancellation attempt'});
  assert.equal(retry.ok, true);
  assert.equal(retry.recovered, 0);
  assert.equal(commissionSummaryOf(original).remaining, 1000);
});

test('one correction source can recalculate different commissions without journal identity collisions', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-AUTH-9', name: 'Authoritative nine', metric: 'sales', basis: 'percent', rate: 1, source: 'Invoices', active: true});
  const first = accrueCommissionForInvoice({invoiceId: 'SI-AUTH9-1', base: 100000, date: '2026-11-30', employee: 'EMP-003', planCode: 'CP-AUTH-9', sourceId: 'ACC-AUTH9-1'});
  const second = accrueCommissionForInvoice({invoiceId: 'SI-AUTH9-2', base: 200000, date: '2026-11-30', employee: 'EMP-003', planCode: 'CP-AUTH-9', sourceId: 'ACC-AUTH9-2'});
  const one = recalculateCommission({commissionId: first.commissionId, base: 120000, date: '2026-11-30', sourceId: 'SHARED-CORRECTION'});
  const two = recalculateCommission({commissionId: second.commissionId, base: 220000, date: '2026-11-30', sourceId: 'SHARED-CORRECTION'});
  assert.equal(one.ok, true);
  assert.equal(two.ok, true);
  assert.notEqual(one.journalId, two.journalId);
  assert.equal(one.amount, 1200);
  assert.equal(two.amount, 2200);
  assert.equal(balance('502001'), 3400);
  assert.equal(balance('205003'), -3400);
});
