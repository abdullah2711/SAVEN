// Shared authoritative dated settlement/allocation ledger.
//
// Original events are immutable. Release and deletion are separate, dated
// lifecycle evidence. Reports project the position as at a date from both
// arrays, so a later correction never rewrites an earlier financial position.
import {registerFrozenArray, registerValue} from './transaction.js';
import {emitBusinessEvent} from './business-events.js';

export const SETTLEMENT_EVENTS = [];
registerFrozenArray(SETTLEMENT_EVENTS, 'settlement-events');
export const SETTLEMENT_LIFECYCLE = [];
registerFrozenArray(SETTLEMENT_LIFECYCLE, 'settlement-lifecycle');

let EVENT_SEQ = 0;
let LIFECYCLE_SEQ = 0;
registerValue(() => EVENT_SEQ, (value) => { EVENT_SEQ = Number(value) || 0; }, 'settlement-event-sequence');
registerValue(() => LIFECYCLE_SEQ, (value) => { LIFECYCLE_SEQ = Number(value) || 0; }, 'settlement-lifecycle-sequence');
const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const stamp = () => '2026-12-05';

const makeEvent = (spec) => Object.freeze({
  id: 'SET-' + String(++EVENT_SEQ).padStart(6, '0'),
  sourceKey: spec.sourceKey || '',
  kind: spec.kind || 'allocation',
  documentId: spec.documentId || '',
  settlementId: spec.settlementId || '',
  allocationId: spec.allocationId || '',
  advanceId: spec.advanceId || '',
  amount: round2(spec.amount),
  date: spec.date || spec.recordedAt || stamp(),
  recordedAt: spec.recordedAt || spec.date || stamp(),
  source: spec.source || '',
  reference: spec.reference || '',
});

function addLifecycle(event, type, date, reason = '', actor = '') {
  const lifecycle = Object.freeze({
    id: 'SETL-' + String(++LIFECYCLE_SEQ).padStart(6, '0'),
    eventId: event.id,
    type,
    date: date || stamp(),
    reason,
    actor,
    recordedAt: stamp(),
  });
  SETTLEMENT_LIFECYCLE.push(lifecycle);
  emitBusinessEvent({
    type: type === 'delete' ? 'settlement.event.deleted' : 'settlement.event.released',
    aggregateId: event.documentId || event.advanceId,
    aggregateType: 'settlement',
    source: {settlementId: event.settlementId, eventId: event.id},
    payload: {eventId: event.id, date: lifecycle.date, reason, type},
  });
  return lifecycle;
}

export function recordSettlementEvent({sourceKey = '', kind = 'allocation', documentId, settlementId, allocationId = '', advanceId = '', amount = 0, date, recordedAt = '', source = '', reference = '', releaseDate = '', deletedDate = ''} = {}) {
  if (!documentId && !advanceId) return null;
  if (!Number(amount)) return null;
  if (allocationId) {
    const existing = SETTLEMENT_EVENTS.find((event) => event.allocationId === allocationId && event.kind === kind);
    if (existing) return existing;
  }
  if (sourceKey) {
    const existing = SETTLEMENT_EVENTS.find((event) => event.sourceKey === sourceKey);
    if (existing) return existing;
  }
  const event = makeEvent({sourceKey, kind, documentId, settlementId, allocationId, advanceId, amount, date, recordedAt, source, reference});
  SETTLEMENT_EVENTS.push(event);
  emitBusinessEvent({type: 'settlement.' + event.kind + '.recorded', aggregateId: event.documentId || event.advanceId, aggregateType: 'settlement', source: {settlementId: event.settlementId}, payload: {eventId: event.id, kind: event.kind, amount: event.amount, date: event.date}});
  if (releaseDate) addLifecycle(event, 'release', releaseDate, 'Backfilled from cancelled record');
  if (deletedDate) addLifecycle(event, 'delete', deletedDate, 'Backfilled from deleted record');
  return event;
}

// Idempotent projection of retained fixture/session stores. A stable sourceKey
// prevents duplicate events when projections are rebuilt.
export function backfillSettlementEvents({payments = [], applications = [], returns = {sales: [], purchase: []}} = {}) {
  for (const payment of payments || []) {
    if (!payment || !payment.id) continue;
    (payment.allocations || []).forEach((allocation, index) => {
      const documentId = allocation.id || allocation.documentId || allocation.doc;
      if (!documentId) return;
      const event = recordSettlementEvent({
        sourceKey: `payment|${payment.id}|${documentId}|${index}`,
        kind: 'allocation', documentId, settlementId: payment.id, allocationId: allocation.allocationId || `ALC-LEGACY-${payment.id}-${index}`, amount: allocation.amount,
        date: payment.date, recordedAt: payment.date, source: 'payment', reference: payment.reference,
        deletedDate: payment.deleted ? (payment.deletedAt || stamp()) : '',
      });
      const releases = allocation.releaseHistory?.length
        ? allocation.releaseHistory
        : allocation.releasedAt ? [{date: allocation.releasedAt, reason: allocation.releaseReason || 'Allocation released'}]
          : payment.state === 'cancelled' ? [{date: payment.cancelledAt || stamp(), reason: payment.cancellationReason || 'Payment cancelled'}] : [];
      for (const release of releases) {
        if (!event || !release?.date) continue;
        if (SETTLEMENT_LIFECYCLE.some((entry) => entry.eventId === event.id && entry.type === 'release' && entry.date === release.date)) continue;
        releaseSettlementEvents({settlementId: payment.id, documentId, date: release.date, reason: release.reason || 'Allocation released'});
      }
    });
  }
  for (const application of applications || []) {
    if (!application?.advanceId && !application?.docId) continue;
    const event = recordSettlementEvent({
      sourceKey: `advance-application|${application.id || application.advanceId + '|' + application.docId + '|' + application.date}`,
      kind: 'advance-application', advanceId: application.advanceId, documentId: application.docId,
      settlementId: application.id, amount: application.amount, date: application.date,
      recordedAt: application.date, source: 'advance',
    });
    const releases = application.releaseHistory?.length
      ? application.releaseHistory
      : (application.releasedAt ? [{date: application.releasedAt, reason: application.releaseReason || 'Advance released'}] : []);
    for (const release of releases) {
      if (!release?.date || !event) continue;
      if (SETTLEMENT_LIFECYCLE.some((entry) => entry.eventId === event.id && entry.type === 'release' && entry.date === release.date)) continue;
      releaseSettlementEvents({settlementId: application.id, date: release.date, reason: release.reason || 'Advance released'});
    }
  }
  for (const kind of ['sales', 'purchase']) {
    for (const credit of returns?.[kind] || []) {
      if (!credit || !credit.invoiceId) continue;
      recordSettlementEvent({
        sourceKey: `return|${credit.id}`,
        kind: 'return', documentId: credit.invoiceId, settlementId: credit.id,
        amount: credit.gross, date: credit.date, recordedAt: credit.date, source: 'return', reference: credit.reason,
      });
    }
  }
  return SETTLEMENT_EVENTS.length;
}

function lifecycleFor(eventId) {
  return SETTLEMENT_LIFECYCLE.filter((entry) => entry.eventId === eventId);
}
function releasedBy(event, asOf) {
  return lifecycleFor(event.id).some((entry) => ['release', 'delete'].includes(entry.type) && String(entry.date) <= asOf);
}

export function releaseSettlementEvents({settlementId = '', documentId = '', advanceId = '', date, reason = '', actor = ''} = {}) {
  if (!settlementId && !documentId && !advanceId) return;
  for (const event of SETTLEMENT_EVENTS) {
    if (settlementId && event.settlementId !== settlementId) continue;
    if (documentId && event.documentId !== documentId) continue;
    if (advanceId && event.advanceId !== advanceId) continue;
    const targetDate = date || stamp();
    if (lifecycleFor(event.id).some((entry) => entry.type === 'release' && entry.date === targetDate)) continue;
    addLifecycle(event, 'release', targetDate, reason, actor);
  }
}

export function markSettlementDeleted({settlementId, date, reason = '', actor = ''} = {}) {
  for (const event of SETTLEMENT_EVENTS) {
    if (event.settlementId !== settlementId) continue;
    const targetDate = date || stamp();
    if (lifecycleFor(event.id).some((entry) => entry.type === 'delete' && entry.date === targetDate)) continue;
    addLifecycle(event, 'delete', targetDate, reason, actor);
  }
}

const effective = (event, asOf) => String(event.date || '') <= asOf && !releasedBy(event, asOf);

export function effectiveSettlementEvents(documentId, asOf = '9999-12-31') {
  return SETTLEMENT_EVENTS.filter((event) => event.documentId === documentId && effective(event, asOf));
}

const sumKind = (documentId, kinds, asOf) => round2(SETTLEMENT_EVENTS
  .filter((event) => event.documentId === documentId && kinds.includes(event.kind) && effective(event, asOf))
  .reduce((sum, event) => sum + event.amount, 0));

export function allocatedAt(documentId, asOf = '9999-12-31') {
  return sumKind(documentId, ['allocation'], asOf);
}

// Invoice settlement includes cash allocations and advance applications.
export function settledAt(documentId, asOf = '9999-12-31') {
  return sumKind(documentId, ['allocation', 'advance-application'], asOf);
}

export function advanceAppliedToDocumentAt(documentId, asOf = '9999-12-31') {
  return sumKind(documentId, ['advance-application'], asOf);
}

export function returnedAt(documentId, asOf = '9999-12-31') {
  return sumKind(documentId, ['return'], asOf);
}

export function unallocatedAt(payment, asOf = '9999-12-31') {
  if (!payment) return 0;
  const allocated = round2(SETTLEMENT_EVENTS.filter((event) => event.settlementId === payment.id && event.kind === 'allocation' && effective(event, asOf)).reduce((sum, event) => sum + event.amount, 0));
  return round2(Math.max(0, Number(payment.amount || 0) - allocated));
}

export function advanceAppliedAt(advanceId, asOf = '9999-12-31') {
  return round2(SETTLEMENT_EVENTS.filter((event) => event.advanceId === advanceId && event.kind === 'advance-application' && effective(event, asOf)).reduce((sum, event) => sum + event.amount, 0));
}

export function settlementHistory(documentId) {
  return {
    events: SETTLEMENT_EVENTS.filter((event) => event.documentId === documentId).slice(),
    lifecycle: SETTLEMENT_LIFECYCLE.filter((entry) => SETTLEMENT_EVENTS.some((event) => event.id === entry.eventId && event.documentId === documentId)).slice(),
  };
}

export function settlementEventCount() { return SETTLEMENT_EVENTS.length; }
export function settlementLifecycleCount() { return SETTLEMENT_LIFECYCLE.length; }
