// Payment cancellation/logical deletion and commission settlement/recovery.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {cancelPaymentRecord, deletePaymentRecord, effectiveAllocations, visiblePayments, PAYMENT_LIFECYCLE_RUNS} from '../docs/design/save/ui/payment-lifecycle.js';
import {accrueCommissionForInvoice, settleCommissionsForPayment, reverseCommissionsForPayment, recoverCommissionForReturn, reverseCommissionForSource, COMMISSION_RECALCULATION_RUNS} from '../docs/design/save/ui/commission-recalc.js';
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

test('commission accrual, settlement and payment recovery preserve the original and post linked journals', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-PAY-TEST', name: 'Payment test', metric: 'sales', basis: 'percent', rate: 2, source: 'Invoices', active: true});
  const accrued = accrueCommissionForInvoice({invoiceId: 'SI-COMM-1', base: 100000, date: '2026-11-30', employee: 'EMP-003', planCode: 'CP-PAY-TEST', sourceId: 'ACC-1'});
  assert.equal(accrued.ok, true);
  assert.equal(accrued.amount, 2000);
  const commission = COMMISSIONS.find((c) => c.id === accrued.commissionId);
  assert.equal(commission.recognition, 'accrued');
  assert.equal(commission.settlementStatus, 'unsettled');
  assert.equal(commission.payrollTreatment, 'earning');
  assert.equal(balance('502001'), 2000);
  assert.equal(balance('205001'), -2000);

  const settled = settleCommissionsForPayment({paymentId: 'PAY-COMM-1', invoiceIds: ['SI-COMM-1'], date: '2026-11-30', sourceId: 'PAY-COMM-1'});
  assert.equal(settled.ok, true);
  assert.equal(settled.settled, 1);
  assert.equal(commission.settlementStatus, 'settled');
  assert.equal(commission.settledBy, 'PAY-COMM-1');

  const recovered = reverseCommissionsForPayment({paymentId: 'PAY-COMM-1', date: '2026-11-30', sourceId: 'PAY-CANCEL-1', reason: 'Payment cancelled'});
  assert.equal(recovered.ok, true);
  assert.equal(recovered.recovered, 1);
  const recovery = COMMISSIONS.find((c) => c.id === commission.id + '-REC');
  assert.ok(recovery);
  assert.equal(recovery.amount, -2000);
  assert.equal(recovery.recognition, 'recoverable');
  assert.equal(recovery.payrollTreatment, 'recovery');
  assert.equal(commission.settlementStatus, 'reversed');
  assert.equal(commission.reversedBy, recovery.id);
  assert.equal(balance('502001'), 0);
  assert.equal(balance('205001'), 0);
  const replay = reverseCommissionsForPayment({paymentId: 'PAY-COMM-1', date: '2026-11-30', sourceId: 'PAY-CANCEL-1'});
  assert.equal(replay.replayed, true);
  assert.equal(SESSION_JOURNALS.filter((j) => j.id === 'COMM-REC-' + commission.id).length, 1);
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
  assert.equal(balance('205001'), 0);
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
  assert.equal(balance('205001'), -1000);
});


test('payment cancellation recovery is capped by a prior return recovery', () => {
  reset();
  COMMISSION_PLANS.push({code: 'CP-CAP-TEST', name: 'Cap test', metric: 'sales', basis: 'percent', rate: 2, source: 'Invoices', active: true});
  const accrued = accrueCommissionForInvoice({invoiceId: 'SI-CAP-1', base: 100000, date: '2026-11-30', employee: 'EMP-003', planCode: 'CP-CAP-TEST', sourceId: 'CAP-ACC'});
  assert.equal(accrued.ok, true);
  assert.equal(settleCommissionsForPayment({paymentId: 'PAY-CAP-1', invoiceIds: ['SI-CAP-1'], date: '2026-11-30', sourceId: 'PAY-CAP-1'}).settled, 1);
  const returned = recoverCommissionForReturn({invoiceId: 'SI-CAP-1', returnId: 'SR-CAP-1', base: 40000, date: '2026-11-30', sourceId: 'SR-CAP-1'});
  assert.equal(returned.recovered, 800);
  const recovered = reverseCommissionsForPayment({paymentId: 'PAY-CAP-1', date: '2026-11-30', sourceId: 'PAY-CAP-CANCEL', reason: 'Payment cancelled after partial return'});
  assert.equal(recovered.ok, true);
  assert.equal(recovered.recovered, 1);
  const paymentRecovery = COMMISSIONS.find((c) => c.id === accrued.commissionId + '-REC');
  assert.equal(paymentRecovery.amount, -1200);
  const total = COMMISSIONS.filter((c) => c.recoveryOf === accrued.commissionId).reduce((n, c) => n + Math.abs(Number(c.amount) || 0), 0);
  assert.equal(money(total), 2000);
});
