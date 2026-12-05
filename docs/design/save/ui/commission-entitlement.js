// Authoritative commission entitlement ledger.
//
// Every positive commission is represented by one or more invoice allocations.
// An allocation owns its entitlement, recovered amount and remaining amount.
// Returns, invoice cancellations, payment unallocations, manual clawbacks and
// recipient payments read and write this one ledger; no module recalculates a
// commission recoverable amount independently.
import {COMMISSIONS, COMMISSION_PLANS} from './commission-store.js';
import {postJournal} from './ledger-store.js';
import {accountSetting} from './settings-store.js';
import {registerArray} from './transaction.js';

const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
const EPS = 0.005;

export const COMMISSION_RECOVERY_EVENTS = [];
registerArray(COMMISSION_RECOVERY_EVENTS, 'commission-recovery-events');

export function planOf(code, version) {
  const plans = COMMISSION_PLANS.filter((p) => p.code === code);
  if (!plans.length) return {};
  if (version === undefined) return plans[0];
  return plans.find((p) => Number(p.version || 1) === Number(version)) || plans[0];
}

export function planSnapshot(plan) {
  return {
    code: plan.code, version: Number(plan.version || 1), name: plan.name || plan.code,
    basis: plan.basis, rate: Number(plan.rate || 0), metric: plan.metric || '',
    source: plan.source || '', employees: [...(plan.employees || [])],
    customerCodes: [...(plan.customerCodes || [])], partyGroups: [...(plan.partyGroups || [])],
    from: plan.from || '', to: plan.to || '',
  };
}

export function commissionPlanSnapshot(code, version) {
  const plan = planOf(code, version);
  return plan.code ? planSnapshot(plan) : null;
}

export function commissionPlanKind(codeOrPlan) {
  const plan = typeof codeOrPlan === 'string' ? planOf(codeOrPlan) : codeOrPlan;
  const text = `${plan.metric || ''} ${plan.source || ''}`.toLowerCase();
  if (/collection|receipt/.test(text)) return 'collection';
  if (/return|credit note/.test(text)) return 'recovery';
  if (/invoice|sales/.test(text)) return 'invoice';
  return 'other';
}

export function snapshotOf(commission) {
  if (commission.planSnapshot) return commission.planSnapshot;
  const plan = planOf(commission.plan, commission.planVersion);
  return planSnapshot(plan);
}

export function amountFor(snapshot, base) {
  const value = Number(base) || 0;
  return money(snapshot.basis === 'percent' ? value * Number(snapshot.rate || 0) / 100 : value * Number(snapshot.rate || 0));
}

export function recipientAccount() { return accountSetting('payroll', 'commissionPayableAccount', '205001'); }
export function recipientName(record) { return record.externalAgent || (record.employee || 'Unassigned recipient'); }

export function nextCommissionId() {
  const numbers = COMMISSIONS.map((c) => Number((String(c.id).match(/(\d+)$/) || [])[1]) || 0);
  return 'COM-2026-' + String((numbers.length ? Math.max(...numbers) : 0) + 1).padStart(3, '0');
}

export function commissionRecord({plan, employee = '', externalAgent = '', party = '', date, sourceDocId, eventType, source, base, amount, recognition, settlementStatus, notes}) {
  const snapshot = plan.code ? planSnapshot(plan) : planSnapshot(planOf(plan.code) || {});
  const external = Boolean(externalAgent);
  return {
    id: nextCommissionId(), employee: external ? '' : employee, externalAgent: externalAgent || '',
    recipientType: external ? 'external-agent' : 'employee', recipientName: external ? externalAgent : (employee || ''), party: party || '',
    recipientAccount: recipientAccount(), expenseAccount: accountSetting('payroll', 'commissionExpenseAccount', '502001'), plan: snapshot.code, planVersion: snapshot.version, planSnapshot: snapshot,
    period: date.slice(0, 7), metric: snapshot.metric, base: money(base), amount: money(amount),
    earnedAmount: recognition === 'earned' ? money(amount) : 0, collectedAmount: 0,
    paidAmount: 0, recoveredAmount: 0, entitlementAmount: money(amount), outstandingAmount: money(amount),
    source, sourceDocId, eventType, recognition, settlementStatus, paymentStatus: 'unpaid',
    payrollTreatment: external ? 'external-payable' : 'earning', date, status: 'approved', approvedBy: 'A. Rehman',
    notes: notes || '', history: [{at: date, action: recognition, by: sourceDocId || source, detail: notes || ''}],
    settlementLinks: [], journalIds: [], allocations: [],
  };
}

export function postCommissionJournal({id, date, amount, record, sourceId, reason, actor = 'A. Rehman', cashAccount = '', payableOverride = ''}) {
  if (Math.abs(amount) < EPS) return '';
  const expense = record?.expenseAccount || accountSetting('payroll', 'commissionExpenseAccount', '502001');
  const payable = payableOverride || record?.recipientAccount || recipientAccount();
  const party = recipientName(record || {});
  const lines = cashAccount
    ? amount > 0
      ? [{account: payable, party, debit: amount, credit: 0}, {account: cashAccount, party: '', debit: 0, credit: amount}]
      : [{account: cashAccount, party: '', debit: money(-amount), credit: 0}, {account: payable, party, debit: 0, credit: money(-amount)}]
    : amount > 0
      ? [{account: expense, party: '', debit: amount, credit: 0}, {account: payable, party, debit: 0, credit: amount}]
      : [{account: payable, party, debit: money(-amount), credit: 0}, {account: expense, party: '', debit: 0, credit: money(-amount)}];
  postJournal({id, date, narrative: `Commission ${reason}`, source: 'Commission lifecycle', subtype: 'Commission', reference: sourceId, actor, lines});
  return id;
}

function paymentIdOf(commission) {
  if (commission.eventType === 'collection') return commission.sourceDocId || '';
  const first = (commission.allocations || []).find((a) => a.paymentId);
  return first?.paymentId || '';
}

function invoiceIdOf(commission) {
  if (commission.sourceDocId && !/^(PAY|RCPT|COL)-/.test(String(commission.sourceDocId))) return commission.sourceDocId;
  const first = (commission.allocations || []).find((a) => a.invoiceId);
  return first?.invoiceId || (commission.eventType === 'invoice' ? String(commission.source || '').replace(/^INV-/, '') : '');
}

export function normalizeAllocations(commission) {
  if (!commission || commission.recoveryOf || commission.clawbackOf) return [];
  if (!(Number(commission.amount) > EPS)) return [];
  if (['return', 'invoice-reversal', 'payment-recovery', 'clawback'].includes(commission.eventType)) return [];
  const total = money(commission.amount);
  const sourceInvoice = invoiceIdOf(commission);
  const sourcePayment = paymentIdOf(commission);
  let rows = Array.isArray(commission.allocations) ? commission.allocations.filter((a) => a && typeof a === 'object') : [];
  if (!rows.length) {
    rows = [{
      invoiceId: sourceInvoice,
      paymentId: sourcePayment,
      base: Math.abs(Number(commission.base) || 0),
      date: commission.date,
    }];
  }
  const clean = rows.map((a, index) => ({
    ...a,
    id: a.id || `${commission.id}-A${index + 1}`,
    invoiceId: a.invoiceId || a.documentId || sourceInvoice || '',
    paymentId: a.paymentId || (commission.eventType === 'collection' ? sourcePayment : ''),
    base: money(a.base !== undefined ? a.base : a.amount),
    date: a.date || commission.date,
  }));
  const assigned = clean.every((a) => a.entitlement !== undefined);
  if (!assigned || Math.abs(clean.reduce((n, a) => n + Number(a.entitlement || 0), 0) - total) > EPS) {
    const weights = clean.map((a) => Math.abs(Number(a.base) || 0));
    const weightTotal = weights.reduce((n, w) => n + w, 0);
    let allocated = 0;
    clean.forEach((allocation, index) => {
      const entitlement = index === clean.length - 1
        ? money(total - allocated)
        : money(total * (weightTotal ? weights[index] / weightTotal : 1 / clean.length));
      allocation.entitlement = entitlement;
      allocated = money(allocated + entitlement);
    });
  }
  clean.forEach((a) => { a.entitlement = money(a.entitlement); });
  commission.allocations = clean;
  return clean;
}

export function commissionRecoveryEvents(commission) {
  if (!commission) return [];
  return COMMISSIONS.filter((c) => c.recoveryOf === commission.id || c.clawbackOf === commission.id);
}

function legacyDistribution(commission, event, allocations) {
  const amount = Math.abs(Number(event.amount) || 0);
  if (!(amount > EPS)) return [];
  const source = event.correctionSource || event.sourceDocId || '';
  let matching = allocations.filter((a) => (a.invoiceId && a.invoiceId === source) || (a.paymentId && a.paymentId === source));
  if (!matching.length && !source && allocations.length === 1) matching = allocations;
  if (!matching.length) return [];
  const weightTotal = matching.reduce((n, a) => n + Math.max(0, Number(a.entitlement || 0)), 0);
  let allocated = 0;
  return matching.map((allocation, index) => {
    const share = index === matching.length - 1
      ? money(amount - allocated)
      : money(amount * (weightTotal ? Number(allocation.entitlement || 0) / weightTotal : 1 / matching.length));
    allocated = money(allocated + share);
    return {allocationId: allocation.id, invoiceId: allocation.invoiceId, paymentId: allocation.paymentId, amount: share};
  });
}

function recoveryDistribution(commission, event) {
  if (Array.isArray(event.recoveryAllocations) && event.recoveryAllocations.length) return event.recoveryAllocations;
  return legacyDistribution(commission, event, normalizeAllocations(commission));
}

export function allocationRecovered(commission, allocation) {
  return money(commissionRecoveryEvents(commission).reduce((total, event) => {
    const rows = recoveryDistribution(commission, event);
    return total + rows.filter((row) => row.allocationId === allocation.id).reduce((n, row) => n + Math.abs(Number(row.amount) || 0), 0);
  }, 0));
}

export function commissionSummary(commission) {
  const allocations = normalizeAllocations(commission).map((allocation) => {
    const entitlement = money(allocation.entitlement);
    const recovered = allocationRecovered(commission, allocation);
    return {...allocation, entitlement, recovered, remaining: money(Math.max(0, entitlement - recovered))};
  });
  const entitlement = money(allocations.reduce((n, a) => n + a.entitlement, 0));
  const recovered = money(allocations.reduce((n, a) => n + a.recovered, 0));
  const paid = money(commission.paidAmount);
  const remaining = money(allocations.reduce((n, a) => n + a.remaining, 0));
  const outstanding = money(Math.max(0, remaining - paid));
  return {
    commissionId: commission.id,
    allocations,
    entitlement,
    recovered,
    paid,
    remaining,
    outstanding,
    fullyRecovered: entitlement > EPS && remaining <= EPS,
    recoveryEvents: commissionRecoveryEvents(commission),
  };
}

export function allocationRemaining(commission, allocation) {
  const normal = normalizeAllocations(commission).find((a) => a.id === allocation.id) || allocation;
  return money(Math.max(0, Number(normal.entitlement || 0) - allocationRecovered(commission, normal)));
}

export function reconcileCommission(commission) {
  const summary = commissionSummary(commission);
  commission.entitlementAmount = summary.entitlement;
  commission.recoveredAmount = summary.recovered;
  commission.outstandingAmount = summary.outstanding;
  commission.allocationRecoveries = {};
  for (const allocation of summary.allocations) {
    const key = allocation.invoiceId || allocation.paymentId || allocation.id;
    commission.allocationRecoveries[key] = money(Number(commission.allocationRecoveries[key] || 0) + allocation.recovered);
  }
  if (commission.recognition === 'earned') commission.earnedAmount = summary.entitlement;
  const events = summary.recoveryEvents;
  if (summary.fullyRecovered && events.length) {
    const last = events[events.length - 1];
    commission.reversedBy = commission.reversedBy || last.id;
    commission.reversedAt = commission.reversedAt || last.date;
    commission.reversalReason = commission.reversalReason || last.notes || 'Fully recovered';
  } else if (summary.remaining > EPS && commission.reversedBy) {
    delete commission.reversedBy;
    delete commission.reversedAt;
    delete commission.reversalReason;
  }
  return summary;
}

function allocateRequested(commission, requests) {
  const summary = commissionSummary(commission);
  const rows = [];
  for (const request of requests || []) {
    const allocation = summary.allocations.find((a) => a.id === request.allocationId);
    if (!allocation) continue;
    const requested = request.amount === undefined ? allocation.remaining : money(request.amount);
    const amount = money(Math.min(allocation.remaining, Math.max(0, requested)));
    if (amount > EPS) rows.push({allocation, amount, base: money(request.base !== undefined ? request.base : allocation.base)});
  }
  return rows;
}

// One recovery event for one original commission. The event records the exact
// amount recovered from every allocation, so a later event can never consume
// another invoice's entitlement.
export function recoverCommissionEvent({commission, eventType, eventId, correctionSource = '', date, sourceId = '', reason = '', actor = 'A. Rehman', requests = [], id = '', journalId = ''} = {}) {
  if (!commission) return {ok: false, reason: 'The original commission was not found.'};
  const key = `${commission.id}|${eventType}|${eventId}`;
  const existing = COMMISSIONS.find((c) => c.eventKey === key);
  const priorEvent = COMMISSION_RECOVERY_EVENTS.find((event) => event.key === key);
  if (!existing && priorEvent) {
    return {ok: true, replayed: true, recovery: null, recovered: money(priorEvent.amount), nothingToRecover: priorEvent.amount <= EPS};
  }
  if (existing) {
    if (requests.length) {
      const intended = money(requests.reduce((n, row) => n + Number(row.amount || 0), 0));
      if (intended > EPS && Math.abs(intended - Math.abs(money(existing.amount))) > EPS) {
        return {ok: false, reason: `Commission correction ${eventId} was already used for a different allocation payload.`};
      }
    }
    return {ok: true, replayed: true, recovery: existing, recovered: Math.abs(money(existing.amount))};
  }
  const rows = allocateRequested(commission, requests);
  const total = money(rows.reduce((n, row) => n + row.amount, 0));
  if (!(total > EPS)) {
    COMMISSION_RECOVERY_EVENTS.push({key, commissionId: commission.id, eventType, eventId, correctionSource: correctionSource || eventId, date, sourceId, amount: 0});
    return {ok: true, recovered: 0, recovery: null, nothingToRecover: true};
  }
  const recoveryId = id || `${commission.id}-${eventType.toUpperCase()}-${eventId}`;
  if (COMMISSIONS.some((c) => c.id === recoveryId)) return {ok: false, reason: `Commission recovery identity ${recoveryId} already exists with different content.`};
  const snapshot = snapshotOf(commission);
  const base = money(rows.reduce((n, row) => n + row.base, 0));
  const recovery = {
    ...commissionRecord({
      plan: {code: commission.plan, ...snapshot},
      employee: commission.employee || '',
      externalAgent: commission.externalAgent || '',
      party: commission.party || '',
      date,
      sourceDocId: sourceId || commission.sourceDocId || '',
      eventType,
      source: 'REC-' + (sourceId || eventId),
      base: -base,
      amount: -total,
      recognition: 'recoverable',
      settlementStatus: 'earned',
      notes: reason,
    }),
    id: recoveryId,
    recipientAccount: commission.recipientAccount || recipientAccount(),
    expenseAccount: commission.expenseAccount || accountSetting('payroll', 'commissionExpenseAccount', '502001'),
    recoveryOf: commission.id,
    clawbackOf: eventType === 'invoice-reversal' || eventType === 'clawback' ? commission.id : undefined,
    correctionSource: correctionSource || eventId,
    eventKey: key,
    recoveryAllocations: rows.map((row) => ({allocationId: row.allocation.id, invoiceId: row.allocation.invoiceId, paymentId: row.allocation.paymentId, amount: row.amount})),
    payrollTreatment: commission.externalAgent ? 'external-payable' : 'recovery',
  };
  const posted = ['approved', 'paid'].includes(commission.status)
    ? postCommissionJournal({
      id: journalId || `COMM-${eventType.toUpperCase()}-${recoveryId}`,
      date,
      amount: -total,
      record: commission,
      sourceId: sourceId || eventId,
      reason: `${eventType.replaceAll('-', ' ')} ${commission.id} ${sourceId || eventId}`,
      actor,
    })
    : '';
  if (posted) recovery.journalIds = [posted];
  COMMISSIONS.push(recovery);
  COMMISSION_RECOVERY_EVENTS.push({key, commissionId: commission.id, eventType, eventId, correctionSource: correctionSource || eventId, date, sourceId, amount: total, recoveryId});
  commission.history = [...(commission.history || []), {
    at: date,
    action: `${eventType.replaceAll('-', ' ')} recovery`,
    by: sourceId || eventId,
    detail: `${total} recovered from ${rows.map((row) => row.allocation.invoiceId || row.allocation.id).join(', ')}`,
  }];
  for (const row of rows) {
    if (eventType === 'payment-recovery') {
      row.allocation.releasedAt = date;
      row.allocation.releaseReason = reason;
    }
  }
  reconcileCommission(commission);
  return {ok: true, recovered: total, recovery, journalId: posted, rows};
}

export function clawbackCommission({commissionId, amount, date, sourceId = '', reason = 'Commission clawback', actor = 'A. Rehman'} = {}) {
  const commission = COMMISSIONS.find((c) => c.id === commissionId);
  if (!commission) return {ok: false, reason: `Commission ${commissionId} was not found.`};
  const summary = commissionSummary(commission);
  const total = amount === undefined ? summary.remaining : money(amount);
  if (!(total > EPS)) return {ok: true, recovered: 0, reason: 'Nothing remains to recover.'};
  if (total > summary.remaining + EPS) return {ok: false, reason: `The clawback exceeds the ${summary.remaining.toFixed(2)} remaining commission.`};
  let allocated = 0;
  const requests = summary.allocations.filter((a) => a.remaining > EPS).map((allocation, index, list) => {
    const share = index === list.length - 1 ? money(total - allocated) : money(total * allocation.remaining / summary.remaining);
    allocated = money(allocated + share);
    return {allocationId: allocation.id, amount: share};
  });
  const eventId = sourceId || `CLW-${date}`;
  const sequence = Math.max(0, ...COMMISSIONS.map((c) => Number((String(c.id).match(/^CLW-2026-(\d+)$/) || [])[1]) || 0)) + 1;
  return recoverCommissionEvent({
    commission, eventType: 'clawback', eventId, date, sourceId: eventId, reason, actor, requests,
    id: 'CLW-2026-' + String(sequence).padStart(3, '0'),
    journalId: 'COMM-CLW-' + String(sequence).padStart(3, '0'),
  });
}

export function adjustCommissionEntitlement({commission, base, amount, date, sourceId = '', reason = 'Commission recalculation', actor = 'A. Rehman'} = {}) {
  const summary = commissionSummary(commission);
  const nextAmount = money(amount);
  if (!(nextAmount >= 0)) return {ok: false, reason: 'A commission entitlement cannot be negative.'};
  if (summary.recovered > nextAmount + EPS) {
    return {ok: false, reason: `${summary.recovered.toFixed(2)} has already been recovered; the entitlement cannot be reduced below it.`};
  }
  const previous = money(commission.amount);
  const difference = money(nextAmount - previous);
  if (commission.originalAmount === undefined) commission.originalAmount = previous;
  if (commission.originalBase === undefined) commission.originalBase = Number(commission.base) || 0;
  const allocations = normalizeAllocations(commission);
  if (allocations.length) {
    const weights = allocations.map((a) => Math.abs(Number(a.base) || 0));
    const weightTotal = weights.reduce((n, w) => n + w, 0);
    let allocated = 0;
    allocations.forEach((allocation, index) => {
      const entitlement = index === allocations.length - 1
        ? money(nextAmount - allocated)
        : money(nextAmount * (weightTotal ? weights[index] / weightTotal : 1 / allocations.length));
      allocated = money(allocated + entitlement);
      allocation.entitlement = entitlement;
    });
    for (const allocation of allocations) {
      if (allocationRecovered(commission, allocation) > Number(allocation.entitlement) + EPS) {
        return {ok: false, reason: `Allocation ${allocation.id} has recovered more than its recalculated entitlement.`};
      }
    }
  }
  commission.history = [...(commission.history || []), {at: date, source: sourceId, reason, before: previous, after: nextAmount}];
  commission.base = Number(base);
  commission.amount = nextAmount;
  commission.effectiveAmount = nextAmount;
  if (commission.recognition === 'earned') commission.earnedAmount = nextAmount;
  const posted = Math.abs(difference) > EPS && ['approved', 'paid'].includes(commission.status)
    ? postCommissionJournal({id: 'COMM-ADJ-' + commission.id + '-' + (sourceId || 'CORRECTION'), date, amount: difference, record: commission, sourceId, reason, actor})
    : '';
  if (posted) commission.journalIds = [...(commission.journalIds || []), posted];
  reconcileCommission(commission);
  return {ok: true, previous, amount: nextAmount, difference, journalId: posted};
}

export function commissionAvailableForRecipient(commission) {
  const summary = commissionSummary(commission);
  return money(Math.max(0, summary.remaining - summary.paid));
}
