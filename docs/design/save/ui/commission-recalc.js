// Commission recalculation and clawback commands. Commissions are derived from
// a recorded source event and plan version; corrections preserve the original
// amount and post a linked adjustment instead of rewriting history.
import {COMMISSIONS, COMMISSION_PLANS} from './hrm.js';
import {postJournal, SESSION_JOURNALS} from './ledger-store.js';
import {postingProblem, BUSINESS_TODAY} from './periods.js';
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
  const lines = amount > 0
    ? [{account: '502001', debit: amount, credit: 0}, {account: '205001', debit: 0, credit: amount}]
    : [{account: '205001', debit: money(-amount), credit: 0}, {account: '502001', debit: 0, credit: money(-amount)}];
  postJournal({id, date, narrative: `Commission adjustment · ${reason}`, source: 'Commission recalculation', subtype: 'Commission', reference: sourceId, actor, lines});
  return id;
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
  const replay = COMMISSION_RECALCULATION_RUNS.find((run) => run.key === key);
  if (replay) return {...replay.result, replayed: true};
  const expected = expectedAmount(plan, base);
  const previous = money(commission.amount);
  const difference = money(expected - previous);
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
        const reversal = {
          id, employee: original.employee, plan: original.plan, period: date.slice(0, 7), metric: 'reversal',
          base: -Math.abs(Number(original.base) || 0), amount: -Math.abs(Number(original.amount) || 0),
          source: 'REV-' + sourceDocId, sourceDocId, date, status: 'approved', approvedBy: actor,
          clawbackOf: original.id, notes: reason,
        };
        COMMISSIONS.push(reversal);
        if (['approved', 'paid'].includes(original.status)) {
          const journal = postCommissionAdjustment({id: 'COMM-REV-' + original.id, date, amount: -Math.abs(Number(original.amount) || 0), sourceId: sourceId || sourceDocId, reason: `Reversal of ${original.id}`, actor});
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
