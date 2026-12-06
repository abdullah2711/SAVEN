// Operational fixtures: warehouses, stock, manufacturing and assets.
// Every balance is derived from movements; nothing is stored twice.
import {ITEMS, COST_CENTRES, PROJECTS, LOCATIONS, PARTIES, chart} from './accounting-model.js';
import {postJournal} from './ledger-store.js';
import {registerArray, registerValue} from './transaction.js';
import {BUSINESS_TODAY} from './periods.js';

export const WAREHOUSES = [
  {code: 'WH-KHI', name: 'Central warehouse', location: 'WH-KHI', address: 'Korangi Industrial Area', custodian: 'S. Ali', bins: 'A1-A12', active: true},
  {code: 'WH-OUT', name: 'Outlet store', location: 'OUT-KHI-01', address: 'Clifton outlet back room', custodian: 'A. Khan', bins: 'S1-S4', active: true},
  {code: 'WH-SITE', name: 'Site store', location: 'HQ', address: 'Head office store', custodian: 'N. Farooq', bins: 'H1-H3', active: true},
];

export const WORK_CENTRES = [
  {code: 'WC-PRINT', name: 'Printing', rate: 850, capacity: 480, calendar: 'Mon–Sat'},
  {code: 'WC-PACK', name: 'Packing', rate: 450, capacity: 600, calendar: 'Mon–Sat'},
  {code: 'WC-FIN', name: 'Finishing', rate: 600, capacity: 300, calendar: 'Mon–Fri'},
];

const seeded = (() => { let x = 0x9e3779b9; return () => { x = (x * 1103515245 + 12345) >>> 0; return x / 4294967296; }; })();
const r2 = (n) => Math.round(n * 100) / 100;
const day = (i) => String(1 + Math.floor(i * 26 / 40)).padStart(2, '0');

export const STOCK_MOVES = (() => {
  const tracked = ['ITM-PACK', 'ITM-INK'];
  const out = [];
  const balance = new Map();
  let n = 0;
  for (let i = 0; i < 40; i++) {
    const item = tracked[i % tracked.length];
    const warehouse = WAREHOUSES[i % WAREHOUSES.length].code;
    const key = item + '|' + warehouse;
    const available = balance.get(key) || 0;
    const type = i % 4 === 0 || available < 35 ? 'receipt' : 'issue';
    const wanted = type === 'receipt' ? 20 + Math.floor(seeded() * 60) : 5 + Math.floor(seeded() * 25);
    const qty = type === 'receipt' ? wanted : Math.min(wanted, Math.floor(available - 5));
    if (qty <= 0) continue;
    balance.set(key, available + (type === 'receipt' ? qty : -qty));
    const cost = item === 'ITM-PACK' ? r2(18 + seeded() * 10) : r2(420 + seeded() * 120);
    out.push({
      id: 'MV-' + String(1001 + n++), date: '2026-11-' + day(i), type, item, warehouse,
      qty: type === 'receipt' ? qty : -qty, unitCost: cost, value: r2(cost * (type === 'receipt' ? qty : -qty)),
      source: type === 'receipt' ? 'Goods receipt' : 'Delivery note', sourceType: type === 'receipt' ? 'goods-receipt' : 'delivery-note',
      reference: (type === 'receipt' ? 'GRN-' : 'DN-') + String(2001 + i),
      sourceDocument: (type === 'receipt' ? 'GRN-' : 'DN-') + String(2001 + i),
      project: PROJECTS[i % PROJECTS.length].code, location: WAREHOUSES[i % WAREHOUSES.length].location, reason: '', batch: '',
    });
  }
  return out;
})();

// Authoritative event sequencing. The counter is assigned when a movement is
// created and never inferred from a date or a textual identifier.
let movementSequence = STOCK_MOVES.length;
registerValue(() => movementSequence, (value) => { movementSequence = Number(value) || 0; }, 'stock-movement-sequence');
STOCK_MOVES.forEach((movement, index) => { if (movement.sequence === undefined) movement.sequence = index + 1; });
export function nextMovementSequence() { movementSequence += 1; return movementSequence; }
export function registerStockMovement(movement) {
  if (movement.sequence === undefined) movement.sequence = nextMovementSequence();
  STOCK_MOVES.push(movement);
  return movement;
}

// Units of measure carry their own precision. Business quantities are rounded
// only to the precision of the recorded unit, never to a universal decimal.
export const UOM_PRECISION = {piece: 3, litre: 3, hour: 2, month: 2, sqm: 2, lot: 3, kg: 3, metre: 2, m: 2};
export function quantityPrecision(itemOrCode) {
  const code = typeof itemOrCode === 'string' ? itemOrCode : itemOrCode?.code;
  const item = ITEMS.find((entry) => entry.code === code) || (typeof itemOrCode === 'object' ? itemOrCode : {});
  // One precision contract: explicit quantityPrecision wins, then the legacy
  // qtyDecimals master-data field, then the unit-of-measure default.
  if (Number.isInteger(item.quantityPrecision)) return item.quantityPrecision;
  if (Number.isInteger(item.qtyDecimals)) return item.qtyDecimals;
  return UOM_PRECISION[item.unit] ?? 3;
}
export function roundQuantity(qty, itemOrCode) {
  const precision = quantityPrecision(itemOrCode);
  const factor = 10 ** precision;
  return Math.round((Number(qty) || 0) * factor) / factor;
}

// Dated stock projections. Every operational read uses the same effective
// movements so a historical balance can never be reconstructed from current
// configuration or from later transactions.
export function stockBalances(asOf = '') {
  const map = new Map();
  const cutoff = asOf || '';
  for (const m of STOCK_MOVES) {
    if (!m.item || !m.warehouse || m.qty === undefined) continue;
    if (m.reversed) continue;
    if (cutoff && String(m.date || '') > String(cutoff)) continue;
    const visibleCancelled = m.cancelled && cutoff && m.cancelledAt && String(m.cancelledAt) > String(cutoff);
    if (m.cancelled && !visibleCancelled) continue;
    const key = m.item + '|' + m.warehouse;
    const row = map.get(key) || {item: m.item, warehouse: m.warehouse, qty: 0, value: 0, last: ''};
    row.qty += visibleCancelled ? Number(m.cancelledSnapshot?.qty ?? 0) : Number(m.qty) || 0;
    row.value = r2(row.value + (visibleCancelled ? Number(m.cancelledSnapshot?.value ?? 0) : (Number(m.value) || 0)));
    row.last = String(m.date || '') > row.last ? String(m.date || '') : row.last;
    map.set(key, row);
  }
  return [...map.values()].map((r) => ({...r, qty: roundQuantity(r.qty, r.item), avg: r.qty ? r2(Math.abs(r.value / r.qty)) : 0}));
}
export function stockQuantityAt(item, warehouse = '', asOf = '') {
  const rows = stockBalances(asOf).filter((r) => r.item === item && (!warehouse || r.warehouse === warehouse));
  return roundQuantity(rows.reduce((n, r) => n + r.qty, 0), item);
}
export function averageCost(item, asOf = '') {
  const rows = stockBalances(asOf).filter((r) => r.item === item);
  const qty = rows.reduce((n, r) => n + r.qty, 0);
  const value = rows.reduce((n, r) => n + r.value, 0);
  if (qty > 0.005) return r2(Math.abs(value / qty));
  const ins = STOCK_MOVES.filter((m) => m.item === item && m.type === 'receipt' && m.qty !== undefined && !m.cancelled && !m.reversed && (!asOf || String(m.date || '') <= String(asOf)));
  const inQty = ins.reduce((n, m) => n + (Number(m.qty) || 0), 0);
  return inQty ? r2(ins.reduce((n, m) => n + (Number(m.qty) || 0) * (Number(m.unitCost) || 0), 0) / inQty) : 0;
}
export function stockOf(item, asOf = '') { return roundQuantity(stockBalances(asOf).filter((r) => r.item === item).reduce((n, r) => n + r.qty, 0), item); }

// A proposed dated movement must leave every later stock position valid. This
// is the shared chronological guard for receipts, issues, transfers, returns,
// manufacturing and POS. It never repairs a historical negative balance by
// silently spreading it across later transactions.
export function stockTimelineProblem({item, warehouse, proposed = null, includeBatch = false} = {}) {
  const referenceDate = proposed?.date || BUSINESS_TODAY;
  const movements = STOCK_MOVES
    .filter((m) => m.item === item && m.warehouse === warehouse && !m.reversed && (!m.cancelled || (m.cancelledAt && String(m.cancelledAt) > String(referenceDate))))
    .map((m) => m.cancelled ? {...m, qty: Number(m.cancelledSnapshot?.qty || 0), value: Number(m.cancelledSnapshot?.value || 0)} : m);
  if (proposed) movements.push({...proposed, sequence: Number.MAX_SAFE_INTEGER, proposed: true});
  const ordered = movements
    .map((m, index) => ({movement: m, order: Number.isFinite(Number(m.sequence)) ? Number(m.sequence) : index}))
    .sort((a, b) => String(a.movement.date || '').localeCompare(String(b.movement.date || '')) || a.order - b.order || String(a.movement.id || '').localeCompare(String(b.movement.id || '')));
  const tolerance = 0.5 / (10 ** quantityPrecision(item));
  let balance = 0;
  for (const {movement} of ordered) {
    balance = roundQuantity(balance + (Number(movement.qty) || 0), item);
    if (balance < -tolerance) {
      const batchNote = includeBatch && movement.batch ? ` (batch ${movement.batch})` : '';
      return `The movement would make ${item} negative in ${warehouse} on ${movement.date}${batchNote}: available ${balance}. Resolve the subsequent movements before backdating.`;
    }
  }
  return '';
}
export function itemValue(item) { return r2(averageCost(item) * stockOf(item)); }

/* Purchase / production batches. A batch is owned quantity in one warehouse.
   Existing stock is captured once as an opening batch when tracking is enabled. */
export const BATCHES = [];
let batchSeq = 1;
registerValue(() => batchSeq, (value) => { batchSeq = Number(value) || 1; }, 'batch-sequence');
export const batchId = () => 'BAT-' + String(7001 + batchSeq++);

export function batchPolicyOf(item) {
  const rec = ITEMS.find((i) => i.code === item);
  return (rec && rec.batchPolicy) || 'none';
}
export function batchMethodOf(item) {
  const rec = ITEMS.find((i) => i.code === item);
  return (rec && rec.batchMethod) || 'fifo';
}
export function addBatch({item, warehouse, qty, unitCost, source = 'Purchase receipt', reference = '', received = '', expiry = '', status = 'open', notes = ''}) {
  const batchQty = roundQuantity(Number(qty) || 0, item);
  const batch = {id: batchId(), item, warehouse, qty: batchQty, remaining: batchQty, unitCost: r2(Number(unitCost) || 0), source, reference, received: received || '2026-11-01', expiry: expiry || '', status, notes};
  BATCHES.push(batch);
  return batch;
}
export function forceBatchTracking(item) {
  const rec = ITEMS.find((i) => i.code === item);
  if (!rec) return;
  if (rec.batchPolicy !== 'required') { rec.batchPolicy = 'required'; if (!rec.batchOpeningDone) rec.batchOpeningDone = false; }
}
export function ensureOpeningBatches(item) {
  const rec = ITEMS.find((i) => i.code === item);
  if (!rec || !rec.tracked || batchPolicyOf(item) === 'none') return [];
  const created = [];
  const tolerance = 0.5 / (10 ** quantityPrecision(item));
  for (const row of stockBalances().filter((r) => r.item === item && r.qty > tolerance)) {
    const tracked = BATCHES.filter((batch) => batch.item === item && batch.warehouse === row.warehouse).reduce((sum, batch) => sum + Number(batch.remaining || 0), 0);
    const gap = roundQuantity(row.qty - tracked, item);
    if (gap > tolerance) created.push(addBatch({item, warehouse: row.warehouse, qty: gap, unitCost: row.avg, source: 'Opening batch', reference: 'OPEN-' + item + '-' + row.warehouse, received: '2026-07-01', notes: 'Existing stock captured when batch tracking was enabled.'}));
  }
  rec.batchOpeningDone = true;
  return created;
}
export function ensureAllOpeningBatches() {
  for (const rec of ITEMS) if (rec.tracked && batchPolicyOf(rec.code) !== 'none') ensureOpeningBatches(rec.code);
}
export function batchRemainingAt(batchOrId, asOf = BUSINESS_TODAY) {
  const batch = typeof batchOrId === 'string' ? BATCHES.find((row) => row.id === batchOrId) : batchOrId;
  if (!batch) return 0;
  const movements = STOCK_MOVES.filter((movement) => movement.batch === batch.id && !movement.reversed && (!movement.cancelled) && (!asOf || String(movement.date || '') <= String(asOf)));
  const opening = batch.source === 'Opening batch' || String(batch.reference || '').startsWith('OPEN-');
  const baseline = opening && !movements.some((movement) => Number(movement.qty) > 0) ? Number(batch.qty ?? 0) : 0;
  if (!movements.length) return roundQuantity(Number(batch.qty ?? batch.remaining ?? 0), batch.item);
  return roundQuantity(baseline + movements.reduce((sum, movement) => sum + Number(movement.qty || 0), 0), batch.item);
}
export function openBatches(item, warehouse = '', asOf = BUSINESS_TODAY) {
  const tolerance = 0.5 / (10 ** quantityPrecision(item));
  const remainingFor = (batch) => String(asOf) >= BUSINESS_TODAY ? Number(batch.remaining || 0) : batchRemainingAt(batch, asOf);
  return BATCHES.filter((b) => b.item === item
    && (!warehouse || b.warehouse === warehouse)
    && remainingFor(b) > tolerance
    && b.status !== 'blocked'
    && (!b.received || String(b.received) <= String(asOf))
    && (!b.expiry || b.expiry >= asOf));
}
export function allocateBatches(item, warehouse, qty, method = '', asOf = BUSINESS_TODAY) {
  ensureOpeningBatches(item);
  const need = roundQuantity(Number(qty) || 0, item);
  if (need <= 0) return [];
  const tolerance = 0.5 / (10 ** quantityPrecision(item));
  const use = method || batchMethodOf(item);
  const rows = openBatches(item, warehouse, asOf).sort((a, b) => use === 'fefo'
    ? String(a.expiry || '9999-12-31').localeCompare(String(b.expiry || '9999-12-31')) || a.received.localeCompare(b.received) || a.id.localeCompare(b.id)
    : a.received.localeCompare(b.received) || a.id.localeCompare(b.id));
  const availableFor = (batch) => String(asOf) >= BUSINESS_TODAY ? Number(batch.remaining || 0) : batchRemainingAt(batch, asOf);
  const available = roundQuantity(rows.reduce((n, b) => n + availableFor(b), 0), item);
  if (available + tolerance < need) {
    throw new Error(`Only ${available} batch-tracked ${item} is available in ${warehouse} as at ${asOf}; ${need} was requested.`);
  }
  const picks = [];
  let left = need;
  for (const b of rows) {
    if (left <= tolerance) break;
    const effective = availableFor(b);
    if (effective <= tolerance) continue;
    const take = roundQuantity(Math.min(left, effective), item);
    picks.push({batch: b.id, qty: take, unitCost: b.unitCost, expiry: b.expiry, warehouse: b.warehouse});
    left = roundQuantity(left - take);
  }
  if (String(asOf) < BUSINESS_TODAY) {
    for (const pick of picks) {
      const dates = [...new Set(STOCK_MOVES.filter((movement) => movement.batch === pick.batch && !movement.reversed && !movement.cancelled && String(movement.date || '') >= String(asOf)).map((movement) => movement.date))].sort();
      for (const date of dates) {
        if (batchRemainingAt(pick.batch, date) - pick.qty < -tolerance) {
          throw new Error(`Backdated allocation of ${pick.qty} on ${pick.batch} would make stock negative on ${date}. Resolve subsequent movements first.`);
        }
      }
    }
  }
  for (const pick of picks) {
    const b = BATCHES.find((batch) => batch.id === pick.batch);
    if (!b) continue;
    b.remaining = roundQuantity(Math.max(0, Number(b.remaining || 0) - pick.qty), item);
    if (batchRemainingAt(b, BUSINESS_TODAY) <= tolerance) b.status = 'depleted';
  }
  return picks;
}
export function reverseBatchMovement(move) {
  if (!move || !move.batch) return false;
  const b = BATCHES.find((x) => x.id === move.batch);
  if (!b) return false;
  if (Number(move.qty) < 0) {
    b.remaining = r2(b.remaining + Math.abs(Number(move.qty)));
    if (b.remaining > 0.005 && b.status === 'depleted') b.status = 'open';
  } else {
    const qty = Number(move.qty);
    if (b.remaining + 0.000001 < qty) return false;
    b.remaining = r2(b.remaining - qty);
    if (b.remaining <= 0.005) b.status = 'depleted';
  }
  return true;
}
export function returnToBatch(batchIdValue, qty) {
  const b = BATCHES.find((x) => x.id === batchIdValue);
  if (!b) return false;
  b.remaining = r2(b.remaining + Number(qty || 0));
  if (b.remaining > 0.005 && b.status === 'depleted') b.status = 'open';
  return true;
}
export function batchValue(item, warehouse = '') {
  return r2(BATCHES.filter((b) => b.item === item && (!warehouse || b.warehouse === warehouse) && b.remaining > 0.005)
    .reduce((n, b) => n + b.remaining * b.unitCost, 0));
}

export const BOMS = [
  {code: 'BOM-PACK-1', item: 'ITM-PACK', version: 1, outputQty: 100, components: [{item: 'ITM-INK', qty: 0.5}], operations: [{centre: 'WC-PRINT', minutes: 30}, {centre: 'WC-PACK', minutes: 45}], active: true},
  {code: 'BOM-INK-1', item: 'ITM-INK', version: 1, outputQty: 20, components: [{item: 'ITM-PACK', qty: 2}], operations: [{centre: 'WC-PRINT', minutes: 20}], active: true},
];

export const WORK_ORDERS = [
  {id: 'WO-2026-001', date: '2026-11-04', item: 'ITM-PACK', bom: 'BOM-PACK-1', qty: 500, warehouse: 'WH-KHI', due: '2026-11-18', status: 'in progress', issued: 2.5, produced: 200, scrap: 4, centre: 'WC-PRINT'},
  {id: 'WO-2026-002', date: '2026-11-12', item: 'ITM-INK', bom: 'BOM-INK-1', qty: 120, warehouse: 'WH-KHI', due: '2026-11-26', status: 'released', issued: 0, produced: 0, scrap: 0, centre: 'WC-PRINT'},
];

export const ASSET_CATEGORIES = [
  {code: 'CAT-FF', name: 'Furniture & fixtures', method: 'straight line', rate: 15, life: 7, assetAccount: '105001', depAccount: '106001', impairAccount: '107001', expenseAccount: '504001'},
  {code: 'CAT-VEH', name: 'Motor vehicles', method: 'straight line', rate: 20, life: 5, assetAccount: '105002', depAccount: '106002', impairAccount: '107002', expenseAccount: '504001'},
  {code: 'CAT-IT', name: 'Computer equipment', method: 'straight line', rate: 25, life: 4, assetAccount: '105003', depAccount: '106003', impairAccount: '107003', expenseAccount: '504001'},
];

export const ASSETS = [
  {code: 'AST-001', name: 'Office furniture set', category: 'CAT-FF', location: 'HQ', custodian: 'A. Rehman', date: '2026-07-05', inService: '2026-07-05', cost: 486000, residual: 0, life: 7, method: 'straight line', rate: 15, status: 'in use', serial: '', supplier: '', invoiceRef: '', warrantyUntil: '', insurancePolicy: '', insuranceExpiry: '', condition: 'good', notes: '', status: 'in use'},
  {code: 'AST-002', name: 'Delivery van', category: 'CAT-VEH', location: 'WH-KHI', custodian: 'S. Ali', date: '2026-07-12', inService: '2026-07-12', cost: 1240000, residual: 0, life: 5, method: 'straight line', rate: 20, status: 'in use', serial: '', supplier: '', invoiceRef: '', warrantyUntil: '', insurancePolicy: '', insuranceExpiry: '', condition: 'good', notes: '', status: 'in use'},
  {code: 'AST-003', name: 'Laptops (4)', category: 'CAT-IT', location: 'HQ', custodian: 'N. Farooq', date: '2026-08-03', inService: '2026-08-03', cost: 268400, residual: 0, life: 4, method: 'straight line', rate: 25, status: 'in use', serial: '', supplier: '', invoiceRef: '', warrantyUntil: '', insurancePolicy: '', insuranceExpiry: '', condition: 'good', notes: '', status: 'in use'},
  {code: 'AST-004', name: 'Printing press', category: 'CAT-FF', location: 'WH-KHI', custodian: 'S. Ali', date: '2026-09-15', inService: '2026-09-15', cost: 830000, residual: 0, life: 7, method: 'straight line', rate: 15, status: 'in use', serial: '', supplier: '', invoiceRef: '', warrantyUntil: '', insurancePolicy: '', insuranceExpiry: '', condition: 'good', notes: '', status: 'in use'},
];
export const ASSET_MOVEMENTS = [];
[[ 'AST-001', '2026-07-05', 486000, 'opening accumulated depreciation', 24300 ], [ 'AST-002', '2026-07-12', 1240000, 'opening accumulated depreciation', 82666.68 ], [ 'AST-003', '2026-08-03', 268400, 'opening accumulated depreciation', 16775.01 ], [ 'AST-004', '2026-09-15', 830000, 'opening accumulated depreciation', 20750 ]].forEach(([asset, date, cost, label, accum], i) => {
  ASSET_MOVEMENTS.push({id: 'AM-ACQ-' + String(i + 1).padStart(3, '0'), asset, date, type: 'acquisition', amount: cost, source: 'Opening register', reference: 'OPENING', notes: 'Opening acquisition cost'});
  ASSET_MOVEMENTS.push({id: 'AM-ACC-' + String(i + 1).padStart(3, '0'), asset, date: '2026-10-31', type: 'opening depreciation', amount: accum, source: 'Opening register', reference: 'OPENING', notes: label});
});
// One November depreciation run, matching the period-end journal below.
for (const a of ASSETS) {
  const charge = monthlyDepreciationForPeriod(a, '2026-11-30');
  if (charge > 0.005) ASSET_MOVEMENTS.push({id: 'AM-DEP-2026-11-' + a.code, asset: a.code, date: '2026-11-30', type: 'depreciation', amount: charge, component: 'cost', source: 'Depreciation run', reference: 'DEP-2026-11', notes: 'November 2026 period charge'});
}
// Every asset reader accepts an optional as-at date so registers, reports,
// dashboards and historical reprints share one calculation.
export function assetMovements(asset, asOf = '9999-12-31') { const code = typeof asset === 'string' ? asset : asset?.code; return ASSET_MOVEMENTS.filter((m) => m.asset === code && String(m.date || '') <= asOf); }
export function assetOriginalCost(asset, asOf) { return r2(assetMovements(asset, asOf).filter((m) => m.type === 'acquisition').reduce((n, m) => n + Number(m.amount || 0), 0)); }
export function assetAdditions(asset, asOf) { return r2(assetMovements(asset, asOf).filter((m) => m.type === 'addition').reduce((n, m) => n + Number(m.amount || 0), 0)); }
export function assetCostCorrections(asset, asOf) { return r2(assetMovements(asset, asOf).filter((m) => m.type === 'cost correction').reduce((n, m) => n + Number(m.amount || 0), 0)); }
export function assetCost(asset, asOf) { return r2(assetOriginalCost(asset, asOf) + assetAdditions(asset, asOf) + assetCostCorrections(asset, asOf)); }
export function assetRevaluation(asset, asOf) { return r2(assetMovements(asset, asOf).filter((m) => m.type === 'revaluation').reduce((n, m) => n + Number(m.amount || 0), 0)); }
export function assetImpairment(asset, asOf) { return r2(assetMovements(asset, asOf).filter((m) => ['impairment', 'impairment reversal'].includes(m.type)).reduce((n, m) => n + (m.type === 'impairment reversal' ? -Math.abs(Number(m.amount) || 0) : Number(m.amount || 0)), 0)); }
export function assetDepreciationComponents(asset, asOf) {
  const out = {cost: 0, additions: 0, revaluation: 0};
  for (const m of assetMovements(asset, asOf).filter((x) => ['depreciation', 'opening depreciation', 'depreciation correction'].includes(x.type))) {
    if (m.components) {
      for (const component of ['cost', 'additions', 'revaluation']) out[component] = r2(out[component] + Number(m.components[component] || 0));
    } else {
      const component = ['cost', 'additions', 'revaluation'].includes(m.component) ? m.component : 'cost';
      out[component] = r2(out[component] + Number(m.amount || 0));
    }
  }
  return out;
}
export function assetAccumulated(asset, asOf) { const c = assetDepreciationComponents(asset, asOf); return r2(c.cost + c.additions + c.revaluation); }
export function assetCarrying(asset, asOf) { return r2(assetCost(asset, asOf) + assetRevaluation(asset, asOf) - assetAccumulated(asset, asOf) - assetImpairment(asset, asOf)); }
export function monthlyDepreciation(asset) {
  const cost = assetCost(asset) + assetRevaluation(asset);
  const accumulated = assetAccumulated(asset), impairment = assetImpairment(asset);
  const category = ASSET_CATEGORIES.find((c) => c.code === asset.category) || {};
  const method = asset.method || category.method || 'straight line';
  const life = Number(asset.life || 0);
  let rate = Number(asset.rate ?? category.rate ?? 0);
  if (!(rate > 0) && life > 0) rate = 100 / life;
  const residual = Number(asset.residual || 0);
  const remaining = Math.max(0, cost - accumulated - impairment - residual);
  const base = method === 'reducing balance' ? Math.max(0, cost - accumulated - impairment) : Math.max(0, cost - residual);
  return r2(Math.min(remaining, (base * rate) / 100 / 12));
}
export function assetLifeMonths(asset) { return Math.max(0, Math.round(Number(asset.life || 0) * 12)); }
export function monthlyDepreciationForPeriod(asset, periodEnd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(periodEnd || ''))) return 0;
  const start = asset.inService || asset.date;
  const finish = asset.disposedOn && asset.disposedOn < periodEnd ? asset.disposedOn : periodEnd;
  if (!start || start > finish) return 0;
  const periodStart = periodEnd.slice(0, 8) + '01';
  const from = start > periodStart ? start : periodStart;
  const daysInMonth = new Date(Date.UTC(Number(periodEnd.slice(0, 4)), Number(periodEnd.slice(5, 7)), 0)).getUTCDate();
  const days = Math.max(0, Math.floor((Date.parse(finish) - Date.parse(from)) / 86400000) + 1);
  if (!days) return 0;
  return r2((monthlyDepreciation(asset) * days) / daysInMonth);
}
export function assetNbv(asset, asOf) { return assetCarrying(asset, asOf); }
export function assetActiveAt(asset, asOf = '9999-12-31') { return (!asset.date || String(asset.date) <= asOf) && (!asset.disposedOn || String(asset.disposedOn) > asOf); }

// Seeded operational postings. These journals and documents are the same
// authoritative records consumed by the trial balance, ledger, asset register,
// inventory ledger and statutory registers. They are not presentation-only.
export const OPERATIONAL_DOCUMENTS = [];
const seedDatePlus = (date, days) => new Date(new Date(date + 'T00:00:00Z').getTime() + days * 86400000).toISOString().slice(0, 10);
const itemOf = (code) => ITEMS.find((i) => i.code === code) || {};
const suppliers = PARTIES.filter((p) => p.type === 'supplier');
const customers = PARTIES.filter((p) => p.type === 'customer');

// Opening fixed assets: cost, opening accumulated depreciation and the
// balancing opening equity are one dated journal, then one November run.
{
  // Each acquisition posts on its own date so the register and ledger agree at
  // every as-at date. Opening accumulated depreciation is a separate 31 October
  // journal; the November run is dated 30 November.
  for (const m of ASSET_MOVEMENTS.filter((x) => x.type === 'acquisition')) {
    const asset = ASSETS.find((a) => a.code === m.asset) || {};
    const category = ASSET_CATEGORIES.find((c) => c.code === asset.category) || ASSET_CATEGORIES[0];
    const value = r2(Number(m.amount) || 0);
    if (!value) continue;
    postJournal({
      id: 'ASSET-ACQ-' + m.asset, date: m.date, docType: 'asset-acquisition', subtype: 'Asset acquisition',
      narrative: `Acquisition · ${asset.name || m.asset}`, source: 'Asset register', reference: m.asset,
      documentId: m.asset, links: {asset: m.asset, movement: m.id},
      lines: [{account: category.assetAccount, debit: value, credit: 0}, {account: '301002', debit: 0, credit: value}],
    });
  }
  const accumulatedBy = {};
  for (const m of ASSET_MOVEMENTS.filter((x) => x.type === 'opening depreciation')) {
    const asset = ASSETS.find((a) => a.code === m.asset) || {};
    const category = ASSET_CATEGORIES.find((c) => c.code === asset.category) || ASSET_CATEGORIES[0];
    accumulatedBy[category.depAccount] = r2((accumulatedBy[category.depAccount] || 0) + Number(m.amount || 0));
  }
  const openingAccumulated = r2(Object.values(accumulatedBy).reduce((n, v) => n + v, 0));
  if (openingAccumulated) postJournal({
    id: 'ASSET-OPEN-DEP-2026-10', date: '2026-10-31', docType: 'opening-depreciation', subtype: 'Opening depreciation',
    narrative: 'Opening accumulated depreciation', source: 'Opening balance', reference: 'OPENING-DEPRECIATION',
    lines: [{account: '301002', debit: openingAccumulated, credit: 0}, ...Object.entries(accumulatedBy).map(([account, value]) => ({account, debit: 0, credit: value}))],
  });
  const november = ASSET_MOVEMENTS.filter((m) => m.type === 'depreciation' && m.date === '2026-11-30');
  const depBy = {};
  for (const m of november) {
    const asset = ASSETS.find((a) => a.code === m.asset) || {};
    const category = ASSET_CATEGORIES.find((c) => c.code === asset.category) || ASSET_CATEGORIES[0];
    depBy[category.depAccount] = r2((depBy[category.depAccount] || 0) + Number(m.amount || 0));
  }
  const depTotal = r2(Object.values(depBy).reduce((n, v) => n + v, 0));
  if (depTotal) postJournal({
    id: 'ASSET-DEP-2026-11', date: '2026-11-30', docType: 'depreciation', subtype: 'Depreciation',
    narrative: 'November 2026 depreciation', source: 'Depreciation run', reference: 'DEP-2026-11',
    lines: [{account: '504001', debit: depTotal, credit: 0}, ...Object.entries(depBy).map(([account, value]) => ({account, debit: 0, credit: value}))],
  });
}

// Inventory receipts and issues. A receipt creates a dated inventory/GRNI
// journal and a linked supplier bill at the same economic date. An issue creates
// a dated cost-of-sales journal and a linked goods invoice. The stock ledger,
// general ledger, invoice register and inventory status therefore share one
// document relationship.
{
  let sequence = 0;
  for (const movement of STOCK_MOVES) {
    sequence += 1;
    const item = itemOf(movement.item);
    const value = r2(Math.abs(Number(movement.value) || 0));
    const quantity = r2(Math.abs(Number(movement.qty) || 0));
    if (!value || !quantity || !item.code) continue;
    if (movement.type === 'receipt') {
      const id = 'OB-PBI-' + String(sequence).padStart(4, '0');
      const party = suppliers[sequence % suppliers.length].name;
      const due = seedDatePlus(movement.date, 30);
      const document = {
        id, docType: 'purchase-bill', kind: 'purchase', date: movement.date, due, party,
        net: value, tax: 0, gross: value, state: 'posted', session: false,
        project: movement.project || '', location: movement.location || '', description: `Goods receipt ${movement.reference || ''}`.trim(),
        reference: movement.reference || '', source: 'Supplier bill', taxAuthority: 'FBR',
        lines: [{item: item.code, description: item.name, account: '103001', qty: String(quantity), price: String(r2(value / quantity)), discountType: '', discountValue: '', tax: '0', project: movement.project || '', location: movement.location || ''}],
        stockMove: movement.id,
      };
      OPERATIONAL_DOCUMENTS.push(document);
      movement.bill = id;
      movement.invoice = id;
      postJournal({id: 'OB-GRN-' + String(sequence).padStart(4, '0'), date: movement.date, docType: 'stock-receipt', subtype: 'Goods receipt', narrative: `Goods receipt ${movement.reference || movement.id}`, source: 'Goods receipt', reference: id, documentId: id, links: {stockMove: movement.id, bill: id}, lines: [{account: '103001', debit: value, credit: 0, project: movement.project || '', location: movement.location || ''}, {account: '204001', debit: 0, credit: value, project: movement.project || '', location: movement.location || ''}]});
      postJournal({id: 'OB-BILL-' + String(sequence).padStart(4, '0'), date: movement.date, docType: 'purchase-bill', subtype: 'Bill', narrative: `Supplier bill for ${movement.reference || movement.id}`, party, source: 'Supplier bill', reference: id, documentId: id, due, links: {stockMove: movement.id}, lines: [{account: '204001', debit: value, credit: 0, party, project: movement.project || '', location: movement.location || ''}, {account: '201001', debit: 0, credit: value, party, project: movement.project || '', location: movement.location || ''}]});
      movement.inventoryAccount = '103001';
      movement.cogsAccount = '501001';
      continue;
    }
    const id = 'OB-SI-' + String(sequence).padStart(4, '0');
    const party = customers[sequence % customers.length].name;
    const revenue = r2(quantity * Number(item.salePrice || 0));
    const tax = r2(revenue * 0.10);
    const gross = r2(revenue + tax);
    const due = seedDatePlus(movement.date, 30);
    const document = {
      id, docType: 'sales-invoice', kind: 'sales', date: movement.date, due, party,
      net: revenue, tax, gross, state: 'posted', session: false,
      project: movement.project || '', location: movement.location || '', description: `Goods issue ${movement.reference || ''}`.trim(),
      reference: movement.reference || '', source: 'Sales invoice', taxAuthority: 'FBR',
      lines: [{item: item.code, description: item.name, account: '402001', qty: String(quantity), price: String(item.salePrice || 0), discountType: '', discountValue: '', tax: '10', project: movement.project || '', location: movement.location || '', cost: String(r2(value / quantity))}],
      stockMove: movement.id,
    };
    OPERATIONAL_DOCUMENTS.push(document);
    movement.invoice = id;
    postJournal({id: 'OB-INV-' + String(sequence).padStart(4, '0'), date: movement.date, docType: 'sales-invoice', subtype: 'Invoice', narrative: `Goods invoice ${movement.reference || movement.id}`, party, source: 'Sales invoice', reference: id, documentId: id, due, links: {stockMove: movement.id}, lines: [{account: '102001', debit: gross, credit: 0, party, project: movement.project || '', location: movement.location || ''}, {account: '402001', debit: 0, credit: revenue, project: movement.project || '', location: movement.location || ''}, {account: '202001', debit: 0, credit: tax, project: movement.project || '', location: movement.location || ''}]});
    postJournal({id: 'OB-COGS-' + String(sequence).padStart(4, '0'), date: movement.date, docType: 'cost-of-sales', subtype: 'Cost of sales', narrative: `Cost of goods issued ${movement.reference || movement.id}`, party: '', source: 'Cost of sales', reference: id, documentId: id, links: {invoice: id, stockMove: movement.id}, lines: [{account: '501001', debit: value, credit: 0, project: movement.project || '', location: movement.location || ''}, {account: '103001', debit: 0, credit: value, project: movement.project || '', location: movement.location || ''}]});
    movement.inventoryAccount = '103001';
    movement.cogsAccount = '501001';
  }
}

// Every stock, batch, asset and work-order store participates in the shared
// simulated transaction boundary.
registerArray(ITEMS, 'items');
registerArray(STOCK_MOVES, 'stock-movements');
registerArray(BATCHES, 'batches');
export const SERIALS = [];
registerArray(SERIALS, 'serials');
registerArray(BOMS, 'boms');
registerArray(WORK_ORDERS, 'work-orders');
registerArray(ASSET_CATEGORIES, 'asset-categories');
registerArray(ASSETS, 'assets');
registerArray(ASSET_MOVEMENTS, 'asset-movements');
