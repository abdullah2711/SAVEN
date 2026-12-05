// Shared dependent-event chronology and capacity validation.
//
// A backdated event is allowed only when every later position remains valid.
// The helpers are deliberately independent of the browser UI so forms, POS,
// imports, Studio and integrations can use the same guard.
import {SETTLEMENT_EVENTS, SETTLEMENT_LIFECYCLE} from './settlement-events.js';

const EPS = 0.005;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function requireIsoDate(date, label = 'Transaction') {
  if (!ISO.test(String(date || ''))) throw new Error(`${label} needs a valid ISO effective date.`);
  return String(date);
}

export function requireEventChronology(date, dependencies = [], label = 'Transaction') {
  requireIsoDate(date, label);
  for (const dependency of dependencies) {
    if (dependency?.date && String(dependency.date) > String(date)) {
      throw new Error(`${label} dated ${date} cannot precede ${dependency.label || 'its source'} dated ${dependency.date}.`);
    }
  }
  return true;
}

export function validateDatedTimeline({date, dependencies = [], label = 'Transaction'} = {}) {
  requireEventChronology(date, dependencies, label);
  return '';
}

function lifecycleFor(eventId) {
  return SETTLEMENT_LIFECYCLE.filter((entry) => entry.eventId === eventId && ['release', 'delete'].includes(entry.type));
}

function effectiveAt(event, date) {
  if (String(event.date || '') > String(date)) return false;
  return !lifecycleFor(event.id).some((entry) => String(entry.date || '') <= String(date));
}

// Settlement capacity across the whole subsequent timeline. It answers the
// question a current-balance check cannot: if this allocation is inserted here,
// do any later allocations, advance applications or release events exceed the
// document's original net due?
export function settlementCapacityProblem({documentId, documentDate = '', netDue = 0, gross = 0, candidate = null} = {}) {
  if (!documentId) return 'A settlement capacity check needs a document identity.';
  const total = Number(netDue ?? gross) || 0;
  if (!(total > EPS)) return '';
  if (candidate) {
    if (!ISO.test(String(candidate.date || ''))) return 'The candidate settlement needs a valid effective date.';
    if (documentDate && String(candidate.date) < String(documentDate)) return `The settlement dated ${candidate.date} cannot precede ${documentId} dated ${documentDate}.`;
    if (!(Number(candidate.amount) > EPS)) return 'The candidate settlement amount must be greater than zero.';
  }
  const base = SETTLEMENT_EVENTS.filter((event) => event.documentId === documentId && ['allocation', 'advance-application'].includes(event.kind));
  const events = base.map((event) => ({...event, candidate: false}));
  if (candidate) events.push({id: 'CANDIDATE', documentId, kind: candidate.kind || 'allocation', amount: Number(candidate.amount), date: candidate.date, candidate: true});
  const dates = new Set(events.map((event) => event.date).filter(Boolean));
  for (const event of base) for (const lifecycle of lifecycleFor(event.id)) if (lifecycle.date) dates.add(lifecycle.date);
  if (documentDate) dates.add(documentDate);
  for (const date of [...dates].sort()) {
    const settled = Math.round(events
      .filter((event) => event.candidate ? String(event.date) <= String(date) : effectiveAt(event, date))
      .reduce((sum, event) => sum + (Number(event.amount) || 0), 0) * 100) / 100;
    if (settled > total + EPS) {
      return `${documentId} would be over-settled on ${date}: allocations and advance applications total ${settled.toFixed(2)} against a net due of ${total.toFixed(2)}.`;
    }
  }
  return '';
}

// Returned quantities must also be chronologically valid and cannot exceed the
// original document line or the document gross on any later date.
export function returnCapacityProblem({documentId, documentDate = '', gross = 0, returned = 0, candidate = null} = {}) {
  const total = Number(gross) || 0;
  if (!(total > EPS)) return '';
  if (candidate) {
    if (!ISO.test(String(candidate.date || ''))) return 'The return needs a valid effective date.';
    if (documentDate && String(candidate.date) < String(documentDate)) return `The return dated ${candidate.date} cannot precede ${documentId} dated ${documentDate}.`;
    if (!(Number(candidate.amount) > EPS)) return 'The return amount must be greater than zero.';
  }
  const after = Math.round((Number(returned || 0) + Number(candidate?.amount || 0)) * 100) / 100;
  if (after > total + EPS) return `Returns against ${documentId} total ${after.toFixed(2)}, above the original ${total.toFixed(2)}.`;
  return '';
}

export function settlementEventEffectiveAt(event, date) { return effectiveAt(event, date); }
