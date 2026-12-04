// Shared authoritative dated settlement/allocation events.
//
// Every effect that reduces or restores an open document is recorded as an
// effective-dated event. Reports, ageing, dashboards and printing read these
// events as at the reporting date; deleting or cancelling a later record does
// not rewrite an earlier financial position.
import {registerArray} from './transaction.js';
import {emitBusinessEvent} from './business-events.js';

export const SETTLEMENT_EVENTS = [];
registerArray(SETTLEMENT_EVENTS, 'settlement-events');
let EVENT_SEQ = 0;
const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const stamp = () => '2026-12-05';

export function recordSettlementEvent({kind = 'allocation', documentId, settlementId, advanceId = '', amount = 0, date, recordedAt = '', source = '', reference = '', releaseDate = '', deletedDate = ''} = {}) {
  if (!documentId && !advanceId) return null;
  if (!Number(amount)) return null;
  const event = {
    id: 'SET-' + String(++EVENT_SEQ).padStart(6, '0'),
    kind,
    documentId: documentId || '',
    settlementId: settlementId || '',
    advanceId: advanceId || '',
    amount: round2(amount),
    date: date || recordedAt || stamp(),
    recordedAt: recordedAt || date || stamp(),
    status: releaseDate ? 'released' : deletedDate ? 'deleted' : 'effective',
    releaseDate: releaseDate || '',
    deletedDate: deletedDate || '',
    reason: '',
    source,
    reference,
  };
  SETTLEMENT_EVENTS.push(event);
  emitBusinessEvent({type: 'settlement.' + event.kind + '.recorded', aggregateId: event.documentId || event.advanceId, aggregateType: 'settlement', source: {settlementId: event.settlementId}, payload: {eventId: event.id, kind: event.kind, amount: event.amount, date: event.date, status: event.status}});
  return event;
}

// One-time projection of the retained fixture/session stores. Events are the
// only read source afterwards; the stores remain the document history.
export function backfillSettlementEvents({payments = [], applications = [], returns = {sales: [], purchase: []}} = {}) {
  const seen = new Set(SETTLEMENT_EVENTS.map((event) => `${event.kind}|${event.settlementId}|${event.documentId}`));
  let index = 0;
  const add = (spec) => { const key = `${spec.kind}|${spec.settlementId || ''}|${spec.documentId || ''}|${spec.amount}|${spec.date}|${++index}`; if (seen.has(key)) return; seen.add(key); recordSettlementEvent(spec); };
  for (const payment of payments || []) {
    if (!payment || !payment.id) continue;
    const releaseDate = payment.state === 'cancelled' ? (payment.cancelledAt || stamp()) : '';
    const deletedDate = payment.deleted ? (payment.deletedAt || stamp()) : '';
    for (const allocation of payment.allocations || []) {
      const documentId = allocation.id || allocation.documentId || allocation.doc;
      if (!documentId) continue;
      add({kind: 'allocation', documentId, settlementId: payment.id, amount: allocation.amount, date: payment.date, recordedAt: payment.date, source: 'payment', reference: payment.reference, releaseDate, deletedDate});
    }
  }
  for (const application of applications || []) {
    add({kind: 'advance-application', advanceId: application.advanceId, documentId: application.docId, settlementId: application.id, amount: application.amount, date: application.date, recordedAt: application.date, source: 'advance', releaseDate: application.releasedAt || ''});
  }
  for (const kind of ['sales', 'purchase']) {
    for (const credit of returns?.[kind] || []) {
      if (!credit || !credit.invoiceId) continue;
      add({kind: 'return', documentId: credit.invoiceId, settlementId: credit.id, amount: credit.gross, date: credit.date, recordedAt: credit.date, source: 'return', reference: credit.reason});
    }
  }
  return SETTLEMENT_EVENTS.length;
}

export function releaseSettlementEvents({settlementId = '', documentId = '', date, reason = ''} = {}) {
  for (const event of SETTLEMENT_EVENTS) {
    if (event.releaseDate) continue;
    if (settlementId && event.settlementId !== settlementId) continue;
    if (documentId && event.documentId !== documentId) continue;
    if (!settlementId && !documentId) continue;
    event.status = 'released';
    event.releaseDate = date || stamp();
    event.reason = reason;
    emitBusinessEvent({type: 'settlement.event.released', aggregateId: event.documentId || event.advanceId, aggregateType: 'settlement', source: {settlementId: event.settlementId}, payload: {eventId: event.id, releaseDate: event.releaseDate, reason}});
  }
}

export function markSettlementDeleted({settlementId, date, reason = ''} = {}) {
  for (const event of SETTLEMENT_EVENTS) {
    if (event.settlementId !== settlementId) continue;
    event.status = 'deleted';
    event.deletedDate = date || stamp();
    event.reason = reason;
    emitBusinessEvent({type: 'settlement.event.deleted', aggregateId: event.documentId || event.advanceId, aggregateType: 'settlement', source: {settlementId: event.settlementId}, payload: {eventId: event.id, deletedDate: event.deletedDate, reason}});
  }
}

const effective = (event, asOf) => String(event.date || '') <= asOf
  && (!event.releaseDate || String(event.releaseDate) > asOf)
  && (!event.deletedDate || String(event.deletedDate) > asOf);

export function effectiveSettlementEvents(documentId, asOf = '9999-12-31') {
  return SETTLEMENT_EVENTS.filter((event) => event.documentId === documentId && effective(event, asOf));
}

export function allocatedAt(documentId, asOf = '9999-12-31') {
  return round2(SETTLEMENT_EVENTS.filter((event) => event.documentId === documentId && event.kind === 'allocation' && effective(event, asOf)).reduce((sum, event) => sum + event.amount, 0));
}

export function returnedAt(documentId, asOf = '9999-12-31') {
  return round2(SETTLEMENT_EVENTS.filter((event) => event.documentId === documentId && event.kind === 'return' && effective(event, asOf)).reduce((sum, event) => sum + event.amount, 0));
}

export function advanceAppliedAt(advanceId, asOf = '9999-12-31') {
  return round2(SETTLEMENT_EVENTS.filter((event) => event.advanceId === advanceId && event.kind === 'advance-application' && effective(event, asOf)).reduce((sum, event) => sum + event.amount, 0));
}

export function settlementHistory(documentId) {
  return SETTLEMENT_EVENTS.filter((event) => event.documentId === documentId).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.id.localeCompare(b.id));
}

export function settlementEventCount() { return SETTLEMENT_EVENTS.length; }
