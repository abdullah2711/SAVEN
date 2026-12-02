// Shared inventory valuation recalculation engine. All calculations are
// chronological, destination-aware and preserve original evidence.
import {STOCK_MOVES, BATCHES, reverseBatchMovement} from './ops-model.js';
import {postJournal} from './ledger-store.js';
import {BUSINESS_TODAY} from './periods.js';

const round = (n) => Math.round((Number(n) || 0) * 1000000) / 1000000;
const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
const active = (m) => m && !m.cancelled && Number(m.qty) !== 0 && m.item && m.warehouse;
const sequence = (m) => Number(m.sequence || String(m.id).match(/(\d+)$/)?.[1] || 0);
const compare = (a, b) => String(a.date || '').localeCompare(String(b.date || '')) || sequence(a) - sequence(b) || String(a.id).localeCompare(String(b.id));

function destination(m) {
  if (m.destinationAccount) return m.destinationAccount;
  const src = String(m.source || '').toLowerCase();
  if (src.includes('manufactur') || src.includes('production') || src.includes('work order')) return '103002';
  if (src.includes('wip')) return '103004';
  if (src.includes('asset')) return '104002';
  if (src.includes('transfer')) return '103001';
  if (src.includes('sales') || src.includes('delivery') || src.includes('pos')) return m.cogsAccount || '501001';
  return m.cogsAccount || '502001';
}

function simulate(item, warehouse, excludeIds = new Set()) {
  const rows = STOCK_MOVES.filter((m) => active(m) && m.item === item && m.warehouse === warehouse && !excludeIds.has(m.id)).sort(compare);
  let qty = 0, value = 0, negative = null;
  const changes = [];
  for (const movement of rows) {
    const q = Number(movement.qty) || 0;
    if (q > 0) { qty = round(qty + q); value = round(value + Number(movement.value || 0)); continue; }
    const issueQty = Math.abs(q);
    if (issueQty > qty + 0.000001) { negative = {movement, date: movement.date, item, warehouse, available: qty, requested: issueQty}; break; }
    const before = Number(movement.value) || 0;
    const corrected = round(-(qty ? value / qty : 0) * issueQty);
    qty = round(qty - issueQty);
    value = round(value + corrected);
    if (Math.abs(corrected - before) > 0.000001) changes.push({movement, before, after: corrected, delta: round(corrected - before), destination: destination(movement)});
  }
  return {negative, changes, closingQty: qty, closingValue: value};
}

function baseline(item, warehouse) {
  return simulate(item, warehouse);
}

export function previewInventoryCancellationCollection(movements = []) {
  if (!movements.length) return {ok: false, reason: 'No stock movements were selected.'};
  const streams = new Map();
  movements.forEach((m) => { const key = m.item + '|' + m.warehouse; if (!streams.has(key)) streams.set(key, {item: m.item, warehouse: m.warehouse, movements: []}); streams.get(key).movements.push(m); });
  const excluded = new Set(movements.map((m) => m.id));
  const batches = [];
  for (const movement of movements) {
    if (movement.batch) {
      const batch = BATCHES.find((b) => b.id === movement.batch);
      if (batch && Number(movement.qty) > 0 && Number(batch.remaining) + 0.000001 < Number(movement.qty)) batches.push({movement, batch, reason: `Batch ${batch.id} has only ${batch.remaining} remaining; ${movement.qty} would be reversed.`});
    }
  }
  let originalClosing = 0, correctedClosing = 0, affected = 0;
  const changes = [];
  for (const stream of streams.values()) {
    const before = baseline(stream.item, stream.warehouse);
    const after = simulate(stream.item, stream.warehouse, excluded);
    if (after.negative) return {ok: false, reason: `Cancelling the selected movements would make ${stream.item} negative in ${stream.warehouse} on ${after.negative.date}: available ${after.negative.available}, required ${after.negative.requested}.`, negative: after.negative};
    originalClosing = money(originalClosing + before.closingValue);
    correctedClosing = money(correctedClosing + after.closingValue);
    affected += after.changes.length;
    changes.push(...after.changes.map((c) => ({...c, item: stream.item, warehouse: stream.warehouse})));
  }
  if (batches.length) return {ok: false, reason: batches[0].reason, batches};
  const removedValue = money(movements.reduce((n, m) => n + Number(m.value || 0), 0));
  const destinations = changes.reduce((map, c) => { map[c.destination] = money((map[c.destination] || 0) + c.delta); return map; }, {});
  return {ok: true, movements: movements.length, streams: streams.size, affected, changes, removedValue, originalClosingValue: originalClosing, correctedClosingValue: correctedClosing, stockValueDelta: money(correctedClosing - originalClosing), cogsDelta: money(Object.entries(destinations).filter(([a]) => a === '501001').reduce((n, [, v]) => n + v, 0)), destinations};
}

export function previewInventoryCancellation(movement) { return previewInventoryCancellationCollection([movement]); }

function recordCorrection(movement, after, source) {
  if (movement.originalValue === undefined) movement.originalValue = Number(movement.value) || 0;
  if (movement.originalUnitCost === undefined) movement.originalUnitCost = Number(movement.unitCost) || 0;
  movement.correctionHistory = [...(movement.correctionHistory || []), {at: source?.date || movement.date, source: source?.id || 'recalculation', before: Number(movement.value) || 0, after, reason: source?.reason || 'Downstream valuation recalculation'}];
  movement.value = after; movement.effectiveValue = after;
  movement.unitCost = Number(movement.qty) ? Math.abs(after / Number(movement.qty)) : 0;
  movement.effectiveUnitCost = movement.unitCost;
}

export function postValuationAdjustments(preview, {date = BUSINESS_TODAY, source = 'Recalculation', sourceId = ''} = {}) {
  if (!preview?.ok || !preview.destinations) return null;
  const lines = [];
  Object.entries(preview.destinations).forEach(([account, delta]) => {
    if (Math.abs(delta) < 0.005) return;
    if (delta > 0) lines.push({account, debit: money(delta), credit: 0, description: 'Inventory valuation correction'} , {account: '103001', debit: 0, credit: money(delta), description: 'Inventory control correction'});
    else lines.push({account: '103001', debit: money(-delta), credit: 0, description: 'Inventory control correction'}, {account, debit: 0, credit: money(-delta), description: 'Inventory valuation correction'});
  });
  if (!lines.length) return null;
  const id = 'RECALC-' + (sourceId || String(Date.now()));
  postJournal({id, date, narrative: `Inventory valuation correction · ${source}`, source: 'Recalculation', subtype: 'Valuation', reference: sourceId, lines});
  return id;
}

export function applyInventoryCancellationCollection(movements = [], {date = BUSINESS_TODAY, source = 'Cancellation', sourceId = '', postAdjustments = true} = {}) {
  const preview = previewInventoryCancellationCollection(movements);
  if (!preview.ok) return preview;
  movements.forEach((movement) => {
    reverseBatchMovement(movement);
    movement.cancelled = true; movement.cancelledAt = date; movement.cancelledBy = sourceId;
    movement.originalQty = movement.qty; movement.originalValue = movement.value;
    movement.qty = 0; movement.value = 0; movement.effectiveValue = 0;
  });
  preview.changes.forEach(({movement, after, delta, destination: dest}) => {
    recordCorrection(movement, after, {id: sourceId, date, reason: `Cancellation ${sourceId}`});
    movement.correctedByDestination = {...(movement.correctedByDestination || {}), [dest]: round((movement.correctedByDestination?.[dest] || 0) + delta)};
  });
  const journalId = postAdjustments ? postValuationAdjustments(preview, {date, source, sourceId}) : null;
  return {...preview, journalId, recalculated: preview.changes.length};
}

export function applyInventoryCancellation(movement, options = {}) { return applyInventoryCancellationCollection([movement], options); }

export function recalculateItemWarehouse(item, warehouse, options = {}) {
  // Full-stream recalculation without cancellation: compare current effective values.
  const rows = STOCK_MOVES.filter((m) => active(m) && m.item === item && m.warehouse === warehouse).sort(compare);
  const before = rows.reduce((n, m) => n + Number(m.value || 0), 0);
  const result = simulate(item, warehouse);
  if (result.negative) return result;
  result.changes.forEach(({movement, after}) => recordCorrection(movement, after, options.source || {id: 'recalculation', date: options.date}));
  return {...result, beforeValue: before, afterValue: result.closingValue};
}
