// Inventory module: warehouses, stock, movements, receipts, issues, transfers,
// counts, adjustments, valuation, reorder and reports. Registers + form pages.
import {setting} from './settings-store.js';
import {itemAccountFor} from './item-accounts.js';
import {registerArray, runTransaction} from './transaction.js';
import {openPrintDialog, buildStockSnapshot} from './print-engine.js';
import {ITEMS, LOCATIONS, fixture, chart} from './accounting-model.js';
import {SESSION_JOURNALS, sessionLedgerDocs} from './ledger-store.js';
import {WAREHOUSES, STOCK_MOVES, stockBalances, stockQuantityAt, stockTimelineProblem, averageCost, stockOf, itemValue, BATCHES, addBatch, allocateBatches, ensureAllOpeningBatches, ensureOpeningBatches, openBatches, batchPolicyOf, batchValue, registerStockMovement, roundQuantity, quantityPrecision} from './ops-model.js';
import {propagateDatedValuationCorrections} from './recalc-engine.js';
import {postingProblem, BUSINESS_TODAY} from './periods.js';
import {issueValuation, costingPolicy, batchIssueCost} from './costing.js';
import {postJournal} from './ledger-store.js';
import {can as accessCan, canField, resourceAllowed, currentUser} from './access-store.js';
import {customFieldInputs, readCustomFields, customFieldColumns, customFieldCell} from './custom-fields.js';

const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const badge = (t, k = '') => `<span class="badge ${k}">${esc(t)}</span>`;
const itemName = (code) => (ITEMS.find((i) => i.code === code) || {}).name || code;
const whName = (code) => (WAREHOUSES.find((w) => w.code === code) || {}).name || code;
const tracked = () => ITEMS.filter((i) => i.tracked && resourceAllowed('items', i.code));
const showCost = () => canField('inventory.unitCost');
const showValue = () => canField('inventory.value');
const F = {q: '', warehouse: '', type: ''};
let MOVE_PAGE = 1;
const MOVE_PAGE_SIZE = 50;
const MOVE_OPTIONAL = [['batch', 'Batch'], ['unitCost', 'Unit cost'], ['value', 'Value'], ['project', 'Project'], ['reason', 'Reason']];
let MOVE_VISIBLE = new Set(['batch', 'project', 'reason']);
let BATCH_PAGE = 1;
const BATCH_PAGE_SIZE = 50;
let INVENTORY_ITEM_PAGE = 1;
const INVENTORY_ITEM_PAGE_SIZE = 50;
const BATCH_BASE_COLUMNS = ['id', 'item', 'warehouse', 'received', 'qty', 'remaining', 'status'];
const BATCH_OPTIONAL_COLUMNS = [['expiry', 'Expiry'], ['source', 'Source'], ['reference', 'Reference'], ['unitCost', 'Unit cost'], ['value', 'Value']];
let BATCH_VISIBLE = new Set(['expiry', 'source', 'reference', 'unitCost', 'value']);
const BF = {q: '', warehouse: '', status: ''};
const STOCK_AUDIT = [];
registerArray(STOCK_AUDIT, 'stock-audit');
const auditStock = (action, reference, detail = '') => STOCK_AUDIT.push({at: new Date().toISOString(), action, reference, detail, actor: 'A. Rehman'});
const availableAt = (item, warehouse, asOf = '') => stockQuantityAt(item, warehouse, asOf);
function roundQty(qty, item) { return roundQuantity(qty, item); }
function chronologyProblem(item, warehouse, movement) {
  return stockTimelineProblem({item, warehouse, proposed: movement, includeBatch: true});
}
function stockIssueBlocked(short, message, notify) {
  if (!short) return false;
  const policy = setting('inventory', 'negative', 'Not allowed');
  if (policy === 'Not allowed') { notify(message); return true; }
  if (policy === 'Warn only') notify(message + ' Posted under the warn-only negative-stock setting.');
  return false;
}
const usesBatches = (item) => batchPolicyOf(item) !== 'none';
function pushReceipt({date, item, warehouse, qty, cost, source, reference, project = '', location = '', reason = '', expiry = '', creditAccount = '', batchId = '', openingEquity = false}) {
  if (batchPolicyOf(item) === 'required' && !expiry && !openingEquity) throw new Error(`Batch expiry is required for ${item}; the item's required-batch policy applies to every ordinary receipt source.`);
  if (batchPolicyOf(item) === 'required' && !expiry && openingEquity && !batchId) throw new Error(`A required-batch opening receipt for ${item} needs retained batch evidence.`);
  let batch = '';
  if (usesBatches(item)) {
    ensureOpeningBatches(item);
    const record = addBatch({item, warehouse, qty, unitCost: cost, source, reference, received: date, expiry, notes: reason});
    if (batchId) record.id = batchId;
    batch = record.id;
  }
  const value = round2(cost * qty);
  const sourceType = source === 'Adjustment' ? 'stock-adjustment-in' : source === 'Purchase order' ? 'purchase-receipt' : source === 'Opening import' ? 'opening-import' : 'goods-receipt';
  const gain = /count|adjust|revaluation/i.test(source);
  const credit = creditAccount || (gain ? '502001' : '204001');
  const movement = registerStockMovement({id: 'MV-' + String(8001 + STOCK_MOVES.length), date, type: 'receipt', item, warehouse, qty, unitCost: cost, value, source, sourceType, sourceDocument: reference || '', reference, project, location, reason, batch, receiptCreditAccount: credit, inventoryAccount: itemAccountFor('inventory', ITEMS.find((x) => x.code === item))});
  try {
    if (value > 0.000001) postJournal({id: 'GL-' + movement.id, date, docType: 'stock-receipt', subtype: source, narrative: `${source} · ${itemName(item)}`, source, reference: reference || movement.id, documentId: reference || '', links: {stockMove: movement.id}, lines: [{account: movement.inventoryAccount || '103001', debit: value, credit: 0, project, location}, {account: credit, debit: 0, credit: value, project, location}]});
    else movement.valuationNote = 'Zero-value quantity receipt: retained as operational evidence; no monetary journal.';
  } catch (error) { STOCK_MOVES.pop(); throw error; }
  return batch;
}
function pushIssue({date, item, warehouse, qty, cost, source, reference, project = '', location = '', reason = '', allowNegative = false, destinationAccount = ''}) {
  const loss = /count|adjust|write|damage/i.test(source);
  const destination = destinationAccount || (loss ? '502001' : '');
  const post = (movement) => {
    const value = Math.abs(Number(movement.value) || 0);
    if (value <= 0.000001) { movement.valuationNote = 'Zero-value quantity issue: retained as operational evidence; no monetary journal.'; return; }
    try {
      postJournal({id: 'GL-' + movement.id, date, docType: 'stock-issue', subtype: source, narrative: `${source} · ${itemName(item)}`, source, reference: reference || movement.id, documentId: reference || '', links: {stockMove: movement.id}, lines: [{account: destination || movement.cogsAccount || '501001', debit: value, credit: 0, project, location}, {account: movement.inventoryAccount || '103001', debit: 0, credit: value, project, location}]});
    } catch (error) { STOCK_MOVES.pop(); throw error; }
  };
  if (!usesBatches(item) || allowNegative) {
    const valuation = allowNegative ? {unitCost: cost, value: round2(cost * qty)} : issueValuation({item, warehouse, qty, date});
    const sourceType = loss ? 'stock-adjustment-out' : source === 'Transfer' ? 'transfer-out' : source === 'Scrap' ? 'scrap' : source === 'POS sale' ? 'pos-sale' : source === 'POS return' ? 'pos-return' : 'delivery-note';
    const movement = registerStockMovement({id: 'MV-' + String(8001 + STOCK_MOVES.length), date, type: 'issue', item, warehouse, qty: -qty, unitCost: valuation.unitCost, value: round2(-valuation.value), costingPolicy: valuation.method, source, sourceType, sourceDocument: reference || '', reference, project, location, reason, batch: '', destinationAccount, cogsAccount: destination || itemAccountFor('cogs', ITEMS.find((x) => x.code === item)), inventoryAccount: itemAccountFor('inventory', ITEMS.find((x) => x.code === item))});
    post(movement); return [];
  }
  if (costingPolicy(item).includes('specific') || costingPolicy(item).includes('identification')) throw new Error(`Specific identification for ${item} requires an explicit batch or cost layer; use the item's batch issue workflow.`);
  const picks = allocateBatches(item, warehouse, qty, '', date);
  const costs = batchIssueCost({item, warehouse, qty, date, picks});
  costs.forEach((pick) => { const sourceType = loss ? 'stock-adjustment-out' : source === 'Transfer' ? 'transfer-out' : 'delivery-note'; const movement = registerStockMovement({id: 'MV-' + String(8001 + STOCK_MOVES.length), date, type: 'issue', item, warehouse, qty: -pick.qty, unitCost: pick.unitCost, value: round2(-pick.value), costingPolicy: costingPolicy(item), source, sourceType, sourceDocument: reference || '', reference, project, location, reason, batch: pick.batch, destinationAccount, cogsAccount: destination || itemAccountFor('cogs', ITEMS.find((x) => x.code === item)), inventoryAccount: itemAccountFor('inventory', ITEMS.find((x) => x.code === item))}); post(movement); });
  return picks;
}
function transferPair({date, item, from, to, qty, unitCost, value, reference, project = '', batch = '', policy = ''}) {
  const out = registerStockMovement({id: 'MV-' + String(8001 + STOCK_MOVES.length), date, type: 'transfer', item, warehouse: from, qty: -qty, unitCost, value: round2(-value), costingPolicy: policy, source: 'Transfer', sourceType: 'transfer-out', sourceDocument: reference, reference, project, location: from, reason: '', batch, inventoryAccount: itemAccountFor('inventory', ITEMS.find((x) => x.code === item))});
  const inboundBase = round2(value);
  const inbound = registerStockMovement({id: 'MV-' + String(8001 + STOCK_MOVES.length), date, type: 'transfer', item, warehouse: to, qty, unitCost, value: inboundBase, costingPolicy: policy, source: 'Transfer', sourceType: 'transfer-in', sourceDocument: reference, reference, project, location: to, reason: '', batch,
    inventoryAccount: itemAccountFor('inventory', ITEMS.find((x) => x.code === item)),
    costLinks: [{movementId: out.id, factor: -1, baseValue: Number(out.value) || 0}],
    costBasis: {baseValue: inboundBase, links: [{movementId: out.id, baseValue: Number(out.value) || 0, factor: -1}]},
  });
  return {out, inbound};
}
function pushTransfer({date, item, from, to, qty, cost, reference, project = ''}) {
  if (!usesBatches(item)) {
    const valuation = issueValuation({item, warehouse: from, qty, date});
    transferPair({date, item, from, to, qty, unitCost: valuation.unitCost, value: valuation.value, reference, project, policy: valuation.method});
    return;
  }
  if (costingPolicy(item).includes('specific') || costingPolicy(item).includes('identification')) throw new Error(`Specific identification for ${item} requires an explicit transfer batch.`);
  const picks = allocateBatches(item, from, qty, '', date);
  const costs = batchIssueCost({item, warehouse: from, qty, date, picks});
  for (const pick of costs) {
    const dest = addBatch({item, warehouse: to, qty: pick.qty, unitCost: pick.unitCost, source: 'Transfer', reference, received: date, expiry: pick.expiry});
    transferPair({date, item, from, to, qty: pick.qty, unitCost: pick.unitCost, value: pick.value, reference, project, batch: pick.batch, policy: costingPolicy(item)});
    const inbound = STOCK_MOVES.at(-1);
    if (inbound && inbound.type === 'transfer' && inbound.qty > 0) inbound.batch = dest.id;
  }
}


const kpi = (label, value, basis) => `<section class="stat"><span class="stat-label">${esc(label)}</span><strong class="value numeric">${value}</strong><small>${esc(basis)}</small></section>`;
const filterBar = (placeholder, extra = '') => `<form class="filterbar" data-inv-filter>
  <label>Search<input type="search" name="q" value="${esc(F.q)}" placeholder="${esc(placeholder)}"></label>
  ${extra}
  <button class="button" type="button" data-inv-reset>Reset</button></form>`;
const exportBtn = '<button class="button" data-export-table>Export CSV</button>';
const hit = (...parts) => !F.q || parts.join(' ').toLowerCase().includes(F.q.toLowerCase());

function rowsForMovements(typeOverride = '') {
  return STOCK_MOVES.filter((m) => !m.cancelled && resourceAllowed('warehouses', m.warehouse) && resourceAllowed('items', m.item) && hit(m.id, m.reference, itemName(m.item), whName(m.warehouse), m.source, m.reason)
    && (!F.warehouse || m.warehouse === F.warehouse) && (!typeOverride || m.type === typeOverride) && (!F.type || m.type === F.type))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

/* ----------------------------------------------------------- registers */
function dashboard() {
  const balances = stockBalances();
  const value = balances.reduce((n, r) => n + Math.abs(r.value), 0);
  const byWh = WAREHOUSES.map((w) => ({...w, value: balances.filter((r) => r.warehouse === w.code).reduce((n, r) => n + Math.abs(r.value), 0)}));
  const low = tracked().filter((i) => stockOf(i.code) < (i.reorder || 50));
  const recent = STOCK_MOVES.slice(-8).reverse();
  return `<div class="stats">
      ${kpi('Stock value', money(value), 'Average cost × quantity')}
      ${kpi('Warehouses', String(WAREHOUSES.length), 'One location each')}
      ${kpi('Below reorder', String(low.length), 'Tracked items')}
      ${kpi('Movements', String(STOCK_MOVES.length), 'Receipts and issues')}
    </div>
    <div class="dash-grid">
      <section class="panel dash-span2"><div class="panel-head"><h2>Value by warehouse</h2></div>
        <div class="table-scroll" data-hscroll><table><thead><tr><th>Warehouse</th><th>Location</th><th>Custodian</th><th class="numeric">Value</th></tr></thead><tbody>${byWh.map((w) => `<tr><td>${esc(w.name)}</td><td>${esc(w.location)}</td><td>${esc(w.custodian)}</td><td class="numeric">${money(w.value)}</td></tr>`).join('')}</tbody></table></div>
      </section>
      <section class="panel"><div class="panel-head"><h2>Below reorder</h2><span class="badge warn">${low.length}</span></div><div class="panel-body">${low.map((i) => `<div class="quiet-row"><div><strong>${esc(i.name)}</strong><small>${stockOf(i.code)} on hand · reorder at ${i.reorder || 50}</small></div></div>`).join('') || '<p class="form-note">Nothing below its reorder point.</p>'}</div></section>
    </div>
    <section class="panel"><div class="panel-head"><h2>Recent movements</h2><button class="text-button" data-module="inventory" data-tab="movements">Open register ↗</button></div>
      <div class="table-scroll" data-hscroll><table><thead><tr><th>Date</th><th>Reference</th><th>Item</th><th>Warehouse</th><th class="numeric">Qty</th><th class="numeric">Value</th></tr></thead><tbody>${recent.map((m) => `<tr><td>${m.date}</td><td class="mono">${esc(m.reference)}</td><td>${esc(itemName(m.item))}</td><td>${esc(whName(m.warehouse))}</td><td class="mono">${esc(m.batch || '—')}</td><td class="numeric">${m.qty}</td><td class="numeric">${money(m.value)}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function itemsPage() {
  const rows = tracked().filter((i) => hit(i.code, i.name, i.group));
  const pages = Math.max(1, Math.ceil(rows.length / INVENTORY_ITEM_PAGE_SIZE));
  const page = Math.min(Math.max(1, INVENTORY_ITEM_PAGE), pages);
  const start = (page - 1) * INVENTORY_ITEM_PAGE_SIZE;
  const pageRows = rows.slice(start, start + INVENTORY_ITEM_PAGE_SIZE);
  const pager = `<div class="table-footer"><span>Showing ${rows.length ? start + 1 : 0}–${Math.min(start + INVENTORY_ITEM_PAGE_SIZE, rows.length)} of ${rows.length} items · page ${page} of ${pages}</span><div class="related">${page > 1 ? '<button type="button" class="button" data-invnt-item-page="prev">Previous</button>' : ''}${page < pages ? '<button type="button" class="button" data-invnt-item-page="next">Next</button>' : ''}</div></div>`;
  return filterBar('Code, item, group') + `<section class="panel"><div class="panel-head"><h2>Items</h2><div class="related"><span class="badge">${rows.length} tracked</span>${exportBtn}</div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Code</th><th>Item</th><th>Unit</th><th class="numeric">On hand</th><th class="numeric">Avg cost</th><th class="numeric">Value</th><th class="numeric">Reorder</th><th>Status</th></tr></thead>
    <tbody>${pageRows.map((i) => `<tr><td class="mono">${esc(i.code)}</td><td>${esc(i.name)}</td><td>${esc(i.unit)}</td><td class="numeric">${stockOf(i.code)}</td><td class="numeric">${money(averageCost(i.code))}</td><td class="numeric">${money(itemValue(i.code))}</td><td class="numeric">${i.reorder || 50}</td><td>${badge(stockOf(i.code) < (i.reorder || 50) ? 'Below reorder' : 'In stock', stockOf(i.code) < (i.reorder || 50) ? 'warn' : 'good')}</td></tr>`).join('')}</tbody></table></div>
    ${pager}<div class="table-footer">The item master is shared with Accounting. Stock fields (reorder point) live here; quantities and value are derived from movements.</div></section>`;
}

function batchesPage() {
  ensureAllOpeningBatches();
  const statusOf = (b) => b.status === 'open' && b.expiry && b.expiry < '2026-11-30' ? 'expired' : b.status;
  const rows = BATCHES.filter((b) => (!BF.q || [b.id, b.item, itemName(b.item), b.reference, b.source].join(' ').toLowerCase().includes(BF.q.toLowerCase()))
    && (!BF.warehouse || b.warehouse === BF.warehouse) && (!BF.status || statusOf(b) === BF.status))
    .sort((a, b) => a.item.localeCompare(b.item) || a.received.localeCompare(b.received) || a.id.localeCompare(b.id));
  const total = round2(rows.reduce((n, b) => n + b.remaining * b.unitCost, 0));
  const pages = Math.max(1, Math.ceil(rows.length / BATCH_PAGE_SIZE));
  const page = Math.min(Math.max(1, BATCH_PAGE), pages);
  const pageStart = (page - 1) * BATCH_PAGE_SIZE;
  const pageRows = rows.slice(pageStart, pageStart + BATCH_PAGE_SIZE);
  const pager = `<div class="table-footer"><span>Showing ${rows.length ? pageStart + 1 : 0}–${Math.min(pageStart + BATCH_PAGE_SIZE, rows.length)} of ${rows.length} batches · page ${page} of ${pages}</span><div class="related">${page > 1 ? '<button type="button" class="button" data-batch-page="prev">Previous</button>' : ''}${page < pages ? '<button type="button" class="button" data-batch-page="next">Next</button>' : ''}</div></div>`;
  const allBatchCols = [
    ['id', 'Batch', '', (b) => `<td class="mono">${esc(b.id)}</td>`],
    ['item', 'Item', '', (b) => `<td>${esc(b.item)} · ${esc(itemName(b.item))}</td>`],
    ['warehouse', 'Warehouse', '', (b) => `<td>${esc(whName(b.warehouse))}</td>`],
    ['received', 'Received', '', (b) => `<td>${esc(b.received)}</td>`],
    ['expiry', 'Expiry', '', (b) => `<td>${esc(b.expiry || '—')}</td>`],
    ['source', 'Source', '', (b) => `<td>${esc(b.source)}</td>`],
    ['reference', 'Reference', '', (b) => `<td class="mono">${esc(b.reference || '—')}</td>`],
    ['qty', 'Received qty', 'numeric', (b) => `<td class="numeric">${b.qty}</td>`],
    ['remaining', 'Remaining', 'numeric', (b) => `<td class="numeric">${b.remaining}</td>`],
    ['unitCost', 'Unit cost', 'numeric', (b) => `<td class="numeric">${money(b.unitCost)}</td>`],
    ['value', 'Value', 'numeric', (b) => `<td class="numeric">${money(round2(b.remaining * b.unitCost))}</td>`],
    ['status', 'Status', '', (b) => `<td>${badge(statusOf(b), statusOf(b) === 'open' ? 'good' : statusOf(b) === 'blocked' || statusOf(b) === 'expired' ? 'warn' : '')}</td>`],
  ];
  const batchCols = [...allBatchCols.filter(([key]) => BATCH_BASE_COLUMNS.includes(key) || BATCH_VISIBLE.has(key)), ...customFieldColumns('Batch').map(({key, label, field}) => [key, label, '', (b) => `<td>${customFieldCell(b, field)}</td>`])];
  const batchMenu = `<details class="form-menu"><summary class="button">Columns</summary><div class="menu check-menu">${BATCH_OPTIONAL_COLUMNS.map(([key, label]) => `<label class="menu-check"><input type="checkbox" data-batch-col="${key}" ${BATCH_VISIBLE.has(key) ? 'checked' : ''}> ${label}</label>`).join('')}</div></details>`;
  return `<form class="filterbar" data-batch-filter>
      <label>Search<input type="search" name="q" value="${esc(BF.q)}" placeholder="Batch, item, source or reference"></label>
      <label>Warehouse<select name="warehouse"><option value="">All warehouses</option>${WAREHOUSES.map((w) => `<option value="${esc(w.code)}" ${BF.warehouse === w.code ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}</select></label>
      <label>Status<select name="status"><option value="">All states</option><option value="open" ${BF.status === 'open' ? 'selected' : ''}>Open</option><option value="depleted" ${BF.status === 'depleted' ? 'selected' : ''}>Depleted</option><option value="expired" ${BF.status === 'expired' ? 'selected' : ''}>Expired</option><option value="blocked" ${BF.status === 'blocked' ? 'selected' : ''}>Blocked</option></select></label>
      <button class="button" type="button" data-batch-reset>Reset</button>
    </form>
    <section class="panel"><div class="panel-head"><h2>Purchase and production batches</h2><div class="related"><span class="badge">${rows.length} of ${BATCHES.length}</span><span class="badge">${money(total)} remaining value</span>${batchMenu}${exportBtn}</div></div>
    <div class="table-scroll" data-hscroll><table class="batch-register"><thead><tr>${batchCols.map(([, label, cls]) => `<th class="${cls}">${label}</th>`).join('')}</tr></thead>
    <tbody>${pageRows.map((b) => `<tr class="row-link" data-batch-open="${esc(b.id)}">${batchCols.map(([, , , cell]) => cell(b)).join('')}</tr>`).join('') || `<tr><td colspan="${batchCols.length}">No batches match these filters. Batches appear when a batch-tracked item is received or when tracking is enabled on an item with stock.</td></tr>`}</tbody></table></div>
    ${pager}<div class="table-footer">Every batch belongs to one item and one warehouse. Enabling tracking on an item with existing stock creates one opening batch per warehouse. Expired or blocked batches cannot be issued without an explicit override. Manufacturing always consumes and produces batches.</div></section>`;
}
function warehousesPage() {
  const rows = WAREHOUSES.filter((w) => hit(w.code, w.name, w.location, w.custodian));
  const warehouseCustom = customFieldColumns('Warehouse');
  return filterBar('Code, warehouse, location, custodian') + `<section class="panel"><div class="panel-head"><h2>Warehouses</h2><div class="related"><span class="badge">${rows.length} stores</span>${exportBtn}<button class="button" data-inv-new="warehouse">New warehouse</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Code</th><th>Warehouse</th><th>Location</th><th>Address</th><th>Custodian</th><th>Bins</th><th>State</th>${warehouseCustom.map(({label}) => `<th>${esc(label)}</th>`).join('')}<th></th></tr></thead>
    <tbody>${rows.map((w) => `<tr class="row-link" data-inv-edit="warehouse:${esc(w.code)}"><td class="mono">${esc(w.code)}</td><td>${esc(w.name)}</td><td>${esc(w.location)}</td><td>${esc(w.address)}</td><td>${esc(w.custodian)}</td><td>${esc(w.bins)}</td><td>${badge(w.active ? 'Active' : 'Closed', w.active ? 'good' : 'warn')}</td>${warehouseCustom.map(({field}) => `<td>${customFieldCell(w, field)}</td>`).join('')}<td class="row-go">›</td></tr>`).join('')}</tbody></table></div>
    <div class="table-footer">A warehouse is a physical store attached to an accounting location. Stock never leaves the company.</div></section>`;
}
function groupsPage() {
  return `<section class="panel"><div class="panel-head"><h2>Item groups</h2><span class="badge">Managed in Settings</span></div><div class="panel-body"><p class="form-note">Item groups are shared with Accounting and are edited in Settings → Accounting → Item groups. Each group can carry default accounts and tax defaults.</p><div class="related"><button class="text-button" data-module="settings" data-tab="accounting">Open item groups ↗</button></div></div></section>`;
}
function balancesPage() {
  const rows = stockBalances().filter((r) => resourceAllowed('warehouses', r.warehouse) && resourceAllowed('items', r.item) && hit(itemName(r.item), whName(r.warehouse), r.item, r.warehouse) && (!F.warehouse || r.warehouse === F.warehouse));
  return filterBar('Item or warehouse', `<label>Warehouse<select name="warehouse"><option value="">All warehouses</option>${WAREHOUSES.filter((w) => resourceAllowed('warehouses', w.code)).map((w) => `<option value="${esc(w.code)}" ${F.warehouse === w.code ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}</select></label>`) + `<section class="panel"><div class="panel-head"><h2>Stock balances</h2><div class="related"><span class="badge">${rows.length} lines</span>${exportBtn}</div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Item</th><th>Warehouse</th><th class="numeric">Quantity</th>${showCost() ? '<th class="numeric">Average cost</th>' : ''}${showValue() ? '<th class="numeric">Value</th>' : ''}<th>Last movement</th></tr></thead>
    <tbody>${rows.map((r) => `<tr class="row-link" data-inv-item-open="${esc(r.item)}"><td class="mono">${esc(r.item)} · ${esc(itemName(r.item))}</td><td>${esc(whName(r.warehouse))}</td><td class="numeric">${r.qty}</td>${showCost() ? `<td class="numeric">${money(r.avg)}</td>` : ''}${showValue() ? `<td class="numeric">${money(Math.abs(r.value))}</td>` : ''}<td>${esc(r.last)}</td></tr>`).join('') || `<tr><td colspan="${3 + (showCost() ? 1 : 0) + (showValue() ? 1 : 0) + 1}">No stock matches these filters.</td></tr>`}</tbody>
    ${showValue() ? `<tfoot><tr><td colspan="4">Total value</td><td class="numeric">${money(rows.reduce((n, r) => n + Math.abs(r.value), 0))}</td><td></td></tr></tfoot>` : ''}</table></div>
    ${showValue() ? (() => { const allRows = stockBalances().filter((r) => resourceAllowed('warehouses', r.warehouse) && resourceAllowed('items', r.item)); const stockValue = round2(allRows.reduce((n, r) => n + Math.abs(r.value), 0)); const ledgerDocs = sessionLedgerDocs(); const ledgerValue = round2((ledgerDocs.length ? ledgerDocs : fixture('Northstar Trading').concat(SESSION_JOURNALS)).reduce((n, d) => n + d.lines.filter((l) => ['103001', '103002', '103003'].includes(l.account)).reduce((m, l) => m + Number(l.debit || 0) - Number(l.credit || 0), 0), 0)); const difference = round2(stockValue - ledgerValue); return `<div class="panel-body"><div class="silent-chips"><span class="badge ${Math.abs(difference) < 0.01 ? 'good' : 'warn'}">Stock value ${money(stockValue)} · ledger ${money(ledgerValue)} · difference ${money(difference)}</span></div><p class="form-note">The full inventory subledger is compared with the full inventory control account; table filters do not change this reconciliation. A difference is investigated as a movement or posting defect, not spread across items.</p></div>`; })() : ''}
    <p class="form-note">Cost and value fields are restricted by the current user's field access. Quantities remain available for operational work.</p></section>`;
}
function movementsPage(typeOverride = '') {
  const all = rowsForMovements(typeOverride);
  const pages = Math.max(1, Math.ceil(all.length / MOVE_PAGE_SIZE));
  const page = Math.min(Math.max(1, MOVE_PAGE), pages);
  const start = (page - 1) * MOVE_PAGE_SIZE;
  const rows = all.slice(start, start + MOVE_PAGE_SIZE);
  const visible = (key) => MOVE_VISIBLE.has(key);
  const cols = [['always', 'Date'], ['always', 'Movement'], ['always', 'Source'], ['always', 'Item'], ['always', 'Warehouse'], ['batch', 'Batch'], ['always', 'Qty'], ['unitCost', 'Unit cost'], ['value', 'Value'], ['project', 'Project'], ['reason', 'Reason']].filter(([key]) => key === 'always' || (key === 'unitCost' ? showCost() : key === 'value' ? showValue() : visible(key)));
  const menu = `<details class="form-menu"><summary class="button">Columns</summary><div class="menu check-menu">${MOVE_OPTIONAL.map(([key, label]) => `<label class="menu-check"><input type="checkbox" data-inv-col="${key}" ${visible(key) ? 'checked' : ''}> ${label}</label>`).join('')}</div></details>`;
  const pager = `<div class="table-footer"><span>Showing ${all.length ? start + 1 : 0}–${Math.min(start + MOVE_PAGE_SIZE, all.length)} of ${all.length} movements · page ${page} of ${pages}</span><div class="related">${page > 1 ? '<button type="button" class="button" data-inv-page="prev">Previous</button>' : ''}${page < pages ? '<button type="button" class="button" data-inv-page="next">Next</button>' : ''}</div></div>`;
  return filterBar('Reference, item, source', `<label>Warehouse<select name="warehouse"><option value="">All warehouses</option>${WAREHOUSES.map((w) => `<option value="${esc(w.code)}" ${F.warehouse === w.code ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}</select></label><label>Direction<select name="type"><option value="">In and out</option><option value="receipt" ${F.type === 'receipt' ? 'selected' : ''}>In</option><option value="issue" ${F.type === 'issue' ? 'selected' : ''}>Out</option></select></label>`) + `<section class="panel"><div class="panel-head"><h2>Inventory ledger</h2><div class="related"><span class="badge">${all.length} movements</span>${menu}${exportBtn}</div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr>${cols.map(([, label]) => `<th class="${label === 'Qty' || label === 'Unit cost' || label === 'Value' ? 'numeric' : ''}">${label}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((m) => `<tr class="row-link" data-mv-open="${esc(m.id)}"><td>${m.date}</td><td class="mono">${esc(m.id)}</td><td>${esc(m.source)}<small class="secondary">${esc(m.reference)}</small></td><td>${esc(itemName(m.item))}</td><td>${esc(whName(m.warehouse))}</td>${visible('batch') ? `<td class="mono">${esc(m.batch || '—')}</td>` : ''}<td class="numeric">${m.qty}</td>${showCost() && visible('unitCost') ? `<td class="numeric">${money(m.unitCost)}</td>` : ''}${showValue() && visible('value') ? `<td class="numeric">${money(m.value)}</td>` : ''}${visible('project') ? `<td>${esc(m.project || '—')}</td>` : ''}${visible('reason') ? `<td>${esc(m.reason || '—')}</td>` : ''}</tr>`).join('') || `<tr><td colspan="${cols.length}">No stock movement matches these filters.</td></tr>`}</tbody></table></div>${pager}
    <div class="table-footer">Every quantity that moves is a movement line with its source document. Balances are derived from these lines only.</div>
    ${STOCK_AUDIT.length ? `<div class="panel-body"><div class="section-title">Movement activity</div><div class="table-scroll"><table><thead><tr><th>When</th><th>Action</th><th>Reference</th><th>Detail</th><th>Actor</th></tr></thead><tbody>${STOCK_AUDIT.slice(-8).reverse().map((a) => `<tr><td>${esc(a.at.replace('T', ' ').slice(0, 16))}</td><td>${esc(a.action)}</td><td class="mono">${esc(a.reference)}</td><td>${esc(a.detail)}</td><td>${esc(a.actor)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}</section>`;
}
function valuationPage() {
  const rows = tracked().map((i) => ({...i, qty: stockOf(i.code), cost: averageCost(i.code), value: itemValue(i.code)}));
  return `<section class="panel"><div class="panel-head"><h2>Valuation &amp; costing</h2><div class="related"><span class="badge">Average cost</span>${exportBtn}</div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Item</th><th>Method</th><th class="numeric">Quantity</th><th class="numeric">Average cost</th><th class="numeric">Value</th><th class="numeric">Last purchase</th></tr></thead>
    <tbody>${rows.map((i) => `<tr class="row-link" data-inv-item-open="${esc(i.code)}"><td class="mono">${esc(i.code)} · ${esc(i.name)}</td><td>Weighted average</td><td class="numeric">${i.qty}</td><td class="numeric">${money(i.cost)}</td><td class="numeric">${money(i.value)}</td><td class="numeric">${money(i.purchasePrice || 0)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td colspan="4">Total</td><td class="numeric">${money(rows.reduce((n, r) => n + r.value, 0))}</td><td></td></tr></tfoot></table></div>
    <div class="table-footer">Weighted average is the method in this build. A value adjustment changes the carrying value without changing quantity; use a negative amount for an NRV write-down. The adjustment is recorded as a movement and does not post a general-ledger journal.</div>
    <div class="panel-body"><div class="section-title">Value adjustment / NRV write-down</div>
      <form data-ops-form="reval" class="form-grid">
        <label>Item<select name="item" class="inline-input">${tracked().map((i) => `<option value="${esc(i.code)}">${esc(i.code)} · ${esc(i.name)}</option>`).join('')}</select></label>
        <label>Warehouse<select name="warehouse" class="inline-input">${WAREHOUSES.map((w) => `<option value="${w.code}">${esc(w.name)}</option>`).join('')}</select></label>
        <label>Value change<input name="amount" inputmode="decimal" required placeholder="Negative for write-down"></label>
        <label>Date<input name="date" type="date" value="2026-11-30" required></label>
        <label class="wide">Reason<input name="reason" required maxlength="120" placeholder="NRV evidence or revaluation basis"></label>
        <div class="related"><button class="button primary">Record value adjustment</button></div>
      </form></div></section>`;
}
function reorderPage() {
  const rows = tracked().filter((i) => stockOf(i.code) < (i.reorder || 50));
  return `<section class="panel"><div class="panel-head"><h2>Reorder &amp; alerts</h2><div class="related"><span class="badge">${rows.length} items</span>${exportBtn}</div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Item</th><th class="numeric">On hand</th><th class="numeric">Reorder at</th><th class="numeric">Suggested</th><th>Warehouse</th></tr></thead>
    <tbody>${rows.map((i) => `<tr class="row-link" data-inv-item-open="${esc(i.code)}"><td class="mono">${esc(i.code)} · ${esc(i.name)}</td><td class="numeric">${stockOf(i.code)}</td><td class="numeric">${i.reorder || 50}</td><td class="numeric">${Math.max(0, (i.reorder || 50) * 2 - stockOf(i.code))}</td><td>${esc(warehousesPageFor(i.code))}</td></tr>`).join('') || '<tr><td colspan="5">Nothing below its reorder point.</td></tr>'}</tbody></table></div></section>`;
}
function warehousesPageFor(item) {
  const b = stockBalances().filter((r) => r.item === item).sort((a, b2) => b2.qty - a.qty)[0];
  return b ? whName(b.warehouse) : '—';
}
function reportsPage() {
  const balances = stockBalances();
  const byItem = tracked().map((i) => ({name: i.name, qty: stockOf(i.code), value: itemValue(i.code)}));
  return `<div class="two-column">
    <section class="panel"><div class="panel-head"><h2>Value by item</h2>${exportBtn}</div><div class="table-scroll" data-hscroll><table><thead><tr><th>Item</th><th class="numeric">Qty</th><th class="numeric">Value</th></tr></thead><tbody>${byItem.map((r) => { const rec = tracked().find((i) => i.name === r.name) || {}; return `<tr class="row-link" data-inv-item-open="${esc(rec.code || '')}"><td>${esc(r.name)}</td><td class="numeric">${r.qty}</td><td class="numeric">${money(r.value)}</td></tr>`; }).join('')}</tbody><tfoot><tr><td>Total</td><td></td><td class="numeric">${money(byItem.reduce((n, r) => n + r.value, 0))}</td></tr></tfoot></table></div></section>
    <section class="panel"><div class="panel-head"><h2>Movement summary</h2>${exportBtn}</div><div class="table-scroll" data-hscroll><table><thead><tr><th>Warehouse</th><th class="numeric">In</th><th class="numeric">Out</th><th class="numeric">Net</th></tr></thead><tbody>${WAREHOUSES.map((w) => { const ins = STOCK_MOVES.filter((m) => m.warehouse === w.code && m.qty > 0).reduce((n, m) => n + m.qty, 0); const outs = STOCK_MOVES.filter((m) => m.warehouse === w.code && m.qty < 0).reduce((n, m) => n - m.qty, 0); return `<tr><td>${esc(w.name)}</td><td class="numeric">${ins}</td><td class="numeric">${outs}</td><td class="numeric">${ins - outs}</td></tr>`; }).join('')}</tbody></table></div></section>
  </div>
  <section class="panel"><div class="panel-head"><h2>Stock ageing</h2><span class="badge">By last movement</span></div><div class="table-scroll"><table><thead><tr><th>Age</th><th class="numeric">Balance lines</th><th class="numeric">Quantity</th><th class="numeric">Value</th></tr></thead><tbody>${(() => { const buckets = [['0–30 days', 0, 30], ['31–60 days', 31, 60], ['61–90 days', 61, 90], ['Over 90 days', 91, 99999]]; return buckets.map(([label, min, max]) => { const list = balances.filter((r) => r.qty > 0 && (() => { const days = Math.floor((Date.parse('2026-11-30T00:00:00Z') - Date.parse((r.last || '2026-11-30') + 'T00:00:00Z')) / 86400000); return days >= min && days <= max; })()); return `<tr><td>${label}</td><td class="numeric">${list.length}</td><td class="numeric">${round2(list.reduce((n, r) => n + r.qty, 0))}</td><td class="numeric">${money(list.reduce((n, r) => n + Math.abs(r.value), 0))}</td></tr>`; }).join(''); })()}</tbody></table></div><div class="panel-body"><p class="form-note">${balances.filter((r) => r.qty > 0).length} positive balance lines; ${balances.filter((r) => r.qty <= 0).length} at or below zero. Age is measured from the last movement at 30 November 2026.</p></div></section>`;
}
function settingsPage() {
  return `<section class="panel"><div class="panel-head"><h2>Inventory settings</h2><span class="badge">Session defaults</span></div>
    <div class="panel-body form-grid">
      <label>Costing method<select class="inline-input"><option>Weighted average</option><option>FIFO</option></select></label>
      <label>Allow negative stock<select class="inline-input"><option>No</option><option>Warn only</option><option>Yes</option></select></label>
      <label>Receipt clearing account<input value="103001 · Inventory"></label>
      <label>Issue / cost account<input value="502001 · Operating expenses"></label>
      <label>Stock adjustment account<input value="502001 · Operating expenses"></label>
      <label>Default warehouse<select class="inline-input">${WAREHOUSES.map((w) => `<option>${esc(w.code)} · ${esc(w.name)}</option>`).join('')}</select></label>
    </div>
    <div class="panel-body"><p class="form-note">These are session defaults. They will live in Settings → Inventory when the settings module is expanded.</p></div></section>`;
}

/* --------------------------------------------------------------- forms */
export const DRAFT = {
  warehouse: {code: '', name: '', location: 'WH-KHI', address: '', custodian: '', bins: '', active: 'yes'},
  receipt: {date: '2026-11-30', warehouse: 'WH-KHI', party: '', reference: '', lines: [{item: 'ITM-PACK', qty: '10', cost: '0.00'}, {item: '', qty: '', cost: ''}]},
  issue: {date: '2026-11-30', warehouse: 'WH-KHI', party: '', reference: '', lines: [{item: 'ITM-PACK', qty: '1'}, {item: '', qty: ''}]},
  transfer: {date: '2026-11-30', from: 'WH-KHI', to: 'WH-OUT', lines: [{item: 'ITM-PACK', qty: '1'}, {item: '', qty: ''}]},
  adjust: {date: '2026-11-30', warehouse: 'WH-KHI', item: 'ITM-PACK', qty: '0', reason: 'Count difference', notes: ''},
  count: {date: '2026-11-30', warehouse: 'WH-KHI', lines: [{item: 'ITM-PACK', counted: ''}, {item: '', counted: ''}]},
  ledger: {date: '2026-11-30', warehouse: 'WH-KHI', direction: 'receipt', reference: '', lines: [{item: 'ITM-PACK', qty: '10', cost: '0.00'}, {item: '', qty: '', cost: ''}]},
};

function entriesPage() {
  const items = tracked().filter((i) => resourceAllowed('items', i.code));
  const warehouses = WAREHOUSES.filter((w) => resourceAllowed('warehouses', w.code));
  const recent = STOCK_MOVES.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id))).slice(0, 8);
  const operation = (label, form, hint) => `<button type="button" class="button" data-inv-new="${form}" title="${esc(hint)}">${label}</button>`;
  return `<section class="panel">
    <div class="panel-head"><h2>Quick issue</h2><div class="related"><span class="badge">Minimum details</span></div></div>
    <form data-quick-issue class="panel-body form-grid">
      <label>Date<input name="date" type="date" value="${BUSINESS_TODAY}" required></label>
      <label>Warehouse<select name="warehouse" class="inline-input" required>${warehouses.map((w) => `<option value="${esc(w.code)}">${esc(w.code)} · ${esc(w.name)}</option>`).join('')}</select></label>
      <label>Item<select name="item" class="inline-input" required><option value="">Choose an item</option>${items.map((i) => `<option value="${esc(i.code)}">${esc(i.code)} · ${esc(i.name)}</option>`).join('')}</select><small class="secondary" data-quick-onhand></small></label>
      <label>Quantity<input name="qty" inputmode="decimal" required placeholder="0.00"></label>
      <label class="wide">Reference<input name="reference" maxlength="60" placeholder="Optional delivery note, department or reason"></label>
      <div class="related"><button class="button primary" ${items.length && warehouses.length ? '' : 'disabled'}>Issue stock</button></div>
    </form>
    <div class="panel-body"><p class="form-note">Quick issue derives the average cost and the default inventory/cost-of-sales accounts. Use the full entry forms when a specific cost, project, transfer, count or adjustment is required.</p></div>
  </section>
  <section class="panel">
    <div class="panel-head"><h2>Other stock entries</h2><div class="related"><span class="badge">Full control when needed</span></div></div>
    <div class="panel-body"><div class="related">${operation('Receive stock', 'receipt', 'Goods receipt with batch and cost detail')}${operation('Issue with details', 'issue', 'Delivery note with party and reference')}${operation('Transfer', 'transfer', 'Move quantity between warehouses')}${operation('Stock count', 'count', 'Counted quantity and variance')}${operation('Adjustment', 'adjust', 'Reasoned quantity correction')}${operation('Shared entry form', 'ledger', 'Receipt or issue with multiple lines')}<button type="button" class="button" data-module="inventory" data-tab="valuation">Value adjustment</button></div>
      <p class="form-note">These forms remain the authoritative stock commands. The quick-issue path uses the same movement and journal rules.</p>
    </div>
  </section>
  <section class="panel">
    <div class="panel-head"><h2>Recent stock entries</h2><div class="related"><span class="badge">${recent.length} latest</span><button type="button" class="button" data-module="inventory" data-tab="movements">Open stock ledger</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Date</th><th>Movement</th><th>Item</th><th>Warehouse</th><th class="numeric">Quantity</th><th>Source</th><th>Reference</th></tr></thead><tbody>${recent.map((m) => `<tr class="row-link" data-mv-open="${esc(m.id)}"><td>${esc(m.date)}</td><td class="mono">${esc(m.id)}</td><td>${esc(itemName(m.item))}</td><td>${esc(whName(m.warehouse))}</td><td class="numeric">${m.qty}</td><td>${esc(m.source)}</td><td class="mono">${esc(m.reference || '—')}</td></tr>`).join('') || '<tr><td colspan="7">No stock movement has been recorded.</td></tr>'}</tbody></table></div>
  </section>`;
}

export function view(tab) {
  if (tab === 'items') return itemsPage();
  if (tab === 'batches') return batchesPage();
  if (tab === 'entries') return entriesPage();
  if (tab === 'groups') return groupsPage();
  if (tab === 'warehouses') return warehousesPage();
  if (tab === 'balances') return balancesPage();
  if (tab === 'movements') return movementsPage() + newNote('inventory-entry');
  if (tab === 'receipts') return movementsPage('receipt').replace('Inventory ledger', 'Goods receipts') + newNote('receipts');
  if (tab === 'delivery') return movementsPage('issue').replace('Inventory ledger', 'Delivery notes') + newNote('issue');
  if (tab === 'transfers') return movementsPage('transfer').replace('Inventory ledger', 'Transfers') + newNote('transfer');
  if (tab === 'counts') return movementsPage('adjustment').replace('Inventory ledger', 'Stock counts') + newNote('count');
  if (tab === 'adjustments') return movementsPage('adjustment').replace('Inventory ledger', 'Adjustments') + newNote('adjust');
  if (tab === 'valuation') return valuationPage();
  if (tab === 'reorder') return reorderPage();
  if (tab === 'reports') return reportsPage();
  if (tab === 'settings') return settingsPage();
  return dashboard();
}

function newNote(form) {
  const label = {receipts: 'New goods receipt', issue: 'New delivery note', transfer: 'New transfer', count: 'New stock count', adjust: 'New adjustment', 'inventory-entry': 'New inventory entry', ledger: 'New inventory entry'}[form];
  return `<div class="panel-body"><div class="related"><button class="button primary" data-inv-new="${form}">${label}</button></div></div>`;
}

function invoiceStockEditor(form, code, invoiceRows) {
  const kind = form.endsWith('-sales') ? 'sales' : 'purchase';
  const inv = invoiceRows ? invoiceRows(kind).find((r) => r.id === code) : null;
  if (!inv) return `<section class="panel"><div class="panel-head"><h2>Inventory ledger</h2><span class="badge warn">Document not found</span></div><div class="panel-body"><p>The invoice or bill is not in the register.</p><div class="related"><button class="button" data-ops-cancel>Back to inventory</button></div></div></section>`;
  const tracked = (inv.lines || []).filter((l) => { const item = ITEMS.find((i) => i.code === l.item); return item && item.tracked; });
  const moves = STOCK_MOVES.filter((m) => m.invoice === inv.id);
  const expected = kind === 'sales' ? 'issue' : 'receipt';
  const reverse = kind === 'sales' ? 'receipt' : 'issue';
  const movedOf = (item) => {
    let moved = 0;
    moves.filter((m) => m.item === item).forEach((m) => {
      if (m.type === expected) moved += Math.abs(Number(m.qty) || 0);
      else if (m.type === reverse) moved -= Math.abs(Number(m.qty) || 0);
    });
    return round2(Math.max(0, moved));
  };
  const lines = tracked.map((l, i) => {
    const item = ITEMS.find((x) => x.code === l.item) || {};
    const ordered = round2(Number(l.qty) || 0);
    const moved = movedOf(l.item);
    const remaining = round2(Math.max(0, ordered - moved));
    const unitCost = kind === 'sales' ? (averageCost(l.item) || Number(item.purchasePrice) || 0) : (ordered ? round2(invLineNetForInventory(l) / ordered) : 0);
    return `<tr data-invoice-stock-line="${i}" data-item="${esc(l.item)}" data-remaining="${remaining}" data-cost="${unitCost}" data-project="${esc(l.project || '')}">
      <td class="mono">${esc(l.item)}</td><td>${esc(item.name || '')}</td><td class="numeric">${ordered}</td><td class="numeric">${moved}</td><td class="numeric">${remaining}</td>
      <td><input class="numeric" data-invoice-stock-qty value="${remaining}" inputmode="decimal" aria-label="Move quantity for ${esc(l.item)}"></td>
      <td class="numeric">${money(unitCost)}</td><td>${kind === 'purchase' ? `<input type="date" data-invoice-stock-expiry aria-label="Expiry for ${esc(l.item)}">` : '—'}</td>
    </tr>`;
  }).join('');
  return `<section class="panel">
    <div class="panel-head"><h2>Inventory ledger · ${esc(inv.id)}</h2><span class="badge">${kind === 'sales' ? 'Goods issue' : 'Goods receipt'} · partial allowed</span></div>
    <form data-invoice-stock-form="${kind}">
      <input type="hidden" name="invoice" value="${esc(inv.id)}">
      <div class="panel-body form-grid">
        <label>Party<input readonly value="${esc(inv.party)}"></label>
        <label>Date<input name="date" type="date" value="2026-11-30" required></label>
        <label>Warehouse<select name="warehouse" class="inline-input">${WAREHOUSES.map((w) => `<option value="${esc(w.code)}" ${w.code === ((WAREHOUSES.find((x) => x.location === inv.location) || {}).code || 'WH-KHI') ? 'selected' : ''}>${esc(w.code)} · ${esc(w.name)}</option>`).join('')}</select></label>
        <label>Invoice quantity<input readonly value="${tracked.reduce((n, l) => n + Number(l.qty || 0), 0)}"></label>
      </div>
      <div class="panel-body"><div class="section-title">Tracked items</div>
        <div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Item</th><th>Name</th><th class="numeric">Ordered</th><th class="numeric">Already moved</th><th class="numeric">Remaining</th><th class="numeric">Move now</th><th class="numeric">Unit cost</th><th>Batch expiry</th></tr></thead><tbody>${lines || '<tr><td colspan="8">This document has no tracked inventory items. Inventory status is N/A.</td></tr>'}</tbody></table></div>
        <p class="form-note">Record less than the ordered quantity when goods arrive in parts. The invoice/bill inventory status becomes Partial until the remaining quantity is moved. Services and non-tracked items are N/A and never appear here.</p>
      </div>
      <div class="panel-body"><div class="related"><button class="button primary" ${tracked.length ? '' : 'disabled'}>Record inventory movement</button><button type="button" class="button" data-ops-cancel>Cancel</button></div></div>
    </form>
  </section>`;
}
function invLineNetForInventory(l) {
  const qty = Number(l.qty) || 0;
  const price = Number(l.price) || 0;
  const discount = l.discountType === 'customAmt' ? Number(l.discountValue) || 0 : l.discountType ? price * (Number(l.discountType) || 0) / 100 : 0;
  return round2(qty * Math.max(price - discount, 0));
}
export function editor(form, code, invoiceRows) {
  if (form === 'batch') {
    const b = BATCHES.find((x) => x.id === code);
    if (!b) return `<section class="panel"><div class="panel-body"><p>Batch not found.</p><div class="related"><button class="button" data-ops-cancel>Back to batches</button></div></div></section>`;
    return `<section class="panel"><div class="panel-head"><h2>${esc(b.id)}</h2><span class="badge ${b.status === 'open' && !(b.expiry && b.expiry < '2026-11-30') ? 'good' : b.status === 'blocked' || (b.expiry && b.expiry < '2026-11-30') ? 'warn' : ''}">${esc(b.status === 'open' && b.expiry && b.expiry < '2026-11-30' ? 'expired' : b.status)}</span></div>
      <form data-batch-form="${esc(b.id)}" data-form-def="Batch" class="panel-body form-grid">
        <label>Item<input readonly value="${esc(b.item)} · ${esc(itemName(b.item))}"></label>
        <label>Warehouse<input readonly value="${esc(whName(b.warehouse))}"></label>
        <label>Source<input readonly value="${esc(b.source)}"></label>
        <label>Reference<input readonly value="${esc(b.reference || '—')}"></label>
        <label>Received<input readonly value="${esc(b.received)}"></label>
        <label>Received quantity<input readonly value="${b.qty}"></label>
        <label>Remaining<input readonly value="${b.remaining}"></label>
        <label>Unit cost<input readonly value="${money(b.unitCost)}"></label>
        <label>Expiry date<input name="expiry" type="date" value="${esc(b.expiry || '')}"></label>
        <label>Status<select name="status" class="inline-input"><option value="open" ${b.status === 'open' ? 'selected' : ''}>Open</option><option value="blocked" ${b.status === 'blocked' ? 'selected' : ''}>Blocked — do not issue</option></select></label>
        <label class="wide">Notes<textarea name="notes" maxlength="200">${esc(b.notes || '')}</textarea></label>
        ${customFieldInputs('Batch', b)}
        <div class="related"><button class="button primary">Save batch</button><button type="button" class="button" data-ops-cancel>Back to batches</button></div>
      </form>
      <div class="panel-body"><div class="section-title">Movements from this batch</div><div class="table-scroll"><table><thead><tr><th>Date</th><th>Movement</th><th>Source</th><th>Reference</th><th class="numeric">Quantity</th></tr></thead><tbody>${STOCK_MOVES.filter((m) => m.batch === b.id).map((m) => `<tr><td>${m.date}</td><td class="mono">${esc(m.id)}</td><td>${esc(m.source)}</td><td class="mono">${esc(m.reference || '—')}</td><td class="numeric">${m.qty}</td></tr>`).join('') || '<tr><td colspan="5">No movement has used this batch yet.</td></tr>'}</tbody></table></div></div>
    </section>`;
  }
  if (form === 'movement') {
    const m = STOCK_MOVES.find((x) => x.id === code);
    if (!m) return `<section class="panel"><div class="panel-body"><p>Movement not found.</p><div class="related"><button class="button" data-ops-cancel>Back to ledger</button></div></div></section>`;
    return `<section class="panel"><div class="panel-head"><h2>${esc(m.id)}</h2><div class="related"><span class="badge">Inventory movement</span><button type="button" class="button" data-inv-print-doc>Print</button></div></div><div class="panel-body form-grid"><label>Date<input readonly value="${esc(m.date)}"></label><label>Type<input readonly value="${esc(m.type)}"></label><label>Item<input readonly value="${esc(m.item)} · ${esc(itemName(m.item))}"></label><label>Warehouse<input readonly value="${esc(whName(m.warehouse))}"></label><label>Batch<input readonly value="${esc(m.batch || '—')}"></label><label>Quantity<input readonly value="${esc(m.qty)}"></label>${showCost() ? `<label>Unit cost<input readonly value="${money(m.unitCost)}"></label>` : ''}${showValue() ? `<label>Value<input readonly value="${money(m.value)}"></label>` : ''}<label>Source<input readonly value="${esc(m.source || '')}"></label><label>Reference<input readonly value="${esc(m.reference || '')}"></label><label>Project<input readonly value="${esc(m.project || '—')}"></label><label>Reason<input readonly value="${esc(m.reason || '—')}"></label></div><div class="related"><button class="button" data-ops-cancel>Back to ledger</button></div></section>`;
  }
  if (form && form.startsWith('invoice-stock-')) return invoiceStockEditor(form, code, invoiceRows);
  if (form === 'warehouse') {
    const w = code ? (WAREHOUSES.find((x) => x.code === code) || {}) : DRAFT.warehouse;
    return `<section class="panel"><div class="panel-head"><h2>${w.code ? esc(w.name) : 'New warehouse'}</h2><span class="badge">${w.code ? 'Editing' : 'Store'}</span></div>
      <form data-ops-form="warehouse" data-form-def="Warehouse" class="panel-body form-grid">
        <input type="hidden" name="editingCode" value="${esc(w.code || '')}">
        <label>Code<input name="code" required pattern="[A-Z0-9-]{2,20}" value="${esc(w.code || '')}" ${w.code ? 'readonly' : ''}></label>
        <label>Name<input name="name" required value="${esc(w.name || '')}"></label>
        <label>Location<select name="location" class="inline-input">${LOCATIONS.map((l) => `<option value="${esc(l.code)}" ${l.code === (w.location || 'HQ') ? 'selected' : ''}>${esc(l.code)} · ${esc(l.name)}</option>`).join('')}</select></label>
        <label>Address<input name="address" value="${esc(w.address || '')}"></label>
        <label>Custodian<input name="custodian" value="${esc(w.custodian || '')}"></label>
        <label>Bins<input name="bins" value="${esc(w.bins || '')}"></label>
        <label>State<select name="active" class="inline-input"><option value="yes" ${w.active !== false ? 'selected' : ''}>Active</option><option value="no" ${w.active === false ? 'selected' : ''}>Closed</option></select></label>
        ${customFieldInputs('Warehouse', w)}
        <div class="related"><button class="button primary">Save</button><button type="button" class="button" data-ops-cancel>Cancel</button></div>
      </form></section>`;
  }
  if (form === 'ledger' || form === 'inventory-entry') {
    const d = DRAFT.ledger;
    return `<section class="panel"><div class="panel-head"><h2>New inventory entry</h2><span class="badge">Inventory ledger</span></div>
      <form data-ops-form="ledger" class="panel-body form-grid">
        <label>Date<input name="date" type="date" value="${d.date}" required></label>
        <label>Warehouse<select name="warehouse" class="inline-input">${WAREHOUSES.map((w) => `<option value="${w.code}" ${w.code === d.warehouse ? 'selected' : ''}>${w.code} · ${esc(w.name)}</option>`).join('')}</select></label>
        <label>Direction<select name="direction" class="inline-input"><option value="receipt" ${d.direction === 'receipt' ? 'selected' : ''}>Receive stock</option><option value="issue" ${d.direction === 'issue' ? 'selected' : ''}>Issue stock</option></select></label>
        <label>Reference<input name="reference" value="" placeholder="GRN, delivery note or invoice"></label>
        <div class="wide"><div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Item</th><th class="numeric">Quantity</th><th class="numeric">Unit cost</th></tr></thead><tbody>${d.lines.map((l, i) => `<tr data-ops-line="${i}"><td><select class="inline-input" data-ops-field="item"><option value="">Choose item</option>${tracked().map((it) => `<option value="${it.code}" ${it.code === l.item ? 'selected' : ''}>${it.code} · ${esc(it.name)}</option>`).join('')}</select></td><td><input class="numeric" data-ops-field="qty" value="${esc(l.qty)}" inputmode="decimal"></td><td><input class="numeric" data-ops-field="cost" value="${esc(l.cost)}" inputmode="decimal"></td></tr>`).join('')}</tbody></table></div></div>
        <div class="related"><button class="button primary">Save inventory entry</button><button type="button" class="button" data-ops-cancel>Cancel</button></div>
      </form></section>`;
  }
  const map = {
    receipt: ['Goods receipt', 'Items received into a warehouse; raises stock and, in the accounting build, the inventory and payable entries.'],
    issue: ['Delivery note', 'Items leaving a warehouse; reduces stock at average cost.'],
    transfer: ['Stock transfer', 'Moves quantity between warehouses at unchanged total value.'],
    adjust: ['Stock adjustment', 'Corrects one item in one warehouse with a reason.'],
    count: ['Stock count', 'Records counted quantity per item; the variance becomes an adjustment.'],
  };
  const [title, note] = map[form] || ['Stock document', 'Choose a stock document.'];
  return `<section class="panel"><div class="panel-head"><h2>${title}</h2><span class="badge">${form === 'count' ? 'Variance becomes an adjustment' : 'Stock movement'}</span></div>
    <form data-ops-form="${form}" class="panel-body form-grid">
      <label>Date<input name="date" type="date" value="2026-11-30" required></label>
      ${form === 'transfer' ? `<label>From warehouse<select name="from" class="inline-input">${WAREHOUSES.map((w) => `<option value="${esc(w.code)}">${esc(w.code)} · ${esc(w.name)}</option>`).join('')}</select></label><label>To warehouse<select name="to" class="inline-input">${WAREHOUSES.map((w) => `<option value="${esc(w.code)}" ${w.code === 'WH-OUT' ? 'selected' : ''}>${esc(w.code)} · ${esc(w.name)}</option>`).join('')}</select></label>` : `<label>Warehouse<select name="warehouse" class="inline-input">${WAREHOUSES.map((w) => `<option value="${esc(w.code)}">${esc(w.code)} · ${esc(w.name)}</option>`).join('')}</select></label>`}
      ${form === 'receipt' ? `<label>Party<input name="party" value="" placeholder="Supplier or customer" required></label><label>Reference<input name="reference" placeholder="GRN or bill"></label>` : ''}
      ${form === 'issue' ? `<label>Party<input name="party" placeholder="Customer or department" required></label><label>Reference<input name="reference" placeholder="DN or invoice"></label>` : ''}
      ${form === 'adjust' ? `<label>Item<select name="item" class="inline-input">${tracked().map((i) => `<option value="${esc(i.code)}">${esc(i.code)} · ${esc(i.name)}</option>`).join('')}</select></label><label>Quantity change<input name="qty" value="0" inputmode="decimal" required></label><label>Reason<select name="reason" class="inline-input"><option>Count difference</option><option>Damage</option><option>Expiry</option><option>Write-off</option></select></label><label class="wide">Notes<input name="notes"></label>` : ''}
      <div class="related"><button class="button primary">${form === 'count' ? 'Record count' : 'Save for this session'}</button><button type="button" class="button" data-ops-cancel>Cancel</button><button type="button" class="button" data-inv-back>Back to register</button></div>
    </form>
    ${form !== 'adjust' ? `<div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Item</th><th>${form === 'count' ? 'Counted quantity' : 'Quantity'}</th>${form === 'receipt' ? '<th>Unit cost</th><th>Batch expiry</th>' : ''}</tr></thead><tbody>${(form === 'count' ? DRAFT.count.lines : DRAFT[form].lines).map((l, i) => `<tr data-ops-line="${i}"><td><select class="inline-input" data-ops-field="item">${tracked().map((it) => `<option value="${esc(it.code)}" ${it.code === l.item ? 'selected' : ''}>${esc(it.code)} · ${esc(it.name)}</option>`).join('')}</select></td><td><input class="numeric" data-ops-field="${form === 'count' ? 'counted' : 'qty'}" value="${esc(l[form === 'count' ? 'counted' : 'qty'] || '')}" inputmode="decimal"></td>${form === 'receipt' ? `<td><input class="numeric" data-ops-field="cost" value="${esc(l.cost || '')}" inputmode="decimal"></td><td><input type="date" data-ops-field="expiry" value="${esc(l.expiry || '')}" aria-label="Batch expiry"></td>` : ''}</tr>`).join('')}</tbody></table></div>` : ''}
    <div class="panel-body"><p class="form-note">${esc(note)}</p></div></section>`;
}

/* --------------------------------------------------------------- binds */
export function bind(render, notify, navigate, invoiceRows) {
  document.querySelector('[data-inv-print-doc]')?.addEventListener('click', () => {
    const code = new URLSearchParams(location.hash.slice(1)).get('code');
    const movement = STOCK_MOVES.find((entry) => entry.id === code);
    if (!movement) { notify('Open a saved stock movement before printing.'); return; }
    const kind = movement.type === 'issue' ? 'delivery-note' : movement.type === 'receipt' ? 'goods-receipt' : 'stock-transfer';
    openPrintDialog({snapshot: buildStockSnapshot(movement, kind), defaultAudience: 'party', onNotify: notify});
  });
  document.querySelectorAll('[data-inv-filter]').forEach((form) => {
    form.querySelector('[name="q"]')?.addEventListener('input', (ev) => {
      F.q = ev.target.value; MOVE_PAGE = 1; const pos = ev.target.selectionStart; render();
      const again = document.querySelector('[data-inv-filter] [name="q"]'); if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch {} }
    });
    form.querySelector('[name="warehouse"]')?.addEventListener('change', (ev) => { F.warehouse = ev.target.value; MOVE_PAGE = 1; render(); });
    form.querySelector('[name="type"]')?.addEventListener('change', (ev) => { F.type = ev.target.value; MOVE_PAGE = 1; render(); });
  });
  document.querySelector('[data-inv-reset]')?.addEventListener('click', () => { F.q = ''; F.warehouse = ''; F.type = ''; MOVE_PAGE = 1; render(); });
  document.querySelectorAll('[data-inv-page]').forEach((b) => b.addEventListener('click', () => { MOVE_PAGE = Math.max(1, MOVE_PAGE + (b.dataset.invPage === 'next' ? 1 : -1)); render(); }));
  document.querySelectorAll('[data-inv-col]').forEach((input) => input.addEventListener('change', () => { const key = input.dataset.invCol; if (input.checked) MOVE_VISIBLE.add(key); else MOVE_VISIBLE.delete(key); render(); }));
  const quick = document.querySelector('[data-quick-issue]');
  if (quick) {
    const itemSelect = quick.querySelector('[name="item"]');
    const onhand = quick.querySelector('[data-quick-onhand]');
    const warehouseSelect = quick.querySelector('[name="warehouse"]');
    const showOnhand = () => {
      const item = ITEMS.find((i) => i.code === itemSelect.value);
      if (onhand) onhand.textContent = item ? `Available ${availableAt(item.code, warehouseSelect.value)} ${item.unit || ''} · on hand ${stockOf(item.code)}` : '';
    };
    itemSelect?.addEventListener('change', showOnhand);
    warehouseSelect?.addEventListener('change', showOnhand);
    showOnhand();
    quick.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!quick.reportValidity()) return;
      const v = Object.fromEntries(new FormData(quick));
      if (!accessCan('inventory', 'delivery', 'create')) { notify('The current user is not permitted to issue stock.'); return; }
      const item = ITEMS.find((i) => i.code === v.item && i.tracked);
      if (!item) { notify('Choose a tracked item.'); return; }
      if (!resourceAllowed('items', item.code) || !resourceAllowed('warehouses', v.warehouse)) { notify('The item or warehouse is outside the current user\'s resource scope.'); return; }
      const lock = postingProblem(v.date);
      if (lock) { notify(lock); return; }
      const qty = Number(v.qty);
      if (!(qty > 0)) { notify('Enter a quantity greater than zero.'); return; }
      try {
        commandStockIssue({date: v.date, item: item.code, warehouse: v.warehouse, qty, source: 'Quick issue', reference: v.reference || '—', location: v.warehouse, reason: 'Quick issue'}, {type: 'ui', actor: currentUser().id});
      } catch (error) { notify(error.message); return; }
      auditStock('quick-issue', item.code, `${qty} ${item.unit || ''} from ${v.warehouse}${v.reference ? ` · ${v.reference}` : ''}`);
      notify(`${qty} ${item.unit || ''} of ${item.name} issued from ${whName(v.warehouse)}.`);
      render();
    });
  }
  document.querySelectorAll('[data-inv-new]').forEach((b) => b.addEventListener('click', () => navigate({module: 'inventory', tab: routeTab(b.dataset.invNew), mode: 'editor', form: b.dataset.invNew, code: ''})));
  document.querySelectorAll('[data-inv-edit]').forEach((tr) => tr.addEventListener('click', () => { const [form, code] = tr.dataset.invEdit.split(':'); navigate({module: 'inventory', tab: form === 'warehouse' ? 'warehouses' : 'dashboard', mode: 'editor', form, code}); }));
  document.querySelector('[data-ops-cancel]')?.addEventListener('click', () => navigate({module: 'inventory', tab: 'movements'}));
  document.querySelector('[data-inv-back]')?.addEventListener('click', () => navigate({module: 'inventory', tab: 'movements'}));
  document.querySelectorAll('[data-invoice-stock-form]').forEach((form) => form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!form.reportValidity()) return;
    const stockKind = form.dataset.invoiceStockForm;
    if (!accessCan('inventory', stockKind === 'sales' ? 'delivery' : 'receipts', 'create')) { notify('The current user is not permitted to move this inventory.'); return; }
    const stockWarehouse = form.querySelector('[name=warehouse]')?.value;
    if (stockWarehouse && !resourceAllowed('warehouses', stockWarehouse)) { notify('That warehouse is outside the current user\'s resource scope.'); return; }
    const invId = form.querySelector('[name="invoice"]').value;
    const kind = form.dataset.invoiceStockForm;
    const rows = [...form.querySelectorAll('[data-invoice-stock-line]')].map((tr) => ({item: tr.dataset.item, project: tr.dataset.project || '', remaining: Number(tr.dataset.remaining) || 0, cost: Number(tr.dataset.cost) || 0, qty: Number(tr.querySelector('[data-invoice-stock-qty]').value) || 0, expiry: (tr.querySelector('[data-invoice-stock-expiry]') || {}).value || ''}));
    const moving = rows.filter((r) => r.qty > 0);
    if (!moving.length) { notify('Enter a quantity to move.'); return; }
    const v = Object.fromEntries(new FormData(form));
    const date = v.date;
    const warehouse = v.warehouse;
    const lockProblem = postingProblem(date);
    if (lockProblem) { notify(lockProblem); return; }
    const over = moving.find((r) => r.qty > r.remaining + 0.005);
    if (over) { notify(`The quantity for ${over.item} is more than the remaining ${over.remaining}.`); return; }
    if (kind === 'sales') {
      const short = moving.find((r) => r.qty > availableAt(r.item, warehouse, date) + 0.005);
      if (stockIssueBlocked(short, short ? `Cannot issue ${short.qty} of ${short.item}: only ${availableAt(short.item, warehouse, date)} is on hand in ${warehouse} as at ${date}.` : '', notify)) return;
    }
    const moveStart = STOCK_MOVES.length;
    try {
      runTransaction(() => {
        for (const r of moving) {
          if (kind === 'sales') commandStockIssue({date, item: r.item, warehouse, qty: r.qty, source: 'Delivery note', reference: invId, project: r.project, location: warehouse}, {type: 'ui', actor: currentUser().id});
          else commandStockReceipt({date, item: r.item, warehouse, qty: r.qty, unitCost: r.cost, source: 'Goods receipt', reference: invId, project: r.project, location: warehouse, expiry: r.expiry}, {type: 'ui', actor: currentUser().id});
        }
        STOCK_MOVES.slice(moveStart).forEach((m) => { m.invoice = invId; });
      }, 'invoice-stock');
    } catch (error) { notify(error.message); return; }
    auditStock(kind === 'sales' ? 'issue' : 'receipt', invId, `${moving.length} item line${moving.length > 1 ? 's' : ''}; partial quantities allowed`);
    notify(`Inventory movement recorded for ${invId}. ${kind === 'sales' ? 'Issued' : 'Received'} ${moving.length} item line${moving.length > 1 ? 's' : ''}; partial quantities are allowed.`);
    navigate({module: 'inventory', tab: 'movements'});
  }));
  document.querySelectorAll('[data-mv-open]').forEach((tr) => tr.addEventListener('click', () => navigate({module: 'inventory', tab: 'movements', mode: 'editor', form: 'movement', code: tr.dataset.mvOpen})));
  const batchFilter = document.querySelector('[data-batch-filter]');
  batchFilter?.addEventListener('input', (ev) => { const v = Object.fromEntries(new FormData(batchFilter)); BF.q = v.q || ''; clearTimeout(batchFilter._t); batchFilter._t = setTimeout(() => render(), 180); });
  batchFilter?.addEventListener('change', (ev) => { const v = Object.fromEntries(new FormData(batchFilter)); BF.q = v.q || ''; BF.warehouse = v.warehouse || ''; BF.status = v.status || ''; render(); });
  document.querySelector('[data-batch-reset]')?.addEventListener('click', () => { Object.assign(BF, {q: '', warehouse: '', status: ''}); BATCH_PAGE = 1; render(); });
  document.querySelectorAll('[data-batch-page]').forEach((b) => b.addEventListener('click', () => { BATCH_PAGE = Math.max(1, BATCH_PAGE + (b.dataset.batchPage === 'next' ? 1 : -1)); render(); }));
  document.querySelectorAll('[data-invnt-item-page]').forEach((b) => b.addEventListener('click', () => { INVENTORY_ITEM_PAGE = Math.max(1, INVENTORY_ITEM_PAGE + (b.dataset.invntItemPage === 'next' ? 1 : -1)); render(); }));
  document.querySelectorAll('[data-batch-col]').forEach((input) => input.addEventListener('change', () => { if (input.checked) BATCH_VISIBLE.add(input.dataset.batchCol); else BATCH_VISIBLE.delete(input.dataset.batchCol); render(); }));
  document.querySelectorAll('[data-inv-item-open]').forEach((tr) => tr.addEventListener('click', () => navigate({module: 'inventory', tab: 'items', mode: 'editor', code: tr.dataset.invItemOpen})));
  document.querySelectorAll('[data-batch-open]').forEach((tr) => tr.addEventListener('click', () => navigate({module: 'inventory', tab: 'batches', mode: 'editor', form: 'batch', code: tr.dataset.batchOpen})));
  document.querySelector('[data-batch-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    if (!form.reportValidity()) return;
    const b = BATCHES.find((x) => x.id === form.dataset.batchForm);
    if (!b) { notify('Batch not found.'); return; }
    const v = Object.fromEntries(new FormData(form));
    if (v.expiry && v.expiry < b.received) { notify('Expiry cannot be before the batch was received.'); return; }
    b.expiry = v.expiry || '';
    b.notes = v.notes || '';
    b.custom = readCustomFields(form, 'Batch', b.custom || {});
    b.status = v.status === 'blocked' ? 'blocked' : (b.remaining > 0.005 ? 'open' : 'depleted');
    auditStock('batch-update', b.id, `Status ${b.status}; expiry ${b.expiry || 'none'}`);
    notify('Batch updated.');
    navigate({module: 'inventory', tab: 'batches'});
  });
  document.querySelectorAll('[data-ops-form]').forEach((form) => form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!form.reportValidity()) return;
    const opsKind = form.dataset.opsForm;
    const opsPage = {ledger: 'movements', issue: 'delivery', receipt: 'receipts', transfer: 'transfers', count: 'counts', adjust: 'adjustments', reval: 'valuation', warehouse: 'warehouses'}[opsKind] || 'movements';
    const opsValue = Object.fromEntries(new FormData(form));
    if (!accessCan('inventory', opsPage, opsValue.editingCode ? 'edit' : 'create')) { notify('The current user is not permitted to perform this inventory action.'); return; }
    if (opsValue.warehouse && !resourceAllowed('warehouses', opsValue.warehouse)) { notify('That warehouse is outside the current user\'s resource scope.'); return; }
    if (opsValue.item && !resourceAllowed('items', opsValue.item)) { notify('That item is outside the current user\'s resource scope.'); return; }
    const kind = form.dataset.opsForm;
    const v = Object.fromEntries(new FormData(form));
    if (kind !== 'warehouse') {
      const lockProblem = postingProblem(v.date);
      if (lockProblem) { notify(lockProblem); return; }
    }
    if (kind === 'adjust') {
      if (!v.item || !ITEMS.some((i) => i.code === v.item)) { notify('Choose a tracked item.'); return; }
      const qty = Number(v.qty);
      if (!Number.isFinite(qty) || qty === 0) { notify('Enter a non-zero quantity change.'); return; }
      const ref = 'ADJ-' + (6000 + STOCK_MOVES.length);
      try {
        if (qty > 0) commandStockReceipt({date: v.date, item: v.item, warehouse: v.warehouse, qty, unitCost: averageCost(v.item, v.date), source: 'Adjustment', reference: ref, location: v.warehouse, reason: v.reason || 'Count difference'}, {type: 'ui', actor: currentUser().id});
        else commandStockIssue({date: v.date, item: v.item, warehouse: v.warehouse, qty: Math.abs(qty), source: 'Adjustment', reference: ref, location: v.warehouse, reason: v.reason || 'Count difference'}, {type: 'ui', actor: currentUser().id});
      } catch (error) { notify(error.message); return; }
      auditStock('adjustment', v.item, `Quantity ${qty}; ${v.reason || 'Count difference'}`);
      notify('Stock adjustment saved. Balances are updated from the movement line.');
      navigate({module: 'inventory', tab: 'adjustments'});
      return;
    }
    if (kind === 'reval') {
      const amount = Number(v.amount);
      if (!ITEMS.some((i) => i.code === v.item && i.tracked)) { notify('Choose a tracked item.'); return; }
      if (!Number.isFinite(amount) || amount === 0) { notify('Enter a non-zero value change.'); return; }
      if (!String(v.reason || '').trim()) { notify('Give the revaluation or NRV reason.'); return; }
      const ref = 'REV-' + (9000 + STOCK_MOVES.length);
      try { commandStockRevalue({date: v.date, item: v.item, warehouse: v.warehouse, amount, reason: v.reason, reference: ref}, {type: 'ui', actor: currentUser().id}); }
      catch (error) { notify(error.message); return; }
      auditStock('revaluation', ref, `${v.item}: value change ${round2(amount)}; ${v.reason}`);
      notify('Value adjustment recorded. Quantity is unchanged.');
      navigate({module: 'inventory', tab: 'valuation'}); return;
    }
    if (kind === 'warehouse') {
      const editing = v.editingCode || '';
      if (!editing && WAREHOUSES.some((w) => w.code === v.code)) { notify('That warehouse code already exists.'); return; }
      const rec = {code: v.code, name: v.name, location: v.location, address: v.address || '', custodian: v.custodian || '', bins: v.bins || '', active: v.active === 'yes', custom: readCustomFields(form, 'Warehouse', editing ? (WAREHOUSES.find((w) => w.code === editing)?.custom || {}) : {})};
      if (editing) { Object.assign(WAREHOUSES.find((w) => w.code === editing), rec); notify('Warehouse updated.'); }
      else { WAREHOUSES.push(rec); notify('Warehouse added for this session.'); }
      navigate({module: 'inventory', tab: 'warehouses'}); return;
    }
    const lines = [...(form.closest('section').querySelectorAll('[data-ops-line]') || [])].map((tr) => ({
      item: tr.querySelector('[data-ops-field="item"]').value,
      qty: tr.querySelector('[data-ops-field="qty"]')?.value,
      cost: tr.querySelector('[data-ops-field="cost"]')?.value,
      counted: tr.querySelector('[data-ops-field="counted"]')?.value,
      expiry: tr.querySelector('[data-ops-field="expiry"]')?.value || '',
    })).filter((l) => l.item && (l.counted !== undefined && l.counted !== '' || Number(l.qty) > 0));
    if (!lines.length) { notify('Add at least one line with a quantity.'); return; }
    const badItem = lines.find((l) => !ITEMS.some((i) => i.code === l.item));
    if (badItem) { notify(`Choose a valid item on every line; ${badItem.item} is not in the item master.`); return; }
    const date = v.date;
    if (kind === 'ledger') {
      const direction = v.direction;
      if (direction === 'issue') { const short = lines.find((l) => Number(l.qty) > availableAt(l.item, v.warehouse, date) + 0.005); if (stockIssueBlocked(short, short ? `Cannot issue ${short.qty} of ${short.item}: only ${availableAt(short.item, v.warehouse, date)} is on hand in ${v.warehouse} as at ${date}.` : '', notify)) return; }
      try {
        for (const l of lines) {
          const cost = Number(l.cost) || averageCost(l.item, date);
          if (direction === 'issue') commandStockIssue({date, item: l.item, warehouse: v.warehouse, qty: Number(l.qty), source: 'Delivery note', reference: v.reference || '—', location: v.warehouse}, {type: 'ui', actor: currentUser().id});
          else commandStockReceipt({date, item: l.item, warehouse: v.warehouse, qty: Number(l.qty), unitCost: cost, source: 'Goods receipt', reference: v.reference || '—', location: v.warehouse, expiry: l.expiry}, {type: 'ui', actor: currentUser().id});
        }
      } catch (error) { notify(error.message); return; }
      notify('Inventory ledger entry saved. Balances are updated from the movement lines.'); navigate({module: 'inventory', tab: 'movements'}); return;
    }
    if (kind === 'receipt') {
      try { lines.forEach((l) => commandStockReceipt({date, item: l.item, warehouse: v.warehouse, qty: Number(l.qty), unitCost: Number(l.cost) || averageCost(l.item, date), source: 'Manual receipt', reference: v.reference || '—', expiry: l.expiry}, {type: 'ui', actor: currentUser().id})); }
      catch (error) { notify(error.message); return; }
    }
    if (kind === 'issue') {
      const short = lines.find((l) => Number(l.qty) > availableAt(l.item, v.warehouse, date) + 0.005);
      if (stockIssueBlocked(short, short ? `Cannot issue ${short.qty} of ${short.item}: only ${availableAt(short.item, v.warehouse, date)} is on hand in ${v.warehouse} as at ${date}.` : '', notify)) return;
      try { lines.forEach((l) => commandStockIssue({date, item: l.item, warehouse: v.warehouse, qty: Number(l.qty), source: 'Delivery note', reference: v.reference || '—'}, {type: 'ui', actor: currentUser().id})); }
      catch (error) { notify(error.message); return; }
    }
    if (kind === 'transfer') {
      if (v.from === v.to) { notify('Choose two different warehouses.'); return; }
      const short = lines.find((l) => Number(l.qty) > availableAt(l.item, v.from, date) + 0.005);
      if (stockIssueBlocked(short, short ? `Cannot transfer ${short.qty} of ${short.item}: only ${availableAt(short.item, v.from, date)} is in ${v.from} as at ${date}.` : '', notify)) return;
      try { lines.forEach((l, i) => commandStockTransfer({date, item: l.item, fromWarehouse: v.from, toWarehouse: v.to, qty: Number(l.qty), reference: 'TR-' + (5000 + i)}, {type: 'ui', actor: currentUser().id})); }
      catch (error) { notify(error.message); return; }
    }
    if (kind === 'count') {
      try {
        lines.forEach((l, i) => {
          const system = stockQuantityAt(l.item, v.warehouse, date);
          const diff = round2(Number(l.counted) - system);
          if (diff > 0) commandStockReceipt({date, item: l.item, warehouse: v.warehouse, qty: diff, unitCost: averageCost(l.item, date), source: 'Stock count', reference: 'CNT-' + (7000 + i), reason: 'Count difference'}, {type: 'ui', actor: currentUser().id});
          else if (diff < 0) commandStockIssue({date, item: l.item, warehouse: v.warehouse, qty: Math.abs(diff), source: 'Stock count', reference: 'CNT-' + (7000 + i), reason: 'Count difference'}, {type: 'ui', actor: currentUser().id});
        });
      } catch (error) { notify(error.message); return; }
    }
    auditStock(kind, v.reference || '—', `${lines.length} item line${lines.length > 1 ? 's' : ''}`);
    notify('Stock document saved for this session. Balances are updated from the movement lines.');
    navigate({module: 'inventory', tab: routeTab(kind)});
  }));
}

function routeTab(form) { return {receipt: 'receipts', issue: 'delivery', transfer: 'transfers', adjust: 'adjustments', count: 'counts', warehouse: 'warehouses', batch: 'batches', 'inventory-entry': 'movements', ledger: 'movements'}[form] || 'movements'; }
function round2(n) { return Math.round(n * 100) / 100; }

/* Canonical command adapters. These are the same stock helpers used by the
   Inventory workspace; a command never writes a second stock or ledger path. */
export function commandStockRevalue(payload, source = {}) {
  const item = ITEMS.find((x) => x.code === payload.item);
  if (!item) throw new Error(`Unknown item ${payload.item}.`);
  const warehouse = WAREHOUSES.find((w) => w.code === payload.warehouse);
  if (!warehouse) throw new Error(`Unknown warehouse ${payload.warehouse}.`);
  const lock = postingProblem(payload.date); if (lock) throw new Error(lock);
  if (!resourceAllowed('items', item.code)) throw new Error('The item is outside the current resource scope.');
  if (!resourceAllowed('warehouses', warehouse.code)) throw new Error('The warehouse is outside the current resource scope.');
  const amount = round2(payload.amount);
  if (!amount) throw new Error('A revaluation needs a non-zero value change.');
  if (!String(payload.reason || '').trim()) throw new Error('Give the revaluation or net-realizable-value reason.');
  const currentRows = stockBalances(payload.date).filter((row) => row.item === item.code && row.warehouse === warehouse.code);
  const currentQty = roundQty(currentRows.reduce((sum, row) => sum + Number(row.qty || 0), 0), item.code);
  const currentValue = round2(currentRows.reduce((sum, row) => sum + Number(row.value || 0), 0));
  if (currentQty <= (0.5 / (10 ** quantityPrecision(item.code)))) throw new Error('A value revaluation needs positive stock on hand. Use a separate governed non-inventory adjustment for an empty stream.');
  if (currentValue + amount < -0.005) throw new Error(`The write-down would make ${item.code} inventory value ${round2(currentValue + amount)} negative. Refuse impossible values; use a governed non-inventory adjustment instead.`);
  const reference = payload.reference || 'REV-' + (9000 + STOCK_MOVES.length);
  let movement = null;
  runTransaction(() => {
    const value = Math.abs(amount);
    movement = registerStockMovement({id: 'MV-' + String(9001 + STOCK_MOVES.length), date: payload.date, type: 'revaluation', item: item.code, warehouse: warehouse.code, qty: 0, unitCost: averageCost(item.code, payload.date), value: amount, source: 'Revaluation', sourceType: 'stock-revaluation', sourceDocument: reference, reference, project: payload.project || '', location: warehouse.code, reason: payload.reason, batch: '', inventoryAccount: itemAccountFor('inventory', item)});
    postJournal({id: 'GL-' + movement.id, date: payload.date, docType: 'inventory-revaluation', subtype: 'Revaluation', narrative: `Inventory value adjustment · ${itemName(item.code)}`, source: 'Revaluation', reference, links: {stockMove: movement.id}, lines: amount < 0 ? [{account: '503002', debit: value, credit: 0}, {account: movement.inventoryAccount || '103001', debit: 0, credit: value}] : [{account: movement.inventoryAccount || '103001', debit: value, credit: 0}, {account: '503002', debit: 0, credit: value}]});
    const propagation = propagateDatedValuationCorrections({item: item.code, warehouse: warehouse.code, sourceDate: payload.date, sourceSequence: movement.sequence ?? null, sourceMovementId: movement.id, sourceId: 'REV-' + movement.id, reason: 'Backdated inventory revaluation'});
    if (!propagation.ok) throw new Error(propagation.reason);
  }, 'command-stock-revalue');
  if (movement) movement.sourceAttribution = {...source, command: 'inventory.revalue'};
  return {ok: true, status: 'posted', documents: [{type: 'stock-revaluation', id: movement?.id || '', reference}], totals: {amount}};
}

export function commandStockReceipt(payload, source = {}) {
  const item = ITEMS.find((x) => x.code === payload.item);
  if (!item) throw new Error(`Unknown item ${payload.item}.`);
  const warehouse = WAREHOUSES.find((w) => w.code === payload.warehouse);
  if (!warehouse) throw new Error(`Unknown warehouse ${payload.warehouse}.`);
  const qty = roundQty(payload.qty, item.code);
  if (!(qty > 0)) throw new Error('Receipt quantity must be greater than zero.');
  const credit = payload.openingEquity ? '301001' : (payload.creditAccount || '');
  if (credit && !chart.some((account) => account.code === credit && account.active !== false)) throw new Error(`Credit account ${credit} is not active.`);
  const cost = round2(payload.unitCost);
  if (!(cost >= 0)) throw new Error('Unit cost must not be negative.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(payload.date || ''))) throw new Error('Receipt date must be an ISO date.');
  const lock = payload.openingEquity
    ? (String(payload.date) > BUSINESS_TODAY ? 'Do not post a future-dated opening balance.' : '')
    : postingProblem(payload.date);
  if (lock) throw new Error(lock);
  if (!resourceAllowed('items', item.code)) throw new Error('The item is outside the current resource scope.');
  if (!resourceAllowed('warehouses', warehouse.code)) throw new Error('The warehouse is outside the current resource scope.');
  let batch = '';
  let movement = null;
  runTransaction(() => {
    batch = pushReceipt({date: payload.date, item: item.code, warehouse: warehouse.code, qty, cost, source: payload.source || 'Studio receipt', reference: payload.reference || '', project: payload.project || '', location: payload.location || '', reason: payload.reason || '', expiry: payload.expiry || '', creditAccount: credit, batchId: payload.batchId || '', openingEquity: Boolean(payload.openingEquity)});
    movement = STOCK_MOVES.at(-1);
    const revaluation = propagateDatedValuationCorrections({item: item.code, warehouse: warehouse.code, sourceDate: payload.date, sourceSequence: movement?.sequence ?? null, sourceMovementId: movement?.id || '', sourceId: 'RCV-' + (movement?.id || payload.reference || 'UNKNOWN'), reason: 'Backdated inventory receipt revaluation'});
    if (!revaluation.ok) throw new Error(revaluation.reason);
  }, 'command-stock-receipt');
  if (movement) movement.sourceAttribution = {...source, command: 'inventory.receipt'};
  return {ok: true, status: 'posted', documents: [{type: 'stock-receipt', id: movement?.id || '', batch, item: item.code, warehouse: warehouse.code, qty}], totals: {value: round2(qty * cost)}};
}

export function commandStockIssue(payload, source = {}) {
  const item = ITEMS.find((x) => x.code === payload.item);
  if (!item) throw new Error(`Unknown item ${payload.item}.`);
  const warehouse = WAREHOUSES.find((w) => w.code === payload.warehouse);
  if (!warehouse) throw new Error(`Unknown warehouse ${payload.warehouse}.`);
  const qty = roundQty(payload.qty, item.code);
  if (!(qty > 0)) throw new Error('Issue quantity must be greater than zero.');
  if (payload.destinationAccount && !chart.some((account) => account.code === payload.destinationAccount && account.active !== false)) throw new Error(`Destination account ${payload.destinationAccount} is not active.`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(payload.date || ''))) throw new Error('Issue date must be an ISO date.');
  const lock = postingProblem(payload.date); if (lock) throw new Error(lock);
  if (!resourceAllowed('items', item.code)) throw new Error('The item is outside the current resource scope.');
  if (!resourceAllowed('warehouses', warehouse.code)) throw new Error('The warehouse is outside the current resource scope.');
  const available = availableAt(item.code, warehouse.code, payload.date);
  const negativePolicy = setting('inventory', 'negative', 'Not allowed');
  if (qty > available + (0.5 / (10 ** quantityPrecision(item.code))) && negativePolicy === 'Not allowed') throw new Error(`Only ${available} is available in ${warehouse.code} as at ${payload.date}.`);
  const timeline = chronologyProblem(item.code, warehouse.code, {id: 'MV-PROPOSED-' + Date.now(), date: payload.date, type: 'issue', item: item.code, warehouse: warehouse.code, qty: -qty, value: 0, source: 'Proposed issue', sourceType: 'delivery-note'});
  if (timeline && negativePolicy === 'Not allowed') throw new Error(timeline);
  const before = STOCK_MOVES.length;
  let movements = [];
  runTransaction(() => {
    pushIssue({date: payload.date, item: item.code, warehouse: warehouse.code, qty, cost: averageCost(item.code), source: payload.source || 'Studio issue', reference: payload.reference || '', project: payload.project || '', location: payload.location || '', reason: payload.reason || '', destinationAccount: payload.destinationAccount || ''});
    movements = STOCK_MOVES.slice(before);
    const last = movements.at(-1);
    const propagation = propagateDatedValuationCorrections({item: item.code, warehouse: warehouse.code, sourceDate: payload.date, sourceSequence: last?.sequence ?? null, sourceMovementId: last?.id || '', sourceId: 'ISS-' + (last?.id || 'UNKNOWN'), reason: 'Backdated inventory issue valuation'});
    if (!propagation.ok) throw new Error(propagation.reason);
  }, 'command-stock-issue');
  movements.forEach((movement) => { movement.sourceAttribution = {...source, command: 'inventory.issue'}; });
  return {ok: true, status: 'posted', documents: movements.map((m) => ({type: 'stock-issue', id: m.id, item: m.item, warehouse: m.warehouse, qty: Math.abs(m.qty), value: Math.abs(m.value), batch: m.batch || ''})), totals: {value: round2(movements.reduce((n, m) => n + Math.abs(Number(m.value) || 0), 0))}};
}

export function commandStockTransfer(payload, source = {}) {
  const item = ITEMS.find((x) => x.code === payload.item);
  if (!item) throw new Error(`Unknown item ${payload.item}.`);
  const from = WAREHOUSES.find((w) => w.code === payload.fromWarehouse);
  const to = WAREHOUSES.find((w) => w.code === payload.toWarehouse);
  if (!from || !to) throw new Error('Choose valid source and destination warehouses.');
  if (from.code === to.code) throw new Error('Source and destination warehouses must differ.');
  const qty = roundQty(payload.qty, item.code);
  if (!(qty > 0)) throw new Error('Transfer quantity must be greater than zero.');
  const transferDate = payload.date || BUSINESS_TODAY;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(transferDate))) throw new Error('Transfer date must be an ISO date.');
  const lock = postingProblem(transferDate); if (lock) throw new Error(lock);
  const available = availableAt(item.code, from.code, transferDate);
  const negativePolicy = setting('inventory', 'negative', 'Not allowed');
  if (qty > available + (0.5 / (10 ** quantityPrecision(item.code))) && negativePolicy === 'Not allowed') throw new Error(`Only ${available} is available in ${from.code} as at ${transferDate}.`);
  const sourceTimeline = chronologyProblem(item.code, from.code, {id: 'MV-PROPOSED-TRANSFER', date: transferDate, type: 'transfer', item: item.code, warehouse: from.code, qty: -qty, value: 0, source: 'Proposed transfer', sourceType: 'transfer-out'});
  if (sourceTimeline && negativePolicy === 'Not allowed') throw new Error(sourceTimeline);
  const destinationTimeline = chronologyProblem(item.code, to.code, {id: 'MV-PROPOSED-TRANSFER-IN', date: transferDate, type: 'transfer', item: item.code, warehouse: to.code, qty, value: 0, source: 'Proposed transfer', sourceType: 'transfer-in'});
  if (destinationTimeline) throw new Error(destinationTimeline);
  const before = STOCK_MOVES.length;
  let moves = [];
  runTransaction(() => {
    pushTransfer({date: transferDate, item: item.code, from: from.code, to: to.code, qty, cost: averageCost(item.code, transferDate), reference: payload.reference || '', project: payload.project || ''});
    moves = STOCK_MOVES.slice(before);
    const outbound = moves.find((movement) => movement.warehouse === from.code && Number(movement.qty) < 0);
    const inbound = moves.find((movement) => movement.warehouse === to.code && Number(movement.qty) > 0);
    for (const [movement, warehouse] of [[outbound, from.code], [inbound, to.code]]) {
      if (!movement) continue;
      const propagation = propagateDatedValuationCorrections({item: item.code, warehouse, sourceDate: transferDate, sourceSequence: movement.sequence ?? null, sourceMovementId: movement.id, sourceId: 'TRF-' + movement.id, reason: 'Backdated inventory transfer valuation'});
      if (!propagation.ok) throw new Error(propagation.reason);
    }
  }, 'command-stock-transfer');
  moves.forEach((movement) => { movement.sourceAttribution = {...source, command: 'inventory.transfer'}; });
  return {ok: true, status: 'posted', documents: moves.map((m) => ({type: 'stock-transfer', id: m.id, item: m.item, warehouse: m.warehouse, qty: m.qty, value: m.value})), totals: {qty, value: round2(moves.reduce((n, m) => n + Math.abs(Number(m.value) || 0), 0) / 2)}};
}
