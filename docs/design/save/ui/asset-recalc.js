// Asset cost and depreciation correction commands. Historical acquisition and
// depreciation movements are retained; corrections are linked movements and
// posted journals, never rewrites of the original register.
import {ASSETS, ASSET_CATEGORIES, ASSET_MOVEMENTS, assetCost, assetAccumulated, monthlyDepreciationForPeriod} from './ops-model.js';
import {postJournal, SESSION_JOURNALS} from './ledger-store.js';
import {postingProblem, BUSINESS_TODAY} from './periods.js';
import {runTransaction, registerArray} from './transaction.js';
import {can} from './access-store.js';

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
  if (replay) {
    if (money(replay.result.amount) === value) return {...replay.result, replayed: true};
    return {ok: false, reason: `Asset impact identity ${sourceId || '(blank)'} was already used for a different amount.`};
  }
  const movement = {id: 'AM-COST-IMP-' + assetCode + '-' + String(ASSET_IMPACT_RUNS.length + 1).padStart(3, '0'), asset: assetCode, date, type: 'cost correction', amount: value, source: 'Inventory capitalisation correction', reference: sourceId, notes: reason, correctionOf: movementId};
  ASSET_MOVEMENTS.push(movement);
  const result = {ok: true, amount: value, movementId: movement.id};
  ASSET_IMPACT_RUNS.push({key, assetCode, sourceId, movementId, result});
  return result;
}

function movementSum(assetCode, types, at) {
  return money(ASSET_MOVEMENTS.filter((m) => m.asset === assetCode && m.date <= at && types.includes(m.type)).reduce((n, m) => n + Number(m.amount || 0), 0));
}
function assetBasisAt(asset, at) {
  const original = movementSum(asset.code, ['acquisition'], at);
  const additions = movementSum(asset.code, ['addition'], at);
  const revaluation = movementSum(asset.code, ['revaluation'], at);
  const impairment = movementSum(asset.code, ['impairment'], at) - movementSum(asset.code, ['impairment reversal'], at);
  const accumulated = movementSum(asset.code, ['opening depreciation', 'depreciation', 'depreciation correction'], at);
  return {original, additions, revaluation, impairment, accumulated, cost: money(original + additions + revaluation)};
}
function previousDay(date) {
  const value = new Date(Date.parse(date + 'T00:00:00Z') - 86400000);
  return value.toISOString().slice(0, 10);
}
function policyAt(asset, periodEnd) {
  const history = (asset.policyHistory || []).filter((entry) => entry.from && entry.from <= periodEnd && (!entry.to || periodEnd < entry.to));
  const effective = history.sort((a, b) => String(b.from).localeCompare(String(a.from)))[0];
  return effective ? {...asset, ...effective} : asset;
}
function expectedChargeForPeriod(asset, periodEnd) {
  const start = asset.inService || asset.date;
  const finish = asset.disposedOn && asset.disposedOn < periodEnd ? asset.disposedOn : periodEnd;
  if (!start || start > finish) return 0;
  const periodStart = periodEnd.slice(0, 8) + '01';
  const from = start > periodStart ? start : periodStart;
  const daysInMonth = new Date(Date.UTC(Number(periodEnd.slice(0, 4)), Number(periodEnd.slice(5, 7)), 0)).getUTCDate();
  const days = Math.max(0, Math.floor((Date.parse(finish) - Date.parse(from)) / 86400000) + 1);
  if (!days) return 0;
  const opening = assetBasisAt(asset, previousDay(periodStart));
  const current = assetBasisAt(asset, periodEnd);
  const policy = policyAt(asset, periodEnd);
  const category = ASSET_CATEGORIES.find((c) => c.code === asset.category) || {};
  const method = policy.method || category.method || 'straight line';
  const life = Number(policy.life || 0);
  let rate = Number(policy.rate ?? category.rate ?? 0);
  if (!(rate > 0) && life > 0) rate = 100 / life;
  const residual = Number(policy.residual || 0);
  const remaining = Math.max(0, current.cost - opening.accumulated - current.impairment - residual);
  const base = method === 'reducing balance' ? Math.max(0, current.cost - opening.accumulated - current.impairment) : Math.max(0, current.cost - residual);
  const monthly = money(Math.min(remaining, (base * rate) / 100 / 12));
  return money((monthly * days) / daysInMonth);
}
function monthEndsBetween(fromDate, throughDate) {
  const out = [];
  const start = new Date(Date.parse(fromDate.slice(0, 7) + '-01T00:00:00Z'));
  const end = new Date(Date.parse(throughDate.slice(0, 7) + '-01T00:00:00Z'));
  for (let cursor = start; cursor <= end; cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1))) {
    const monthEnd = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
    if (monthEnd >= fromDate && monthEnd <= throughDate) out.push(monthEnd);
  }
  return out;
}

export function recalculateAssetDepreciationRange({assetCode, throughPeriod, date = BUSINESS_TODAY, sourceId = '', reason = 'Depreciation recalculation', actor = 'A. Rehman', external = false, externalReference = ''} = {}) {
  if (!can('assets', 'depreciation', 'create')) return {ok: false, reason: 'The current user has no depreciation correction authority.'};
  const asset = ASSETS.find((a) => a.code === assetCode);
  if (!asset) return {ok: false, reason: `Asset ${assetCode} was not found.`};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(throughPeriod || ''))) return {ok: false, reason: 'A valid through-period date is required.'};
  const start = asset.inService || asset.date;
  if (!start || start > throughPeriod) return {ok: false, reason: 'The through-period date precedes the asset service date.'};
  if (external && !externalReference) return {ok: false, reason: 'An external historical correction requires the retained external reference.'};
  const key = `range|${sourceId}|${assetCode}|${throughPeriod}`;
  const replay = ASSET_RECALCULATION_RUNS.find((run) => run.key === key);
  if (replay) return {...replay.result, replayed: true};
  if (sourceId && ASSET_RECALCULATION_RUNS.some((run) => run.sourceId === sourceId && run.assetCode === assetCode && run.key !== key)) return {ok: false, reason: `Asset correction identity ${sourceId} was already used for a different asset range. Use a new identity.`};
  const category = ASSET_CATEGORIES.find((c) => c.code === asset.category) || ASSET_CATEGORIES[0] || {};
  const periods = monthEndsBetween(start, throughPeriod);
  const adjustments = [];
  const journalIds = [];
  try {
    runTransaction(() => {
      for (const periodEnd of periods) {
        const expected = expectedChargeForPeriod(asset, periodEnd);
        const period = periodEnd.slice(0, 7);
        const existing = money(ASSET_MOVEMENTS.filter((m) => m.asset === assetCode && m.date.slice(0, 7) === period && ['depreciation', 'depreciation correction'].includes(m.type)).reduce((n, m) => n + Number(m.amount || 0), 0));
        const difference = money(expected - existing);
        if (Math.abs(difference) < 0.005) continue;
        const lock = postingProblem(periodEnd);
        if (lock && !external) throw new Error(`${periodEnd}: ${lock}. Use an explicit external historical correction with retained authority.`);
        if (lock && external && !externalReference) throw new Error(`${periodEnd}: ${lock}`);
        const journalDate = lock ? BUSINESS_TODAY : periodEnd;
        const movement = {id: 'AM-DEP-RANGE-' + assetCode + '-' + period.replace('-', '') + '-' + String(ASSET_RECALCULATION_RUNS.length + 1).padStart(3, '0'), asset: assetCode, date: periodEnd, effectivePeriod: period, type: 'depreciation correction', amount: difference, component: 'cost', source: external ? 'External depreciation restatement' : 'Depreciation range recalculation', reference: sourceId || 'DEP-RANGE', externalReference: externalReference || '', notes: reason, correctionOf: ASSET_MOVEMENTS.filter((m) => m.asset === assetCode && m.date.slice(0, 7) === period && m.type === 'depreciation').map((m) => m.id)};
        ASSET_MOVEMENTS.push(movement);
        const journalId = 'ASSET-DEP-RANGE-' + assetCode + '-' + period.replace('-', '') + '-' + (sourceId || 'UNSPECIFIED');
        if (difference > 0) postJournal({id: journalId, date: journalDate, narrative: `Depreciation correction · ${assetCode} · ${period}`, source: 'Asset recalculation', subtype: 'Depreciation correction', reference: sourceId, actor, links: {asset: assetCode, movement: movement.id, effectivePeriod: period}, metadata: {effectivePeriod: period, externalReference}, lines: [{account: category.expenseAccount || '504001', debit: difference, credit: 0}, {account: category.depAccount, debit: 0, credit: difference}]});
        else postJournal({id: journalId, date: journalDate, narrative: `Depreciation correction · ${assetCode} · ${period}`, source: 'Asset recalculation', subtype: 'Depreciation correction', reference: sourceId, actor, links: {asset: assetCode, movement: movement.id, effectivePeriod: period}, metadata: {effectivePeriod: period, externalReference}, lines: [{account: category.depAccount, debit: money(-difference), credit: 0}, {account: category.expenseAccount || '504001', debit: 0, credit: money(-difference)}]});
        adjustments.push({period, expected, existing, difference, movementId: movement.id, journalId, journalDate});
        journalIds.push(journalId);
      }
      const result = {ok: true, assetCode, throughPeriod, periods: periods.length, adjustments, journalIds, accumulated: assetAccumulated(asset), cost: assetCost(asset)};
      ASSET_RECALCULATION_RUNS.push({key, sourceId, assetCode, throughPeriod, result});
    }, 'asset-depreciation-range');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {ok: true, assetCode, throughPeriod, periods: periods.length, adjustments, journalIds, accumulated: assetAccumulated(asset), cost: assetCost(asset)};
}

export function recalculateAssetDepreciation({assetCode, periodEnd, date = BUSINESS_TODAY, sourceId = '', reason = 'Depreciation recalculation', actor = 'A. Rehman'} = {}) {
  if (!can('assets', 'depreciation', 'create')) return {ok: false, reason: 'The current user has no depreciation correction authority.'};
  const asset = ASSETS.find((a) => a.code === assetCode);
  if (!asset) return {ok: false, reason: `Asset ${assetCode} was not found.`};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(periodEnd || ''))) return {ok: false, reason: 'A valid period end is required.'};
  const lock = postingProblem(date);
  if (lock) return {ok: false, reason: lock};
  const key = `${sourceId}|${assetCode}|${periodEnd}`;
  const expected = money(monthlyDepreciationForPeriod(asset, periodEnd));
  const existing = money(ASSET_MOVEMENTS.filter((m) => m.asset === assetCode && m.date === periodEnd && ['depreciation', 'depreciation correction'].includes(m.type)).reduce((n, m) => n + Number(m.amount || 0), 0));
  const difference = money(expected - existing);
  const replay = ASSET_RECALCULATION_RUNS.find((run) => run.key === key);
  if (replay) {
    if (money(replay.result.expected) === expected) return {...replay.result, replayed: true};
    return {ok: false, reason: `Depreciation correction identity ${sourceId || '(blank)'} was already used for a different expected charge. Use a new identity.`};
  }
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
  if (!can('assets', 'register', 'edit') && !can('assets', 'register', 'create')) return {ok: false, reason: 'The current user has no asset cost correction authority.'};
  const asset = ASSETS.find((a) => a.code === assetCode);
  if (!asset) return {ok: false, reason: `Asset ${assetCode} was not found.`};
  if (!Number.isFinite(Number(newCost)) || Number(newCost) < 0) return {ok: false, reason: 'A valid non-negative asset cost is required.'};
  const lock = postingProblem(date);
  if (lock) return {ok: false, reason: lock};
  const key = `${sourceId}|${assetCode}|cost`;
  const current = money(assetCost(asset));
  const difference = money(Number(newCost) - current);
  const replay = ASSET_RECALCULATION_RUNS.find((run) => run.key === key);
  if (replay) {
    if (money(replay.result.newCost) === money(Number(newCost))) return {...replay.result, replayed: true};
    return {ok: false, reason: `Asset cost correction identity ${sourceId || '(blank)'} was already used for a different cost. Use a new identity.`};
  }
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
