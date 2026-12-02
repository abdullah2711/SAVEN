// Shared inventory valuation recalculation engine. Simulated movements are
// recalculated chronologically under weighted-average costing; the same
// dependency analysis is used before cancellation.
import {STOCK_MOVES, BATCHES, reverseBatchMovement} from './ops-model.js';

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

function active(m) { return m && !m.cancelled && Number(m.qty) !== 0 && m.item && m.warehouse; }
function sameStream(m, ref) { return active(m) && m.item === ref.item && m.warehouse === ref.warehouse; }

export function streamMovements(item, warehouse, from = '') {
  return STOCK_MOVES.filter((m) => active(m) && m.item === item && m.warehouse === warehouse && (!from || String(m.date || '') >= from))
    .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.id).localeCompare(String(b.id)));
}

function recalculate(item, warehouse, excludeId = '') {
  const all = STOCK_MOVES.filter((m) => active(m) && m.item === item && m.warehouse === warehouse && m.id !== excludeId)
    .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.id).localeCompare(String(b.id)));
  let qty = 0, value = 0, negative = null;
  const changes = [];
  for (const movement of all) {
    const q = Number(movement.qty) || 0;
    if (q > 0) { qty += q; value = round2(value + Number(movement.value || 0)); continue; }
    const issueQty = Math.abs(q);
    if (issueQty > qty + 0.000001) { negative = {movement, date: movement.date, item, warehouse, available: qty, requested: issueQty}; break; }
    const before = Number(movement.value) || 0;
    const unit = qty ? value / qty : 0;
    const corrected = round2(-unit * issueQty);
    qty = round2(qty - issueQty);
    value = round2(value + corrected);
    if (Math.abs(corrected - before) > 0.005) changes.push({movement, before, after: corrected, delta: round2(corrected - before)});
  }
  return {negative, changes, closingQty: qty, closingValue: value};
}

export function previewInventoryCancellation(movement) {
  if (!movement || !movement.item) return {ok: false, reason: 'The stock movement has no item/warehouse identity.'};
  const result = recalculate(movement.item, movement.warehouse, movement.id);
  if (result.negative) return {ok: false, reason: `Cancelling ${movement.id} would make ${movement.item} negative in ${movement.warehouse} on ${result.negative.date}: available ${result.negative.available}, required ${result.negative.requested}.`, negative: result.negative};
  const cogsDelta = round2(result.changes.reduce((n, c) => n + c.delta, 0));
  const removedValue = round2(Number(movement.value) || 0);
  return {ok: true, affected: result.changes.length, cogsDelta, removedValue, stockValueDelta: round2(result.closingValue - (Number(movement.value) || 0)), changes: result.changes, closingValue: result.closingValue};
}

export function applyInventoryCancellation(movement) {
  const preview = previewInventoryCancellation(movement);
  if (!preview.ok) return preview;
  reverseBatchMovement(movement);
  movement.cancelled = true;
  movement.cancelledAt = '2026-11-30';
  movement.originalQty = movement.qty;
  movement.originalValue = movement.value;
  movement.qty = 0;
  movement.value = 0;
  const recalculated = recalculate(movement.item, movement.warehouse);
  recalculated.changes.forEach(({movement: issue, after}) => { issue.unitCost = Math.abs(after / Number(issue.qty || 1)); issue.value = after; });
  return {...preview, recalculated: recalculated.changes.length, closingValue: recalculated.closingValue};
}

export function recalculateItemWarehouse(item, warehouse) {
  const result = recalculate(item, warehouse);
  if (result.negative) return result;
  result.changes.forEach(({movement, after}) => { movement.unitCost = Math.abs(after / Number(movement.qty || 1)); movement.value = after; });
  return result;
}
