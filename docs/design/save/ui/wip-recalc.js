// WIP release correction. A release may be corrected after capitalization; the
// original release, output movement and asset evidence remain, and the
// difference is posted as a linked adjustment through the same WIP control.
import {ASSETS, ASSET_MOVEMENTS, ASSET_CATEGORIES, BATCHES, STOCK_MOVES, addBatch, batchPolicyOf, registerStockMovement, roundQuantity} from './ops-model.js';
import {PROJECT_COSTS, PROJECT_WIP_RELEASES} from './wip-store.js';
import {postJournal, SESSION_JOURNALS} from './ledger-store.js';
import {postingProblem, BUSINESS_TODAY} from './periods.js';
import {accountSetting} from './settings-store.js';
import {runTransaction, registerArray} from './transaction.js';
import {recalculateAssetDepreciationRange} from './asset-recalc.js';
import {recalculateInventory, registerWipCostValuationConsumer} from './recalc-engine.js';
import {can} from './access-store.js';

const WIP_ACCOUNT = accountSetting('wip', 'controlAccount', '103004');
const GENERAL_OBJECT = 'WIP-GENERAL';
const costObjectOf = (record) => record.costObject || record.project || GENERAL_OBJECT;
const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const WIP_RECALCULATION_RUNS = [];
export const WIP_COST_REVERSAL_RUNS = [];
registerArray(WIP_RECALCULATION_RUNS, 'wip-recalculation-runs');
registerArray(WIP_COST_REVERSAL_RUNS, 'wip-cost-reversal-runs');

function wipBalanceFor(object) {
  const costs = PROJECT_COSTS.filter((c) => !c.reversed && (!object || costObjectOf(c) === object) && c.classification === 'capitalise').reduce((n, c) => n + Number(c.amount || 0), 0);
  const releases = PROJECT_WIP_RELEASES.filter((r) => !r.reversed && (!object || costObjectOf(r) === object)).reduce((n, r) => n + Number(r.amount || 0), 0);
  return money(costs - releases);
}

export function recalculateWipRelease({releaseId, newAmount, date = BUSINESS_TODAY, sourceId = '', reason = 'WIP release correction', actor = 'A. Rehman', recalculateDepreciation = true, external = false, externalReference = ''} = {}) {
  if (!can('wip', 'release', 'edit') && !can('wip', 'release', 'create')) return {ok: false, reason: 'The current user has no WIP release correction authority.'};
  const release = PROJECT_WIP_RELEASES.find((r) => r.id === releaseId);
  if (!release) return {ok: false, reason: `WIP release ${releaseId} was not found.`};
  if (String(date) < String(release.date || '')) return {ok: false, reason: `A correction dated ${date} cannot precede the original release dated ${release.date}.`};
  if (!Number.isFinite(Number(newAmount)) || Number(newAmount) <= 0) return {ok: false, reason: 'A positive corrected release amount is required.'};
  const lock = postingProblem(date);
  if (lock) return {ok: false, reason: lock};
  const key = `${sourceId}|${releaseId}`;
  const previous = money(release.amount);
  const corrected = money(newAmount);
  const difference = money(corrected - previous);
  const replay = WIP_RECALCULATION_RUNS.find((run) => run.key === key);
  if (replay) {
    if (money(replay.result.amount) === corrected) return {...replay.result, replayed: true};
    return {ok: false, reason: `WIP correction identity ${sourceId || '(blank)'} was already used for a different released amount. Use a new identity.`};
  }
  if (Math.abs(difference) < 0.005) return {ok: true, releaseId, previous, amount: previous, difference: 0, journalId: ''};
  const costObject = costObjectOf(release);
  const available = wipBalanceFor(costObject);
  if (difference > 0 && difference > available + 0.005) return {ok: false, reason: `The correction exceeds the remaining WIP balance of ${available.toFixed(2)} for ${costObject}.`};
  let journal = '';
  let depreciationJournal = '';
  let dependentJournal = '';
  try {
    runTransaction(() => {
      const movement = release.outputMoveId ? STOCK_MOVES.find((m) => m.id === release.outputMoveId) : null;
      const asset = release.assetCode ? ASSETS.find((a) => a.code === release.assetCode) : null;
      if (release.outputMoveId && !movement) throw new Error(`Release output movement ${release.outputMoveId} was not found.`);
      if (release.assetCode && !asset) throw new Error(`Capitalized asset ${release.assetCode} was not found.`);
      if (movement) {
        if (movement.originalValue === undefined) movement.originalValue = Number(movement.value) || 0;
        movement.correctionHistory = [...(movement.correctionHistory || []), {at: date, source: sourceId || releaseId, reason, before: Number(movement.value) || 0, after: corrected}];
        movement.value = corrected;
        movement.effectiveValue = corrected;
        movement.unitCost = movement.qty ? Math.round((corrected / Math.abs(Number(movement.qty))) * 1000000) / 1000000 : 0;
        if (movement.batch) {
          const batch = BATCHES.find((b) => b.id === movement.batch);
          if (batch) { batch.value = corrected; batch.unitCost = movement.unitCost; }
        }
      }
      if (asset) {
        const acquisition = ASSET_MOVEMENTS.find((m) => m.asset === asset.code && m.type === 'acquisition' && m.reference === release.id);
        if (!acquisition) throw new Error(`Asset acquisition movement for ${release.id} was not found.`);
        if (acquisition.originalAmount === undefined) acquisition.originalAmount = Number(acquisition.amount) || 0;
        acquisition.correctionHistory = [...(acquisition.correctionHistory || []), {at: date, source: sourceId || releaseId, reason, before: Number(acquisition.amount) || 0, after: corrected}];
        acquisition.amount = corrected;
        acquisition.effectiveAmount = corrected;
      }
      journal = 'WIP-ADJ-' + (sourceId || releaseId);
      const lines = difference > 0
        ? [{account: release.destinationAccount, debit: difference, credit: 0}, {account: WIP_ACCOUNT, debit: 0, credit: difference}]
        : [{account: WIP_ACCOUNT, debit: money(-difference), credit: 0}, {account: release.destinationAccount, debit: 0, credit: money(-difference)}];
      postJournal({id: journal, date, narrative: `WIP release correction · ${release.id} · ${reason}`, source: 'WIP recalculation', subtype: 'WIP release correction', reference: sourceId || release.id, actor, links: {wipRelease: release.id, movement: release.outputMoveId || '', asset: release.assetCode || ''}, lines});
      if (movement) {
        const dependent = recalculateInventory({item: movement.item, warehouse: movement.warehouse, date, sourceId: (sourceId || releaseId) + '-DEPENDENTS', reason: `${reason} · downstream inventory`, actor, fixWipCostIssues: true});
        if (!dependent.ok) throw new Error(dependent.reason);
        dependentJournal = dependent.journalId || '';
      }
      if (asset && recalculateDepreciation) {
        const dep = recalculateAssetDepreciationRange({assetCode: asset.code, throughPeriod: date, date, sourceId: (sourceId || releaseId) + '-DEP-RANGE', reason: `WIP release correction ${release.id}`, actor, external, externalReference});
        if (!dep.ok) throw new Error(dep.reason);
        depreciationJournal = dep.journalIds?.[0] || '';
      }
      release.originalAmount = release.originalAmount ?? previous;
      release.amount = corrected;
      release.effectiveAmount = corrected;
      release.history = [...(release.history || []), {at: date, source: sourceId || release.id, reason, before: previous, after: corrected}];
      WIP_RECALCULATION_RUNS.push({key, releaseId, sourceId, result: {ok: true, releaseId, previous, amount: corrected, difference, journalId: journal, dependentJournal, depreciationJournal}});
    }, 'wip-release-recalculation');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {ok: true, releaseId, previous, amount: corrected, difference, journalId: journal, dependentJournal, depreciationJournal};
}


function reversalTimelineValid(cost, date) {
  if (cost.classification !== 'capitalise') return true;
  const object = costObjectOf(cost);
  const events = [];
  for (const entry of PROJECT_COSTS.filter((row) => row.classification === 'capitalise' && costObjectOf(row) === object)) {
    if (entry.reversed && !entry.reversedAt) continue;
    events.push({date: String(entry.date || ''), delta: Number(entry.amount || 0), order: 0});
    if (entry.reversed && entry.reversedAt) events.push({date: String(entry.reversedAt), delta: -Number(entry.amount || 0), order: 3});
  }
  for (const release of PROJECT_WIP_RELEASES.filter((row) => costObjectOf(row) === object)) {
    if (release.reversed && !release.reversedAt) continue;
    const history = (release.history || []).filter((entry) => entry.at && entry.before !== undefined && entry.after !== undefined).slice().sort((a, b) => String(a.at).localeCompare(String(b.at)));
    const dates = [...new Set([String(release.date || ''), ...history.map((entry) => String(entry.at))].filter(Boolean))].sort();
    const amountAt = (date) => {
      if (!history.length) return Number(release.amount || 0);
      let amount = Number(history[0].before) || 0;
      for (const entry of history) if (String(entry.at) <= String(date)) amount = Number(entry.after) || 0;
      return amount;
    };
    let previous = 0;
    for (const date of dates) {
      const amount = amountAt(date);
      events.push({date, delta: -(amount - previous), order: 2});
      previous = amount;
    }
    if (release.reversed && release.reversedAt) events.push({date: String(release.reversedAt), delta: previous, order: 3});
  }
  events.push({date: String(date || ''), delta: -Number(cost.amount || 0), order: 1});
  let balance = 0;
  for (const event of events.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order)) {
    balance = money(balance + event.delta);
    if (balance < -0.005) return false;
  }
  return true;
}

function restoreWipStock(cost, date, sourceId) {
  const ids = cost.stockMovementIds || [];
  const created = [];
  ids.forEach((movementId, index) => {
    const original = STOCK_MOVES.find((movement) => movement.id === movementId);
    if (!original || original.cancelled || original.reversed) return;
    const qty = Math.abs(Number(original.qty) || 0);
    const value = Math.abs(Number(original.value) || 0);
    if (!(qty > 0) || !(value > 0)) return;
    let batch = original.batch || '';
    if (batch) {
      const record = BATCHES.find((entry) => entry.id === batch);
      if (record) { record.remaining = roundQuantity(Number(record.remaining || 0) + qty, original.item); record.status = 'open'; }
    } else if (batchPolicyOf(original.item) !== 'none') {
      batch = addBatch({item: original.item, warehouse: original.warehouse, qty, unitCost: value / qty, source: 'WIP cost reversal', reference: sourceId || cost.id, received: date}).id;
    }
    created.push(registerStockMovement({
      id: `MV-WIP-REV-${cost.id}-${index + 1}`, date, type: 'receipt', item: original.item, warehouse: original.warehouse,
      qty, unitCost: value / qty, value, source: 'WIP cost reversal', sourceType: 'wip-cost-reversal',
      sourceDocument: cost.id, reference: sourceId || cost.id, project: cost.project || '', location: original.warehouse,
      reason: 'WIP cost reversed', batch, wipAccount: WIP_ACCOUNT, inventoryAccount: cost.sourceAccount, cogsAccount: WIP_ACCOUNT,
    }).id);
  });
  return created;
}

export function reverseWipCost({costId, date = BUSINESS_TODAY, sourceId = '', reason = 'WIP cost reversed'} = {}) {
  if (!can('wip', 'costs', 'edit')) return {ok: false, reason: 'The current user has no WIP cost correction authority.'};
  const cost = PROJECT_COSTS.find((entry) => entry.id === costId);
  if (!cost) return {ok: false, reason: `WIP cost ${costId} was not found.`};
  if (String(date) < String(cost.date || '')) return {ok: false, reason: `A reversal dated ${date} cannot precede the original cost dated ${cost.date}.`};
  const lock = postingProblem(date);
  if (lock) return {ok: false, reason: lock};
  const key = `${sourceId}|${costId}`;
  const replay = WIP_COST_REVERSAL_RUNS.find((run) => run.key === key);
  if (replay) return {...replay.result, replayed: true};
  if (cost.reversed) return {ok: false, reason: `WIP cost ${costId} is already reversed; original evidence is retained.`};
  const costObject = costObjectOf(cost);
  const balanceBefore = wipBalanceFor(costObject);
  const balanceAfter = money(balanceBefore - (cost.classification === 'capitalise' ? Number(cost.amount) : 0));
  if (cost.classification === 'capitalise' && balanceAfter < -0.005) {
    const releases = PROJECT_WIP_RELEASES.filter((r) => !r.reversed && costObjectOf(r) === costObject && r.amount > 0);
    return {ok: false, reason: `Reversing ${costId} would make ${costObject} WIP negative (${balanceBefore.toFixed(2)} before, ${balanceAfter.toFixed(2)} after). Correct or reverse the linked releases first.`, dependencies: releases.map((r) => ({id: r.id, amount: r.amount, destination: r.destinationAccount || r.destination}))};
  }
  if (cost.classification === 'capitalise' && !reversalTimelineValid(cost, date)) {
    return {ok: false, reason: `Reversing ${costId} on ${date} would make ${costObject} WIP negative on a later date. Correct or reverse the dependent releases first.`};
  }
  const journalId = 'WIP-COST-REV-' + (sourceId || costId);
  try {
    runTransaction(() => {
      const restoredStock = cost.classification === 'wip' ? [] : restoreWipStock(cost, date, sourceId || costId);
      if (cost.classification === 'capitalise') {
        postJournal({id: journalId, date, narrative: `WIP cost reversal · ${costId} · ${reason}`, party: cost.sourceParty || '', source: 'WIP', subtype: 'Cost reversal', reference: sourceId || costId, links: {wipCost: costId}, lines: [{account: cost.sourceAccount, party: cost.sourceParty || '', project: cost.project || '', debit: cost.amount, credit: 0}, {account: WIP_ACCOUNT, project: cost.project || '', debit: 0, credit: cost.amount}]});
      } else if (cost.classification === 'expense') {
        postJournal({id: journalId, date, narrative: `WIP expense reversal · ${costId} · ${reason}`, party: cost.sourceParty || '', source: 'WIP', subtype: 'Expense reversal', reference: sourceId || costId, links: {wipCost: costId}, lines: [{account: cost.sourceAccount, party: cost.sourceParty || '', project: cost.project || '', debit: cost.amount, credit: 0}, {account: '502001', project: cost.project || '', debit: 0, credit: cost.amount}]});
      }
      cost.reversed = true;
      cost.reversedAt = date;
      cost.reversedBy = sourceId || 'WIP reversal';
      cost.reversalReason = reason;
      cost.reversalJournalId = cost.classification === 'wip' ? '' : journalId;
      cost.reversalStockMovementIds = restoredStock;
      cost.history = [...(cost.history || []), {at: date, action: 'reversed', by: sourceId || 'WIP reversal', before: cost.amount, after: 0, reason}];
      if (cost.classification === 'capitalise' && wipBalanceFor(costObject) < -0.005) throw new Error(`Reversal leaves ${costObject} WIP negative; nothing was changed.`);
      const result = {ok: true, costId, journalId: cost.reversalJournalId, amount: cost.amount};
      WIP_COST_REVERSAL_RUNS.push({key, costId, sourceId, result});
    }, 'wip-cost-reversal');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {ok: true, costId, journalId: cost.classification === 'wip' ? '' : journalId, amount: cost.amount};
}


// A backdated inventory receipt can increase a WIP cost after a full release
// was already made. The release output must follow the corrected WIP cost, not
// silently leave the extra cost stranded in WIP. Partial releases are not
// rewritten; their explicit amount remains a business decision.
registerWipCostValuationConsumer(({cost, before, after, sourceId = '', reason = 'WIP cost valuation'}) => {
  if (cost.classification !== 'capitalise' || after <= before + 0.005) return {ok: true};
  const object = costObjectOf(cost);
  const candidate = PROJECT_WIP_RELEASES
    .filter((release) => !release.reversed && costObjectOf(release) === object && String(release.date || '') >= String(cost.date || '') && Number(release.amount || 0) > 0)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.id).localeCompare(String(b.id)))
    .find((release) => Number(release.amount || 0) + 0.005 >= before);
  if (!candidate) return {ok: true};
  const corrected = money(Number(candidate.amount || 0) + (after - before));
  if (!(corrected > 0)) return {ok: true};
  const result = recalculateWipRelease({
    releaseId: candidate.id,
    newAmount: corrected,
    date: candidate.date,
    sourceId: `${sourceId || 'WIP-VAL'}-${candidate.id}`,
    reason: `${reason} · released output follows corrected WIP cost`,
  });
  return result.ok ? {ok: true, releaseId: candidate.id, amount: corrected} : result;
});
