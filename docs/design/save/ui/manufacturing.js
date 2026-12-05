// Manufacturing: BOMs, routings, work centres, planning, work orders, scrap,
// subcontracting, costing and reports. Session documents on stock movements.
import {ITEMS, chart} from './accounting-model.js';
import {itemAccountFor, inventoryAccountFor} from './item-accounts.js';
import {issueValuation, costingPolicy, batchIssueCost} from './costing.js';
import {WAREHOUSES, WORK_CENTRES, BOMS, WORK_ORDERS, STOCK_MOVES, BATCHES, stockOf, stockQuantityAt, stockTimelineProblem, averageCost, addBatch, allocateBatches, roundQuantity, batchPolicyOf, ensureOpeningBatches, forceBatchTracking, registerStockMovement} from './ops-model.js';
import {postJournal} from './ledger-store.js';
import {setting, accountSetting} from './settings-store.js';
import {registerArray, runTransaction} from './transaction.js';
import {openPrintDialog, buildSimpleSnapshot} from './print-engine.js';
import {postingProblem, BUSINESS_TODAY} from './periods.js';
import {can as accessCan, currentUser} from './access-store.js';
import {customFieldInputs, readCustomFields, customFieldColumns, customFieldCell} from './custom-fields.js';

const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const badge = (t, k = '') => `<span class="badge ${k}">${esc(t)}</span>`;
const itemName = (c) => (ITEMS.find((i) => i.code === c) || {}).name || c;
const centreName = (c) => (WORK_CENTRES.find((w) => w.code === c) || {}).name || c;
const F = {q: '', status: ''};
export const PRODUCTIONS = [];
registerArray(PRODUCTIONS, 'productions');
const SUBCONTRACTS = [{id: 'SC-2026-001', date: '2026-11-18', subcontractor: 'Pak Print House', component: 'ITM-INK', item: 'ITM-PACK', sent: 2, received: 0, sentCost: 952.52, cost: 1500, status: 'sent', warehouse: 'WH-KHI'}];
registerArray(SUBCONTRACTS, 'subcontracts');
export function productionPostingLines({outputAccount, materialAccount, total, material, materials = [], costs = []}) {
  const lines = [{account: outputAccount, party: '', debit: round2(total), credit: 0}];
  const sources = materials.length ? materials : [{account: materialAccount, amount: material}];
  for (const source of sources) if (round2(source.amount) > 0) lines.push({account: source.account, party: '', debit: 0, credit: round2(source.amount)});
  for (const cost of costs) if (round2(cost.amount) > 0) lines.push({account: cost.account || '502001', party: '', debit: 0, credit: round2(cost.amount)});
  const debit = round2(lines.reduce((n, line) => n + Number(line.debit || 0), 0));
  const credit = round2(lines.reduce((n, line) => n + Number(line.credit || 0), 0));
  if (Math.abs(debit - credit) > 0.005) throw new Error(`Production posting does not balance: debit ${debit}, credit ${credit}. Check input valuation and additional costs.`);
  return lines;
}
const kpi = (l, v, b) => `<section class="stat"><span class="stat-label">${esc(l)}</span><strong class="value numeric">${v}</strong><small>${esc(b)}</small></section>`;
const hit = (...p) => !F.q || p.join(' ').toLowerCase().includes(F.q.toLowerCase());
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
function issueComponent({date, item, warehouse, qty, cost, reference, reason = '', sourceType = 'work-order-issue', sourceDocument = '', collect = null}) {
  forceBatchTracking(item);
  const itemRecord = ITEMS.find((i) => i.code === item);
  qty = roundQuantity(Number(qty) || 0, item);
  if (!(qty > 0)) throw new Error('Issue quantity must be greater than zero.');
  if (costingPolicy(item).includes('specific') || costingPolicy(item).includes('identification')) throw new Error(`Specific identification for ${item} requires an explicit production cost layer.`);
  const timeline = stockTimelineProblem({item, warehouse, proposed: {id: 'MV-WO-PROPOSED', date, type: 'issue', item, warehouse, qty: -Number(qty), value: 0, source: sourceType, sourceType}});
  if (timeline) throw new Error(timeline);
  if (batchPolicyOf(item) !== 'none') {
    const picks = allocateBatches(item, warehouse, qty, '', date);
    const costs = batchIssueCost({item, warehouse, qty, date, picks});
    costs.forEach((pick) => {
      const movement = registerStockMovement({id: 'MV-WO-' + STOCK_MOVES.length, date, type: 'issue', item, warehouse, qty: -pick.qty, unitCost: pick.unitCost, value: round2(-pick.value), costingPolicy: costingPolicy(item), source: sourceType === 'simple-production-input' ? 'Simple production input' : 'Work order issue', sourceType, sourceDocument: sourceDocument || reference, reference, project: '', location: warehouse, reason, batch: pick.batch, inventoryAccount: inventoryAccountFor({}, itemRecord)});
      if (collect) collect.push(movement);
    });
    return round2(costs.reduce((n, p2) => n + p2.value, 0));
  }
  const valuation = issueValuation({item, warehouse, qty, date});
  const unit = valuation.unitCost;
  const movement = registerStockMovement({id: 'MV-WO-' + STOCK_MOVES.length, date, type: 'issue', item, warehouse, qty: -qty, unitCost: unit, value: round2(-valuation.value), costingPolicy: valuation.method, source: sourceType === 'simple-production-input' ? 'Simple production input' : 'Work order issue', sourceType, sourceDocument: sourceDocument || reference, reference, project: '', location: warehouse, reason, batch: '', inventoryAccount: inventoryAccountFor({}, itemRecord)});
  if (collect) collect.push(movement);
  return round2(unit * qty);
}
function receiveOutput({date, item, warehouse, qty, unitCost, value, reference, source = 'Production receipt', sourceType = 'production-receipt', costLinks = []}) {
  forceBatchTracking(item);
  ensureOpeningBatches(item);
  qty = roundQuantity(Number(qty) || 0, item);
  if (!(qty > 0)) throw new Error('Output quantity must be greater than zero.');
  const exactUnit = value !== undefined && qty ? Number(value) / Number(qty) : Number(unitCost);
  const exactValue = value !== undefined ? round2(value) : round2(exactUnit * qty);
  const batch = addBatch({item, warehouse, qty, unitCost: exactUnit, source, reference, received: date}).id;
  const movement = registerStockMovement({
    id: 'MV-WO-' + STOCK_MOVES.length, date, type: 'receipt', item, warehouse, qty,
    unitCost: exactUnit, value: exactValue, source, sourceType, sourceDocument: reference, reference,
    project: '', location: warehouse, reason: '', batch,
    inventoryAccount: inventoryAccountFor({}, ITEMS.find((i) => i.code === item)),
    costLinks: costLinks.map((link) => ({movementId: link.movementId, factor: Number(link.factor) || 0, baseValue: Number(link.baseValue) || 0})),
    costBasis: costLinks.length ? {baseValue: exactValue, links: costLinks.map((link) => ({movementId: link.movementId, baseValue: Number(link.baseValue) || 0, factor: Number(link.factor) || 0}))} : undefined,
  });
  return {batch, movement};
}
function absorbingCost(o) { return round2((o.absorbedCosts || []).reduce((n, x) => n + (Number(x.amount) || 0), 0)); }
function stockBalancesAt(item, warehouse, asOf = '') { return stockQuantityAt(item, warehouse, asOf); }

const filterBar = (ph, extra = '') => `<form class="filterbar" data-mf-filter><label>Search<input type="search" name="q" value="${esc(F.q)}" placeholder="${esc(ph)}"></label>${extra}<button class="button" type="button" data-mf-reset>Reset</button></form>`;
const exportBtn = '<button class="button" data-export-table>Export CSV</button>';

function orderCost(o) {
  const bom = BOMS.find((b) => b.code === o.bom) || {operations: []};
  const material = o.materialCost !== undefined ? Number(o.materialCost) : (o.issued || 0) * averageCost(o.item);
  const outputBasis = o.qty;
  const labour = bom.operations.reduce((n, op) => n + ((WORK_CENTRES.find((w) => w.code === op.centre) || {}).rate || 0) * (op.minutes || 0) / 60 * (outputBasis / Math.max(bom.outputQty, 1)), 0);
  const absorbed = absorbingCost(o);
  return {material: Math.round(material * 100) / 100, labour: Math.round(labour * 100) / 100, absorbed, total: Math.round((material + labour + absorbed) * 100) / 100};
}

function productionDetail(id) {
  const p = PRODUCTIONS.find((x) => x.id === id);
  if (!p) return `<section class="panel"><div class="panel-body"><p>Production record not found.</p><div class="related"><button class="button" data-module="manufacturing" data-tab="production">Back to production</button></div></div></section>`;
  return `<section class="panel"><div class="panel-head"><h2>${esc(p.id)} · ${esc(itemName(p.item))}</h2><div class="related">${badge(p.status, 'good')}<button type="button" class="button" data-module="manufacturing" data-tab="production">Back to production</button></div></div><div class="panel-body"><div class="record-summary"><div><small>Date</small>${esc(p.date)}</div><div><small>Output quantity</small>${p.qty}</div><div><small>Warehouse</small>${esc(p.warehouse)}</div><div><small>Batch</small>${esc(p.batch || '—')}</div><div><small>Material</small>${money(p.material)}</div><div><small>Additional costs</small>${money(p.costTotal ?? 0)}</div><div><small>Total cost</small>${money(p.totalCost ?? (p.material + (p.costTotal || 0)))}</div><div><small>Unit cost</small>${money(p.unitCost)}</div></div><p class="form-note">${esc(p.description || '')}</p></div>
  <div class="panel-body"><div class="section-title">Input consumption</div><div class="table-scroll"><table><thead><tr><th>Item</th><th class="numeric">Quantity</th><th>Source</th></tr></thead><tbody>${(p.inputs || []).map((i) => `<tr><td class="mono">${esc(i.item)}</td><td class="numeric">${i.qty}</td><td>Stock issue · ${esc(p.id)}</td></tr>`).join('') || '<tr><td colspan="3">No inputs.</td></tr>'}</tbody></table></div></div>
  <div class="panel-body"><div class="section-title">Additional cost allocations</div><div class="table-scroll"><table><thead><tr><th>Account</th><th>Classification</th><th>Source</th><th class="numeric">Amount</th></tr></thead><tbody>${(p.costs || []).map((c) => `<tr><td class="mono">${esc(c.account)}</td><td>${esc(c.treatment)}</td><td>${esc(c.source || '—')}</td><td class="numeric">${money(c.amount)}</td></tr>`).join('') || '<tr><td colspan="4">No additional costs.</td></tr>'}</tbody></table></div></div>
  <div class="panel-body"><div class="section-title">Accounting and corrections</div><p class="form-note">Posted journal <span class="mono">GL-${esc(p.id)}</span>. Each material account and each additional cost source is credited separately; output is debited at exact total value. Corrections must be linked reversals or adjusting production entries; this record is not silently rewritten.</p><div class="related"><button class="button" data-module="accounting" data-tab="journals">Open journal register</button><button class="button" data-module="wip" data-tab="register">Review WIP</button></div></div></section>`;
}
function productionPage() {
  return `<section class="panel"><div class="panel-head"><h2>Simple production</h2><div class="related"><span class="badge">${PRODUCTIONS.length} transactions</span>${exportBtn}<button class="button" data-mf-new="production">New production</button></div></div><div class="table-scroll"><table><thead><tr><th>Production</th><th>Date</th><th>Output</th><th class="numeric">Qty</th><th class="numeric">Material</th><th class="numeric">Costs</th><th class="numeric">Unit cost</th><th>Status</th></tr></thead><tbody>${PRODUCTIONS.map((p) => `<tr class="row-link" data-mf-production="${esc(p.id)}"><td class="mono">${esc(p.id)}</td><td>${esc(p.date)}</td><td>${esc(itemName(p.item))}</td><td class="numeric">${p.qty}</td><td class="numeric">${money(p.material)}</td><td class="numeric">${money(p.costTotal ?? 0)}</td><td class="numeric">${money(p.unitCost)}</td><td>${badge(p.status, 'good')}</td></tr>`).join('') || '<tr><td colspan="8">No simple production transactions. Use New production to consume inputs and create a finished batch without a BOM.</td></tr>'}</tbody></table></div><div class="table-footer">Simple production is independent of BOM work orders. Inputs leave stock, declared costs are absorbed, and output enters a new batch at the accumulated unit cost.</div></section>`;
}

function dashboard() {
  const open = WORK_ORDERS.filter((o) => o.status !== 'closed');
  const output = WORK_ORDERS.reduce((n, o) => n + (o.produced || 0), 0);
  const scrap = WORK_ORDERS.reduce((n, o) => n + (o.scrap || 0), 0);
  const shortages = BOMS.flatMap((b) => b.components.filter((c) => stockOf(c.item) < c.qty).map((c) => ({bom: b.code, item: c.item, need: c.qty, have: stockOf(c.item)})));
  return `<div class="stats">
      ${kpi('Open work orders', String(open.length), 'Planned, released or in progress')}
      ${kpi('Produced', String(output), 'Units received')}
      ${kpi('Scrap', String(scrap), 'Units lost')}
      ${kpi('Material shortages', String(shortages.length), 'Component below requirement')}
    </div>
    <section class="panel"><div class="panel-head"><h2>Work orders</h2><button class="text-button" data-module="manufacturing" data-tab="orders">Open register ↗</button></div>
      <div class="table-scroll" data-hscroll><table><thead><tr><th>Order</th><th>Item</th><th class="numeric">Qty</th><th class="numeric">Produced</th><th>Due</th><th>Status</th><th class="numeric">Cost</th></tr></thead><tbody>${WORK_ORDERS.slice(0, 6).map((o) => { const c = orderCost(o); return `<tr class="row-link" data-mf-open-order="${esc(o.id)}"><td class="mono">${esc(o.id)}</td><td>${esc(itemName(o.item))}</td><td class="numeric">${o.qty}</td><td class="numeric">${o.produced}</td><td>${o.due}</td><td>${badge(o.status, o.status === 'closed' ? 'good' : o.status === 'planned' ? '' : 'plum')}</td><td class="numeric">${money(c.total)}</td></tr>`; }).join('')}</tbody></table></div></section>
    <section class="panel"><div class="panel-head"><h2>Shortages</h2><span class="badge warn">${shortages.length}</span></div><div class="panel-body">${shortages.map((s) => `<div class="quiet-row"><div><strong>${esc(itemName(s.item))}</strong><small>${esc(s.bom)} needs ${s.need} · ${s.have} on hand</small></div></div>`).join('') || '<p class="form-note">No component shortage for the active BOMs.</p>'}</div></section>`;
}
function bomsPage() {
  const rows = BOMS.filter((b) => hit(b.code, itemName(b.item), b.version));
  return filterBar('BOM, item') + `<section class="panel"><div class="panel-head"><h2>Bills of material</h2><div class="related"><span class="badge">${rows.length} BOMs</span>${exportBtn}<button class="button" data-mf-new="bom">New BOM</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Code</th><th>Finished item</th><th class="numeric">Version</th><th class="numeric">Output qty</th><th>Components</th><th>Operations</th><th>State</th><th></th></tr></thead>
    <tbody>${rows.map((b) => `<tr class="row-link" data-mf-edit="bom:${esc(b.code)}"><td class="mono">${esc(b.code)}</td><td>${esc(itemName(b.item))}</td><td class="numeric">${b.version}</td><td class="numeric">${b.outputQty}</td><td>${b.components.map((c) => `${esc(itemName(c.item))} × ${c.qty}`).join(', ')}</td><td>${b.operations.map((o) => `${esc(centreName(o.centre))} ${o.minutes}m`).join(', ')}</td><td>${badge(b.active ? 'Active' : 'Draft', b.active ? 'good' : 'warn')}</td><td class="row-go">›</td></tr>`).join('')}</tbody></table></div>
    <div class="table-footer">A BOM is a versioned recipe: what goes in, how long each operation takes, and what comes out.</div></section>`;
}
function routingsPage() {
  const rows = BOMS.flatMap((b) => b.operations.map((o, i) => ({bom: b.code, item: b.item, step: i + 1, centre: o.centre, minutes: o.minutes})));
  return `<section class="panel"><div class="panel-head"><h2>Routings</h2><span class="badge">${rows.length} operations</span>${exportBtn}</div><div class="table-scroll" data-hscroll><table><thead><tr><th>BOM</th><th>Item</th><th class="numeric">Step</th><th>Work centre</th><th class="numeric">Minutes</th><th class="numeric">Rate</th></tr></thead><tbody>${rows.map((r) => `<tr class="row-link" data-mf-open-bom="${esc(r.bom)}"><td class="mono">${esc(r.bom)}</td><td>${esc(itemName(r.item))}</td><td class="numeric">${r.step}</td><td>${esc(centreName(r.centre))}</td><td class="numeric">${r.minutes}</td><td class="numeric">${money((WORK_CENTRES.find((w) => w.code === r.centre) || {}).rate || 0)}</td></tr>`).join('')}</tbody></table></div><div class="table-footer">Routings come from the operations on each BOM. Editing a BOM edits its routing.</div></section>`;
}
function centresPage() {
  const rows = WORK_CENTRES.filter((c) => hit(c.code, c.name));
  return filterBar('Code, work centre') + `<section class="panel"><div class="panel-head"><h2>Work centres</h2><div class="related"><span class="badge">${rows.length} centres</span>${exportBtn}<button class="button" data-mf-new="centre">New work centre</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Code</th><th>Work centre</th><th class="numeric">Rate / hour</th><th class="numeric">Capacity / month</th><th>Calendar</th><th></th></tr></thead><tbody>${rows.map((c) => `<tr class="row-link" data-mf-edit="centre:${esc(c.code)}"><td class="mono">${esc(c.code)}</td><td>${esc(c.name)}</td><td class="numeric">${money(c.rate)}</td><td class="numeric">${c.capacity}</td><td>${esc(c.calendar)}</td><td class="row-go">›</td></tr>`).join('')}</tbody></table></div></section>`;
}
function planningPage() {
  const rows = BOMS.filter((b) => b.active).map((b) => {
    const stock = stockOf(b.item);
    const need = Math.max(0, 500 - stock);
    const componentShort = b.components.some((c) => stockOf(c.item) < c.qty * (need / Math.max(b.outputQty, 1)));
    return {bom: b.code, item: b.item, stock, need, componentShort, runs: Math.ceil(need / Math.max(b.outputQty, 1))};
  });
  return `<section class="panel"><div class="panel-head"><h2>Planning</h2><span class="badge">Suggestions</span>${exportBtn}</div><div class="table-scroll" data-hscroll><table><thead><tr><th>Item</th><th class="numeric">On hand</th><th class="numeric">Suggested qty</th><th class="numeric">Runs</th><th>Components</th><th>BOM</th></tr></thead><tbody>${rows.map((r) => `<tr class="row-link" data-mf-open-bom="${esc(r.bom)}"><td>${esc(itemName(r.item))}</td><td class="numeric">${r.stock}</td><td class="numeric">${r.need}</td><td class="numeric">${r.runs}</td><td>${r.componentShort ? badge('Short', 'warn') : badge('Ready', 'good')}</td><td class="mono">${esc(r.bom)}</td></tr>`).join('')}</tbody></table></div><div class="table-footer">Suggested quantity brings the item to 500 units; the next step is a work order. Nothing is created automatically.</div></section>`;
}
function ordersPage() {
  const rows = WORK_ORDERS.filter((o) => hit(o.id, itemName(o.item), o.status) && (!F.status || o.status === F.status));
  return filterBar('Order, item, status', `<label>Status<select name="status"><option value="">All states</option>${['planned', 'released', 'in progress', 'closed'].map((s) => `<option value="${s}" ${F.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>`) +
    `<section class="panel"><div class="panel-head"><h2>Work orders</h2><div class="related"><span class="badge">${rows.length} orders</span>${exportBtn}<button class="button" data-mf-new="order">New work order</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Order</th><th>Item</th><th class="numeric">Qty</th><th class="numeric">Issued</th><th class="numeric">Produced</th><th class="numeric">Scrap</th><th>Due</th><th>Status</th><th>Actions</th></tr></thead>
    <tbody>${rows.map((o) => `<tr class="row-link" data-mf-open-order="${esc(o.id)}"><td class="mono">${esc(o.id)}</td><td>${esc(itemName(o.item))}</td><td class="numeric">${o.qty}</td><td class="numeric">${o.issued}</td><td class="numeric">${o.produced}</td><td class="numeric">${o.scrap}</td><td>${o.due}</td><td>${badge(o.status, o.status === 'closed' ? 'good' : o.status === 'planned' ? '' : 'plum')}</td><td><div class="related"><button class="text-button" data-mf-action="release:${esc(o.id)}">Release</button><button class="text-button" data-mf-action="issue:${esc(o.id)}">Issue</button><button class="text-button" data-mf-action="produce:${esc(o.id)}">Produce</button><button class="text-button" data-mf-action="close:${esc(o.id)}">Close</button></div></td></tr>`).join('')}</tbody></table></div>
    <div class="table-footer">Release locks the plan; Issue consumes components; Produce receives output; Close ends the order. Each action writes stock movements.</div></section>`;
}
function scrapPage() {
  const rows = WORK_ORDERS.filter((o) => (o.scrap || 0) > 0 || o.status !== 'closed');
  return `<section class="panel"><div class="panel-head"><h2>Scrap &amp; rework</h2><div class="related"><span class="badge">${rows.length} orders</span>${exportBtn}<button class="button" data-mf-new="scrap">Record scrap</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Order</th><th>Item</th><th class="numeric">Scrap</th><th class="numeric">Produced</th><th>Yield</th></tr></thead><tbody>${rows.map((o) => `<tr class="row-link" data-mf-open-order="${esc(o.id)}"><td class="mono">${esc(o.id)}</td><td>${esc(itemName(o.item))}</td><td class="numeric">${o.scrap || 0}</td><td class="numeric">${o.produced}</td><td>${o.produced + (o.scrap || 0) ? Math.round((o.produced / (o.produced + (o.scrap || 0))) * 100) + '%' : '—'}</td></tr>`).join('')}</tbody></table></div><div class="table-footer">Scrap is recorded against the order and reduces yield; its cost stays with the order.</div></section>`;
}
function subcontractPage() {
  const rows = SUBCONTRACTS.filter((d) => hit(d.id, d.item, d.subcontractor, d.status));
  return filterBar('Document, item, subcontractor') + `<section class="panel"><div class="panel-head"><h2>Subcontracting</h2><div class="related"><span class="badge">${rows.length} documents</span>${exportBtn}<button class="button" data-mf-new="subcontract">New subcontract</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Document</th><th>Date</th><th>Subcontractor</th><th>Component</th><th>Finished item</th><th class="numeric">Sent</th><th class="numeric">Received</th><th class="numeric">Cost</th><th>Status</th></tr></thead>
    <tbody>${rows.map((d) => `<tr class="row-link" data-mf-open-sub="${esc(d.id)}"><td class="mono">${esc(d.id)}</td><td>${d.date}</td><td>${esc(d.subcontractor)}</td><td>${esc(itemName(d.component || d.item))}</td><td>${esc(itemName(d.item))}</td><td class="numeric">${d.sent}</td><td class="numeric">${d.received || 0}</td><td class="numeric">${money(d.cost || 0)}</td><td>${badge(d.status, d.status === 'closed' ? 'good' : 'plum')}</td></tr>`).join('') || '<tr><td colspan="9">No subcontract documents yet. Send components, then receive the finished item.</td></tr>'}</tbody></table></div>
    <div class="table-footer">Sending writes an issue movement; receiving writes a receipt and closes the document. The cost is the subcontractor's charge, kept with the document.</div></section>`;
}
function costingPage() {
  const rows = WORK_ORDERS.map((o) => { const c = orderCost(o); const item = ITEMS.find((i) => i.code === o.item) || {}; const basis = o.qty; const standard = Math.round((basis * (item.purchasePrice || averageCost(o.item))) * 100) / 100; return {...o, ...c, standard, variance: Math.round((c.total - standard) * 100) / 100}; });
  return `<section class="panel"><div class="panel-head"><h2>Costing</h2><div class="related"><span class="badge">Material + labour + absorbed</span>${exportBtn}<button class="button" data-mf-new="absorb">Absorb cost</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Order</th><th>Item</th><th class="numeric">Material</th><th class="numeric">Labour</th><th class="numeric">Absorbed</th><th class="numeric">Total</th><th class="numeric">Standard</th><th class="numeric">Variance</th><th class="numeric">Per unit</th><th>Status</th></tr></thead><tbody>${rows.map((o) => `<tr class="row-link" data-mf-open-order="${esc(o.id)}"><td class="mono">${esc(o.id)}</td><td>${esc(itemName(o.item))}</td><td class="numeric">${money(o.material)}</td><td class="numeric">${money(o.labour)}</td><td class="numeric">${money(o.absorbed)}</td><td class="numeric">${money(o.total)}</td><td class="numeric">${money(o.standard)}</td><td class="numeric">${money(o.variance)}</td><td class="numeric">${o.produced ? money(o.total / o.produced) : '—'}</td><td>${badge(o.status, o.status === 'closed' ? 'good' : '')}</td></tr>`).join('')}</tbody></table></div>
    <div class="table-footer">Material is issued quantity × average cost; labour is the routing minutes × work-centre rate scaled to the order quantity. Standard is the item's purchase price (or average cost) × ordered quantity; variance is actual minus standard.</div></section>`;
}
function reportsPage() {
  return `<div class="two-column">
    <section class="panel"><div class="panel-head"><h2>Order status</h2>${exportBtn}</div><div class="table-scroll" data-hscroll><table><thead><tr><th>Status</th><th class="numeric">Orders</th><th class="numeric">Qty</th></tr></thead><tbody>${['planned', 'released', 'in progress', 'closed'].map((s) => { const list = WORK_ORDERS.filter((o) => o.status === s); return `<tr><td>${s}</td><td class="numeric">${list.length}</td><td class="numeric">${list.reduce((n, o) => n + o.qty, 0)}</td></tr>`; }).join('')}</tbody></table></div></section>
    <section class="panel"><div class="panel-head"><h2>Material consumption</h2>${exportBtn}</div><div class="table-scroll" data-hscroll><table><thead><tr><th>Item</th><th class="numeric">Issued</th><th class="numeric">Produced</th><th>Yield</th></tr></thead><tbody>${WORK_ORDERS.map((o) => `<tr class="row-link" data-mf-open-order="${esc(o.id)}"><td>${esc(itemName(o.item))}</td><td class="numeric">${o.issued}</td><td class="numeric">${o.produced}</td><td>${o.issued ? Math.round((o.produced / o.issued) * 100) + '%' : '—'}</td></tr>`).join('')}</tbody></table></div></section>
  </div>`;
}

export const DRAFT = {bom: {code: '', item: 'ITM-PACK', outputQty: '100', component: 'ITM-INK', componentQty: '1', centre: 'WC-PRINT', minutes: '30'}, centre: {code: '', name: '', rate: '0.00', capacity: '480', calendar: 'Mon–Sat'}, order: {item: 'ITM-PACK', bom: 'BOM-PACK-1', qty: '100', due: '2026-12-15', warehouse: 'WH-KHI'}, scrap: {order: 'WO-2026-001', qty: '1', reason: 'Damaged in process'}, subcontract: {}};

export function view(tab) {
  if (tab === 'production') return productionPage();
  if (tab === 'boms') return bomsPage();
  if (tab === 'routings') return routingsPage();
  if (tab === 'work-centres') return centresPage();
  if (tab === 'planning') return planningPage();
  if (tab === 'orders') return ordersPage();
  if (tab === 'scrap') return scrapPage();
  if (tab === 'subcontracting') return subcontractPage();
  if (tab === 'costing') return costingPage();
  if (tab === 'reports') return reportsPage();
  return dashboard();
}
function orderRecord(o) {
  const c = orderCost(o);
  const bom = BOMS.find((b) => b.code === o.bom) || {};
  return `<section class="panel"><div class="panel-head"><h2>${esc(o.id)}</h2><div class="related"><span class="badge ${o.status === 'closed' ? 'good' : 'plum'}">${esc(o.status)}</span><button type="button" class="icon-button" data-mf-print aria-label="Print" title="Print">Print</button><details class="form-menu"><summary class="icon-button">⋯</summary><div class="menu">${o.status === 'planned' ? `<button type="button" data-mf-action="release:${esc(o.id)}">Release</button>` : ''}${['released', 'in progress'].includes(o.status) && (o.issuedOutput || 0) < o.qty ? `<button type="button" data-mf-action="issue:${esc(o.id)}">Issue</button>` : ''}${o.status === 'in progress' && (o.produced || 0) < o.qty ? `<button type="button" data-mf-action="produce:${esc(o.id)}">Produce</button>` : ''}${o.status !== 'closed' && (o.produced || 0) + (o.scrap || 0) >= o.qty ? `<button type="button" data-mf-action="close:${esc(o.id)}">Close</button>` : ''}</div></details></div></div>
    <div class="panel-body"><div class="record-summary"><div><small>Finished item</small>${esc(itemName(o.item))}</div><div><small>BOM</small>${esc(o.bom)}</div><div><small>Ordered</small>${o.qty}</div><div><small>Issued output</small>${o.issuedOutput || 0}</div><div><small>Produced</small>${o.produced || 0}</div><div><small>Scrap</small>${o.scrap || 0}</div><div><small>Due</small>${esc(o.due)}</div><div><small>Warehouse</small>${esc(o.warehouse)}</div></div>
      <div class="record-summary"><div><small>Material cost</small>${money(c.material)}</div><div><small>Labour</small>${money(c.labour)}</div><div><small>Absorbed</small>${money(c.absorbed)}</div><div><small>Total cost</small>${money(c.total)}</div><div><small>Output batch</small>${esc(o.outputBatch || '—')}</div></div>
      <div class="section-title">Material plan</div><div class="table-scroll"><table><thead><tr><th>Component</th><th class="numeric">Per output</th><th class="numeric">Required</th><th class="numeric">On hand</th></tr></thead><tbody>${(bom.components || []).map((x) => `<tr><td>${esc(itemName(x.item))}</td><td class="numeric">${x.qty}</td><td class="numeric">${round2(x.qty * o.qty / Math.max(bom.outputQty, 1))}</td><td class="numeric">${stockOf(x.item)}</td></tr>`).join('') || '<tr><td colspan="4">No BOM components.</td></tr>'}</tbody></table></div>
    </div></section>`;
}

export function editor(form, code) {
  if (form === 'subcontract-record') { const d = SUBCONTRACTS.find((x) => x.id === code); if (!d) return `<section class="panel"><div class="panel-body"><p>Subcontract document not found.</p></div></section>`; return `<section class="panel"><div class="panel-head"><h2>${esc(d.id)}</h2><div class="related"><span class="badge ${d.status === 'closed' ? 'good' : 'plum'}">${esc(d.status)}</span><button type="button" class="icon-button" data-action="print" aria-label="Print">Print</button></div></div><div class="panel-body"><div class="record-summary"><div><small>Subcontractor</small>${esc(d.subcontractor)}</div><div><small>Component</small>${esc(itemName(d.component || d.item))}</div><div><small>Finished item</small>${esc(itemName(d.item))}</div><div><small>Sent</small>${d.sent}</div><div><small>Received</small>${d.received || 0}</div><div><small>Service cost</small>${money(d.cost || 0)}</div><div><small>Warehouse</small>${esc(d.warehouse)}</div><div><small>Output batch</small>${esc(d.outputBatch || '—')}</div></div></div></section>`; }
  if (form === 'order-record') { const o = WORK_ORDERS.find((x) => x.id === code); return o ? orderRecord(o) : `<section class="panel"><div class="panel-body"><p>Work order not found.</p></div></section>`; }
  if (form === 'bom') {
    const found = code ? BOMS.find((x) => x.code === code) : null;
    if (code && !found) return `<section class="panel"><div class="panel-body"><p>Bill of material not found.</p><div class="related"><button class="button" data-action="back-register">Back to register</button></div></div></section>`;
    const b = found || DRAFT.bom;
    return `<section class="panel"><div class="panel-head"><h2>${b.code ? esc(b.code) : 'New bill of material'}</h2><span class="badge">Recipe</span></div>
      <form data-mf-form="bom" data-form-def="Bill of material" class="panel-body form-grid"><input type="hidden" name="editingCode" value="${esc(b.code || '')}">
        <label>Code<input name="code" required value="${esc(b.code || '')}" ${b.code ? 'readonly' : ''}></label>
        <label>Finished item<select name="item" class="inline-input">${ITEMS.map((i) => `<option value="${esc(i.code)}" ${i.code === b.item ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select></label>
        <label>Output quantity<input name="outputQty" value="${b.outputQty || 100}" inputmode="decimal"></label>
        <label class="wide">Components — one per line as item:quantity<textarea name="components" rows="4" required>${(b.components || []).map((c) => `${c.item}:${c.qty}`).join('\n') || 'ITM-INK:1'}</textarea></label>
        <label class="wide">Operations — one per line as centre:minutes<textarea name="operations" rows="3" required>${(b.operations || []).map((o) => `${o.centre}:${o.minutes}`).join('\n') || 'WC-PRINT:30'}</textarea></label>
        ${customFieldInputs('Bill of material', b)}
        <div class="related"><button class="button primary">Save BOM</button><button type="button" class="button" data-mf-cancel>Cancel</button></div></form></section>`;
  }
  if (form === 'centre') {
    const found = code ? WORK_CENTRES.find((x) => x.code === code) : null;
    if (code && !found) return `<section class="panel"><div class="panel-body"><p>Work centre not found.</p><div class="related"><button class="button" data-action="back-register">Back to register</button></div></div></section>`;
    const c = found || DRAFT.centre;
    return `<section class="panel"><div class="panel-head"><h2>${c.code ? esc(c.name) : 'New work centre'}</h2></div>
      <form data-mf-form="centre" class="panel-body form-grid"><input type="hidden" name="editingCode" value="${esc(c.code || '')}">
        <label>Code<input name="code" required value="${esc(c.code || '')}" ${c.code ? 'readonly' : ''}></label><label>Name<input name="name" required value="${esc(c.name || '')}"></label>
        <label>Rate / hour<input name="rate" value="${c.rate || 0}" inputmode="decimal"></label><label>Capacity / month<input name="capacity" value="${c.capacity || 480}" inputmode="numeric"></label>
        <label>Calendar<input name="calendar" value="${esc(c.calendar || 'Mon–Sat')}"></label>
        <div class="related"><button class="button primary">Save</button><button type="button" class="button" data-mf-cancel>Cancel</button></div></form></section>`;
  }
  if (form === 'production') {
    return `<section class="panel"><div class="panel-head"><h2>New simple production</h2><span class="badge">No BOM required</span></div><form data-mf-form="production" class="panel-body form-grid"><label>Date<input name="date" type="date" value="2026-11-30" required></label><label>Output item<select name="item">${ITEMS.filter((i) => i.tracked && (i.status || 'Active') !== 'Archived').map((i) => `<option value="${esc(i.code)}">${esc(i.code)} · ${esc(i.name)}</option>`).join('')}</select></label><label>Produced quantity<input name="qty" inputmode="decimal" value="1" required></label><label>Warehouse<select name="warehouse">${WAREHOUSES.map((w) => `<option value="${esc(w.code)}" ${String(setting('inventory', 'warehouse', 'WH-KHI')).includes(w.code) ? 'selected' : ''}>${esc(w.code)} · ${esc(w.name)}</option>`).join('')}</select></label><div class="wide"><div class="section-title">Material inputs <button type="button" class="text-button" data-mf-add-input>Add input</button></div><div class="table-scroll"><table><thead><tr><th>Item</th><th class="numeric">Quantity</th><th></th></tr></thead><tbody>${[0].map((i) => `<tr data-prod-input="${i}"><td><select data-prod-input-field="item">${ITEMS.filter((x) => x.tracked).map((x) => `<option value="${esc(x.code)}">${esc(x.code)} · ${esc(x.name)}</option>`).join('')}</select></td><td><input class="numeric" data-prod-input-field="qty" value="0" inputmode="decimal" aria-label="Input quantity"></td><td><button type="button" class="text-button" data-mf-remove-input>Remove</button></td></tr>`).join('')}</tbody></table></div></div><div class="wide"><div class="section-title">Production costs — classify the source <button type="button" class="text-button" data-mf-add-cost>Add cost</button></div><div class="table-scroll"><table><thead><tr><th>Classification</th><th>Source account to credit</th><th class="numeric">Amount</th><th>Underlying transaction / reference</th><th></th></tr></thead><tbody>${[0].map((i) => `<tr data-prod-cost="${i}"><td><select data-prod-cost-field="treatment"><option value="incur">Newly incurred — credit selected source</option><option value="recorded">Previously recorded — capitalise selected source</option><option value="wip">Already in WIP — transfer from WIP</option></select></td><td><input data-prod-cost-field="account" value="${accountSetting('manufacturing', 'labourAccount', '205001')}" maxlength="6" aria-label="Source account"></td><td><input class="numeric" data-prod-cost-field="amount" value="0" inputmode="decimal" aria-label="Cost amount"></td><td><input data-prod-cost-field="source" placeholder="Payroll run, expense, payable or WIP reference" aria-label="Cost source"></td><td><button type="button" class="text-button" data-mf-remove-cost>Remove</button></td></tr>`).join('')}</tbody></table></div><p class="form-note">The selected source account is credited; WIP is never credited automatically. A previously recorded cost needs its underlying transaction so double capitalization can be rejected. Choose “Already in WIP” only when the cost is genuinely accumulated in WIP.</p></div><label class="wide">Description<textarea name="description" maxlength="200">Simple production</textarea></label><div class="related"><button class="button primary">Produce and receive batch</button><button type="button" class="button" data-mf-cancel>Cancel</button></div></form><div class="panel-body"><p class="form-note">Inputs are issued at average/batch cost, the output batch is valued at total cost divided by produced quantity, and each cost line credits the explicitly selected source account. A previously recorded source reference can be capitalized once; repeated capitalization is rejected.</p></div></section>`;
  }
  if (form === 'order') {
    return `<section class="panel"><div class="panel-head"><h2>New work order</h2><span class="badge">Plan</span></div>
      <form data-mf-form="order" data-form-def="Work order" class="panel-body form-grid">
        <label>Item<select name="item" class="inline-input">${ITEMS.map((i) => `<option value="${esc(i.code)}" ${i.code === 'ITM-PACK' ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select></label>
        <label>BOM<select name="bom" class="inline-input">${BOMS.map((b) => `<option value="${esc(b.code)}" ${b.code === 'BOM-PACK-1' ? 'selected' : ''}>${esc(b.code)} · ${esc(itemName(b.item))}</option>`).join('')}</select></label>
        <label>Quantity<input name="qty" value="100" inputmode="decimal"></label><label>Due date<input name="due" type="date" value="2026-12-15"></label>
        <label>Warehouse<select name="warehouse" class="inline-input">${WAREHOUSES.map((w) => `<option value="${esc(w.code)}">${esc(w.name)}</option>`).join('')}</select></label>
        ${customFieldInputs('Work order', {})}
        <div class="related"><button class="button primary">Create order</button><button type="button" class="button" data-mf-cancel>Cancel</button></div></form></section>`;
  }
  if (form === 'subcontract') {
    const open = SUBCONTRACTS.filter((d) => d.status === 'sent');
    return `<section class="panel"><div class="panel-head"><h2>Subcontract</h2><span class="badge">Send or receive</span></div>
      <form data-mf-form="subcontract" class="panel-body form-grid">
        <label>Step<select name="step" class="inline-input"><option value="send">Send components out</option><option value="receive">Receive finished item</option></select></label>
        <label>Document<select name="document" class="inline-input"><option value="">New document (send)</option>${open.map((d) => `<option value="${esc(d.id)}">${esc(d.id)} · ${esc(itemName(d.item))} · ${d.sent} out</option>`).join('')}</select></label>
        <label>Component item<select name="component" class="inline-input">${ITEMS.map((i) => `<option value="${esc(i.code)}">${esc(i.name)}</option>`).join('')}</select></label>
        <label>Finished item<select name="item" class="inline-input">${ITEMS.map((i) => `<option value="${esc(i.code)}">${esc(i.name)}</option>`).join('')}</select></label>
        <label>Quantity<input name="qty" value="1" inputmode="decimal"></label>
        <label>Warehouse<select name="warehouse" class="inline-input">${WAREHOUSES.map((w) => `<option value="${esc(w.code)}">${esc(w.name)}</option>`).join('')}</select></label>
        <label>Subcontractor<input name="subcontractor" value="" placeholder="Vendor name" required></label>
        <label>Cost of the service<input name="cost" value="0.00" inputmode="decimal"></label>
        <div class="related"><button class="button primary">Save</button><button type="button" class="button" data-mf-cancel>Cancel</button></div>
      </form>
      <div class="panel-body"><p class="form-note">Send: components leave stock as an issue. Receive: the finished item enters stock; the document closes.</p></div></section>`;
  }
  if (form === 'produce') {
    const o = WORK_ORDERS.find((x) => x.id === code);
    if (!o) return `<section class="panel"><div class="panel-body"><p>Work order not found.</p></div></section>`;
    const remaining = round2(o.qty - (o.produced || 0));
    return `<section class="panel"><div class="panel-head"><h2>Produce output · ${esc(o.id)}</h2><span class="badge">${esc(itemName(o.item))}</span></div>
      <form data-mf-form="produce" class="panel-body form-grid">
        <input type="hidden" name="order" value="${esc(o.id)}">
        <label>Quantity<input name="qty" inputmode="decimal" required value="${remaining}"></label>
        <label>Date<input name="date" type="date" value="2026-11-30" required></label>
        <label>Warehouse<select name="warehouse" class="inline-input">${WAREHOUSES.map((w) => `<option value="${esc(w.code)}" ${w.code === o.warehouse ? 'selected' : ''}>${esc(w.code)} · ${esc(w.name)}</option>`).join('')}</select></label>
        <label>Remaining to produce<input readonly value="${remaining}"></label>
        <div class="related"><button class="button primary">Receive output</button><button type="button" class="button" data-mf-cancel>Cancel</button></div>
      </form>
      <div class="panel-body"><p class="form-note">Output creates a new batch at accumulated material, labour and absorbed cost. Partial production is allowed; the remainder stays open.</p></div></section>`;
  }
  if (form === 'absorb') {
    return `<section class="panel"><div class="panel-head"><h2>Absorb previously recorded cost</h2><span class="badge">Explicit source transfer</span></div>
      <form data-mf-form="absorb" class="panel-body form-grid">
        <label>Work order<select name="order" class="inline-input">${WORK_ORDERS.filter((o) => o.status !== 'closed').map((o) => `<option value="${esc(o.id)}">${esc(o.id)} · ${esc(itemName(o.item))}</option>`).join('')}</select></label>
        <label>Date<input name="date" type="date" value="2026-11-30" required></label>
        <label>Source account<select name="account">${chart.filter((a) => a.active !== false && a.type === 'expense').map((a) => `<option value="${esc(a.code)}">${esc(a.code)} · ${esc(a.name)}</option>`).join('')}</select></label>
        <label>Amount<input name="amount" value="0.00" inputmode="decimal"></label>
        <label class="wide">Underlying transaction / reference<input name="source" required maxlength="80" placeholder="Payroll run, bill, journal or expense reference"></label>
        <label class="wide">Reason and evidence<input name="reason" required maxlength="120" placeholder="Power, supervision or other absorbed cost"></label>
        <div class="related"><button class="button primary">Absorb from selected source</button><button type="button" class="button" data-mf-cancel>Cancel</button></div>
      </form>
      <div class="panel-body"><p class="form-note">The entry debits WIP and credits the selected source account. It never assumes the cost is already in WIP, and the same source reference cannot be capitalised twice.</p></div></section>`;
  }
  if (form === 'scrap') {
    return `<section class="panel"><div class="panel-head"><h2>Record scrap</h2></div>
      <form data-mf-form="scrap" class="panel-body form-grid">
        <label>Work order<select name="order" class="inline-input">${WORK_ORDERS.map((o) => `<option value="${esc(o.id)}">${esc(o.id)} · ${esc(itemName(o.item))}</option>`).join('')}</select></label>
        <label>Quantity<input name="qty" value="1" inputmode="decimal"></label>
        <label>Reason<select name="reason" class="inline-input"><option>Damaged in process</option><option>Material defect</option><option>Machine fault</option><option>Rework</option></select></label>
        <div class="related"><button class="button primary">Record</button><button type="button" class="button" data-mf-cancel>Cancel</button></div></form></section>`;
  }
  return `<section class="panel"><div class="panel-head"><h2>Manufacturing form</h2></div><div class="panel-body"><p>Choose a BOM, work centre, work order, subcontract or cost absorption form from the register.</p><div class="related"><button class="button" data-mf-cancel>Back to dashboard</button></div></div></section>`;
}

export function bind(render, notify, navigate) {
  document.querySelectorAll('[data-mf-filter]').forEach((form) => {
    form.querySelector('[name="q"]')?.addEventListener('input', (ev) => { F.q = ev.target.value; render(); const a = document.querySelector('[data-mf-filter] [name="q"]'); if (a) a.focus(); });
    form.querySelector('[name="status"]')?.addEventListener('change', (ev) => { F.status = ev.target.value; render(); });
  });
  document.querySelector('[data-mf-reset]')?.addEventListener('click', () => { F.q = ''; F.status = ''; render(); });
  const productionForm = document.querySelector('[data-mf-form=production]');
  if (productionForm) {
    document.querySelector('[data-mf-add-input]')?.addEventListener('click', () => {
      const body = productionForm.querySelector('[data-prod-input]')?.parentElement; const first = productionForm.querySelector('[data-prod-input]');
      if (!body || !first) return; const row = first.cloneNode(true); row.querySelectorAll('input').forEach((i) => { i.value = '0'; }); body.appendChild(row);
    });
    document.querySelector('[data-mf-add-cost]')?.addEventListener('click', () => {
      const body = productionForm.querySelector('[data-prod-cost]')?.parentElement; const first = productionForm.querySelector('[data-prod-cost]');
      if (!body || !first) return; const row = first.cloneNode(true); row.querySelectorAll('input').forEach((i) => { i.value = i.dataset.prodCostField === 'account' ? accountSetting('manufacturing', 'overheadAccount', '504002') : '0'; }); const treatment = row.querySelector('[data-prod-cost-field=treatment]'); if (treatment) treatment.value = 'incur'; body.appendChild(row);
    });
    productionForm.addEventListener('click', (ev) => {
      const removeInput = ev.target.closest('[data-mf-remove-input]');
      if (removeInput) { const rows = productionForm.querySelectorAll('[data-prod-input]'); if (rows.length <= 1) { notify('Keep at least one material input.'); return; } removeInput.closest('tr').remove(); return; }
      const removeCost = ev.target.closest('[data-mf-remove-cost]');
      if (removeCost) { const rows = productionForm.querySelectorAll('[data-prod-cost]'); if (rows.length <= 1) { notify('Keep at least one cost line.'); return; } removeCost.closest('tr').remove(); }
    });
  }
  document.querySelectorAll('[data-mf-new]').forEach((b) => b.addEventListener('click', () => navigate({module: 'manufacturing', tab: tabFor(b.dataset.mfNew), mode: 'editor', form: b.dataset.mfNew, code: ''})));
  document.querySelectorAll('[data-mf-edit]').forEach((tr) => tr.addEventListener('click', () => { const [form, code] = tr.dataset.mfEdit.split(':'); navigate({module: 'manufacturing', tab: tabFor(form), mode: 'editor', form, code}); }));
  document.querySelectorAll('[data-mf-open-bom]').forEach((tr) => tr.addEventListener('click', () => navigate({module: 'manufacturing', tab: 'boms', mode: 'editor', form: 'bom', code: tr.dataset.mfOpenBom})));
  document.querySelectorAll('[data-mf-production]').forEach((tr) => tr.addEventListener('click', () => navigate({module: 'manufacturing', tab: 'production', code: tr.dataset.mfProduction})));
  document.querySelectorAll('[data-mf-open-order]').forEach((tr) => tr.addEventListener('click', (ev) => { if (ev.target.closest('button')) return; navigate({module: 'manufacturing', tab: 'orders', mode: 'editor', form: 'order-record', code: tr.dataset.mfOpenOrder}); }));
  document.querySelectorAll('[data-mf-open-sub]').forEach((tr) => tr.addEventListener('click', () => navigate({module: 'manufacturing', tab: 'subcontracting', mode: 'editor', form: 'subcontract-record', code: tr.dataset.mfOpenSub})));
  document.querySelector('[data-mf-print]')?.addEventListener('click', () => {
    const code = new URLSearchParams(location.hash.slice(1)).get('code');
    const order = WORK_ORDERS.find((entry) => entry.id === code) || PRODUCTIONS.find((entry) => entry.id === code);
    if (!order) { notify('Open a saved work order or production before printing.'); return; }
    const snapshot = buildSimpleSnapshot({documentType: order.bom || order.qty ? 'production' : 'material-consumption', documentId: order.id, documentNumber: order.id, state: order.status || 'planned', date: order.date, party: order.item || '', reference: order.order || order.bom || '', lines: [{description: order.item || 'Production output', qty: order.qty || order.produced || 0, rate: order.unitCost || 0, net: order.totalCost || 0, total: order.totalCost || 0}], totals: {net: order.totalCost || 0, gross: order.totalCost || 0}, notes: order.notes || ''});
    openPrintDialog({snapshot, defaultAudience: 'internal', onNotify: notify});
  });
  document.querySelector('[data-mf-cancel]')?.addEventListener('click', () => navigate({module: 'manufacturing', tab: 'dashboard'}));
  const orderForm = document.querySelector('[data-mf-form="order"]');
  orderForm?.querySelector('[name="bom"]')?.addEventListener('change', (ev) => { const bom = BOMS.find((b) => b.code === ev.target.value); if (bom) orderForm.querySelector('[name="item"]').value = bom.item; });
  document.querySelectorAll('[data-mf-action]').forEach((b) => b.addEventListener('click', () => {
    const [act, id] = b.dataset.mfAction.split(':');
    const o = WORK_ORDERS.find((x) => x.id === id);
    if (!o) return;
    const bom = BOMS.find((b2) => b2.code === o.bom);
    if (act === 'release') {
      if (o.status !== 'planned') { notify('Only a planned order can be released.'); return; }
      if (!bom) { notify('The order has no bill of material.'); return; }
      o.status = 'released'; notify(`${id} released.`); render(); return;
    }
    if (act === 'issue') {
      if (!['released', 'in progress'].includes(o.status)) { notify('Release the order before issuing materials.'); return; }
      if (!bom) { notify('The order has no bill of material.'); return; }
      const alreadyIssued = o.issuedOutput || 0;
      const remaining = round2((o.qty - alreadyIssued) / Math.max(bom.outputQty, 1));
      if (remaining <= 0) { notify('All planned materials have already been issued.'); return; }
      const shortage = bom.components.find((c) => stockOf(c.item) < c.qty * remaining - 0.005 || stockBalancesAt(c.item, o.warehouse) < c.qty * remaining - 0.005);
      if (shortage) { notify(`Cannot issue ${shortage.item}: only ${stockBalancesAt(shortage.item, o.warehouse)} is in ${o.warehouse}.`); return; }
      try {
        runTransaction(() => {
          const beforeIssued = o.issued || 0, beforeOutput = o.issuedOutput || 0, beforeCost = o.materialCost || 0;
          const inputMoves = [];
          const cost = round2(bom.components.reduce((n, c) => n + issueComponent({
            date: BUSINESS_TODAY, item: c.item, warehouse: o.warehouse, qty: c.qty * remaining,
            cost: averageCost(c.item), reference: id, sourceType: 'work-order-issue', sourceDocument: id, collect: inputMoves,
          }), 0));
          const materialByAccount = new Map();
          for (const move of inputMoves) materialByAccount.set(move.inventoryAccount, round2((materialByAccount.get(move.inventoryAccount) || 0) + Math.abs(Number(move.value) || 0)));
          const wip = accountSetting('manufacturing', 'wipAccount', '103002');
          const eventNo = (o.issueEvents || 0) + 1;
          const journalId = 'GL-WO-ISSUE-' + id + '-' + String(eventNo).padStart(3, '0');
          postJournal({
            id: journalId, date: BUSINESS_TODAY, narrative: `Material issue · ${id}`, source: 'Work order issue', subtype: 'Material issue', reference: id,
            links: {workOrder: id, movements: inputMoves.map((m) => m.id)},
            lines: [{account: wip, debit: cost, credit: 0, project: '', location: o.warehouse}, ...[...materialByAccount].map(([account, amount]) => ({account, debit: 0, credit: amount, project: '', location: o.warehouse}))],
          });
          o.issueEvents = eventNo;
          o.issueJournalIds = [...(o.issueJournalIds || []), journalId];
          o.issueMoveIds = [...(o.issueMoveIds || []), ...inputMoves.map((m) => m.id)];
          o.issued = round2(beforeIssued + bom.components.reduce((n, c) => n + c.qty * remaining, 0));
          o.issuedOutput = round2(alreadyIssued + remaining * bom.outputQty);
          o.materialCost = round2(beforeCost + cost);
          o.status = 'in progress';
        }, 'work-order-issue');
        notify(`${id}: components issued; material cost posted to WIP.`);
      } catch (error) {
        notify(`Material issue failed; nothing was changed: ${error.message}`); return;
      }
      render(); return;
    }
    if (act === 'produce') {
      if (o.status !== 'in progress') { notify('Issue materials before producing output.'); return; }
      if ((o.produced || 0) >= o.qty) { notify('The planned quantity is already produced.'); return; }
      navigate({module: 'manufacturing', tab: 'orders', mode: 'editor', form: 'produce', code: id}); return;
    }
    if (act === 'close') {
      if (o.status === 'closed') { notify('The order is already closed.'); return; }
      if ((o.produced || 0) + (o.scrap || 0) < o.qty) { notify('Produce or scrap the full ordered quantity before closing.'); return; }
      o.status = 'closed'; o.closedOn = '2026-11-30'; notify(`${id} closed.`); render(); return;
    }
  }));
  document.querySelectorAll('[data-prod-cost]').forEach((tr) => {
    const select = tr.querySelector('[data-prod-cost-field=treatment]');
    const account = tr.querySelector('[data-prod-cost-field=account]');
    select?.addEventListener('change', () => {
      if (!account) return;
      if (select.value === 'wip') account.value = accountSetting('manufacturing', 'wipAccount', '103002');
      else account.value = tr.dataset.prodCost === '1' ? accountSetting('manufacturing', 'overheadAccount', '504002') : accountSetting('manufacturing', 'labourAccount', '205001');
    });
  });
  document.querySelectorAll('[data-mf-form]').forEach((form) => form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!form.reportValidity()) return;
    const kind = form.dataset.mfForm;
    const v = Object.fromEntries(new FormData(form));
    if (kind === 'bom') {
      const editing = v.editingCode || '';
      const outputQty = Number(v.outputQty);
      if (!Number.isFinite(outputQty) || outputQty <= 0) { notify('Output quantity must be greater than zero.'); return; }
      const finished = ITEMS.find((i) => i.code === v.item);
      if (!finished) { notify('Choose a valid finished item.'); return; }
      if (!finished.tracked) { notify('A manufactured finished item must be tracked in Inventory.'); return; }
      const components = String(v.components || '').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
        const [item, qty] = line.split(':').map((x) => x.trim());
        return {item, qty: Number(qty)};
      });
      const operations = String(v.operations || '').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
        const [centre, minutes] = line.split(':').map((x) => x.trim());
        return {centre, minutes: Number(minutes)};
      });
      if (!components.length || !operations.length) { notify('Add at least one component and one operation.'); return; }
      const badComponent = components.find((c) => !ITEMS.some((i) => i.code === c.item && i.tracked) || !(c.qty > 0));
      if (badComponent) { notify(`Invalid component line: ${badComponent.item || '—'}. Use item:quantity.`); return; }
      const badOperation = operations.find((o) => !WORK_CENTRES.some((c) => c.code === o.centre) || !(o.minutes > 0));
      if (badOperation) { notify(`Invalid operation line: ${badOperation.centre || '—'}. Use centre:minutes.`); return; }
      const rec = {code: v.code, item: v.item, version: 1, outputQty, components, operations, active: true};
      if (editing) { Object.assign(BOMS.find((b) => b.code === editing), rec); notify('BOM updated.'); }
      else { BOMS.push(rec); notify('BOM added.'); }
      navigate({module: 'manufacturing', tab: 'boms'}); return;
    }
    if (kind === 'centre') {
      const editing = v.editingCode || '';
      const rec = {code: v.code, name: v.name, rate: Number(v.rate), capacity: Number(v.capacity), calendar: v.calendar};
      if (editing) { Object.assign(WORK_CENTRES.find((c) => c.code === editing), rec); notify('Work centre updated.'); }
      else { WORK_CENTRES.push(rec); notify('Work centre added.'); }
      navigate({module: 'manufacturing', tab: 'work-centres'}); return;
    }
    if (kind === 'order') {
      const bom = BOMS.find((b) => b.code === v.bom);
      const qty = Number(v.qty);
      if (!bom) { notify('Choose a bill of material.'); return; }
      if (bom.item !== v.item) { notify(`The chosen BOM produces ${itemName(bom.item)}, not ${itemName(v.item)}.`); return; }
      if (!Number.isFinite(qty) || qty <= 0) { notify('Quantity must be greater than zero.'); return; }
      if (!v.due) { notify('Choose the due date.'); return; }
      const id = 'WO-2026-' + String(100 + WORK_ORDERS.length);
      if (WORK_ORDERS.some((o) => o.id === id)) { notify('That work-order number already exists.'); return; }
      WORK_ORDERS.push({id, date: '2026-11-30', item: v.item, bom: v.bom, qty, warehouse: v.warehouse, due: v.due, status: 'planned', issued: 0, produced: 0, scrap: 0, materialCost: 0, absorbedCosts: [], custom: readCustomFields(form, 'Work order', {})});
      notify('Work order created.'); navigate({module: 'manufacturing', tab: 'orders'}); return;
    }
    if (kind === 'subcontract') {
      const qty = Number(v.qty) || 0;
      if (!(qty > 0)) { notify('Quantity must be greater than zero.'); return; }
      if (v.step === 'receive') {
        const d = SUBCONTRACTS.find((x) => x.id === v.document);
        if (!d) { notify('Choose an open subcontract document.'); return; }
        if (qty > d.sent + 0.005) { notify(`Only ${d.sent} was sent; received quantity cannot exceed it.`); return; }
        const service = Number(v.cost) || 0;
        const unitCost = round2((d.sentCost + service) / Math.max(d.sent, 1));
        const {batch} = receiveOutput({date: BUSINESS_TODAY, item: d.item, warehouse: v.warehouse, qty, unitCost, reference: d.id, source: 'Subcontract receipt', sourceType: 'subcontract-receipt'});
        d.received = qty; d.cost = service; d.status = 'closed'; d.outputBatch = batch;
        notify(`Finished item received into batch ${batch}; document closed.`);
      } else {
        if (!v.subcontractor.trim()) { notify('Name the subcontractor.'); return; }
        const available = stockBalancesAt(v.component, v.warehouse);
        if (qty > available + 0.005) { notify(`Only ${available} of ${v.component} is in ${v.warehouse}.`); return; }
        const id = 'SC-2026-' + String(101 + SUBCONTRACTS.length);
        const sentCost = issueComponent({date: BUSINESS_TODAY, item: v.component, warehouse: v.warehouse, qty, cost: averageCost(v.component), reference: id, reason: 'Subcontract send', sourceType: 'subcontract-send', sourceDocument: id});
        SUBCONTRACTS.push({id, date: '2026-11-30', subcontractor: v.subcontractor, component: v.component, item: v.item, sent: qty, received: 0, sentCost, cost: Number(v.cost) || 0, status: 'sent', warehouse: v.warehouse});
        notify('Components sent to the subcontractor.');
      }
      navigate({module: 'manufacturing', tab: 'subcontracting'}); return;
    }
    if (kind === 'produce') {
      const o = WORK_ORDERS.find((x) => x.id === v.order);
      const qty = Number(v.qty);
      if (!o) { notify('Work order not found.'); return; }
      if (o.status !== 'in progress') { notify('Issue materials before producing output.'); return; }
      if (!(qty > 0)) { notify('Production quantity must be greater than zero.'); return; }
      if (qty > o.qty - (o.produced || 0) + 0.005) { notify('Production is more than the remaining ordered quantity.'); return; }
      const cost = orderCost(o);
      const share = qty / Math.max(o.qty, 1);
      const materialShare = round2(cost.material * share);
      const labourShare = round2(cost.labour * share);
      const absorbedShare = round2(cost.absorbed * share);
      const total = round2(materialShare + labourShare + absorbedShare);
      let result;
      try {
        result = runTransaction(() => {
          const links = (o.issueMoveIds || []).map((movementId) => {
            const movement = STOCK_MOVES.find((m) => m.id === movementId);
            return movement ? {movementId, factor: -share, baseValue: Number(movement.value) || 0} : null;
          }).filter(Boolean);
          const output = receiveOutput({date: v.date, item: o.item, warehouse: v.warehouse, qty, unitCost: total / qty, value: total, reference: o.id, sourceType: 'production-output', costLinks: links});
          const wip = accountSetting('manufacturing', 'wipAccount', '103002');
          const eventNo = (o.productionEvents || 0) + 1;
          const journalId = 'GL-WO-PROD-' + o.id + '-' + String(eventNo).padStart(3, '0');
          const lines = [
            {account: itemAccountFor('inventory', ITEMS.find((i) => i.code === o.item)), debit: total, credit: 0, project: '', location: v.warehouse},
            {account: wip, debit: 0, credit: round2(materialShare + absorbedShare), project: '', location: v.warehouse},
            ...(labourShare > 0.005 ? [{account: '205001', debit: 0, credit: labourShare, project: '', location: v.warehouse}] : []),
          ];
          postJournal({id: journalId, date: v.date, narrative: `Production output · ${o.id}`, source: 'Production', subtype: 'Production output', reference: o.id, links: {workOrder: o.id, movement: output.movement.id, inputs: links.map((l) => l.movementId)}, lines});
          o.productionEvents = eventNo;
          o.productionJournalIds = [...(o.productionJournalIds || []), journalId];
          o.outputMoveIds = [...(o.outputMoveIds || []), output.movement.id];
          o.produced = round2((o.produced || 0) + qty);
          o.outputBatch = output.batch;
          o.status = 'in progress';
          return output;
        }, 'work-order-production');
      } catch (error) { notify(`Production failed; nothing was changed: ${error.message}`); return; }
      notify(`${o.id}: ${qty} produced into batch ${result.batch} at ${money(total / qty)} per unit.`);
      navigate({module: 'manufacturing', tab: 'orders', mode: 'editor', form: 'order-record', code: o.id}); return;
    }
    if (kind === 'absorb') {
      if (!accessCan('manufacturing', 'costing', 'create')) { notify('The current user is not permitted to absorb production cost.'); return; }
      const o = WORK_ORDERS.find((x) => x.id === v.order);
      const amount = Number(v.amount);
      if (!o) { notify('Choose an open work order.'); return; }
      if (!(amount > 0)) { notify('Enter an amount greater than zero.'); return; }
      if (!String(v.reason || '').trim()) { notify('Give the reason and evidence for the absorbed cost.'); return; }
      if (!String(v.source || '').trim()) { notify('Enter the underlying transaction reference.'); return; }
      if (!chart.some((a) => a.code === v.account && a.active !== false)) { notify('Choose an active source account.'); return; }
      const wipCode = accountSetting('manufacturing', 'wipAccount', '103002');
      if (v.account === wipCode) { notify('That cost is already in WIP; choose the expenditure account it is being capitalised from.'); return; }
      const used = WORK_ORDERS.flatMap((x) => x.absorbedCosts || []).some((c) => c.source === v.source);
      if (used) { notify('That source reference is already capitalised; double capitalization is blocked.'); return; }
      const lockProblem = postingProblem(v.date); if (lockProblem) { notify(lockProblem); return; }
      try {
        runTransaction(() => {
          const lines = [{account: wipCode, party: '', debit: round2(amount), credit: 0}, {account: v.account, party: '', debit: 0, credit: round2(amount)}];
          postJournal({id: 'GL-ABS-' + o.id + '-A' + String((o.absorbedCosts || []).length + 1).padStart(3, '0'), date: v.date, narrative: 'Absorb cost into ' + o.id + ' · ' + v.source, party: '', source: 'Production cost', subtype: 'Production', lines, reference: o.id});
          o.absorbedCosts = [...(o.absorbedCosts || []), {account: v.account, amount: round2(amount), reason: v.reason, source: v.source, date: v.date}];
        }, 'manufacturing-cost');
      } catch (error) { notify(error.message); return; }
      notify(`${money(amount)} absorbed into ${o.id} from ${v.account} (${v.source}).`);
      navigate({module: 'manufacturing', tab: 'costing'}); return;
    }
    if (kind === 'production') {
      if (!accessCan('manufacturing', 'production', 'create')) { notify('The current user is not permitted to record production.'); return; }
      const lockProblem = postingProblem(v.date); if (lockProblem) { notify(lockProblem); return; }
      const output = ITEMS.find((i) => i.code === v.item); const qty = Number(v.qty); const warehouse = v.warehouse;
      if (!output || !output.tracked || (output.status || 'Active') === 'Archived') { notify('Choose a tracked finished item.'); return; }
      if (!(qty > 0)) { notify('Produced quantity must be greater than zero.'); return; }
      const inputs = [...form.querySelectorAll('[data-prod-input]')].map((tr) => ({item: tr.querySelector('[data-prod-input-field=item]').value, qty: Number(tr.querySelector('[data-prod-input-field=qty]').value) || 0})).filter((x) => x.qty > 0);
      if (!inputs.length) { notify('Add at least one material input.'); return; }
      const inputTotals = new Map();
      inputs.forEach((x) => inputTotals.set(x.item, round2((inputTotals.get(x.item) || 0) + x.qty)));
      const short = [...inputTotals].find(([item, qty]) => qty > stockBalancesAt(item, warehouse, v.date) + 0.005);
      if (short) { notify(`Only ${stockBalancesAt(short[0], warehouse, v.date)} of ${short[0]} is in ${warehouse} as at ${v.date}; ${short[1]} is required across the input lines.`); return; }
      const costs = [...form.querySelectorAll('[data-prod-cost]')].map((tr) => ({account: tr.querySelector('[data-prod-cost-field=account]').value, amount: Number(tr.querySelector('[data-prod-cost-field=amount]').value) || 0, treatment: tr.querySelector('[data-prod-cost-field=treatment]').value, source: tr.querySelector('[data-prod-cost-field=source]').value || ''})).filter((x) => x.amount > 0);
      const badCost = costs.find((c) => !['incur', 'recorded', 'wip'].includes(c.treatment) || !chart.some((a) => a.code === c.account && a.active !== false));
      if (badCost) { notify(`Source account ${badCost.account || '(blank)'} is not an active chart account, or its classification is missing.`); return; }
      const priorRefs = new Set(PRODUCTIONS.flatMap((p) => p.costs || []).filter((c) => c.treatment === 'recorded' && c.source).map((c) => c.source));
      const batchRefs = new Set();
      const badRef = costs.find((c) => c.treatment === 'recorded' && (!String(c.source || '').trim() || priorRefs.has(c.source) || batchRefs.has(c.source) || (batchRefs.add(c.source), false)));
      if (badRef) { notify('A previously recorded cost needs a unique underlying source reference; that source was already capitalised.'); return; }
      const wipCode = accountSetting('manufacturing', 'wipAccount', '103002');
      const alreadyWip = costs.find((c) => c.treatment === 'wip' && c.account !== wipCode);
      if (alreadyWip) { notify(`An “Already in WIP” line must credit the configured WIP account ${wipCode}.`); return; }
      let production;
      try {
        production = runTransaction(() => {
          const prodId = 'PROD-2026-' + String(PRODUCTIONS.length + 1).padStart(3, '0');
          const provisional = round2(inputs.reduce((n, i) => n + averageCost(i.item) * i.qty, 0) + costs.reduce((n, c) => n + c.amount, 0));
          if (!(provisional > 0)) throw new Error('Production has no material or absorbed cost; add an input or cost line.');
          let material = 0;
          const materialByAccount = new Map();
          const inputMoves = [];
          for (const input of inputs) {
            const amount = issueComponent({date: v.date, item: input.item, warehouse, qty: input.qty, cost: averageCost(input.item), reference: prodId, reason: v.description || 'Simple production input', sourceType: 'simple-production-input', sourceDocument: prodId, collect: inputMoves});
            material += amount;
            const sourceItem = ITEMS.find((x) => x.code === input.item);
            const account = itemAccountFor('inventory', sourceItem) || accountSetting('inventory', 'inventoryAccount', '103001');
            materialByAccount.set(account, round2((materialByAccount.get(account) || 0) + amount));
          }
          const materials = [...materialByAccount].map(([account, amount]) => ({account, amount}));
          const costTotal = round2(costs.reduce((n, c) => n + c.amount, 0)); const total = round2(material + costTotal); const unitCost = round2(total / qty);
          if (!(total > 0)) throw new Error('Production has no material or absorbed cost; add an input or cost line.');
          const links = inputMoves.map((movement) => ({movementId: movement.id, factor: -1, baseValue: Number(movement.value) || 0}));
          const {batch, movement} = receiveOutput({date: v.date, item: output.code, warehouse, qty, unitCost: total / qty, value: total, reference: prodId, source: 'Simple production', sourceType: 'simple-production-output', costLinks: links});
          const lines = productionPostingLines({outputAccount: itemAccountFor('inventory', output) || accountSetting('inventory', 'inventoryAccount', '103001'), material: round2(material), materials, total, costs});
          postJournal({id: 'GL-' + prodId, date: v.date, narrative: `Simple production · ${output.name}`, party: '', source: 'Production', subtype: 'Production', lines, reference: prodId, links: {production: prodId, outputMovement: movement.id, inputMovements: inputMoves.map((m) => m.id)}});
          const record = {id: prodId, date: v.date, item: output.code, qty, warehouse, inputs, costs, material: round2(material), costTotal, totalCost: total, unitCost, batch, outputMoveId: movement.id, inputMoveIds: inputMoves.map((m) => m.id), status: 'completed', description: v.description || ''};
          PRODUCTIONS.push(record);
          return record;
        }, 'production');
      } catch (error) { notify(`Production stopped: ${error.message}`); return; }
      notify(`Production completed. ${qty} × ${output.name} into batch ${production.batch} at ${money(production.unitCost)}; material and absorbed costs posted.`);
      navigate({module: 'manufacturing', tab: 'production'}); return;
    }
    if (kind === 'scrap') {
      const o = WORK_ORDERS.find((x) => x.id === v.order);
      if (o) { o.scrap = (o.scrap || 0) + Number(v.qty); notify('Scrap recorded.'); }
      navigate({module: 'manufacturing', tab: 'scrap'});
    }
  }));
}
function tabFor(form) { return {bom: 'boms', centre: 'work-centres', order: 'orders', production: 'production', produce: 'orders', scrap: 'scrap', absorb: 'costing', subcontract: 'subcontracting'}[form] || 'dashboard'; }

/* Canonical command adapter: create a planned work order without posting. */
export function commandWorkOrder(payload, source = {}) {
  const bom = BOMS.find((b) => b.code === payload.bom);
  if (!bom) throw new Error('Choose a valid bill of material.');
  const item = ITEMS.find((i) => i.code === payload.item);
  if (!item) throw new Error('Choose a valid item.');
  if (bom.item !== item.code) throw new Error(`The BOM produces ${itemName(bom.item)}, not ${itemName(item.code)}.`);
  const qty = roundQuantity(Number(payload.qty), item.code);
  if (!(qty > 0)) throw new Error('Work-order quantity must be greater than zero.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(payload.due || ''))) throw new Error('Work-order due date must be an ISO date.');
  if (!WAREHOUSES.some((w) => w.code === payload.warehouse)) throw new Error('Choose a valid warehouse.');
  const id = 'WO-2026-' + String(100 + WORK_ORDERS.length);
  if (WORK_ORDERS.some((o) => o.id === id)) throw new Error('That work-order number already exists.');
  WORK_ORDERS.push({id, date: BUSINESS_TODAY, item: item.code, bom: bom.code, qty, warehouse: payload.warehouse, due: payload.due, status: 'planned', issued: 0, produced: 0, scrap: 0, materialCost: 0, absorbedCosts: [], sourceAttribution: {...source, command: 'manufacturing.order.create'}});
  return {ok: true, status: 'planned', documents: [{type: 'work-order', id, state: 'planned'}], totals: {qty}, message: `Work order ${id} planned for ${qty} × ${item.name}.`};
}
