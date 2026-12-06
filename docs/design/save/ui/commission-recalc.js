// Commission lifecycle. Recognition sources, collection earning, recipient
// settlement, returns, cancellations, payment unallocation and recovery all
// read and write the allocation-level entitlement ledger. A customer receipt
// earns or settles a commission; it never pays the commission recipient.
import {COMMISSIONS, COMMISSION_PLANS} from './commission-store.js';
import {postingProblem, BUSINESS_TODAY} from './periods.js';
import {runTransaction, registerArray} from './transaction.js';
import {
  planOf, planSnapshot, commissionPlanSnapshot, commissionPlanKind, snapshotOf, amountFor,
  recipientAccount, recipientName, nextCommissionId, commissionRecord, postCommissionJournal,
  normalizeAllocations, commissionSummary, commissionRecoveryEvents, reconcileCommission,
  recoverCommissionEvent, adjustCommissionEntitlement, commissionAvailableForRecipient,
  allocationRecovered, clawbackCommission, COMMISSION_RECOVERY_EVENTS,
} from './commission-entitlement.js';

const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
const EPS = 0.005;
export const COMMISSION_RECALCULATION_RUNS = [];
registerArray(COMMISSION_RECALCULATION_RUNS, 'commission-recalculation-runs');

export {commissionPlanSnapshot, commissionPlanKind, commissionSummary, commissionRecoveryEvents, clawbackCommission, planOf, planSnapshot, snapshotOf, amountFor};

function assignmentEligible(snapshot, assignment, date) {
  if (snapshot.from && date < snapshot.from) return false;
  if (snapshot.to && date > snapshot.to) return false;
  if (snapshot.customerCodes?.length && !snapshot.customerCodes.includes(assignment.party)) return false;
  if (snapshot.partyGroups?.length && !snapshot.partyGroups.includes(assignment.partyGroup)) return false;
  return true;
}
function appendSettlement(commission, link) {
  commission.settlementLinks = [...(commission.settlementLinks || []), link];
  const active = commission.settlementLinks.filter((entry) => !entry.releasedAt).reduce((n, entry) => n + Number(entry.amount || 0), 0);
  commission.collectedAmount = money(Math.min(Number(commission.base) || 0, active));
  commission.settlementStatus = commission.collectedAmount >= (Number(commission.base) || 0) - EPS ? 'earned' : commission.collectedAmount > EPS ? 'partly-earned' : 'unsettled';
  if (commission.settlementStatus === 'earned') commission.earnedAmount = money(commission.amount);
}
function releaseSettlement(commission, paymentId, date, reason) {
  let changed = false;
  commission.settlementLinks = (commission.settlementLinks || []).map((entry) => {
    if (entry.paymentId !== paymentId || entry.releasedAt) return entry;
    changed = true;
    return {...entry, releasedAt: date, releaseReason: reason};
  });
  if (changed) appendSettlement(commission, {});
  return changed;
}
function findReplay(key) { return COMMISSION_RECALCULATION_RUNS.find((run) => run.key === key); }
function remember(key, result, fingerprint = '') { COMMISSION_RECALCULATION_RUNS.push({key, result, fingerprint}); return result; }

export function accrueCommissionForInvoice({invoiceId, base, party = '', date = BUSINESS_TODAY, employee = 'EMP-003', externalAgent = '', planCode = 'CP-SALES', sourceId = '', notes = ''} = {}) {
  if (!invoiceId) return {ok: false, reason: 'An invoice identity is required.'};
  if (!Number.isFinite(Number(base)) || Number(base) <= 0) return {ok: false, reason: 'A positive commission base is required.'};
  const plan = planOf(planCode);
  if (!plan.code) return {ok: false, reason: `Commission plan ${planCode} was not found.`};
  if (commissionPlanKind(plan) === 'collection') return {ok: true, deferred: true, commissionId: '', amount: 0, reason: 'Collection commission is earned from actual receipts, not invoice posting.'};
  const lock = postingProblem(date);
  if (lock) return {ok: false, reason: lock};
  const existing = COMMISSIONS.find((c) => c.sourceDocId === invoiceId && c.eventType === 'invoice' && c.plan === planCode && !c.reversedBy);
  if (existing) {
    if (money(existing.base) !== money(base)) return recalculateCommission({commissionId: existing.id, base, date, sourceId: sourceId || `INV-${invoiceId}-REBASE`, reason: 'Invoice base changed'});
    if ((employee || externalAgent) && (existing.employee !== (externalAgent ? '' : employee) || existing.externalAgent !== externalAgent)) {
      existing.history = [...(existing.history || []), {at: date, action: 'owner changed', by: sourceId || 'invoice', detail: `${existing.externalAgent || existing.employee} → ${externalAgent || employee}`}];
      existing.employee = externalAgent ? '' : employee;
      existing.externalAgent = externalAgent || '';
      existing.recipientName = recipientName(existing);
      existing.payrollTreatment = externalAgent ? 'external-payable' : 'earning';
    }
    return {ok: true, replayed: true, commissionId: existing.id, amount: existing.amount};
  }
  const amount = amountFor(planSnapshot(plan), base);
  if (!(amount > 0)) return {ok: false, reason: 'The commission calculates to zero.'};
  const id = nextCommissionId();
  let journal = '';
  try {
    runTransaction(() => {
      const record = commissionRecord({plan, employee, externalAgent, party, date, sourceDocId: invoiceId, eventType: 'invoice', source: 'INV-' + invoiceId, base, amount, recognition: 'accrued', settlementStatus: 'unsettled', notes: notes || `Accrued from invoice ${invoiceId}`});
      record.id = id;
      record.allocations = [{id: `${id}-A1`, invoiceId, paymentId: '', base: money(base), entitlement: amount, date}];
      journal = postCommissionJournal({id: 'COMM-ACC-' + id, date, amount, record, sourceId: invoiceId, reason: `accrual ${id}`});
      record.journalIds = journal ? [journal] : [];
      COMMISSIONS.push(record);
      reconcileCommission(record);
    }, 'commission-accrual');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {ok: true, commissionId: id, amount, journalId: journal};
}

export function applyCommissionForPayment({paymentId, allocations = [], assignments = [], date = BUSINESS_TODAY, sourceId = '', planCodes = []} = {}) {
  if (!paymentId) return {ok: false, reason: 'A payment identity is required.'};
  const lock = postingProblem(date);
  if (lock) return {ok: false, reason: lock};
  const clean = allocations.map((a) => ({invoiceId: a.invoiceId || a.id || a.documentId, amount: money(a.amount)})).filter((a) => a.invoiceId && a.amount > 0);
  const key = `payment|${paymentId}|${sourceId}`;
  const fingerprint = JSON.stringify({allocations: clean.map((a) => ({id: a.invoiceId, amount: a.amount})).sort((a, b) => a.id.localeCompare(b.id)), plans: [...planCodes].sort()});
  const replay = findReplay(key);
  if (replay) {
    if (replay.fingerprint && replay.fingerprint !== fingerprint) return {ok: false, reason: `Commission payment identity ${sourceId || paymentId} was already used for a different allocation payload.`};
    return {...replay.result, replayed: true};
  }
  const journalIds = [];
  const collectionIds = [];
  try {
    runTransaction(() => {
      for (const allocation of clean) {
        for (const commission of COMMISSIONS.filter((c) => c.sourceDocId === allocation.invoiceId && c.eventType === 'invoice' && !c.reversedBy)) {
          const alreadyLinked = (commission.settlementLinks || []).some((entry) => entry.paymentId === paymentId && !entry.releasedAt);
          if (alreadyLinked) continue;
          appendSettlement(commission, {paymentId, invoiceId: allocation.invoiceId, amount: allocation.amount, date, sourceId});
          commission.history = [...(commission.history || []), {at: date, action: 'collection', by: sourceId || paymentId, detail: `${allocation.amount} collected against ${allocation.invoiceId}`}];
        }
      }
      const assigned = new Map((assignments || []).filter((a) => a && a.invoiceId && a.planCode).map((a) => [a.invoiceId, a]));
      const groups = new Map();
      for (const allocation of clean) {
        const assignment = assigned.get(allocation.invoiceId);
        if (!assignment || planCodes.length && !planCodes.includes(assignment.planCode)) continue;
        const snapshot = assignment.planSnapshot || commissionPlanSnapshot(assignment.planCode);
        if (!snapshot || commissionPlanKind(snapshot) !== 'collection' || !assignmentEligible(snapshot, assignment, date)) continue;
        const employee = assignment.employee || '';
        const externalAgent = assignment.externalAgent || '';
        if (!employee && !externalAgent) continue;
        const groupKey = `${snapshot.code}|${employee}|${externalAgent}`;
        const group = groups.get(groupKey) || {snapshot, employee, externalAgent, party: assignment.party || '', base: 0, invoiceIds: [], allocations: [], links: []};
        group.base = money(group.base + allocation.amount);
        group.invoiceIds.push(allocation.invoiceId);
        group.allocations.push({...allocation, paymentId, date});
        group.links.push({paymentId, invoiceId: allocation.invoiceId, amount: allocation.amount, date, earned: true});
        groups.set(groupKey, group);
      }
      for (const group of groups.values()) {
        const existing = COMMISSIONS.find((c) => c.sourceDocId === paymentId && c.eventType === 'collection' && c.plan === group.snapshot.code && c.employee === group.employee && c.externalAgent === group.externalAgent && !c.reversedBy);
        if (existing) continue;
        const amount = amountFor(group.snapshot, group.base);
        if (!(amount > 0)) continue;
        const record = commissionRecord({plan: group.snapshot, employee: group.employee, externalAgent: group.externalAgent, party: group.party || '', date, sourceDocId: paymentId, eventType: 'collection', source: 'COL-' + paymentId, base: group.base, amount, recognition: 'earned', settlementStatus: 'earned', notes: `Collection commission from ${paymentId}`});
        record.invoiceIds = [...new Set(group.invoiceIds)];
        record.allocations = group.allocations.map((a) => ({...a}));
        record.settlementLinks = group.links;
        record.collectedAmount = group.base;
        record.earnedAmount = amount;
        normalizeAllocations(record);
        reconcileCommission(record);
        const journal = postCommissionJournal({id: 'COMM-COL-' + record.id, date, amount, record, sourceId: paymentId, reason: `collection earning ${record.id}`});
        record.journalIds = journal ? [journal] : [];
        COMMISSIONS.push(record);
        collectionIds.push(record.id);
        if (journal) journalIds.push(journal);
      }
    }, 'commission-payment-application');
  } catch (error) { return {ok: false, reason: error.message}; }
  const result = {ok: true, paymentId, allocations: clean.length, collectionIds, journalIds};
  remember(key, result, fingerprint);
  return result;
}

// Backward-compatible name: this records collection/settlement, not payment to
// the commission recipient.
export function settleCommissionsForPayment({paymentId, invoiceIds = [], date = BUSINESS_TODAY, sourceId = '', allocations = null} = {}) {
  const rows = allocations || invoiceIds.map((invoiceId) => ({invoiceId, amount: 0}));
  return applyCommissionForPayment({paymentId, allocations: rows.filter((a) => a.amount > 0), date, sourceId});
}

export function reverseCommissionsForPayment({paymentId, date = BUSINESS_TODAY, sourceId = '', reason = 'Payment cancelled'} = {}) {
  if (!paymentId) return {ok: false, reason: 'A payment identity is required.'};
  const lock = postingProblem(date);
  if (lock) return {ok: false, reason: lock};
  const key = `reverse-payment|${paymentId}|${sourceId}`;
  const fingerprint = JSON.stringify({paymentId, date, reason});
  const replay = findReplay(key);
  if (replay) {
    if (replay.fingerprint && replay.fingerprint !== fingerprint) return {ok: false, reason: `Payment recovery identity ${sourceId || paymentId} was already used for a different payload.`};
    return {...replay.result, replayed: true};
  }
  const journalIds = [];
  const links = [];
  try {
    runTransaction(() => {
      for (const commission of COMMISSIONS.filter((c) => c.eventType === 'invoice' && !c.reversedBy)) releaseSettlement(commission, paymentId, date, reason);
      const earned = COMMISSIONS.filter((c) => c.sourceDocId === paymentId && c.eventType === 'collection' && Number(c.amount) > 0);
      for (const original of earned) {
        const summary = commissionSummary(original);
        const requests = summary.allocations.filter((a) => a.paymentId === paymentId && a.remaining > EPS).map((a) => ({allocationId: a.id, amount: a.remaining, base: a.base}));
        if (!requests.length) {
          const eventKey = `${original.id}|payment-recovery|${paymentId}`;
          const existing = COMMISSIONS.find((c) => c.eventKey === eventKey);
          const prior = COMMISSION_RECOVERY_EVENTS.find((event) => event.key === eventKey);
          if (existing) links.push({original: original.id, recovery: existing.id});
          else if (prior) { /* zero event already retained; still a replay */ }
          else {
            const zero = recoverCommissionEvent({commission: original, eventType: 'payment-recovery', eventId: paymentId, correctionSource: paymentId, date, sourceId: sourceId || paymentId, reason, requests: [], id: `${original.id}-REC`});
            if (!zero.ok) throw new Error(zero.reason);
          }
          continue;
        }
        const result = recoverCommissionEvent({
          commission: original,
          eventType: 'payment-recovery',
          eventId: paymentId,
          correctionSource: paymentId,
          date,
          sourceId: sourceId || paymentId,
          reason,
          requests,
          id: `${original.id}-REC`,
          journalId: `COMM-REC-${original.id}`,
        });
        if (!result.ok) throw new Error(result.reason);
        if (result.recovery) {
          links.push({original: original.id, recovery: result.recovery.id});
          if (result.journalId) journalIds.push(result.journalId);
        }
      }
    }, 'commission-payment-recovery');
  } catch (error) { return {ok: false, reason: error.message}; }
  const result = {ok: true, paymentId, recovered: links.length, journalIds, links};
  remember(key, result, fingerprint);
  return result;
}

export function payCommissionToRecipient({commissionId, amount, date = BUSINESS_TODAY, cashAccount = '', sourceId = '', reason = 'Commission paid to recipient'} = {}) {
  const commission = COMMISSIONS.find((c) => c.id === commissionId);
  if (!commission) return {ok: false, reason: `Commission ${commissionId} was not found.`};
  if (!cashAccount) return {ok: false, reason: 'A cash or bank account is required.'};
  const lock = postingProblem(date);
  if (lock) return {ok: false, reason: lock};
  if (commission.date && String(date) < String(commission.date)) return {ok: false, reason: `A recipient payment dated ${date} cannot precede the commission earned on ${commission.date}.`};
  const value = money(amount);
  if (!(value > 0)) return {ok: false, reason: 'A positive recipient payment amount is required.'};
  const key = `pay-recipient|${commissionId}|${sourceId}`;
  const fingerprint = JSON.stringify({commissionId, amount: value, date, cashAccount});
  const replay = findReplay(key);
  if (replay) {
    if (replay.fingerprint && replay.fingerprint !== fingerprint) return {ok: false, reason: `Commission recipient payment identity ${sourceId || commissionId} was already used for a different amount or account.`};
    return {...replay.result, replayed: true};
  }
  const available = commissionAvailableForRecipient(commission);
  if (value > available + EPS) return {ok: false, reason: `The payment exceeds the ${available.toFixed(2)} unpaid commission balance.`};
  let journal = '';
  try {
    runTransaction(() => {
      journal = postCommissionJournal({id: 'COMM-PAY-' + commissionId + '-' + String((commission.journalIds || []).length + 1).padStart(2, '0'), date, amount: value, record: commission, sourceId: sourceId || commissionId, reason, cashAccount, payableOverride: commission.recipientAccount || ''});
      commission.paidAmount = money(Number(commission.paidAmount || 0) + value);
      const remaining = commissionSummary(commission).remaining;
      commission.paymentStatus = commission.paidAmount >= remaining - EPS ? 'paid' : 'partly-paid';
      commission.paidAt = date;
      commission.history = [...(commission.history || []), {at: date, action: 'recipient payment', by: sourceId || commissionId, detail: `${value} paid through ${cashAccount}`}];
      commission.journalIds = [...(commission.journalIds || []), journal];
      reconcileCommission(commission);
    }, 'commission-recipient-payment');
  } catch (error) { return {ok: false, reason: error.message}; }
  const result = {ok: true, commissionId, amount: value, journalId: journal, paidAmount: commission.paidAmount};
  remember(key, result, fingerprint);
  return result;
}

export function recalculateCommission({commissionId, base, date = BUSINESS_TODAY, sourceId = '', reason = 'Commission recalculation', actor = 'A. Rehman'} = {}) {
  const commission = COMMISSIONS.find((c) => c.id === commissionId);
  if (!commission) return {ok: false, reason: `Commission ${commissionId} was not found.`};
  const snapshot = snapshotOf(commission);
  if (!snapshot.code) return {ok: false, reason: `Commission plan ${commission.plan} was not found.`};
  if (!Number.isFinite(Number(base)) || Number(base) < 0) return {ok: false, reason: 'A valid non-negative commission base is required.'};
  const lock = postingProblem(date);
  if (lock) return {ok: false, reason: lock};
  const key = `${sourceId}|${commissionId}`;
  const expected = amountFor(snapshot, base);
  const previous = money(commission.amount);
  const replay = findReplay(key);
  if (replay) {
    if (money(replay.result.amount) === expected) return {...replay.result, replayed: true};
    return {ok: false, reason: `Commission correction identity ${sourceId || '(blank)'} was already used for a different amount. Use a new identity.`};
  }
  const result = adjustCommissionEntitlement({commission, base, amount: expected, date, sourceId, reason, actor});
  if (!result.ok) return result;
  remember(key, result, JSON.stringify({commissionId, base: expected}));
  return {ok: true, commissionId, ...result};
}

export function recoverCommissionForReturn({invoiceId, returnId, base, date = BUSINESS_TODAY, sourceId = '', reason = 'Sales return'} = {}) {
  if (!invoiceId || !returnId) return {ok: false, reason: 'Invoice and return identities are required.'};
  const linked = COMMISSIONS.filter((c) => (c.sourceDocId === invoiceId || (c.invoiceIds || []).includes(invoiceId)) && ['invoice', 'collection'].includes(c.eventType) && Number(c.amount) > 0);
  if (!linked.length) return {ok: true, invoiceId, returnId, recovered: 0, journalIds: [], journalId: ''};
  const groups = new Map();
  for (const original of linked) {
    const summary = commissionSummary(original);
    const allocations = summary.allocations.filter((a) => a.invoiceId === invoiceId);
    if (!allocations.length) continue;
    const snapshot = snapshotOf(original);
    const groupKey = `${snapshot.code}|${snapshot.version}|${original.employee || ''}|${original.externalAgent || ''}`;
    const group = groups.get(groupKey) || {snapshot, records: [], totalRemaining: 0};
    group.records.push({original, allocations});
    group.totalRemaining = money(group.totalRemaining + allocations.reduce((n, a) => n + a.remaining, 0));
    groups.set(groupKey, group);
  }
  let total = 0;
  const journals = [];
  try {
    runTransaction(() => {
      for (const group of groups.values()) {
        const target = Math.min(Math.abs(amountFor(group.snapshot, base)), group.totalRemaining);
        if (!(target > EPS)) {
          for (const record of group.records) {
            recoverCommissionEvent({
              commission: record.original,
              eventType: 'return',
              eventId: returnId,
              correctionSource: invoiceId,
              date,
              sourceId: sourceId || returnId,
              reason: `${reason} ${returnId}`,
              requests: [],
              id: `${record.original.id}-RET-${returnId}`,
            });
          }
          continue;
        }
        let allocated = 0;
        let remainingToAllocate = target;
        group.records.forEach((record, index) => {
          const isLast = index === group.records.length - 1;
          const recordRemaining = money(record.allocations.reduce((n, a) => n + a.remaining, 0));
          const recordTarget = isLast ? money(target - allocated) : money(target * recordRemaining / group.totalRemaining);
          allocated = money(allocated + recordTarget);
          let recordAllocated = 0;
          const requests = record.allocations.map((allocation, allocationIndex) => {
            const share = allocationIndex === record.allocations.length - 1
              ? money(recordTarget - recordAllocated)
              : money(recordTarget * allocation.remaining / recordRemaining);
            recordAllocated = money(recordAllocated + share);
            return {allocationId: allocation.id, amount: share, base: allocation.base};
          });
          const result = recoverCommissionEvent({
            commission: record.original,
            eventType: 'return',
            eventId: returnId,
            correctionSource: invoiceId,
            date,
            sourceId: sourceId || returnId,
            reason: `${reason} ${returnId}`,
            requests,
            id: `${record.original.id}-RET-${returnId}`,
            journalId: `COMM-RET-${returnId}-${record.original.id}`,
          });
          if (!result.ok) throw new Error(result.reason);
          if (result.recovery) {
            total = money(total + result.recovered);
            if (result.journalId) journals.push(result.journalId);
          }
        });
        remainingToAllocate = money(remainingToAllocate - target);
      }
    }, 'commission-return-recovery');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {ok: true, invoiceId, returnId, recovered: total, journalIds: journals, journalId: journals[0] || ''};
}

export function reverseCommissionForSource({sourceDocId, date = BUSINESS_TODAY, sourceId = '', reason = 'Source transaction cancelled', actor = 'A. Rehman'} = {}) {
  if (!sourceDocId) return {ok: false, reason: 'A source document identity is required.'};
  const lock = postingProblem(date);
  if (lock) return {ok: false, reason: lock};
  const key = `reverse|${sourceDocId}|${sourceId}`;
  const replay = findReplay(key);
  if (replay) return {...replay.result, replayed: true};
  const linked = COMMISSIONS.filter((c) => (c.sourceDocId === sourceDocId || (c.invoiceIds || []).includes(sourceDocId)) && ['invoice', 'collection'].includes(c.eventType) && Number(c.amount) > 0);
  if (!linked.length) return {ok: true, sourceDocId, reversed: 0, journalIds: []};
  const reversed = [];
  const journalIds = [];
  try {
    runTransaction(() => {
      for (const original of linked) {
        const summary = commissionSummary(original);
        const allocations = summary.allocations.filter((a) => a.invoiceId === sourceDocId && a.remaining > EPS);
        if (!allocations.length) {
          recoverCommissionEvent({commission: original, eventType: 'invoice-reversal', eventId: sourceDocId, correctionSource: sourceDocId, date, sourceId: sourceId || sourceDocId, reason: `${reason} ${sourceDocId}`, actor, requests: []});
          continue;
        }
        const result = recoverCommissionEvent({
          commission: original,
          eventType: 'invoice-reversal',
          eventId: sourceDocId,
          correctionSource: sourceDocId,
          date,
          sourceId: sourceId || sourceDocId,
          reason: `${reason} ${sourceDocId}`,
          actor,
          requests: allocations.map((a) => ({allocationId: a.id, amount: a.remaining, base: a.base})),
          id: `${original.id}-REV-${sourceDocId}`,
          journalId: `COMM-REV-${original.id}-${sourceDocId}`,
        });
        if (!result.ok) throw new Error(result.reason);
        if (result.recovery) {
          if (result.journalId) journalIds.push(result.journalId);
          reversed.push({original: original.id, reversal: result.recovery.id});
        }
      }
      remember(key, {ok: true, sourceDocId, reversed: reversed.length, journalIds, links: reversed}, JSON.stringify({sourceDocId, date, reason}));
    }, 'commission-reversal');
  } catch (error) { return {ok: false, reason: error.message}; }
  if (!reversed.length) return {ok: true, sourceDocId, reversed: 0, journalIds: []};
  return {ok: true, sourceDocId, reversed: reversed.length, journalIds, links: reversed};
}

// Aggregate reconciliation used by the commission register and tests: every
// positive commission reconciles to its allocations, and every recovery event
// is attributed to exactly the allocation it consumed.
export function commissionEntitlementReport() {
  const originals = COMMISSIONS.filter((c) => Number(c.amount) > 0 && !c.recoveryOf && !c.clawbackOf && !['return', 'invoice-reversal', 'payment-recovery', 'clawback'].includes(c.eventType));
  const rows = originals.map((commission) => {
    const summary = commissionSummary(commission);
    const events = commissionRecoveryEvents(commission);
    return {
      commissionId: commission.id,
      entitlement: summary.entitlement,
      recovered: summary.recovered,
      remaining: summary.remaining,
      paid: summary.paid,
      outstanding: summary.outstanding,
      allocations: summary.allocations,
      recoveryEvents: events.map((event) => ({id: event.id, amount: Math.abs(money(event.amount)), allocations: event.recoveryAllocations || []})),
    };
  });
  return {
    rows,
    entitlement: money(rows.reduce((n, r) => n + r.entitlement, 0)),
    recovered: money(rows.reduce((n, r) => n + r.recovered, 0)),
    remaining: money(rows.reduce((n, r) => n + r.remaining, 0)),
    paid: money(rows.reduce((n, r) => n + r.paid, 0)),
    outstanding: money(rows.reduce((n, r) => n + r.outstanding, 0)),
    unallocatedRecovery: money(COMMISSIONS.filter((c) => (c.recoveryOf || c.clawbackOf) && !rows.some((r) => r.commissionId === (c.recoveryOf || c.clawbackOf))).reduce((n, c) => n + Math.abs(money(c.amount)), 0)),
  };
}
