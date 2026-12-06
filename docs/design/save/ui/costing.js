// Original-transaction issue valuation. The same policy is used by ordinary
// sales, POS, inventory, orders, manufacturing and the correction engine.
import {STOCK_MOVES, BATCHES, averageCost, openBatches} from './ops-model.js';
import {ITEMS} from './accounting-model.js';
import {setting} from './settings-store.js';
import {BUSINESS_TODAY} from './periods.js';

const round = (n) => Math.round((Number(n) || 0) * 1000000) / 1000000;
export function poolAverageCost(item, warehouse, asOf = BUSINESS_TODAY) {
  const rows = STOCK_MOVES.filter((m) => m && (!m.cancelled || (m.cancelledAt && String(m.cancelledAt) > String(asOf))) && m.item === item && m.warehouse === warehouse && m.date <= asOf);
  const qty = rows.reduce((n, m) => n + (m.cancelled ? Number(m.cancelledSnapshot?.qty || 0) : Number(m.qty || 0)), 0);
  const value = rows.reduce((n, m) => n + (m.cancelled ? Number(m.cancelledSnapshot?.value || 0) : Number(m.value || 0)), 0);
  return qty > 0.000001 ? Math.abs(value / qty) : averageCost(item);
}
export function costingPolicy(itemCode) {
  const item = ITEMS.find((i) => i.code === itemCode) || {};
  return String(item.costingPolicy || setting('inventory', 'costing', 'Weighted average')).toLowerCase();
}
function movementLayers(item, warehouse, asOf) {
  const rows = STOCK_MOVES.filter((m) => m && (!m.cancelled || (m.cancelledAt && String(m.cancelledAt) > String(asOf || BUSINESS_TODAY))) && (Number(m.qty) !== 0 || Number(m.value) !== 0) && m.item === item && m.warehouse === warehouse && (!asOf || m.date <= asOf))
    .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || (Number(a.sequence || 0) || STOCK_MOVES.indexOf(a) + 1) - (Number(b.sequence || 0) || STOCK_MOVES.indexOf(b) + 1) || String(a.id).localeCompare(String(b.id)));
  const layers = [];
  for (const row of rows) {
    const qty = row.cancelled ? Number(row.cancelledSnapshot?.qty || 0) : Number(row.qty) || 0;
    if (qty === 0) {
      const delta = row.cancelled ? Number(row.cancelledSnapshot?.value || 0) : Number(row.value) || 0;
      const totalQty = layers.reduce((n, layer) => n + layer.qty, 0);
      if (totalQty > 0.000001) layers.forEach((layer) => { layer.unit += delta / totalQty; });
      continue;
    }
    if (qty > 0) { layers.push({id: row.id, batch: row.batch || '', qty, unit: (row.cancelled ? Number(row.cancelledSnapshot?.value || 0) : Number(row.value) || 0) / qty}); continue; }
    let left = Math.abs(qty);
    for (const layer of layers) {
      if (left <= 0.000001) break;
      const take = Math.min(left, layer.qty);
      layer.qty = round(layer.qty - take);
      left = round(left - take);
    }
    for (let i = layers.length - 1; i >= 0; i -= 1) if (layers[i].qty <= 0.000001) layers.splice(i, 1);
  }
  return layers;
}
export function issueValuation({item, warehouse, qty, date = BUSINESS_TODAY, batch = '', costLayer = ''}) {
  const quantity = round(qty);
  if (!(quantity > 0)) throw new Error('Issue quantity must be greater than zero.');
  const policy = costingPolicy(item);
  if (policy.includes('specific') || policy.includes('identification')) {
    const key = costLayer || batch;
    if (!key) throw new Error(`Specific identification requires a cost layer or batch for ${item}.`);
    const batchRecord = BATCHES.find((b) => b.item === item && b.warehouse === warehouse && (b.id === key || b.code === key));
    if (batchRecord) {
      if (Number(batchRecord.remaining) + 0.000001 < quantity) throw new Error(`Cost layer ${key} has only ${batchRecord.remaining} remaining for ${item}.`);
      return {unitCost: round(batchRecord.unitCost), value: round(quantity * batchRecord.unitCost), method: 'specific', layer: key};
    }
    const layer = movementLayers(item, warehouse, date).find((row) => row.id === key || row.batch === key);
    if (!layer || layer.qty + 0.000001 < quantity) throw new Error(`Cost layer ${key} is not available for ${quantity} of ${item}.`);
    return {unitCost: round(layer.unit), value: round(quantity * layer.unit), method: 'specific', layer: key};
  }
  if (policy.includes('fifo')) {
    const source = movementLayers(item, warehouse, date);
    const total = source.reduce((n, layer) => n + Number(layer.qty || 0), 0);
    if (total + 0.000001 < quantity) throw new Error(`FIFO cost layers have only ${total} available for ${quantity} of ${item} in ${warehouse}.`);
    let left = quantity, value = 0;
    for (const layer of source) {
      if (left <= 0.000001) break;
      const take = Math.min(left, layer.qty);
      value += take * layer.unit;
      left = round(left - take);
    }
    return {unitCost: round(value / quantity), value: round(value), method: 'fifo'};
  }
  const unitCost = poolAverageCost(item, warehouse, date);
  return {unitCost, value: round(quantity * unitCost), method: 'weighted-average'};
}


function fifoPickCosts({item, warehouse, qty, date, picks}) {
  const layers = movementLayers(item, warehouse, date);
  let layerIndex = 0, layerLeft = layers[0]?.qty || 0;
  const out = [];
  let totalLeft = qty;
  for (const pick of picks) {
    let pickLeft = Number(pick.qty);
    let value = 0;
    while (pickLeft > 0.000001) {
      if (layerIndex >= layers.length || layerLeft <= 0.000001) throw new Error(`FIFO cost layers are insufficient for ${qty} of ${item} in ${warehouse}.`);
      const take = Math.min(pickLeft, layerLeft);
      value += take * layers[layerIndex].unit;
      pickLeft = round(pickLeft - take);
      layerLeft = round(layerLeft - take);
      totalLeft = round(totalLeft - take);
      if (layerLeft <= 0.000001) { layerIndex += 1; layerLeft = layers[layerIndex]?.qty || 0; }
    }
    out.push({...pick, unitCost: round(value / Number(pick.qty)), value: round(value)});
  }
  if (totalLeft > 0.000001) throw new Error(`FIFO cost layers are insufficient for ${qty} of ${item} in ${warehouse}.`);
  return out;
}

export function batchIssueCost({item, warehouse, qty, date = BUSINESS_TODAY, picks = []}) {
  const policy = costingPolicy(item);
  if (policy.includes('specific') || policy.includes('identification')) throw new Error(`Specific identification for ${item} requires an explicit batch selection.`);
  if (policy.includes('fifo')) return fifoPickCosts({item, warehouse, qty, date, picks});
  const unitCost = poolAverageCost(item, warehouse, date);
  return picks.map((pick) => ({...pick, unitCost, value: round(Number(pick.qty) * unitCost)}));
}
