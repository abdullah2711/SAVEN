// Shared inventory valuation and dependent-cost recalculation engine.
// All calculations run in deterministic event order, compare corrected values
// with the values actually recorded, preserve original evidence, and post
// adjustment journals from authoritative source relationships.
import {STOCK_MOVES, BATCHES, SERIALS, roundQuantity} from './ops-model.js';
import {ITEMS} from './accounting-model.js';
import {destinationAccountFor, inventoryAccountFor} from './item-accounts.js';
import {postJournal, SESSION_JOURNALS} from './ledger-store.js';
import {recordAssetCostImpact, recalculateAssetDepreciation} from './asset-recalc.js';
import {BUSINESS_TODAY, postingProblem} from './periods.js';
import {setting} from './settings-store.js';
import {can} from './access-store.js';
import {runTransaction, registerArray} from './transaction.js';
import {PROJECT_COSTS, PROJECT_WIP_RELEASES} from './wip-store.js';

const EPS = 0.000001;
const round = (n) => Math.round((Number(n) || 0) * 1000000) / 1000000;
const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
const active = (m) => m && !m.cancelled && (Number(m.qty) !== 0 || Number(m.value) !== 0) && m.item && m.warehouse;
const itemOf = (m) => ITEMS.find((i) => i.code === m.item) || {code: m.item, unit: 'piece'};

export const RECALCULATION_RUNS = [];
export const CANCELLATION_RUNS = [];
registerArray(RECALCULATION_RUNS, 'recalculation-runs');
registerArray(CANCELLATION_RUNS, 'cancellation-runs');

function compare(a, b) {
  const order = (movement) => Number(movement.sequence || 0) || STOCK_MOVES.indexOf(movement) + 1;
  return String(a.date || '').localeCompare(String(b.date || ''))
    || order(a) - order(b)
    || String(a.id).localeCompare(String(b.id));
}

function streamKey(m) { return `${m.item}|${m.warehouse}`; }

function linkedCurrentValue(link, values) {
  if (values.has(link.movementId)) return Number(values.get(link.movementId)) || 0;
  const recorded = STOCK_MOVES.find((movement) => movement.id === link.movementId && !movement.cancelled);
  if (recorded && Number.isFinite(Number(recorded.value))) return Number(recorded.value) || 0;
  return Number(link.currentValue ?? link.baseValue ?? 0);
}

function derivedValue(movement, values) {
  if (!movement.costLinks?.length) return Number(movement.value) || 0;
  const basis = movement.costBasis?.baseValue ?? movement.baseValue ?? (Number(movement.value) || 0);
  let value = Number(basis) || 0;
  for (const link of movement.costLinks) {
    const current = linkedCurrentValue(link, values);
    value += (current - Number(link.baseValue || 0)) * Number(link.factor || 0);
  }
  return round(value);
}

function costingPolicy(movement) {
  const item = ITEMS.find((i) => i.code === movement.item) || {};
  return String(movement.costingPolicy || item.costingPolicy || setting('inventory', 'costing', 'Weighted average')).toLowerCase();
}

function layerValue(layers) {
  return round(layers.reduce((n, layer) => n + layer.qty * layer.unit, 0));
}

function consumeFifo(stream, issueQty, movement) {
  let left = issueQty;
  let value = 0;
  for (const layer of stream.layers) {
    if (left <= EPS) break;
    const take = Math.min(left, layer.qty);
    if (take <= EPS) continue;
    value += take * layer.unit;
    layer.qty = round(layer.qty - take);
    left = round(left - take);
  }
  if (left > EPS) return null;
  stream.layers = stream.layers.filter((layer) => layer.qty > EPS);
  return round(-value);
}

function consumeSpecific(stream, issueQty, movement) {
  const key = movement.costLayer || movement.batch || '';
  if (!key) return {error: `Movement ${movement.id} uses specific identification but has no cost layer or batch reference.`};
  const layer = stream.layers.find((entry) => entry.id === key || entry.batch === key);
  if (!layer) return {error: `Movement ${movement.id} references cost layer ${key}, which is not available in the stream.`};
  if (layer.qty + EPS < issueQty) return {error: `Movement ${movement.id} requests ${issueQty} from cost layer ${key}, which has only ${layer.qty}.`};
  const value = round(-issueQty * layer.unit);
  layer.qty = round(layer.qty - issueQty);
  stream.layers = stream.layers.filter((entry) => entry.qty > EPS);
  return {value};
}

function simulateAll(excludeIds = new Set(), scopeStreams = null, streamFilter = null, {fixWipCostIssues = false} = {}) {
  const unrelatedFailures = [];
  const failedStreams = new Set();
  const rows = STOCK_MOVES.filter((m) => active(m) && !excludeIds.has(m.id) && (!streamFilter || streamFilter(m))).sort(compare);
  const values = new Map(rows.map((m) => [m.id, Number(m.value) || 0]));
  let streams = new Map();
  let negative = null;
  let error = '';
  let changed = true;
  let passes = 0;
  while (changed && passes < 20 && !negative && !error) {
    changed = false;
    streams = new Map();
    for (const movement of rows) {
      const key = streamKey(movement);
      if (failedStreams.has(key)) continue;
      const stream = streams.get(key) || {item: movement.item, warehouse: movement.warehouse, qty: 0, value: 0, layers: []};
      streams.set(key, stream);
      const qty = Number(movement.qty) || 0;
      if (qty === 0) {
        const delta = Number(movement.value) || 0;
        stream.value = round(stream.value + delta);
        if (stream.layers.length) {
          const layerQty = stream.layers.reduce((n, layer) => n + layer.qty, 0);
          if (layerQty > EPS) stream.layers.forEach((layer) => { layer.unit = round(layer.unit + delta / layerQty); });
        }
        continue;
      }
      if (qty > 0) {
        const next = derivedValue(movement, values);
        if (Math.abs(next - values.get(movement.id)) > EPS) { values.set(movement.id, next); changed = true; }
        stream.qty = roundQuantity(stream.qty + qty, movement.item);
        stream.value = round(stream.value + next);
        stream.layers.push({id: movement.id, batch: movement.batch || '', qty, unit: qty ? next / qty : 0, date: movement.date, sequence: movement.sequence});
        continue;
      }
      const issueQty = Math.abs(qty);
      const policy = costingPolicy(movement);
      let corrected = null;
      if (policy.includes('fifo')) {
        corrected = consumeFifo(stream, issueQty, movement);
      } else if (policy.includes('specific') || policy.includes('identification')) {
        const specific = consumeSpecific(stream, issueQty, movement);
        if (specific.error) {
          if (scopeStreams && !scopeStreams.has(key)) { failedStreams.add(key); unrelatedFailures.push({stream: key, reason: specific.error}); continue; }
          error = specific.error; break;
        }
        corrected = specific.value;
      } else {
        if (issueQty > stream.qty + EPS) {
          const failure = {movement, date: movement.date, item: movement.item, warehouse: movement.warehouse, available: stream.qty, requested: issueQty};
          if (scopeStreams && !scopeStreams.has(key)) { failedStreams.add(key); unrelatedFailures.push({stream: key, reason: `Insufficient quantity for ${movement.id}`}); continue; }
          negative = failure;
          break;
        }
        corrected = round(-(stream.qty ? stream.value / stream.qty : 0) * issueQty);
      }
      if (movement.sourceType === 'wip-cost-reversal' || (movement.sourceType === 'wip-cost-issue' && fixWipCostIssues)) corrected = Number(movement.value) || 0;
      if (corrected === null) {
        const failure = {movement, date: movement.date, item: movement.item, warehouse: movement.warehouse, available: stream.layers.reduce((n, layer) => n + layer.qty, 0), requested: issueQty};
        if (scopeStreams && !scopeStreams.has(key)) { failedStreams.add(key); unrelatedFailures.push({stream: key, reason: `Insufficient cost layers for ${movement.id}`}); continue; }
        negative = failure;
        break;
      }
      corrected = money(corrected);
      if (Math.abs(corrected - values.get(movement.id)) > EPS) { values.set(movement.id, corrected); changed = true; }
      stream.qty = roundQuantity(stream.qty - issueQty, movement.item);
      stream.value = policy.includes('fifo') || policy.includes('specific') || policy.includes('identification') ? layerValue(stream.layers) : round(stream.value + corrected);
    }
    passes += 1;
  }
  if (error) return {rows, values, streams, negative, error, passes, unrelatedFailures};
  if (changed && !negative) error = 'The cost dependency graph did not converge; a circular production or transfer relationship must be corrected before recalculation.';
  return {rows, values, streams, negative, error, passes, unrelatedFailures};
}

function recordedStreams() {
  const streams = new Map();
  for (const movement of STOCK_MOVES.filter(active)) {
    const key = streamKey(movement);
    const stream = streams.get(key) || {item: movement.item, warehouse: movement.warehouse, qty: 0, value: 0};
    stream.qty = roundQuantity(stream.qty + Number(movement.qty || 0), movement.item);
    stream.value = round(stream.value + Number(movement.value || 0));
    streams.set(key, stream);
  }
  return streams;
}

function outputContribution(link, values) {
  const current = linkedCurrentValue(link, values);
  const linked = STOCK_MOVES.find((m) => m.id === link.movementId);
  const previous = linked ? Number(linked.value) || 0 : Number(link.previousValue ?? link.baseValue ?? 0);
  return round((current - previous) * Number(link.factor || 0));
}

function consumptionFactors() {
  const factors = new Map();
  for (const movement of STOCK_MOVES.filter((m) => active(m) && m.costLinks?.length)) {
    for (const link of movement.costLinks) {
      factors.set(link.movementId, round((factors.get(link.movementId) || 0) + Math.abs(Number(link.factor || 0))));
    }
  }
  for (const [id, factor] of factors) factors.set(id, Math.min(1, factor));
  return factors;
}

function releaseAmountThroughHistory(release, at) {
  const history = (release.history || []).filter((entry) => entry.at && entry.before !== undefined && entry.after !== undefined).slice().sort((a, b) => String(a.at).localeCompare(String(b.at)));
  if (!history.length) return money(release.amount);
  let amount = money(history[0].before);
  for (const entry of history) if (String(entry.at) <= String(at)) amount = money(entry.after);
  return amount;
}

function wipTimelineProblem(cost, candidateAmount) {
  const object = cost.costObject || cost.project || 'WIP-GENERAL';
  const events = [];
  for (const entry of PROJECT_COSTS.filter((row) => row.classification === 'capitalise' && (row.costObject || row.project || 'WIP-GENERAL') === object)) {
    if (entry.reversed && !entry.reversedAt) continue;
    const amount = entry.id === cost.id ? candidateAmount : money(entry.amount);
    events.push({date: String(entry.date || ''), delta: amount, order: 0});
    if (entry.reversed && entry.reversedAt) events.push({date: String(entry.reversedAt), delta: -amount, order: 3});
  }
  for (const release of PROJECT_WIP_RELEASES.filter((row) => (row.costObject || row.project || 'WIP-GENERAL') === object)) {
    if (release.reversed && !release.reversedAt) continue;
    const history = (release.history || []).filter((entry) => entry.at && entry.before !== undefined && entry.after !== undefined).slice().sort((a, b) => String(a.at).localeCompare(String(b.at)));
    const dates = [...new Set([String(release.date || ''), ...history.map((entry) => String(entry.at))].filter(Boolean))].sort();
    let previous = 0;
    for (const date of dates) {
      const amount = releaseAmountThroughHistory(release, date);
      events.push({date, delta: money(-(amount - previous)), order: 2});
      previous = amount;
    }
    if (release.reversed && release.reversedAt) events.push({date: String(release.reversedAt), delta: previous, order: 3});
  }
  let balance = 0;
  for (const event of events.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order)) {
    balance = money(balance + event.delta);
    if (balance < -0.005) return {date: event.date, balance};
  }
  return null;
}

const WIP_COST_VALUATION_CONSUMERS = [];
export function registerWipCostValuationConsumer(consumer) {
  if (typeof consumer === 'function' && !WIP_COST_VALUATION_CONSUMERS.includes(consumer)) WIP_COST_VALUATION_CONSUMERS.push(consumer);
}

function applyWipCostValuations(changes = [], {date = '', sourceId = '', reason = ''} = {}) {
  const touched = new Set();
  for (const change of changes) {
    if (change.movement?.sourceType !== 'wip-cost-issue') continue;
    const cost = PROJECT_COSTS.find((entry) => (entry.stockMovementIds || []).includes(change.movement.id));
    if (cost) touched.add(cost.id);
  }
  for (const costId of touched) {
    const cost = PROJECT_COSTS.find((entry) => entry.id === costId);
    if (!cost || cost.reversed) continue;
    const corrected = money((cost.stockMovementIds || []).reduce((sum, id) => {
      const movement = STOCK_MOVES.find((entry) => entry.id === id);
      return sum + (movement && !movement.cancelled ? Math.abs(Number(movement.value) || 0) : 0);
    }, 0));
    const before = money(cost.amount);
    if (Math.abs(corrected - before) < 0.005) continue;
    if (cost.classification === 'capitalise') {
      const problem = wipTimelineProblem(cost, corrected);
      if (problem) throw new Error(`Correcting WIP cost ${cost.id} to ${corrected.toFixed(2)} would make ${cost.costObject || cost.project || 'WIP-GENERAL'} negative on ${problem.date} (balance ${problem.balance.toFixed(2)}). Correct or reverse the dependent release first.`);
    }
    cost.amount = corrected;
    cost.effectiveAmount = corrected;
    cost.valuationHistory = [...(cost.valuationHistory || []), {at: date, source: sourceId || 'valuation-propagation', reason, before, after: corrected}];
    if (corrected > before + 0.005) {
      for (const consumer of WIP_COST_VALUATION_CONSUMERS) {
        const result = consumer({cost, before, after: corrected, date, sourceId, reason});
        if (result && result.ok === false) throw new Error(result.reason || `WIP cost ${cost.id} could not propagate to its dependent release.`);
      }
    }
  }
}

function validateDependencies(excludeIds) {
  for (const movement of STOCK_MOVES.filter((m) => excludeIds.has(m.id))) {
    const cost = PROJECT_COSTS.find((entry) => (entry.stockMovementIds || []).includes(movement.id));
    if (cost) return `Movement ${movement.id} is the recorded issue for WIP cost ${cost.id}. Reverse or correct the WIP cost before cancelling its inventory movement.`;
  }

  for (const output of STOCK_MOVES.filter((m) => active(m) && !excludeIds.has(m.id) && m.costLinks?.length)) {
    const broken = output.costLinks.find((link) => excludeIds.has(link.movementId));
    if (broken) return `Output ${output.id} depends on cancelled movement ${broken.movementId}. Correct or cancel the dependent output first; its cost cannot be silently detached.`;
  }
  return '';
}

function validateBatches(excludeIds) {
  const deltaByBatch = new Map();
  for (const movement of STOCK_MOVES.filter((m) => active(m) && excludeIds.has(m.id) && m.batch)) {
    const batch = BATCHES.find((b) => b.id === movement.batch);
    if (!batch) return {error: `Movement ${movement.id} references batch ${movement.batch}, which no longer exists.`};
    if (batch.item !== movement.item || batch.warehouse !== movement.warehouse) return {error: `Movement ${movement.id} and batch ${batch.id} disagree on item or warehouse.`};
    const delta = Number(movement.qty) > 0 ? -Number(movement.qty) : Math.abs(Number(movement.qty));
    deltaByBatch.set(batch.id, round((deltaByBatch.get(batch.id) || 0) + delta));
  }
  for (const [batchId, delta] of deltaByBatch) {
    const batch = BATCHES.find((b) => b.id === batchId);
    const projected = round(Number(batch.remaining) + delta);
    if (projected < -EPS) return {error: `Batch ${batchId} has only ${batch.remaining} remaining; reversing the selected receipt would leave ${projected}. Resolve the consumed quantity first.`};
  }
  return {};
}

function validateSerials(excludeIds) {
  for (const movement of STOCK_MOVES.filter((m) => active(m) && excludeIds.has(m.id))) {
    const serials = movement.serials || (movement.serial ? [movement.serial] : []);
    for (const serial of serials) {
      const record = SERIALS.find((s) => s.serial === serial);
      if (!record) return {error: `Movement ${movement.id} references serial ${serial}, which is not in the serial register.`};
      if (Number(movement.qty) > 0 && record.status !== 'available') return {error: `Serial ${serial} is ${record.status}; the receipt cannot be cancelled while the unit is out of stock.`};
      if (Number(movement.qty) > 0 && record.movementId && record.movementId !== movement.id) return {error: `Serial ${serial} is owned by movement ${record.movementId}, not ${movement.id}.`};
    }
  }
  return {};
}

function dependencyClosure({seedMovementIds = [], item = '', warehouse = ''} = {}) {
  const included = new Set();
  const queue = [];
  const addMovement = (movement) => {
    if (!movement || included.has(movement.id)) return;
    included.add(movement.id);
    queue.push(movement);
  };
  const addStream = (streamItem, streamWarehouse) => {
    for (const movement of STOCK_MOVES.filter((m) => active(m) && m.item === streamItem && m.warehouse === streamWarehouse)) addMovement(movement);
  };
  if (item || warehouse) {
    const seeds = STOCK_MOVES.filter((m) => active(m) && (!item || m.item === item) && (!warehouse || m.warehouse === warehouse));
    for (const movement of seeds) addMovement(movement);
    for (const movement of seeds) addStream(movement.item, movement.warehouse);
  }
  for (const id of seedMovementIds) {
    const movement = STOCK_MOVES.find((m) => m.id === id);
    if (movement) { addMovement(movement); addStream(movement.item, movement.warehouse); }
  }
  while (queue.length) {
    const movement = queue.shift();
    for (const output of STOCK_MOVES.filter((m) => active(m) && m.costLinks?.some((link) => link.movementId === movement.id))) {
      addMovement(output);
      addStream(output.item, output.warehouse);
    }
  }
  return included;
}

function analyze({excludeIds = new Set(), item = '', warehouse = '', scopeIds = null, cancellation = false, streamOnly = false, fixWipCostIssues = false} = {}) {
  const dependencyProblem = cancellation ? validateDependencies(excludeIds) : '';
  if (dependencyProblem) return {ok: false, reason: dependencyProblem};
  if (cancellation) {
    const batchProblem = validateBatches(excludeIds);
    if (batchProblem.error) return {ok: false, reason: batchProblem.error};
    const serialProblem = validateSerials(excludeIds);
    if (serialProblem.error) return {ok: false, reason: serialProblem.error};
  }
  const scopeStreams = scopeIds ? new Set([...scopeIds].map((id) => { const m = STOCK_MOVES.find((x) => x.id === id); return m ? streamKey(m) : ''; }).filter(Boolean)) : null;
  const streamFilter = streamOnly && item && warehouse ? (movement) => movement.item === item && movement.warehouse === warehouse : null;
  const before = simulateAll(new Set(), scopeStreams, streamFilter, {fixWipCostIssues});
  if (before.error) return {ok: false, reason: before.error};
  const after = simulateAll(excludeIds, scopeStreams, streamFilter, {fixWipCostIssues});
  if (after.error) return {ok: false, reason: after.error};
  if (after.negative) return {ok: false, reason: `Cancelling or recalculating would make ${after.negative.item} negative in ${after.negative.warehouse} on ${after.negative.date}: available ${after.negative.available}, required ${after.negative.requested}.`, negative: after.negative};
  const recorded = recordedStreams();
  const factors = consumptionFactors();
  const changes = [];
  for (const movement of after.rows) {
    if (scopeIds) { if (!scopeIds.has(movement.id)) continue; }
    else {
      if (item && movement.item !== item) continue;
      if (warehouse && movement.warehouse !== warehouse) continue;
    }
    const recordedValue = Number(movement.value) || 0;
    const corrected = after.values.get(movement.id);
    if (Math.abs(corrected - recordedValue) <= EPS) continue;
    const isOutput = Number(movement.qty) > 0 && movement.costLinks?.length;
    const consumed = factors.get(movement.id) || 0;
    let destination = '';
    if (!isOutput && consumed < 1 - EPS) {
      destination = destinationAccountFor(movement, itemOf(movement));
      if (!destination) return {ok: false, reason: `Movement ${movement.id} (${movement.source || movement.sourceType || 'unknown source'}) has no authoritative destination account. Record the source relationship before correction.`};
    }
    const impact = isOutput ? round(corrected - recordedValue) : round(recordedValue - corrected);
    const postingImpact = isOutput ? impact : round(impact * (1 - consumed));
    const contributions = isOutput ? movement.costLinks.map((link) => ({
      movementId: link.movementId,
      account: inventoryAccountFor(STOCK_MOVES.find((m) => m.id === link.movementId) || {}, itemOf(STOCK_MOVES.find((m) => m.id === link.movementId) || {})),
      amount: outputContribution(link, after.values),
      factor: Number(link.factor) || 0,
    })).filter((c) => Math.abs(c.amount) > EPS) : [];
    if (isOutput) {
      const total = round(contributions.reduce((n, c) => n + c.amount, 0));
      if (Math.abs(total - impact) > 0.005) return {ok: false, reason: `Output ${movement.id} has an inconsistent dependency basis: incremental contributions ${total} do not reconcile to its value change ${impact}. Rebuild the output cost links before correction.`};
    }
    changes.push({movement, kind: isOutput ? 'output' : 'issue', before: recordedValue, after: corrected, delta: round(corrected - recordedValue), impact, postingImpact, consumed, destination, contributions, item: movement.item, warehouse: movement.warehouse});
  }
  const selected = new Set(changes.map((c) => c.movement.id));
  const inScope = (stream) => scopeStreams ? scopeStreams.has(`${stream.item}|${stream.warehouse}`) : (!item || stream.item === item) && (!warehouse || stream.warehouse === warehouse);
  let originalClosing = 0;
  let correctedClosing = 0;
  for (const [key, stream] of recorded) {
    if (!inScope(stream)) continue;
    originalClosing = money(originalClosing + stream.value);
    const afterStream = after.streams.get(key);
    correctedClosing = money(correctedClosing + (afterStream ? afterStream.value : 0));
  }
  let baselineClosing = 0;
  for (const [key, stream] of before.streams) {
    if (!inScope(stream)) continue;
    baselineClosing = money(baselineClosing + stream.value);
  }
  const destinations = changes.filter((c) => c.kind === 'issue' && c.destination).reduce((map, c) => {
    map[c.destination] = money((map[c.destination] || 0) + c.impact);
    return map;
  }, {});
  const postingDestinations = changes.filter((c) => c.kind === 'issue' && c.destination && Math.abs(c.postingImpact) > 0.005).reduce((map, c) => {
    map[c.destination] = money((map[c.destination] || 0) + c.postingImpact);
    return map;
  }, {});
  const removedValue = money([...excludeIds].reduce((n, id) => {
    const m = STOCK_MOVES.find((x) => x.id === id);
    return n + (m ? Number(m.value) || 0 : 0);
  }, 0));
  const assetImpacts = changes.filter((c) => c.kind === 'issue' && c.movement.assetCode && Math.abs(c.postingImpact) > 0.005).map((c) => ({assetCode: c.movement.assetCode, amount: c.postingImpact, movementId: c.movement.id, item: c.item, warehouse: c.warehouse}));
  const cancelledMovements = STOCK_MOVES.filter((m) => excludeIds.has(m.id));
  const cancellationPairs = [];
  for (const movement of cancelledMovements) {
    const posted = SESSION_JOURNALS.some((journal) => journal.links?.stockMove === movement.id || journal.id === 'GL-' + movement.id || (journal.links?.movements || []).includes(movement.id));
    if (!posted) continue;
    const value = Math.abs(Number(movement.value) || 0);
    if (value < 0.005) continue;
    const inventory = inventoryAccountFor(movement, itemOf(movement));
    const destination = destinationAccountFor(movement, itemOf(movement));
    if (!destination || destination === inventory) continue;
    const dims = lineDimensions(movement);
    const isInbound = Number(movement.qty) > 0 || (Number(movement.qty) === 0 && Number(movement.value) > 0);
    if (isInbound) cancellationPairs.push({debit: destination, credit: inventory, amount: money(value), ...dims});
    else cancellationPairs.push({debit: inventory, credit: destination, amount: money(value), ...dims});
  }
  return {
    ok: true, changes, affected: changes.length, cancelledMovements,
    movements: excludeIds.size, streams: new Set([...after.rows].map(streamKey)).size,
    removedValue, originalClosingValue: originalClosing, baselineClosingValue: baselineClosing,
    correctedClosingValue: correctedClosing,
    stockValueDelta: money(correctedClosing - originalClosing),
    existingValuationDifference: money(originalClosing - baselineClosing),
    cogsDelta: money(destinations['501001'] || 0), destinations, postingDestinations,
    cancellationPairs, assetImpacts, scopeIds: scopeIds ? [...scopeIds] : [], selected: [...selected],
    unrelatedFailures: after.unrelatedFailures || [],
  };
}

export function previewInventoryCancellationCollection(movements = []) {
  const unique = [...new Map(movements.filter(Boolean).map((m) => [m.id, m])).values()];
  if (!unique.length) return {ok: false, reason: 'No stock movements were selected.'};
  const already = unique.find((m) => m.cancelled);
  if (already) return {ok: false, reason: `Movement ${already.id} is already cancelled; original evidence is retained and cannot be overwritten.`};
  const scopeIds = dependencyClosure({seedMovementIds: unique.map((m) => m.id)});
  return analyze({excludeIds: new Set(unique.map((m) => m.id)), scopeIds, cancellation: true});
}

export function previewInventoryCancellation(movement) { return previewInventoryCancellationCollection([movement]); }

export function previewValuationRecalculation({item = '', warehouse = '', fixWipCostIssues = false} = {}) {
  const scopeIds = dependencyClosure({item, warehouse});
  return analyze({item, warehouse, scopeIds, fixWipCostIssues});
}

// Bounded stream recalculation for ordinary backdated inventory events. It
// recalculates issues in one item/warehouse stream without traversing an
// unrelated production dependency graph or rebuilding the whole ledger.
export function previewStreamValuation({item = '', warehouse = ''} = {}) {
  if (!item || !warehouse) return {ok: false, reason: 'A stream valuation needs an item and warehouse.'};
  return analyze({item, warehouse, streamOnly: true});
}

function recordCorrection(movement, after, source) {
  if (movement.originalValue === undefined) movement.originalValue = Number(movement.value) || 0;
  if (movement.originalUnitCost === undefined) movement.originalUnitCost = Number(movement.unitCost) || 0;
  movement.correctionHistory = [...(movement.correctionHistory || []), {
    at: source?.date || movement.date,
    source: source?.id || 'recalculation',
    reason: source?.reason || 'Downstream valuation recalculation',
    before: Number(movement.value) || 0,
    after,
  }];
  const correctedValue = money(after);
  movement.value = correctedValue;
  movement.effectiveValue = correctedValue;
  movement.unitCost = Number(movement.qty) ? round(Math.abs(correctedValue / Number(movement.qty))) : 0;
  movement.effectiveUnitCost = movement.unitCost;
}

function lineDimensions(movement) {
  return {
    project: movement.project || '',
    location: movement.location || '',
    costCentre: movement.costCentre || '',
    sourceDocument: movement.sourceDocument || movement.reference || movement.invoice || movement.bill || '',
    sourceLine: movement.sourceLine || movement.id,
    stockMove: movement.id,
    movementId: movement.id,
    dimensions: {
      project: movement.project || '',
      location: movement.location || '',
      costCentre: movement.costCentre || '',
      item: movement.item || '',
      warehouse: movement.warehouse || '',
    },
  };
}

function adjustmentLines(preview) {
  const pairs = [...(preview.cancellationPairs || [])];
  for (const change of preview.changes || []) {
    const movement = change.movement;
    if (change.kind === 'issue') {
      if (Math.abs(change.postingImpact) < 0.005) continue;
      const inventory = inventoryAccountFor(movement, itemOf(movement));
      if (!change.destination || change.destination === inventory) continue;
      const dims = lineDimensions(movement);
      if (change.postingImpact > 0) pairs.push({debit: change.destination, credit: inventory, amount: money(change.postingImpact), ...dims});
      else pairs.push({debit: inventory, credit: change.destination, amount: money(-change.postingImpact), ...dims});
      continue;
    }
    if (change.kind === 'output') {
      if (Math.abs(change.impact) < 0.005) continue;
      const outputInventory = inventoryAccountFor(movement, itemOf(movement));
      for (const contribution of change.contributions) {
        if (Math.abs(contribution.amount) < 0.005) continue;
        const dims = lineDimensions(movement);
        if (contribution.amount > 0) pairs.push({debit: outputInventory, credit: contribution.account, amount: money(contribution.amount), ...dims});
        else pairs.push({debit: contribution.account, credit: outputInventory, amount: money(-contribution.amount), ...dims});
      }
    }
  }
  const grouped = new Map();
  for (const pair of pairs) {
    if (pair.debit === pair.credit) continue;
    const key = [pair.debit, pair.credit, pair.project, pair.location, pair.costCentre, pair.sourceDocument, pair.sourceLine].join('|');
    const row = grouped.get(key) || {...pair, amount: 0};
    row.amount = money(row.amount + pair.amount);
    grouped.set(key, row);
  }
  return [...grouped.values()].filter((row) => Math.abs(row.amount) >= 0.005);
}

function journalLines(preview) {
  const lines = [];
  const grouped = new Map();
  const add = (account, side, amount, pair, description) => {
    const key = [account, side, pair.project, pair.location, pair.costCentre, pair.sourceDocument, pair.sourceLine].join('|');
    const row = grouped.get(key) || {account, side, amount: 0, project: pair.project, location: pair.location, costCentre: pair.costCentre, sourceDocument: pair.sourceDocument, sourceLine: pair.sourceLine, stockMove: pair.stockMove, movementId: pair.movementId, dimensions: pair.dimensions, description};
    row.amount = money(row.amount + amount);
    grouped.set(key, row);
  };
  for (const pair of adjustmentLines(preview)) {
    add(pair.debit, 'debit', pair.amount, pair, 'Inventory valuation correction');
    add(pair.credit, 'credit', pair.amount, pair, 'Inventory valuation correction');
  }
  for (const row of grouped.values()) {
    if (Math.abs(row.amount) < 0.005) continue;
    lines.push({
      account: row.account,
      debit: row.side === 'debit' ? row.amount : 0,
      credit: row.side === 'credit' ? row.amount : 0,
      project: row.project,
      location: row.location,
      costCentre: row.costCentre,
      sourceDocument: row.sourceDocument,
      sourceLine: row.sourceLine,
      stockMove: row.stockMove,
      movementId: row.movementId,
      dimensions: row.dimensions,
      description: row.description,
    });
  }
  return lines;
}

export function postValuationAdjustments(preview, {date = BUSINESS_TODAY, source = 'Recalculation', sourceId = '', actor = 'A. Rehman'} = {}) {
  if (!preview?.ok) return null;
  const lock = postingProblem(date);
  if (lock) return {error: lock};
  const lines = journalLines(preview);
  if (!lines.length) return null;
  const id = 'RECALC-' + (sourceId || 'UNSPECIFIED');
  const fingerprint = JSON.stringify(adjustmentLines(preview));
  const existing = SESSION_JOURNALS.find((j) => j.id === id);
  if (existing) {
    if (existing.metadata?.fingerprint === fingerprint) return {journalId: id, replayed: true};
    return {error: `Journal ${id} already exists with different content. Original evidence is not overwritten; use a distinct correction identity.`};
  }
  postJournal({
    id, date, narrative: `Inventory valuation correction · ${source}`, party: '',
    source: 'Recalculation', subtype: 'Valuation', reference: sourceId, actor, lines,
    links: {sourceId, movementIds: [...(preview.changes || []).map((c) => c.movement.id), ...(preview.cancelledMovements || []).map((m) => m.id)]},
    metadata: {recalculation: true, fingerprint, originalClosingValue: preview.originalClosingValue, correctedClosingValue: preview.correctedClosingValue, stockValueDelta: preview.stockValueDelta},
  });
  return {journalId: id};
}

function applyBatchProjection(excludeIds) {
  const deltaByBatch = new Map();
  for (const movement of STOCK_MOVES.filter((m) => active(m) && excludeIds.has(m.id) && m.batch)) {
    const delta = Number(movement.qty) > 0 ? -Number(movement.qty) : Math.abs(Number(movement.qty));
    deltaByBatch.set(movement.batch, round((deltaByBatch.get(movement.batch) || 0) + delta));
  }
  for (const [batchId, delta] of deltaByBatch) {
    const batch = BATCHES.find((b) => b.id === batchId);
    if (!batch) throw new Error(`Batch ${batchId} no longer exists.`);
    const remaining = roundQuantity(Number(batch.remaining) + delta, batch.item);
    if (remaining < -EPS) throw new Error(`Batch ${batchId} would retain ${remaining}; cancellation is not safe.`);
    batch.remaining = remaining;
    batch.status = remaining <= 0.005 ? 'depleted' : 'open';
  }
}

function updateSerialRegister(movements, date) {
  for (const movement of movements) {
    const serials = movement.serials || (movement.serial ? [movement.serial] : []);
    for (const serial of serials) {
      const record = SERIALS.find((s) => s.serial === serial);
      if (!record) continue;
      if (Number(movement.qty) > 0) { record.status = 'cancelled'; record.cancelledAt = date; }
      else { record.status = 'available'; record.returnedAt = date; }
      record.lastMovementId = movement.id;
    }
  }
}

function applyAssetImpacts(preview, {date, sourceId, reason}) {
  const journals = [];
  for (const impact of preview.assetImpacts || []) {
    const recorded = recordAssetCostImpact({assetCode: impact.assetCode, amount: impact.amount, date, sourceId, reason, movementId: impact.movementId});
    if (!recorded.ok) throw new Error(recorded.reason);
    const depreciation = recalculateAssetDepreciation({assetCode: impact.assetCode, periodEnd: date, date, sourceId: `${sourceId || 'RECALC'}-DEP-${impact.assetCode}`, reason: `${reason} · ${impact.movementId}`});
    if (!depreciation.ok) throw new Error(depreciation.reason);
    if (depreciation.journalId) journals.push(depreciation.journalId);
  }
  return journals;
}

export function applyInventoryCancellationCollection(movements = [], {date = BUSINESS_TODAY, source = 'Cancellation', sourceId = '', postAdjustments = true} = {}) {
  const unique = [...new Map(movements.filter(Boolean).map((m) => [m.id, m])).values()];
  if (!unique.length) return {ok: false, reason: 'No stock movements were selected.'};
  const lock = postingProblem(date);
  if (lock) return {ok: false, reason: lock};
  const movementIds = unique.map((m) => m.id).join('|');
  const sameSource = CANCELLATION_RUNS.filter((run) => run.sourceId === sourceId);
  const replay = sameSource.find((run) => run.movementIds.join('|') === movementIds);
  if (replay) return {...replay.result, replayed: true};
  if (sameSource.length) return {ok: false, reason: `Cancellation identity ${sourceId || '(blank)'} was already used for different movements. Use a new correction identity for a distinct cancellation event.`};
  const already = unique.find((m) => m.cancelled);
  if (already) return {ok: false, reason: `Movement ${already.id} is already cancelled; original evidence is retained and cannot be overwritten.`};
  const preview = previewInventoryCancellationCollection(unique);
  if (!preview.ok) return preview;
  let journal = null;
  try {
    runTransaction(() => {
      if (postAdjustments) journal = postValuationAdjustments(preview, {date, source, sourceId});
      if (journal?.error) throw new Error(journal.error);
      applyBatchProjection(new Set(unique.map((m) => m.id)));
      updateSerialRegister(unique, date);
      for (const movement of unique) {
        movement.cancelledSnapshot = {
          qty: movement.qty, value: movement.value, unitCost: movement.unitCost,
          batch: movement.batch, serials: movement.serials || (movement.serial ? [movement.serial] : []),
          sequence: movement.sequence, source: movement.source, sourceType: movement.sourceType, reference: movement.reference,
        };
        if (movement.originalValue === undefined) movement.originalValue = Number(movement.value) || 0;
        if (movement.originalUnitCost === undefined) movement.originalUnitCost = Number(movement.unitCost) || 0;
        movement.cancelled = true;
        movement.cancelledAt = date;
        movement.cancelledBy = sourceId;
        movement.qty = 0;
        movement.value = 0;
        movement.effectiveValue = 0;
      }
      for (const change of preview.changes) {
        recordCorrection(change.movement, change.after, {id: sourceId, date, reason: `Cancellation ${sourceId}`});
        change.movement.correctedByDestination = {...(change.movement.correctedByDestination || {}), [change.destination || 'output']: round((change.movement.correctedByDestination?.[change.destination || 'output'] || 0) + change.impact)};
      }
      applyAssetImpacts(preview, {date, sourceId, reason: `Cancellation ${sourceId}`});
      CANCELLATION_RUNS.push({sourceId, movementIds: unique.map((m) => m.id), date, result: {...preview, journalId: journal?.journalId || ''}});
    }, 'inventory-cancellation');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {...preview, journalId: journal?.journalId || '', assetJournals: preview.assetImpacts?.length ? [journal?.journalId, ...(preview.assetImpacts || []).map((a) => `${sourceId || 'RECALC'}-DEP-${a.assetCode}`)] : [], recalculated: preview.changes.length};
}

export function applyInventoryCancellation(movement, options = {}) { return applyInventoryCancellationCollection([movement], options); }

export function recalculateInventory({item = '', warehouse = '', date = BUSINESS_TODAY, sourceId = '', reason = 'Valuation recalculation', actor = 'A. Rehman', post = true, external = false, externalReference = '', fixWipCostIssues = false} = {}) {
  if (!can('inventory', 'movements', 'create') && !can('inventory', 'adjustments', 'create')) return {ok: false, reason: 'The current user has no inventory correction authority.'};
  if (!item && !warehouse) return {ok: false, reason: 'Choose an item or warehouse to recalculate.'};
  let postingDate = date;
  if (external) {
    if (!externalReference) return {ok: false, reason: 'An external correction requires the retained external reference.'};
    postingDate = BUSINESS_TODAY;
  }
  const lock = postingProblem(postingDate);
  if (lock) return {ok: false, reason: lock};
  const key = sourceId ? `${sourceId}|${item}|${warehouse}` : `${date}|${item}|${warehouse}`;
  const preview = previewValuationRecalculation({item, warehouse, fixWipCostIssues});
  if (!preview.ok) return preview;
  const fingerprint = JSON.stringify({
    date, postingDate, reason, item, warehouse, external: !!external, externalReference,
    changes: (preview.changes || []).map((c) => ({id: c.movement.id, kind: c.kind, before: c.before, after: c.after, destination: c.destination})),
    assetImpacts: preview.assetImpacts || [],
  });
  const replay = RECALCULATION_RUNS.find((run) => run.key === key);
  if (replay) {
    if (!preview.changes.length || replay.fingerprint === fingerprint) return {...replay.result, replayed: true};
    return {ok: false, reason: `Correction identity ${sourceId || '(blank)'} was already used for a different payload. Use a new identity for this subsequent correction.`};
  }
  let journal = null;
  try {
    runTransaction(() => {
      if (post) journal = postValuationAdjustments(preview, {date: postingDate, source: reason, sourceId, actor});
      if (journal?.error) throw new Error(journal.error);
      for (const change of preview.changes) recordCorrection(change.movement, change.after, {id: sourceId || 'recalculation', date: postingDate, reason});
      applyWipCostValuations(preview.changes, {date: postingDate, sourceId: sourceId || 'recalculation', reason});
      applyAssetImpacts(preview, {date: postingDate, sourceId: sourceId || 'recalculation', reason});
      RECALCULATION_RUNS.push({key, fingerprint, item, warehouse, date, postingDate, sourceId, external, externalReference, result: {...preview, journalId: journal?.journalId || ''}});
    }, 'inventory-recalculation');
  } catch (error) { return {ok: false, reason: error.message}; }
  return {...preview, negative: null, beforeValue: preview.originalClosingValue, afterValue: preview.correctedClosingValue, journalId: journal?.journalId || ''};
}

export function recalculateItemWarehouse(item, warehouse, options = {}) {
  return recalculateInventory({item, warehouse, ...options, sourceId: options.sourceId || `ITEM-${item}-${warehouse}`});
}

// Automatic propagation for a backdated receipt. Only movements after the
// receipt date can be affected by the revised weighted-average/FIFO position.
// Corrections are posted on each affected movement date and retain a linked
// adjustment journal; no posted history is silently rewritten.
export function propagateDatedValuationCorrections({item = '', warehouse = '', sourceDate = '', sourceSequence = null, sourceMovementId = '', sourceId = '', reason = 'Backdated receipt revaluation', actor = 'A. Rehman', _visited = null} = {}) {
  if (!item || !warehouse || !sourceDate) return {ok: false, reason: 'A valuation propagation needs an item, warehouse and source date.'};
  const visited = _visited || new Set();
  const visitKey = `${item}|${warehouse}|${sourceDate}|${sourceMovementId}`;
  if (visited.has(visitKey)) return {ok: true, changes: 0, journalIds: [], skipped: true};
  visited.add(visitKey);
  const preview = previewStreamValuation({item, warehouse});
  if (!preview.ok) return preview;
  const orderOf = (movement) => Number(movement.sequence) || STOCK_MOVES.indexOf(movement) + 1;
  const changes = (preview.changes || []).filter((change) => {
    const movement = change.movement;
    if (sourceMovementId && movement.id === sourceMovementId) return false;
    const date = String(movement.date || '');
    if (date > String(sourceDate)) return true;
    if (date !== String(sourceDate) || sourceSequence === null) return false;
    return orderOf(movement) > Number(sourceSequence);
  });
  if (!changes.length) return {ok: true, changes: 0, journalIds: []};
  const groups = new Map();
  for (const change of changes) {
    const key = String(change.movement.date || sourceDate);
    groups.set(key, [...(groups.get(key) || []), change]);
  }
  const journalIds = [];
  runTransaction(() => {
    for (const [date, group] of [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const lock = postingProblem(date);
      if (lock) throw new Error(`Valuation propagation affects ${date}, which cannot be corrected: ${lock}`);
      const subset = {...preview, changes: group, cancellationPairs: []};
      const posted = postValuationAdjustments(subset, {date, source: `Dated valuation propagation · ${reason}`, sourceId: `${sourceId}-${date}`, actor});
      if (posted?.error) throw new Error(posted.error);
      for (const change of group) {
        recordCorrection(change.movement, change.after, {id: sourceId, date, reason});
        if (change.movement.type === 'transfer' && Number(change.movement.qty) < 0) {
          const inbound = STOCK_MOVES.find((movement) => movement.type === 'transfer' && Number(movement.qty) > 0 && movement.warehouse !== change.movement.warehouse && (movement.costLinks || []).some((link) => link.movementId === change.movement.id));
          if (inbound) {
            const inboundValue = money(Math.abs(Number(change.after) || 0));
            if (Math.abs(inboundValue - Number(inbound.value || 0)) > 0.005) recordCorrection(inbound, inboundValue, {id: sourceId, date: inbound.date, reason: `${reason} · paired transfer inbound`});
            const downstream = propagateDatedValuationCorrections({item, warehouse: inbound.warehouse, sourceDate: inbound.date, sourceSequence: inbound.sequence ?? null, sourceMovementId: inbound.id, sourceId: `${sourceId}-IN`, reason, actor, _visited: visited});
            if (!downstream.ok) throw new Error(downstream.reason);
            journalIds.push(...(downstream.journalIds || []));
          }
        }
      }
      applyWipCostValuations(group, {date, sourceId, reason});
      const assetImpacts = (preview.assetImpacts || []).filter((impact) => group.some((change) => change.movement.id === impact.movementId));
      if (assetImpacts.length) applyAssetImpacts({...preview, assetImpacts}, {date, sourceId, reason});
      if (posted?.journalId) journalIds.push(posted.journalId);
    }
  }, 'valuation-propagation');
  return {ok: true, changes: changes.length, journalIds};
}
