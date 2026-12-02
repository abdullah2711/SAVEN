// WIP release correction. A release may be corrected after capitalization; the
// original release, output movement and asset evidence remain, and the
// difference is posted as a linked adjustment through the same WIP control.
import {ASSETS, ASSET_MOVEMENTS, ASSET_CATEGORIES, BATCHES, STOCK_MOVES} from './ops-model.js';
import {PROJECT_COSTS, PROJECT_WIP_RELEASES} from './screens.js';
import {postJournal, SESSION_JOURNALS} from './ledger-store.js';
import {postingProblem, BUSINESS_TODAY} from './periods.js';
import {accountSetting} from './settings-store.js';
import {runTransaction, registerArray} from './transaction.js';
import {recalculateAssetDepreciationRange} from './asset-recalc.js';
import {recalculateInventory} from './recalc-engine.js';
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
        const dependent = recalculateInventory({item: movement.item, warehouse: movement.warehouse, date, sourceId: (sourceId || releaseId) + '-DEPENDENTS', reason: `${reason} · downstream inventory`, actor});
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


export function reverseWipCost({costId, date = BUSINESS_TODAY, sourceId = '', reason = 'WIP cost reversed'} = {}) {
  if (!can('wip', 'costs', 'edit')) return {ok: false, reason: 'The current user has no WIP cost correction authority.'};
  const cost = PROJECT_COSTS.find((entry) => entry.id === costId);
  if (!cost) return {ok: false, reason: `WIP cost ${costId} was not found.`};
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
  const journalId = 'WIP-COST-REV-' + (sourceId || costId);
  try {
    runTransaction(() => {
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
      cost.history = [...(cost.history || []), {at: date, action: 'reversed', by: sourceId || 'WIP reversal', before: cost.amount, after: 0, reason}];
      if (cost.classification === 'capitalise' && wipBalanceFor(costObject) < -0.005) throw new Error(`Reversal leaves ${costObject} WIP negative; nothing was changed.`);
      const result = {ok: true, costId, journalId: cost.reversalJournalId, amount: cost.amount};
      WIP_COST_REVERSAL_RUNS.push({key, costId, sourceId, result});
    }, 'wip-cost-reversal');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {ok: true, costId, journalId: cost.classification === 'wip' ? '' : journalId, amount: cost.amount};
}
