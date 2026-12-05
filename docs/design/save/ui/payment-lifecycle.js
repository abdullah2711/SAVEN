// Payment cancellation and logical deletion. Source records are never removed;
// allocations remain as historical evidence with a released marker, and
// ordinary registers filter deleted records.
import {registerArray} from './transaction.js';
import {can} from './access-store.js';
import {releaseSettlementEvents, markSettlementDeleted} from './settlement-events.js';

export const PAYMENT_LIFECYCLE_RUNS = [];
registerArray(PAYMENT_LIFECYCLE_RUNS, 'payment-lifecycle-runs');

export function paymentIsEffective(payment) {
  return Boolean(payment) && !payment.deleted && payment.state !== 'cancelled';
}

export function visiblePayments(payments = []) {
  return payments.filter((payment) => !payment.deleted);
}

export function effectiveAllocations(payments = [], invoiceId = '') {
  return payments.filter(paymentIsEffective).flatMap((payment) => (payment.allocations || [])
    .filter((allocation) => !invoiceId || (allocation.id || allocation.documentId) === invoiceId)
    .map((allocation) => ({...allocation, paymentId: payment.id, payment: payment.id})));
}

export function cancelPaymentRecord(payment, {date, sourceId = '', reason = 'Payment cancelled'} = {}) {
  if (!can('accounting', 'payments', 'cancel')) return {ok: false, reason: 'The current user is not permitted to cancel receipts or payments.'};
  if (!payment) return {ok: false, reason: 'Payment was not found.'};
  if (!date) return {ok: false, reason: 'A cancellation effective date is required.'};
  if (payment.date && String(date) < String(payment.date)) return {ok: false, reason: `A cancellation dated ${date} cannot precede the payment dated ${payment.date}.`};
  if (payment.deleted) return {ok: false, reason: 'A deleted payment cannot be cancelled.'};
  if (payment.state === 'cancelled') {
    if (payment.cancellation?.sourceId === sourceId) return {ok: true, replayed: true, payment};
    return {ok: false, reason: `Payment ${payment.id} was already cancelled by ${payment.cancellation?.sourceId || 'another event'}.`};
  }
  const key = `cancel|${payment.id}|${sourceId}`;
  const replay = PAYMENT_LIFECYCLE_RUNS.find((run) => run.key === key);
  if (replay) return {...replay.result, replayed: true};
  payment.originalState = payment.originalState || payment.state || 'posted';
  payment.state = 'cancelled';
  payment.cancelledAt = date;
  payment.cancelledBy = sourceId;
  payment.cancellationReason = reason;
  payment.cancellation = {at: date, by: sourceId, sourceId, reason, allocations: (payment.allocations || []).map((allocation) => ({...allocation}))};
  payment.allocations = (payment.allocations || []).map((allocation) => allocation.releasedAt
    ? allocation
    : {...allocation, releasedAt: date, releaseReason: reason, releaseHistory: [...(allocation.releaseHistory || []), {date, reason}]});
  payment.history = [...(payment.history || []), {at: date, action: 'cancelled', by: sourceId, detail: reason}];
  releaseSettlementEvents({settlementId: payment.id, date, reason});
  const result = {ok: true, payment, previousState: payment.originalState};
  PAYMENT_LIFECYCLE_RUNS.push({key, paymentId: payment.id, sourceId, result});
  return result;
}

export function deletePaymentRecord(payment, {date, sourceId = '', reason = 'Logical deletion'} = {}) {
  if (!can('accounting', 'payments', 'delete')) return {ok: false, reason: 'The current user is not permitted to delete receipts or payments.'};
  if (!payment) return {ok: false, reason: 'Payment was not found.'};
  if (!date) return {ok: false, reason: 'A deletion effective date is required.'};
  if (payment.deleted) return {ok: true, replayed: true, payment};
  if (payment.state !== 'cancelled') return {ok: false, reason: 'Cancel the payment before deleting it. Posted cash and bank records are never physically removed.'};
  if (payment.cancelledAt && String(date) < String(payment.cancelledAt)) return {ok: false, reason: `A deletion dated ${date} cannot precede the cancellation dated ${payment.cancelledAt}.`};
  payment.deleted = true;
  payment.deletedAt = date;
  payment.deletedBy = sourceId;
  payment.deletionReason = reason;
  payment.history = [...(payment.history || []), {at: date, action: 'deleted', by: sourceId, detail: reason}];
  markSettlementDeleted({settlementId: payment.id, date, reason});
  return {ok: true, payment};
}
