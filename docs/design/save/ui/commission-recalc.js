// Commission recalculation and clawback commands. Commissions are derived from
// a recorded source event and plan version; corrections preserve the original
// amount and post a linked adjustment instead of rewriting history.
import {COMMISSIONS, COMMISSION_PLANS} from './hrm.js';
import {postJournal, SESSION_JOURNALS} from './ledger-store.js';
import {postingProblem, BUSINESS_TODAY} from './periods.js';
import {accountSetting} from './settings-store.js';
import {runTransaction, registerArray} from './transaction.js';

const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const COMMISSION_RECALCULATION_RUNS = [];
registerArray(COMMISSION_RECALCULATION_RUNS, 'commission-recalculation-runs');

function planOf(code) { return COMMISSION_PLANS.find((p) => p.code === code) || {}; }
function expectedAmount(plan, base) {
  const value = Number(base) || 0;
  return money(plan.basis === 'percent' ? value * Number(plan.rate || 0) / 100 : value * Number(plan.rate || 0));
}
function postCommissionAdjustment({id, date, amount, sourceId, reason, actor}) {
  if (Math.abs(amount) < 0.005) return '';
  const expense = accountSetting('payroll', 'commissionExpenseAccount', '502001');
  const payable = accountSetting('payroll', 'commissionPayableAccount', '205001');
  const lines = amount > 0
    ? [{account: expense, debit: amount, credit: 0}, {account: payable, debit: 0, credit: amount}]
    : [{account: payable, debit: money(-amount), credit: 0}, {account: expense, debit: 0, credit: money(-amount)}];
  postJournal({id, date, narrative: `Commission adjustment · ${reason}`, source: 'Commission recalculation', subtype: 'Commission', reference: sourceId, actor, lines});
  return id;
}

function nextCommissionId() {
  const numbers = COMMISSIONS.map((c) => Number((String(c.id).match(/(\d+)$/) || [])[1]) || 0);
  return 'COM-2026-' + String((numbers.length ? Math.max(...numbers) : 0) + 1).padStart(3, '0');
}

export function accrueCommissionForInvoice({invoiceId, base, date = BUSINESS_TODAY, employee = 'EMP-003', externalAgent = '', planCode = 'CP-SALES', sourceId = '', notes = ''} = {}) {
  if (!invoiceId) return {ok: false, reason: 'An invoice identity is required.'};
  if (!Number.isFinite(Number(base)) || Number(base) <= 0) return {ok: false, reason: 'A positive commission base is required.'};
  const plan = planOf(planCode);
  if (!plan.code) return {ok: false, reason: `Commission plan ${planCode} was not found.`};
  const lock = postingProblem(date);
  if (lock) return {ok: false, reason: lock};
  const existing = COMMISSIONS.find((c) => c.sourceDocId === invoiceId && c.eventType === 'invoice' && c.plan === planCode && !c.reversedBy);
  if (existing) {
    if (money(existing.base) !== money(base)) {
      return recalculateCommission({commissionId: existing.id, base, date, sourceId: sourceId || `INV-${invoiceId}-REBASE`, reason: 'Invoice base changed', actor: 'A. Rehman'});
    }
    if ((employee || externalAgent) && (existing.employee !== (externalAgent ? '' : employee) || existing.externalAgent !== externalAgent)) {
      existing.history = [...(existing.history || []), {at: date, action: 'owner changed', by: sourceId || 'invoice', detail: `${existing.externalAgent || existing.employee} → ${externalAgent || employee}`}];
      existing.employee = externalAgent ? '' : employee;
      existing.externalAgent = externalAgent || '';
      existing.payrollTreatment = externalAgent ? 'external-payable' : 'earning';
    }
    return {ok: true, replayed: true, commissionId: existing.id, amount: existing.amount};
  }
  const amount = expectedAmount(plan, base);
  if (!(amount > 0)) return {ok: false, reason: 'The commission calculates to zero.'};
  const id = nextCommissionId();
  let journal = '';
  try {
    runTransaction(() => {
      COMMISSIONS.push({id, employee: externalAgent ? '' : employee, externalAgent: externalAgent || '', plan: planCode, period: date.slice(0, 7), metric: plan.metric, base: Number(base), amount, source: 'INV-' + invoiceId, sourceDocId: invoiceId, eventType: 'invoice', recognition: 'accrued', settlementStatus: 'unsettled', payrollTreatment: externalAgent ? 'external-payable' : 'earning', date, status: 'approved', approvedBy: 'A. Rehman', notes: notes || `Accrued from invoice ${invoiceId}`, history: [{at: date, action: 'accrued', by: sourceId || 'invoice', detail: externalAgent ? `Invoice ${invoiceId} · agent ${externalAgent}` : `Invoice ${invoiceId}`}]});
      journal = postCommissionAdjustment({id: 'COMM-ACC-' + id, date, amount, sourceId: invoiceId, reason: `Commission accrual ${id}`, actor: 'A. Rehman'});
    }, 'commission-accrual');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {ok: true, commissionId: id, amount, journalId: journal};
}

export function settleCommissionsForPayment({paymentId, invoiceIds = [], date = BUSINESS_TODAY, sourceId = ''} = {}) {
  if (!paymentId) return {ok: false, reason: 'A payment identity is required.'};
  const ids = new Set(invoiceIds.filter(Boolean));
  const linked = COMMISSIONS.filter((c) => ids.has(c.sourceDocId) && c.recognition === 'accrued' && c.settlementStatus !== 'settled' && !c.reversedBy && Number(c.amount) > 0);
  if (!linked.length) return {ok: true, paymentId, settled: 0};
  try {
    runTransaction(() => {
      for (const commission of linked) {
        commission.settlementStatus = 'settled';
        commission.settledBy = paymentId;
        commission.settledAt = date;
        commission.history = [...(commission.history || []), {at: date, action: 'settled', by: sourceId || paymentId, detail: `Settled by payment ${paymentId}`}];
      }
    }, 'commission-settlement');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {ok: true, paymentId, settled: linked.length, commissionIds: linked.map((c) => c.id)};
}

export function reverseCommissionsForPayment({paymentId, date = BUSINESS_TODAY, sourceId = '', reason = 'Payment cancelled'} = {}) {
  if (!paymentId) return {ok: false, reason: 'A payment identity is required.'};
  const key = `reverse-payment|${paymentId}|${sourceId}`;
  const replay = COMMISSION_RECALCULATION_RUNS.find((run) => run.key === key);
  if (replay) return {...replay.result, replayed: true};
  const settled = COMMISSIONS.filter((c) => c.settledBy === paymentId && !c.reversedBy && Number(c.amount) > 0);
  if (!settled.length) return {ok: true, paymentId, recovered: 0, journalIds: []};
  const journalIds = [];
  const links = [];
  try {
    runTransaction(() => {
      for (const original of settled) {
        const id = original.id + '-REC';
        if (COMMISSIONS.some((c) => c.id === id)) { links.push({original: original.id, recovery: id}); continue; }
        const already = COMMISSIONS.filter((c) => c.recoveryOf === original.id).reduce((n, c) => n + Math.abs(Number(c.amount) || 0), 0);
        const remaining = money(Math.abs(Number(original.amount) || 0) - already);
        if (!(remaining > 0.005)) { original.settlementStatus = 'reversed'; original.reversedBy = id; original.reversedAt = date; original.reversalReason = reason; continue; }
        const recovery = {
          id, employee: original.employee || '', externalAgent: original.externalAgent || '', payrollTreatment: original.externalAgent ? 'external-payable' : 'recovery', plan: original.plan, period: date.slice(0, 7), metric: 'recovery',
          base: -Math.abs(Number(original.base) || 0), amount: -remaining,
          source: 'REC-' + paymentId, sourceDocId: original.sourceDocId, eventType: 'payment-recovery',
          recognition: 'recoverable', recoveryOf: original.id,
          date, status: 'approved', approvedBy: 'A. Rehman', notes: reason,
          history: [{at: date, action: 'recoverable', by: sourceId || paymentId, detail: reason}],
        };
        COMMISSIONS.push(recovery);
        const journal = postCommissionAdjustment({id: 'COMM-REC-' + original.id, date, amount: recovery.amount, sourceId: sourceId || paymentId, reason: `Recovery of ${original.id}`, actor: 'A. Rehman'});
        if (journal) journalIds.push(journal);
        original.settlementStatus = 'reversed';
        original.reversedBy = id;
        original.reversedAt = date;
        original.reversalReason = reason;
        links.push({original: original.id, recovery: id});
      }
      COMMISSION_RECALCULATION_RUNS.push({key, paymentId, sourceId, result: {ok: true, paymentId, recovered: links.length, journalIds, links}});
    }, 'commission-payment-recovery');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {ok: true, paymentId, recovered: links.length, journalIds, links};
}

export function recalculateCommission({commissionId, base, date = BUSINESS_TODAY, sourceId = '', reason = 'Commission recalculation', actor = 'A. Rehman'} = {}) {
  const commission = COMMISSIONS.find((c) => c.id === commissionId);
  if (!commission) return {ok: false, reason: `Commission ${commissionId} was not found.`};
  const plan = planOf(commission.plan);
  if (!plan.code) return {ok: false, reason: `Commission plan ${commission.plan} was not found.`};
  if (!Number.isFinite(Number(base)) || Number(base) < 0) return {ok: false, reason: 'A valid non-negative commission base is required.'};
  const lock = postingProblem(date);
  if (lock) return {ok: false, reason: lock};
  const key = `${sourceId}|${commissionId}`;
  const expected = expectedAmount(plan, base);
  const previous = money(commission.amount);
  const difference = money(expected - previous);
  const replay = COMMISSION_RECALCULATION_RUNS.find((run) => run.key === key);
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
      if (['approved', 'paid'].includes(commission.status)) {
        journal = postCommissionAdjustment({id: 'COMM-ADJ-' + (sourceId || commissionId), date, amount: difference, sourceId, reason, actor});
      }
      COMMISSION_RECALCULATION_RUNS.push({key, commissionId, sourceId, result: {ok: true, commissionId, previous, amount: expected, difference, journalId: journal}});
    }, 'commission-recalculation');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {ok: true, commissionId, previous, amount: expected, difference, journalId: journal};
}

export function recoverCommissionForReturn({invoiceId, returnId, base, date = BUSINESS_TODAY, sourceId = '', reason = 'Sales return' } = {}) {
  if (!invoiceId || !returnId) return {ok: false, reason: 'Invoice and return identities are required.'};
  const original = COMMISSIONS.find((c) => c.sourceDocId === invoiceId && c.eventType === 'invoice' && !c.reversedBy && Number(c.amount) > 0);
  if (!original) return {ok: true, invoiceId, returnId, recovered: 0, journalId: ''};
  const already = COMMISSIONS.filter((c) => c.recoveryOf === original.id).reduce((n, c) => n + Math.abs(Number(c.amount) || 0), 0);
  const remaining = money(Math.abs(Number(original.amount) || 0) - already);
  const plan = planOf(original.plan);
  const requested = Math.min(remaining, Math.abs(expectedAmount(plan, base)));
  if (!(requested > 0.005)) return {ok: true, invoiceId, returnId, recovered: 0, journalId: ''};
  const id = original.id + '-RET-' + returnId;
  if (COMMISSIONS.some((c) => c.id === id)) return {ok: true, replayed: true, recoveryId: id};
  let journal = '';
  try {
    runTransaction(() => {
      COMMISSIONS.push({id, employee: original.employee || '', externalAgent: original.externalAgent || '', payrollTreatment: original.externalAgent ? 'external-payable' : 'recovery', plan: original.plan, period: date.slice(0, 7), metric: 'return recovery', base: -Math.abs(Number(base) || 0), amount: -requested, source: 'RET-' + returnId, sourceDocId: invoiceId, eventType: 'return', recognition: 'recoverable', recoveryOf: original.id, date, status: 'approved', approvedBy: 'A. Rehman', notes: reason, history: [{at: date, action: 'recoverable', by: sourceId || returnId, detail: reason}]});
      journal = postCommissionAdjustment({id: 'COMM-RET-' + returnId, date, amount: -requested, sourceId: sourceId || returnId, reason: `Return recovery for ${original.id}`, actor: 'A. Rehman'});
      original.history = [...(original.history || []), {at: date, action: 'return recovery', by: sourceId || returnId, detail: `${requested} recovered against ${returnId}`}];
    }, 'commission-return-recovery');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {ok: true, invoiceId, returnId, recoveryId: id, recovered: requested, journalId: journal};
}

export function reverseCommissionForSource({sourceDocId, date = BUSINESS_TODAY, sourceId = '', reason = 'Source transaction cancelled', actor = 'A. Rehman'} = {}) {
  if (!sourceDocId) return {ok: false, reason: 'A source document identity is required.'};
  const lock = postingProblem(date);
  if (lock) return {ok: false, reason: lock};
  const key = `reverse|${sourceDocId}|${sourceId}`;
  const replay = COMMISSION_RECALCULATION_RUNS.find((run) => run.key === key);
  if (replay) return {...replay.result, replayed: true};
  const linked = COMMISSIONS.filter((c) => c.sourceDocId === sourceDocId && !c.reversedBy && Number(c.amount) > 0);
  if (!linked.length) return {ok: true, sourceDocId, reversed: 0, journalIds: []};
  const reversed = [];
  const journalIds = [];
  try {
    runTransaction(() => {
      for (const original of linked) {
        const id = original.id + '-REV';
        if (COMMISSIONS.some((c) => c.id === id)) { reversed.push({original: original.id, reversal: id}); continue; }
        const recovered = COMMISSIONS.filter((c) => c.recoveryOf === original.id).reduce((n, c) => n + Math.abs(Number(c.amount) || 0), 0);
        const remaining = money(Math.abs(Number(original.amount) || 0) - recovered);
        if (!(remaining > 0.005)) { original.reversedBy = id; original.reversedAt = date; original.reversalReason = reason; continue; }
        const reversal = {
          id, employee: original.employee || '', externalAgent: original.externalAgent || '', payrollTreatment: original.externalAgent ? 'external-payable' : 'recovery', plan: original.plan, period: date.slice(0, 7), metric: 'reversal',
          base: -Math.abs(Number(original.base) || 0), amount: -remaining,
          source: 'REV-' + sourceDocId, sourceDocId, eventType: 'invoice-reversal',
          recognition: 'recoverable', payrollTreatment: 'recovery',
          date, status: 'approved', approvedBy: actor,
          clawbackOf: original.id, notes: reason,
        };
        COMMISSIONS.push(reversal);
        if (['approved', 'paid'].includes(original.status)) {
          const journal = postCommissionAdjustment({id: 'COMM-REV-' + original.id, date, amount: -remaining, sourceId: sourceId || sourceDocId, reason: `Reversal of ${original.id}`, actor});
          if (journal) journalIds.push(journal);
        }
        original.reversedBy = id;
        original.reversedAt = date;
        original.reversalReason = reason;
        reversed.push({original: original.id, reversal: id});
      }
      COMMISSION_RECALCULATION_RUNS.push({key, sourceDocId, sourceId, result: {ok: true, sourceDocId, reversed: reversed.length, journalIds, links: reversed}});
    }, 'commission-reversal');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {ok: true, sourceDocId, reversed: reversed.length, journalIds, links: reversed};
}
