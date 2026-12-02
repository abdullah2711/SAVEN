// Payment cancellation/logical deletion and commission settlement/recovery.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {cancelPaymentRecord, deletePaymentRecord, effectiveAllocations, visiblePayments, PAYMENT_LIFECYCLE_RUNS} from '../docs/design/save/ui/payment-lifecycle.js';
import {accrueCommissionForInvoice, applyCommissionForPayment, settleCommissionsForPayment, reverseCommissionsForPayment, recoverCommissionForReturn, reverseCommissionForSource, payCommissionToRecipient, COMMISSION_RECALCULATION_RUNS} from '../docs/design/save/ui/commission-recalc.js';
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
  const first = applyCommissionForPayment({paymentId: 'PAY-COL-1', allocations: [{invoiceId: 'SI-COL-1', amount: 30000}, {invoiceId: 'SI-COL-2', amount: 10000}], date: '2026-11-30', sourceId: 'PAY-COL-1', planCodes: ['CP-COLLECT-TEST']});
  assert.equal(first.ok, true);
  assert.equal(first.collectionIds.length, 1);
  const firstCommission = COMMISSIONS.find((c) => c.id === first.collectionIds[0]);
  assert.equal(firstCommission.base, 40000);
  assert.equal(firstCommission.amount, 800);
  assert.equal(firstCommission.recognition, 'earned');
  assert.equal(firstCommission.settlementStatus, 'earned');
  const second = applyCommissionForPayment({paymentId: 'PAY-COL-2', allocations: [{invoiceId: 'SI-COL-2', amount: 60000}], date: '2026-11-30', sourceId: 'PAY-COL-2', planCodes: ['CP-COLLECT-TEST']});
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
  const collected = applyCommissionForPayment({paymentId: 'PAY-CAP-1', allocations: [{invoiceId: 'SI-CAP-1', amount: 100000}], date: '2026-11-30', sourceId: 'PAY-CAP-1', planCodes: ['CP-CAP-TEST']});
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
