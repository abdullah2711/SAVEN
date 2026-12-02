// Asset cost and depreciation correction commands. Historical acquisition and
// depreciation movements are retained; corrections are linked movements and
// posted journals, never rewrites of the original register.
import {ASSETS, ASSET_CATEGORIES, ASSET_MOVEMENTS, assetCost, assetAccumulated, monthlyDepreciationForPeriod} from './ops-model.js';
import {postJournal, SESSION_JOURNALS} from './ledger-store.js';
import {postingProblem, BUSINESS_TODAY} from './periods.js';
import {runTransaction, registerArray} from './transaction.js';

const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const ASSET_RECALCULATION_RUNS = [];
export const ASSET_IMPACT_RUNS = [];
registerArray(ASSET_RECALCULATION_RUNS, 'asset-recalculation-runs');
registerArray(ASSET_IMPACT_RUNS, 'asset-impact-runs');

function assetCategory(asset) { return ASSET_CATEGORIES.find((c) => c.code === asset.category) || ASSET_CATEGORIES[0] || {}; }
function journalId(prefix, sourceId) { return `${prefix}-${sourceId || 'UNSPECIFIED'}`; }

// Record a cost movement from an inventory capitalisation correction. The
// inventory engine has already posted the asset/inventory journal, so this
// helper only appends the linked register movement; depreciation is recalculated
// separately in the same transaction.
export function recordAssetCostImpact({assetCode, amount, date = BUSINESS_TODAY, sourceId = '', reason = 'Inventory capitalisation correction', movementId = ''} = {}) {
  const asset = ASSETS.find((a) => a.code === assetCode);
  if (!asset) return {ok: false, reason: `Asset ${assetCode} was not found.`};
  const value = money(amount);
  if (Math.abs(value) < 0.005) return {ok: true, amount: 0, movementId: ''};
  const key = `${sourceId}|${movementId}|${assetCode}`;
  const replay = ASSET_IMPACT_RUNS.find((run) => run.key === key);
  if (replay) return {...replay.result, replayed: true};
  const movement = {id: 'AM-COST-IMP-' + assetCode + '-' + String(ASSET_IMPACT_RUNS.length + 1).padStart(3, '0'), asset: assetCode, date, type: 'cost correction', amount: value, source: 'Inventory capitalisation correction', reference: sourceId, notes: reason, correctionOf: movementId};
  ASSET_MOVEMENTS.push(movement);
  const result = {ok: true, amount: value, movementId: movement.id};
  ASSET_IMPACT_RUNS.push({key, assetCode, sourceId, movementId, result});
  return result;
}

export function recalculateAssetDepreciation({assetCode, periodEnd, date = BUSINESS_TODAY, sourceId = '', reason = 'Depreciation recalculation', actor = 'A. Rehman'} = {}) {
  const asset = ASSETS.find((a) => a.code === assetCode);
  if (!asset) return {ok: false, reason: `Asset ${assetCode} was not found.`};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(periodEnd || ''))) return {ok: false, reason: 'A valid period end is required.'};
  const lock = postingProblem(date);
  if (lock) return {ok: false, reason: lock};
  const key = `${sourceId}|${assetCode}|${periodEnd}`;
  const replay = ASSET_RECALCULATION_RUNS.find((run) => run.key === key);
  if (replay) return {...replay.result, replayed: true};
  const expected = money(monthlyDepreciationForPeriod(asset, periodEnd));
  const existing = money(ASSET_MOVEMENTS.filter((m) => m.asset === assetCode && m.date === periodEnd && ['depreciation', 'depreciation correction'].includes(m.type)).reduce((n, m) => n + Number(m.amount || 0), 0));
  const difference = money(expected - existing);
  if (Math.abs(difference) < 0.005) return {ok: true, assetCode, periodEnd, expected, existing, difference: 0, journalId: ''};
  const category = assetCategory(asset);
  const movement = {
    id: 'AM-DEP-ADJ-' + assetCode + '-' + periodEnd.replaceAll('-', '') + '-' + String(ASSET_RECALCULATION_RUNS.length + 1).padStart(3, '0'),
    asset: assetCode, date: periodEnd, type: 'depreciation correction', amount: difference,
    component: 'cost', source: 'Depreciation recalculation', reference: sourceId || 'DEP-RECALC', notes: reason,
    correctionOf: ASSET_MOVEMENTS.filter((m) => m.asset === assetCode && m.date === periodEnd && m.type === 'depreciation').map((m) => m.id),
  };
  let journal = '';
  try {
    runTransaction(() => {
      ASSET_MOVEMENTS.push(movement);
      journal = journalId('ASSET-DEP-ADJ', sourceId);
      if (difference > 0) postJournal({id: journal, date, narrative: `Depreciation correction · ${assetCode}`, source: 'Asset recalculation', subtype: 'Depreciation correction', reference: sourceId, actor, links: {asset: assetCode, movement: movement.id}, lines: [{account: category.expenseAccount || '504001', debit: difference, credit: 0}, {account: category.depAccount, debit: 0, credit: difference}]});
      else postJournal({id: journal, date, narrative: `Depreciation correction · ${assetCode}`, source: 'Asset recalculation', subtype: 'Depreciation correction', reference: sourceId, actor, links: {asset: assetCode, movement: movement.id}, lines: [{account: category.depAccount, debit: money(-difference), credit: 0}, {account: category.expenseAccount || '504001', debit: 0, credit: money(-difference)}]});
      ASSET_RECALCULATION_RUNS.push({key, assetCode, periodEnd, sourceId, result: {ok: true, assetCode, periodEnd, expected, existing, difference, journalId: journal, movementId: movement.id}});
    }, 'asset-depreciation-recalculation');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {ok: true, assetCode, periodEnd, expected, existing, difference, journalId: journal, movementId: movement.id, accumulated: assetAccumulated(asset)};
}

export function adjustAssetCost({assetCode, newCost, date = BUSINESS_TODAY, sourceId = '', reason = 'Asset cost correction', sourceAccount = '301002', actor = 'A. Rehman'} = {}) {
  const asset = ASSETS.find((a) => a.code === assetCode);
  if (!asset) return {ok: false, reason: `Asset ${assetCode} was not found.`};
  if (!Number.isFinite(Number(newCost)) || Number(newCost) < 0) return {ok: false, reason: 'A valid non-negative asset cost is required.'};
  const lock = postingProblem(date);
  if (lock) return {ok: false, reason: lock};
  const key = `${sourceId}|${assetCode}|cost`;
  const replay = ASSET_RECALCULATION_RUNS.find((run) => run.key === key);
  if (replay) return {...replay.result, replayed: true};
  const current = money(assetCost(asset));
  const difference = money(Number(newCost) - current);
  if (Math.abs(difference) < 0.005) return {ok: true, assetCode, current, newCost: current, difference: 0, journalId: ''};
  const category = assetCategory(asset);
  const movement = {id: 'AM-COST-ADJ-' + assetCode + '-' + String(ASSET_RECALCULATION_RUNS.length + 1).padStart(3, '0'), asset: assetCode, date, type: 'cost correction', amount: difference, source: 'Asset cost correction', reference: sourceId || 'COST-RECALC', notes: reason};
  let journal = '';
  try {
    runTransaction(() => {
      ASSET_MOVEMENTS.push(movement);
      journal = journalId('ASSET-COST-ADJ', sourceId);
      const lines = difference > 0
        ? [{account: category.assetAccount, debit: difference, credit: 0}, {account: sourceAccount, debit: 0, credit: difference}]
        : [{account: sourceAccount, debit: money(-difference), credit: 0}, {account: category.assetAccount, debit: 0, credit: money(-difference)}];
      postJournal({id: journal, date, narrative: `Asset cost correction · ${assetCode}`, source: 'Asset recalculation', subtype: 'Asset cost correction', reference: sourceId, actor, links: {asset: assetCode, movement: movement.id}, lines});
      ASSET_RECALCULATION_RUNS.push({key, assetCode, sourceId, result: {ok: true, assetCode, current, newCost: money(Number(newCost)), difference, journalId: journal, movementId: movement.id}});
    }, 'asset-cost-recalculation');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {ok: true, assetCode, current, newCost: money(Number(newCost)), difference, journalId: journal, movementId: movement.id, assetCost: assetCost(asset)};
}
