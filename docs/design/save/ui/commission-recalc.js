// Commission lifecycle. Recognition sources, collection earning, recipient
// settlement and recovery are separate events. A customer receipt earns or
// settles a commission; it never pays the commission recipient.
import {COMMISSIONS, COMMISSION_PLANS} from './hrm.js';
import {postJournal} from './ledger-store.js';
import {postingProblem, BUSINESS_TODAY} from './periods.js';
import {accountSetting} from './settings-store.js';
import {runTransaction, registerArray} from './transaction.js';

const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const COMMISSION_RECALCULATION_RUNS = [];
registerArray(COMMISSION_RECALCULATION_RUNS, 'commission-recalculation-runs');

function planOf(code, version) {
  const plans = COMMISSION_PLANS.filter((p) => p.code === code);
  if (!plans.length) return {};
  if (version === undefined) return plans[0];
  return plans.find((p) => Number(p.version || 1) === Number(version)) || plans[0];
}
export function commissionPlanSnapshot(code, version) { const plan = planOf(code, version); return plan.code ? planSnapshot(plan) : null; }
export function commissionPlanKind(codeOrPlan) { const plan = typeof codeOrPlan === 'string' ? planOf(codeOrPlan) : codeOrPlan; const text = `${plan.metric || ''} ${plan.source || ''}`.toLowerCase(); if (/collection|receipt/.test(text)) return 'collection'; if (/return|credit note/.test(text)) return 'recovery'; if (/invoice|sales/.test(text)) return 'invoice'; return 'other'; }
function planSnapshot(plan) {
  return {code: plan.code, version: Number(plan.version || 1), name: plan.name || plan.code, basis: plan.basis, rate: Number(plan.rate || 0), metric: plan.metric || '', source: plan.source || '', employees: [...(plan.employees || [])], customerCodes: [...(plan.customerCodes || [])], partyGroups: [...(plan.partyGroups || [])], from: plan.from || '', to: plan.to || ''};
}
function snapshotOf(commission) {
  if (commission.planSnapshot) return commission.planSnapshot;
  const plan = planOf(commission.plan, commission.planVersion);
  return planSnapshot(plan);
}
function assignmentEligible(snapshot, assignment, date) {
  if (snapshot.from && date < snapshot.from) return false;
  if (snapshot.to && date > snapshot.to) return false;
  if (snapshot.customerCodes?.length && !snapshot.customerCodes.includes(assignment.party)) return false;
  if (snapshot.partyGroups?.length && !snapshot.partyGroups.includes(assignment.partyGroup)) return false;
  return true;
}
function amountFor(snapshot, base) {
  const value = Number(base) || 0;
  return money(snapshot.basis === 'percent' ? value * Number(snapshot.rate || 0) / 100 : value * Number(snapshot.rate || 0));
}
function recipientAccount() { return accountSetting('payroll', 'commissionPayableAccount', '205001'); }
function recipientName(record) { return record.externalAgent || (record.employee || 'Unassigned recipient'); }
function postCommission({id, date, amount, record, sourceId, reason, actor = 'A. Rehman', cashAccount = '', payableOverride = ''}) {
  if (Math.abs(amount) < 0.005) return '';
  const expense = accountSetting('payroll', 'commissionExpenseAccount', '502001');
  const payable = payableOverride || recipientAccount();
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
function nextCommissionId() {
  const numbers = COMMISSIONS.map((c) => Number((String(c.id).match(/(\d+)$/) || [])[1]) || 0);
  return 'COM-2026-' + String((numbers.length ? Math.max(...numbers) : 0) + 1).padStart(3, '0');
}
function newRecord({plan, employee = '', externalAgent = '', party = '', date, sourceDocId, eventType, source, base, amount, recognition, settlementStatus, notes}) {
  const snapshot = planSnapshot(plan);
  const external = Boolean(externalAgent);
  return {
    id: nextCommissionId(), employee: external ? '' : employee, externalAgent: externalAgent || '',
    recipientType: external ? 'external-agent' : 'employee', recipientName: external ? externalAgent : (employee || ''), party: party || '',
    recipientAccount: recipientAccount(), plan: snapshot.code, planVersion: snapshot.version, planSnapshot: snapshot,
    period: date.slice(0, 7), metric: snapshot.metric, base: money(base), amount: money(amount),
    earnedAmount: recognition === 'earned' ? money(amount) : 0, collectedAmount: 0,
    paidAmount: 0, recoveredAmount: 0,
    source, sourceDocId, eventType, recognition, settlementStatus, paymentStatus: 'unpaid',
    payrollTreatment: external ? 'external-payable' : 'earning', date, status: 'approved', approvedBy: 'A. Rehman',
    notes: notes || '', history: [{at: date, action: recognition, by: sourceDocId || source, detail: notes || ''}],
    settlementLinks: [], journalIds: [],
  };
}
function appendSettlement(commission, link) {
  commission.settlementLinks = [...(commission.settlementLinks || []), link];
  const active = commission.settlementLinks.filter((entry) => !entry.releasedAt).reduce((n, entry) => n + Number(entry.amount || 0), 0);
  commission.collectedAmount = money(Math.min(Number(commission.base) || 0, active));
  commission.settlementStatus = commission.collectedAmount >= (Number(commission.base) || 0) - 0.005 ? 'earned' : commission.collectedAmount > 0.005 ? 'partly-earned' : 'unsettled';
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
function recoveryRemaining(original) {
  const recovered = COMMISSIONS.filter((c) => c.recoveryOf === original.id || c.clawbackOf === original.id).reduce((n, c) => n + Math.abs(Number(c.amount) || 0), 0);
  return money(Math.abs(Number(original.amount) || 0) - recovered);
}
function allocationRecovered(original, sourceDocId) {
  return money(COMMISSIONS.filter((c) => (c.recoveryOf === original.id || c.clawbackOf === original.id) && (c.correctionSource === sourceDocId || c.sourceDocId === sourceDocId)).reduce((n, c) => n + Math.abs(Number(c.amount) || 0), 0));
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
      const record = newRecord({plan, employee, externalAgent, party, date, sourceDocId: invoiceId, eventType: 'invoice', source: 'INV-' + invoiceId, base, amount, recognition: 'accrued', settlementStatus: 'unsettled', notes: notes || `Accrued from invoice ${invoiceId}`});
      record.id = id;
      journal = postCommission({id: 'COMM-ACC-' + id, date, amount, record, sourceId: invoiceId, reason: `accrual ${id}`});
      record.journalIds = journal ? [journal] : [];
      COMMISSIONS.push(record);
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
        const key = `${snapshot.code}|${employee}|${externalAgent}`;
        const group = groups.get(key) || {snapshot, employee, externalAgent, party: assignment.party || '', base: 0, invoiceIds: [], allocations: [], links: []};
        group.base = money(group.base + allocation.amount);
        group.invoiceIds.push(allocation.invoiceId);
        group.allocations.push({...allocation, paymentId});
        group.links.push({paymentId, invoiceId: allocation.invoiceId, amount: allocation.amount, date, earned: true});
        groups.set(key, group);
      }
      for (const group of groups.values()) {
        const existing = COMMISSIONS.find((c) => c.sourceDocId === paymentId && c.eventType === 'collection' && c.plan === group.snapshot.code && c.employee === group.employee && c.externalAgent === group.externalAgent && !c.reversedBy);
        if (existing) continue;
        const amount = amountFor(group.snapshot, group.base);
        if (!(amount > 0)) continue;
        const record = newRecord({plan: group.snapshot, employee: group.employee, externalAgent: group.externalAgent, party: group.party || '', date, sourceDocId: paymentId, eventType: 'collection', source: 'COL-' + paymentId, base: group.base, amount, recognition: 'earned', settlementStatus: 'earned', notes: `Collection commission from ${paymentId}`});
        record.invoiceIds = [...new Set(group.invoiceIds)];
        record.allocations = group.allocations;
        record.settlementLinks = group.links;
        record.collectedAmount = group.base;
        record.earnedAmount = amount;
        const journal = postCommission({id: 'COMM-COL-' + record.id, date, amount, record, sourceId: paymentId, reason: `collection earning ${record.id}`});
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
      const earned = COMMISSIONS.filter((c) => c.sourceDocId === paymentId && c.eventType === 'collection' && !c.reversedBy && Number(c.amount) > 0);
      for (const original of earned) {
        const id = original.id + '-REC';
        if (COMMISSIONS.some((c) => c.id === id)) { links.push({original: original.id, recovery: id}); continue; }
        const remaining = recoveryRemaining(original);
        if (!(remaining > 0.005)) { original.reversedBy = id; original.reversedAt = date; original.reversalReason = reason; continue; }
        const recovery = {
          ...newRecord({plan: {code: original.plan, ...snapshotOf(original)}, employee: original.employee || '', externalAgent: original.externalAgent || '', date, sourceDocId: paymentId, eventType: 'payment-recovery', source: 'REC-' + paymentId, base: -Math.abs(Number(original.base) || 0), amount: -remaining, recognition: 'recoverable', settlementStatus: 'earned', notes: reason}),
          id, recoveryOf: original.id, payrollTreatment: original.externalAgent ? 'external-payable' : 'recovery',
        };
        COMMISSIONS.push(recovery);
        const journal = postCommission({id: 'COMM-REC-' + original.id, date, amount: recovery.amount, record: original, sourceId: sourceId || paymentId, reason: `recovery ${original.id}`});
        if (journal) journalIds.push(journal);
        original.settlementStatus = 'reversed';
        original.reversedBy = id;
        original.reversedAt = date;
        original.reversalReason = reason;
        original.history = [...(original.history || []), {at: date, action: 'recovery', by: sourceId || paymentId, detail: reason}];
        links.push({original: original.id, recovery: id});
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
  const available = money(Math.abs(Number(commission.amount) || 0) - Number(commission.paidAmount || 0) - Number(commission.recoveredAmount || 0));
  const value = money(amount);
  if (!(value > 0) || value > available + 0.005) return {ok: false, reason: `The payment exceeds the ${available.toFixed(2)} unpaid commission balance.`};
  const key = `pay-recipient|${commissionId}|${sourceId}`;
  const fingerprint = JSON.stringify({commissionId, amount: value, date, cashAccount});
  const replay = findReplay(key);
  if (replay) {
    if (replay.fingerprint && replay.fingerprint !== fingerprint) return {ok: false, reason: `Commission recipient payment identity ${sourceId || commissionId} was already used for a different amount or account.`};
    return {...replay.result, replayed: true};
  }
  let journal = '';
  try {
    runTransaction(() => {
      journal = postCommission({id: 'COMM-PAY-' + commissionId + '-' + String((commission.journalIds || []).length + 1).padStart(2, '0'), date, amount: value, record: commission, sourceId: sourceId || commissionId, reason, cashAccount, payableOverride: commission.recipientAccount || ''});
      commission.paidAmount = money(Number(commission.paidAmount || 0) + value);
      commission.paymentStatus = commission.paidAmount >= available - 0.005 ? 'paid' : 'partly-paid';
      commission.paidAt = date;
      commission.history = [...(commission.history || []), {at: date, action: 'recipient payment', by: sourceId || commissionId, detail: `${value} paid through ${cashAccount}`}];
      commission.journalIds = [...(commission.journalIds || []), journal];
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
  const difference = money(expected - previous);
  const replay = findReplay(key);
  if (replay) {
    if (money(replay.result.amount) === expected) return {...replay.result, replayed: true};
    return {ok: false, reason: `Commission correction identity ${sourceId || '(blank)'} was already used for a different amount. Use a new identity.`};
  }
  if (Math.abs(difference) < 0.005) return {ok: true, commissionId, amount: previous, difference: 0, journalId: ''};
  let journal = '';
  try {
    runTransaction(() => {
      if (commission.originalAmount === undefined) commission.originalAmount = previous;
      if (commission.originalBase === undefined) commission.originalBase = Number(commission.base) || 0;
      commission.history = [...(commission.history || []), {at: date, source: sourceId, reason, before: previous, after: expected}];
      commission.base = Number(base);
      commission.amount = expected;
      commission.effectiveAmount = expected;
      if (commission.recognition === 'earned') commission.earnedAmount = expected;
      if (['approved', 'paid'].includes(commission.status)) journal = postCommission({id: 'COMM-ADJ-' + (sourceId || commissionId), date, amount: difference, record: commission, sourceId, reason, actor});
      if (journal) commission.journalIds = [...(commission.journalIds || []), journal];
      const result = {ok: true, commissionId, previous, amount: expected, difference, journalId: journal};
      remember(key, result, JSON.stringify({commissionId, base: expected}));
    }, 'commission-recalculation');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {ok: true, commissionId, previous, amount: expected, difference, journalId: journal};
}

export function recoverCommissionForReturn({invoiceId, returnId, base, date = BUSINESS_TODAY, sourceId = '', reason = 'Sales return'} = {}) {
  if (!invoiceId || !returnId) return {ok: false, reason: 'Invoice and return identities are required.'};
  const linked = COMMISSIONS.filter((c) => (c.sourceDocId === invoiceId || (c.invoiceIds || []).includes(invoiceId)) && ['invoice', 'collection'].includes(c.eventType) && !c.reversedBy && Number(c.amount) > 0);
  if (!linked.length) return {ok: true, invoiceId, returnId, recovered: 0, journalIds: [], journalId: ''};
  const groups = new Map();
  for (const original of linked) {
    const eligibleBase = original.eventType === 'collection'
      ? money((original.allocations || []).filter((a) => a.invoiceId === invoiceId).reduce((n, a) => n + Number(a.amount || 0), 0))
      : Math.abs(Number(original.base) || 0);
    if (!(eligibleBase > 0.005)) continue;
    const snapshot = snapshotOf(original);
    const key = `${snapshot.code}|${snapshot.version}|${original.employee || ''}|${original.externalAgent || ''}`;
    const group = groups.get(key) || {snapshot, records: [], totalBase: 0};
    group.records.push({original, eligibleBase});
    group.totalBase = money(group.totalBase + eligibleBase);
    groups.set(key, group);
  }
  let total = 0;
  const journals = [];
  try {
    runTransaction(() => {
      for (const group of groups.values()) {
        const targetBase = Math.min(Math.abs(Number(base) || 0), group.totalBase);
        const targetAmount = Math.abs(amountFor(group.snapshot, targetBase));
        if (!(targetAmount > 0.005)) continue;
        let allocatedAmount = 0;
        group.records.forEach((record, index) => {
          const original = record.original;
          const remaining = recoveryRemaining(original);
          if (!(remaining > 0.005)) return;
          const isLast = index === group.records.length - 1;
          const share = isLast ? money(targetAmount - allocatedAmount) : money(targetAmount * record.eligibleBase / group.totalBase);
          const requested = Math.min(remaining, share);
          if (!(requested > 0.005)) return;
          const id = original.id + '-RET-' + returnId;
          if (COMMISSIONS.some((c) => c.id === id)) return;
          const baseShare = money(targetBase * record.eligibleBase / group.totalBase);
          const recovery = {...newRecord({plan: {code: original.plan, ...snapshotOf(original)}, employee: original.employee || '', externalAgent: original.externalAgent || '', party: original.party || '', date, sourceDocId: invoiceId, eventType: 'return', source: 'RET-' + returnId, base: -Math.abs(baseShare), amount: -requested, recognition: 'recoverable', settlementStatus: 'earned', notes: reason}), id, recoveryOf: original.id, correctionSource: invoiceId, payrollTreatment: original.externalAgent ? 'external-payable' : 'recovery'};
          COMMISSIONS.push(recovery);
          original.recoveredAmount = money(Number(original.recoveredAmount || 0) + requested);
          original.history = [...(original.history || []), {at: date, action: 'return recovery', by: sourceId || returnId, detail: `${requested} recovered against ${returnId}`}];
          const journal = postCommission({id: 'COMM-RET-' + returnId + '-' + original.id, date, amount: -requested, record: original, sourceId: sourceId || returnId, reason: `return recovery ${original.id}`});
          if (journal) journals.push(journal);
          total = money(total + requested);
          allocatedAmount = money(allocatedAmount + share);
        });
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
  const linked = COMMISSIONS.filter((c) => (c.sourceDocId === sourceDocId || (c.invoiceIds || []).includes(sourceDocId)) && ['invoice', 'collection'].includes(c.eventType) && !c.reversedBy && Number(c.amount) > 0);
  if (!linked.length) return {ok: true, sourceDocId, reversed: 0, journalIds: []};
  const reversed = [];
  const journalIds = [];
  try {
    runTransaction(() => {
      for (const original of linked) {
        const id = original.id + '-REV-' + sourceDocId;
        if (COMMISSIONS.some((c) => c.id === id)) { reversed.push({original: original.id, reversal: id}); continue; }
        const remaining = recoveryRemaining(original);
        const allocated = original.eventType === 'collection'
          ? money((original.allocations || []).filter((a) => a.invoiceId === sourceDocId).reduce((n, a) => n + Number(a.amount || 0), 0))
          : Number(original.base) || 0;
        const allocationAmount = Math.abs(amountFor(snapshotOf(original), allocated));
        const alreadyRecovered = allocationRecovered(original, sourceDocId);
        const requested = Math.min(remaining, money(Math.max(0, allocationAmount - alreadyRecovered)));
        if (!(requested > 0.005)) continue;
        const reversal = {...newRecord({plan: {code: original.plan, ...snapshotOf(original)}, employee: original.employee || '', externalAgent: original.externalAgent || '', date, sourceDocId, eventType: 'invoice-reversal', source: 'REV-' + sourceDocId, base: -Math.abs(Number(allocated) || 0), amount: -requested, recognition: 'recoverable', settlementStatus: 'earned', notes: reason}), id, clawbackOf: original.id, correctionSource: sourceDocId, payrollTreatment: original.externalAgent ? 'external-payable' : 'recovery'};
        COMMISSIONS.push(reversal);
        if (['approved', 'paid'].includes(original.status)) {
          const journal = postCommission({id: 'COMM-REV-' + original.id + '-' + sourceDocId, date, amount: -requested, record: original, sourceId: sourceId || sourceDocId, reason: `reversal ${original.id} for ${sourceDocId}`, actor});
          if (journal) journalIds.push(journal);
        }
        original.recoveredAmount = money(Number(original.recoveredAmount || 0) + requested);
        original.allocationRecoveries = {...(original.allocationRecoveries || {}), [sourceDocId]: money(Number(original.allocationRecoveries?.[sourceDocId] || 0) + requested)};
        if (recoveryRemaining(original) <= 0.005) {
          original.reversedBy = id;
          original.reversedAt = date;
          original.reversalReason = reason;
        }
        original.history = [...(original.history || []), {at: date, action: 'invoice cancellation recovery', by: sourceId || sourceDocId, detail: `${requested} recovered against ${sourceDocId}`}];
        reversed.push({original: original.id, reversal: id});
      }
      remember(key, {ok: true, sourceDocId, reversed: reversed.length, journalIds, links: reversed}, JSON.stringify({sourceDocId, date, reason}));
    }, 'commission-reversal');
  } catch (error) { return {ok: false, reason: error.message}; }
  if (!reversed.length) return {ok: true, sourceDocId, reversed: 0, journalIds: []};
  return {ok: true, sourceDocId, reversed: reversed.length, journalIds, links: reversed};
}
