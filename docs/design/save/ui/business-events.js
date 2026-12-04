// Versioned business event outbox. Events are written with the effect and are
// the contract future Studio/integration consumers will read. The browser
// fixture retains them in session storage through the transaction registry;
// production delivery is defined in the backend handover.
import {registerFrozenArray, registerValue} from './transaction.js';

export const BUSINESS_EVENTS = [];
registerFrozenArray(BUSINESS_EVENTS, 'business-events');
let EVENT_SEQ = 0;
registerValue(() => EVENT_SEQ, (value) => { EVENT_SEQ = Number(value) || 0; }, 'business-event-sequence');
const stamp = () => '2026-12-05';
const hash = (value) => {
  let result = 0;
  const text = JSON.stringify(value ?? null);
  for (let index = 0; index < text.length; index += 1) result = ((result << 5) - result + text.charCodeAt(index)) | 0;
  return 'evt-' + Math.abs(result).toString(16).padStart(8, '0');
};

export function emitBusinessEvent({type, aggregateId = '', aggregateType = '', businessId = 'BIZ-NORTH', actor = '', origin = 'ui', source = {}, payload = {}, correctionOf = '', correlationId = '', causationId = ''} = {}) {
  if (!type) throw new Error('A business event needs a type.');
  const event = {
    id: 'EVT-' + String(++EVENT_SEQ).padStart(7, '0'),
    type,
    version: 1,
    businessId,
    aggregateId,
    aggregateType,
    actor,
    origin,
    source,
    payload,
    payloadHash: hash(payload),
    correctionOf,
    correlationId,
    causationId,
    occurredAt: stamp(),
    recordedAt: stamp(),
    status: 'ready',
  };
  BUSINESS_EVENTS.push(event);
  return event;
}

export function eventsFor(aggregateId) {
  return BUSINESS_EVENTS.filter((event) => event.aggregateId === aggregateId);
}

export function outboxReady() {
  return BUSINESS_EVENTS.filter((event) => event.status === 'ready');
}

export function markEventDelivered(id) {
  const event = BUSINESS_EVENTS.find((row) => row.id === id);
  if (event) event.status = 'delivered';
  return event || null;
}

export function businessEventCount() { return BUSINESS_EVENTS.length; }
