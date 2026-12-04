// Selling and buying: quotations, RFQs, orders, fulfilment and conversion
// to the existing invoice/bill and inventory workflows. Session fixtures only.
import {escape as e} from './model.js';
import {customFieldInputs, readCustomFields, customFieldColumns, customFieldCell, customFieldSummary} from './custom-fields.js';
import {icon} from './icons.js';
import {ITEMS, PARTIES, TAX_RULES, chart} from './accounting-model.js';
import {postingProblem} from './periods.js';
import {WAREHOUSES, STOCK_MOVES, BATCHES, addBatch, allocateBatches, batchPolicyOf, ensureOpeningBatches, averageCost, registerStockMovement} from './ops-model.js';
import {itemAccountFor} from './item-accounts.js';
import {issueValuation, costingPolicy, batchIssueCost} from './costing.js';
import {registerArray, registerValue} from './transaction.js';
import {openPrintDialog, buildOrderSnapshot} from './print-engine.js';

const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const badge = (t, k = '') => `<span class="badge ${k}">${e(t)}</span>`;
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const activeItems = () => ITEMS.filter((i) => (i.status || 'Active') !== 'Archived');
const itemOf = (code) => ITEMS.find((i) => i.code === code) || {};
const partyOf = (name) => PARTIES.find((p) => p.name === name) || {};
const today = '2026-11-30';

const AUDIT = [];
const audit = (action, id, detail = '') => AUDIT.push({at: new Date().toISOString(), action, id, detail, actor: 'A. Rehman'});
const SEQ = new Map();
registerValue(() => new Map(SEQ), (value) => { SEQ.clear(); for (const [key, entry] of value) SEQ.set(key, entry); }, 'order-sequences');
const nextId = (prefix, rows) => {
  if (!SEQ.has(prefix)) SEQ.set(prefix, rows.reduce((n, r) => Math.max(n, Number(String(r.id || '').split('-').pop()) || 0), 1000));
  const next = SEQ.get(prefix) + 1;
  SEQ.set(prefix, next);
  return prefix + String(next);
};
const docDate = (value, fallback = today) => value || fallback;
const docTypeOf = (rec) => rec.docType || 'order';

function rateFor(item, kind) {
  const rec = itemOf(item);
  const code = kind === 'sales' ? (rec.salesTax || rec.tax) : (rec.purchaseTax || rec.tax);
  const rule = TAX_RULES.find((r) => r.code === code && (r.status || 'Active') !== 'Archived');
  return rule ? Number(rule.rate) || 0 : 0;
}
function accountFor(item, kind) {
  const rec = itemOf(item);
  return kind === 'sales' ? (rec.income || '402001') : (rec.expense || '502001');
}
function lineNet(l) {
  const qty = Number(l.qty) || 0, price = Number(l.price) || 0;
  const discount = l.discountType === 'customAmt' ? Number(l.discountValue) || 0 : Number(l.discountType) || 0;
  const base = qty * price;
  return round2(l.discountType === 'customAmt' ? Math.max(base - discount, 0) : base * (1 - discount / 100));
}
function lineTax(l) { return round2(lineNet(l) * (Number(l.tax) || 0) / 100); }
function totals(lines) {
  const net = round2(lines.reduce((n, l) => n + lineNet(l), 0));
  const tax = round2(lines.reduce((n, l) => n + lineTax(l), 0));
  return {net, tax, gross: round2(net + tax)};
}
function reconcileInvoices(rec, invoiceRows) {
  if (!invoiceRows || !Array.isArray(rec.billed) || !rec.billed.length) return;
  const kind = rec.module === 'sales' ? 'sales' : 'purchase';
  const rows = invoiceRows(kind);
  rec.billed = rec.billed.filter((b) => {
    const inv = rows.find((x) => x.id === b.id);
    if (inv && inv.state !== 'cancelled') return true;
    for (const line of b.lines) {
      const target = rec.lines[line.index];
      if (target) target.invoiced = round2(Math.max(0, (Number(target.invoiced) || 0) - line.qty));
    }
    return false;
  });
  rec.invoiceIds = rec.billed.map((b) => b.id);
  rec.invoiceId = rec.invoiceIds[rec.invoiceIds.length - 1] || '';
  if (!rec.billed.length && rec.status === 'converted' && !rec.convertedOrder) rec.status = 'accepted';
}

function createInvoiceFrom(rec, selected, module, invoiceFromOrder) {
  const lines = selected.map((x) => { const l = rec.lines[x.index]; return {item: l.item, account: l.account || accountFor(l.item, module), qty: x.qty, price: l.price, discountType: l.discountType || '', discountValue: l.discountValue || '', tax: l.tax}; });
  const id = invoiceFromOrder({kind: module === 'sales' ? 'sales' : 'purchase', party: rec.party, date: today, due: rec.due || '2026-12-30', reference: rec.id, description: `Converted from ${rec.id}. ${rec.description || ''}`.trim(), lines, order: rec.id});
  rec.billed = [...(rec.billed || []), {id, lines: selected.map((x) => ({index: x.index, qty: x.qty}))}];
  rec.invoiceIds = [...(rec.invoiceIds || []), id];
  rec.invoiceId = id;
  for (const x of selected) rec.lines[x.index].invoiced = round2((Number(rec.lines[x.index].invoiced) || 0) + x.qty);
  if (docTypeOf(rec) === 'quotation') rec.status = 'converted';
  audit(docTypeOf(rec) === 'quotation' ? 'invoice-quote' : 'invoice', rec.id, `Created ${id}`);
  return id;
}

function newLine(kind) {
  const item = activeItems().find((i) => i.tracked) || activeItems()[0] || {};
  return {item: item.code || '', account: accountFor(item.code, kind), qty: '1', price: String(item.salePrice || item.purchasePrice || 0), discountType: '', discountValue: '', tax: rateFor(item.code, kind)};
}

export const QUOTES = [
  {id: 'SQ-2026-1001', docType: 'quotation', module: 'sales', party: 'Atlas Studio', date: '2026-11-05', validUntil: '2026-12-05', reference: 'Website refresh', description: 'Packaging and print support for the December launch.', status: 'accepted', lines: [{item: 'ITM-PACK', account: '402001', qty: '100', price: '42', discountType: '', discountValue: '', tax: 10}], source: 'manual'},
  {id: 'SQ-2026-1002', docType: 'quotation', module: 'sales', party: 'Linden Design', date: '2026-11-12', validUntil: '2026-12-12', reference: 'Studio consumables', description: 'Printing ink for the studio.', status: 'sent', lines: [{item: 'ITM-INK', account: '402001', qty: '12', price: '620', discountType: '', discountValue: '', tax: 10}], source: 'manual'},
];
export const RFQS = [
  {id: 'RFQ-2026-1001', docType: 'rfq', module: 'purchases', party: 'Willow Supplies', date: '2026-11-06', validUntil: '2026-11-20', reference: 'Carton restock', description: 'Request for carton pricing.', status: 'sent', lines: [{item: 'ITM-PACK', account: '502001', qty: '500', price: '24', discountType: '', discountValue: '', tax: 10}], source: 'manual'},
];
export const RFQ_RESPONSES = [
  {id: 'RFQR-2026-001', rfq: 'RFQ-2026-1001', supplier: 'Willow Supplies', date: '2026-11-10', validUntil: '2026-12-10', leadTime: 7, status: 'received', notes: 'Carton pricing for December.', lines: [{index: 0, item: 'ITM-PACK', qty: '500', price: '23', tax: 10}]},
  {id: 'RFQR-2026-002', rfq: 'RFQ-2026-1001', supplier: 'Maple Packaging', date: '2026-11-12', validUntil: '2026-12-12', leadTime: 10, status: 'received', notes: 'Alternate carton supplier.', lines: [{index: 0, item: 'ITM-PACK', qty: '500', price: '24.50', tax: 10}]},
];
export const ORDERS = [
  {id: 'SO-2026-1001', docType: 'order', module: 'sales', party: 'Atlas Studio', date: '2026-11-08', due: '2026-12-08', reference: 'Website refresh', description: 'Confirmed packaging order.', status: 'confirmed', warehouse: 'WH-KHI', quote: 'SQ-2026-1001', lines: [{item: 'ITM-PACK', account: '402001', qty: '100', price: '42', discountType: '', discountValue: '', tax: 10, fulfilled: 0, invoiced: 0}], invoiceId: '', invoiceIds: [], billed: [], source: 'quotation'},
  {id: 'PO-2026-1001', docType: 'order', module: 'purchases', party: 'Willow Supplies', date: '2026-11-10', due: '2026-12-10', reference: 'Carton restock', description: 'Purchase order for cartons.', status: 'confirmed', warehouse: 'WH-KHI', quote: 'RFQ-2026-1001', lines: [{item: 'ITM-PACK', account: '502001', qty: '300', price: '24', discountType: '', discountValue: '', tax: 10, fulfilled: 0, invoiced: 0}], invoiceId: '', invoiceIds: [], billed: [], source: 'rfq'},
];
export const FULFILMENTS = [];
registerArray(QUOTES, 'quotations');
registerArray(RFQS, 'rfqs');
registerArray(RFQ_RESPONSES, 'rfq-responses');
registerArray(ORDERS, 'orders');
registerArray(FULFILMENTS, 'fulfilments');
registerArray(AUDIT, 'order-audit');

const F = {q: '', status: '', module: 'sales', tab: 'dashboard'};

function rowsOf(module, kind) {
  return (kind === 'quote' ? QUOTES : kind === 'rfq' ? RFQS : ORDERS)
    .filter((r) => r.module === module)
    .filter((r) => (!F.q || [r.id, r.party, r.reference, r.description].join(' ').toLowerCase().includes(F.q.toLowerCase())) && (!F.status || r.status === F.status))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

function register(module, kind) {
  const isQuote = kind === 'quote', isRfq = kind === 'rfq';
  const rows = rowsOf(module, kind);
  const title = isQuote ? 'Quotations' : isRfq ? 'Requests for quotation' : module === 'sales' ? 'Sales orders' : 'Purchase orders';
  const newForm = isQuote ? 'quote' : isRfq ? 'rfq' : 'order';
  const orderCustom = customFieldColumns(module === 'sales' ? 'Sales order' : 'Purchase order');
  return `<form class="filterbar" data-ord-filter="${module}:${kind}">
      <label>Search<input type="search" name="q" value="${e(F.q)}" placeholder="Number, party or reference"></label>
      <label>Status<select name="status"><option value="">All states</option>${['draft', 'sent', 'accepted', 'confirmed', 'partially fulfilled', 'fulfilled', 'converted', 'invoiced', 'closed', 'rejected', 'cancelled'].map((s) => `<option value="${s}" ${F.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <button class="button" type="button" data-ord-reset>Reset</button>
    </form>
    <section class="panel"><div class="panel-head"><h2>${title}</h2><div class="related"><span class="badge">${rows.length} of ${(kind === 'quote' ? QUOTES : kind === 'rfq' ? RFQS : ORDERS).filter((r) => r.module === module).length}</span><button class="button primary" data-ord-new="${module}:${newForm}">New ${isQuote ? 'quotation' : isRfq ? 'RFQ' : 'order'}</button><button class="button" data-export-table>Export CSV</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Number</th><th>Party</th><th>Date</th><th>${isQuote || isRfq ? 'Valid until' : 'Due'}</th><th>Reference</th><th class="numeric">Net</th><th class="numeric">Tax</th><th class="numeric">Gross</th><th>Status</th>${isQuote || isRfq ? '' : '<th>Billing</th><th>Fulfilment</th>'}${orderCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => {
      const t = totals(r.lines);
      const ordered = r.lines.reduce((n, l) => n + (Number(l.qty) || 0), 0);
      const done = r.lines.reduce((n, l) => n + (Number(l.fulfilled) || 0), 0);
      const invoiced = r.lines.reduce((n, l) => n + (Number(l.invoiced) || 0), 0);
      const billing = invoiced <= 0.005 ? 'Not billed' : invoiced >= ordered - 0.005 ? 'Billed' : 'Partly billed';
      const delivery = done <= 0.005 ? 'Not delivered' : done >= ordered - 0.005 ? (module === 'sales' ? 'Delivered' : 'Received') : (module === 'sales' ? 'Partly delivered' : 'Partly received');
      return `<tr class="row-link" data-ord-open="${module}:${kind}:${e(r.id)}"><td class="mono">${e(r.id)}</td><td>${e(r.party)}</td><td>${e(r.date)}</td><td>${e(isQuote || isRfq ? r.validUntil : r.due)}</td><td>${e(r.reference || '—')}</td><td class="numeric">${money(t.net)}</td><td class="numeric">${money(t.tax)}</td><td class="numeric">${money(t.gross)}</td><td>${badge(r.status, r.status === 'cancelled' ? 'warn' : r.status === 'confirmed' || r.status === 'accepted' || r.status === 'fulfilled' ? 'good' : '')}</td>${isQuote || isRfq ? '' : `<td>${badge(billing, billing === 'Billed' ? 'good' : billing === 'Partly billed' ? 'plum' : '')}${(r.invoiceIds || []).length ? `<small class="secondary">${e((r.invoiceIds || []).join(', '))}</small>` : ''}</td><td>${badge(delivery, delivery === 'Delivered' || delivery === 'Received' ? 'good' : delivery.startsWith('Partly') ? 'plum' : '')}<small class="secondary">${done} / ${ordered}</small></td>`}${orderCustom.map(({field}) => `<td>${customFieldCell(r, field)}</td>`).join('')}</tr>`;
    }).join('') || `<tr><td colspan="${(isQuote || isRfq ? 9 : 11) + orderCustom.length}">No ${title.toLowerCase()} match these filters.</td></tr>`}</tbody></table></div>
    <div class="table-footer">A row opens its document. Quotations convert to orders; confirmed orders convert to invoices or bills and create deliveries or receipts. Cancelled documents can be deleted; posted invoices keep the audit trail.</div></section>`;
}

function dashboard(module) {
  const orders = ORDERS.filter((o) => o.module === module && !o.deleted);
  const quotes = (module === 'sales' ? QUOTES : RFQS).filter((q) => q.module === module);
  const open = orders.filter((o) => !['cancelled', 'fulfilled', 'invoiced', 'closed'].includes(o.status));
  const value = orders.filter((o) => o.status !== 'cancelled').reduce((n, o) => n + totals(o.lines).gross, 0);
  return `<div class="stats">
      ${`<section class="stat"><span class="stat-label">Open orders</span><strong class="value numeric">${open.length}</strong><small>Confirmed and not complete</small></section>`}
      ${`<section class="stat"><span class="stat-label">Order value</span><strong class="value numeric">${money(value)}</strong><small>Tax-exclusive lines plus tax</small></section>`}
      ${`<section class="stat"><span class="stat-label">${module === 'sales' ? 'Quotations' : 'RFQs'}</span><strong class="value numeric">${quotes.length}</strong><small>${quotes.filter((q) => q.status === 'sent').length} awaiting a reply</small></section>`}
      ${`<section class="stat"><span class="stat-label">Awaiting invoice</span><strong class="value numeric">${orders.filter((o) => o.status !== 'cancelled' && !o.invoiceId).length}</strong><small>Orders without an invoice or bill</small></section>`}
    </div>
    <div class="two-column">
      <section class="panel"><div class="panel-head"><h2>Recent ${module === 'sales' ? 'sales orders' : 'purchase orders'}</h2><button class="text-button" data-ord-tab="orders">Open register ↗</button></div>
        <div class="table-scroll"><table><thead><tr><th>Order</th><th>Party</th><th class="numeric">Gross</th><th>Status</th></tr></thead><tbody>${orders.slice(-5).reverse().map((o) => `<tr class="row-link" data-ord-open="${module}:order:${e(o.id)}"><td class="mono">${e(o.id)}</td><td>${e(o.party)}</td><td class="numeric">${money(totals(o.lines).gross)}</td><td>${badge(o.status)}</td></tr>`).join('') || '<tr><td colspan="4">No orders yet.</td></tr>'}</tbody></table></div></section>
      <section class="panel"><div class="panel-head"><h2>${module === 'sales' ? 'Quotations' : 'Requests for quotation'}</h2><button class="text-button" data-ord-tab="${module === 'sales' ? 'quotations' : 'rfqs'}">Open register ↗</button></div>
        <div class="table-scroll"><table><thead><tr><th>Number</th><th>Party</th><th class="numeric">Gross</th><th>Status</th></tr></thead><tbody>${quotes.slice(-5).reverse().map((q) => `<tr class="row-link" data-ord-open="${module}:${module === 'sales' ? 'quote' : 'rfq'}:${e(q.id)}"><td class="mono">${e(q.id)}</td><td>${e(q.party)}</td><td class="numeric">${money(totals(q.lines).gross)}</td><td>${badge(q.status)}</td></tr>`).join('') || '<tr><td colspan="4">Nothing here yet.</td></tr>'}</tbody></table></div></section>
    </div>`;
}

function lineRows(kind, lines, readonly = false) {
  return lines.map((l, i) => `<tr data-ord-line="${i}">
    <td>${readonly ? `${e(l.item)} · ${e(itemOf(l.item).name || '')}` : `<select data-ord-field="item" class="inline-input"><option value="">Choose item</option>${activeItems().map((it) => `<option value="${e(it.code)}" ${it.code === l.item ? 'selected' : ''}>${e(it.code)} · ${e(it.name)}</option>`).join('')}</select>`}</td>
    <td>${readonly ? e(l.account) : `<select data-ord-field="account" class="inline-input">${(kind === 'sales' ? chart.filter((a) => a.type === 'income' && a.active !== false) : chart.filter((a) => ['expense', 'asset', 'liability'].includes(a.type) && a.active !== false)).map((a) => `<option value="${a.code}" ${a.code === l.account ? 'selected' : ''}>${e(a.code)} · ${e(a.name)}</option>`).join('')}</select>`}</td>
    <td class="numeric">${readonly ? e(l.qty) : `<input class="numeric" data-ord-field="qty" value="${e(l.qty)}" inputmode="decimal">`}</td>
    <td class="numeric">${readonly ? money(l.price) : `<input class="numeric" data-ord-field="price" value="${e(l.price)}" inputmode="decimal">`}</td>
    <td class="numeric">${readonly ? e(l.tax) + '%' : `<input class="numeric" data-ord-field="tax" value="${e(l.tax)}" inputmode="decimal">`}</td>
    <td class="numeric">${money(lineNet(l))}</td><td class="numeric">${money(lineTax(l))}</td><td class="numeric">${money(lineNet(l) + lineTax(l))}</td>
    <td>${readonly ? '' : `<button type="button" class="text-button" data-ord-remove="${i}" ${lines.length === 1 ? 'disabled' : ''}>Remove</button>`}</td></tr>`).join('');
}

function invoiceOrderEditor(module, code) {
  const isQuote = (QUOTES.find((q) => q.id === code) || {}).id === code;
  const rec = isQuote ? QUOTES.find((q) => q.id === code) : ORDERS.find((o) => o.id === code);
  if (!rec) return `<section class="panel"><div class="panel-body"><p>Source document not found.</p><div class="related"><button class="button" data-ord-cancel>Back</button></div></div></section>`;
  const rows = rec.lines.map((l, index) => {
    const remaining = round2((Number(l.qty) || 0) - (Number(l.invoiced) || 0));
    return `<tr data-ord-inv-line="${index}"><td class="mono">${e(l.item)} · ${e(itemOf(l.item).name || '')}</td><td class="numeric">${l.qty}</td><td class="numeric">${l.invoiced || 0}</td><td class="numeric">${remaining}</td><td><input class="numeric" data-ord-inv-qty value="${remaining}" inputmode="decimal" aria-label="Invoice quantity for ${e(l.item)}"></td></tr>`;
  }).join('');
  return `<section class="panel"><div class="panel-head"><h2>Create ${module === 'sales' ? 'invoice' : 'bill'} from ${e(rec.id)}</h2><span class="badge">${isQuote ? 'Quotation' : 'Order'}</span></div>
    <form data-ord-invoice="${module}:${isQuote ? 'quote' : 'order'}:${e(rec.id)}" class="panel-body">
      <div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Item</th><th class="numeric">Ordered</th><th class="numeric">Already invoiced</th><th class="numeric">Remaining</th><th class="numeric">This invoice</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="related"><button class="button primary">Create draft ${module === 'sales' ? 'invoice' : 'bill'}</button><button type="button" class="button" data-ord-cancel>Cancel</button></div>
      <p class="form-note">Partial invoicing is allowed. The invoice is created as a draft in Accounting; posting remains a separate approval step. Quantities cannot exceed the remaining unbilled quantity.</p>
    </form></section>`;
}

function rfqResponses(rfq) {
  const rows = RFQ_RESPONSES.filter((r) => r.rfq === rfq.id);
  return `<div class="panel-body"><div class="section-title">Supplier responses</div><div class="table-scroll"><table><thead><tr><th>Response</th><th>Supplier</th><th>Date</th><th>Valid until</th><th class="numeric">Lead time</th><th class="numeric">Total</th><th>Status</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr><td class="mono">${e(r.id)}</td><td>${e(r.supplier)}</td><td>${e(r.date)}</td><td>${e(r.validUntil)}</td><td class="numeric">${r.leadTime} days</td><td class="numeric">${money(totals(r.lines).gross)}</td><td>${badge(r.status, r.status === 'awarded' ? 'good' : '')}</td><td>${r.status === 'received' && rfq.status !== 'converted' ? `<button type="button" class="text-button" data-ord-award="${e(r.id)}">Award</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="8">No supplier responses recorded.</td></tr>'}</tbody></table></div><div class="related">${rfq.status === 'sent' ? `<button type="button" class="button" data-ord-action="record-response">Record supplier response</button>` : ''}</div></div>`;
}

function rfqResponseEditor(code) {
  const rfq = RFQS.find((r) => r.id === code);
  if (!rfq) return `<section class="panel"><div class="panel-body"><p>RFQ not found.</p></div></section>`;
  const suppliers = PARTIES.filter((p) => p.type === 'supplier');
  return `<section class="panel"><div class="panel-head"><h2>Supplier response · ${e(rfq.id)}</h2><span class="badge">RFQ response</span></div>
    <form data-ord-rfq-response="${e(rfq.id)}" class="panel-body form-grid">
      <label>Supplier<select name="supplier" class="inline-input" required>${suppliers.map((p) => `<option>${e(p.name)}</option>`).join('')}</select></label>
      <label>Date<input name="date" type="date" value="${today}" required></label>
      <label>Valid until<input name="validUntil" type="date" value="2026-12-15" required></label>
      <label>Lead time (days)<input name="leadTime" inputmode="numeric" value="7"></label>
      <div class="wide"><div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Item</th><th class="numeric">Requested qty</th><th class="numeric">Quoted price</th><th class="numeric">Tax %</th></tr></thead><tbody>${rfq.lines.map((l, i) => `<tr data-ord-rfq-line="${i}"><td class="mono">${e(l.item)} · ${e(itemOf(l.item).name || '')}</td><td class="numeric">${l.qty}</td><td><input class="numeric" data-ord-rfq-price value="${e(l.price)}" inputmode="decimal" aria-label="Quoted price for ${e(l.item)}"></td><td><input class="numeric" data-ord-rfq-tax value="${e(l.tax)}" inputmode="decimal" aria-label="Tax rate for ${e(l.item)}"></td></tr>`).join('')}</tbody></table></div></div>
      <label class="wide">Notes<textarea name="notes" maxlength="200"></textarea></label>
      <div class="related"><button class="button primary">Save response</button><button type="button" class="button" data-ord-cancel>Cancel</button></div>
    </form></section>`;
}

function deliveryRecord(code) {
  const f = FULFILMENTS.find((x) => x.id === code);
  if (!f) return `<section class="panel"><div class="panel-body"><p>Fulfilment document not found.</p><div class="related"><button class="button" data-ord-cancel>Back to orders</button></div></div></section>`;
  return `<section class="panel"><div class="panel-head"><h2>${e(f.id)}</h2><div class="related"><span class="badge good">${e(f.status || 'posted')}</span><button type="button" class="icon-button" data-ord-print aria-label="Print" title="Print">${icon('printer')}</button></div></div>
    <div class="panel-body"><div class="record-summary"><div><small>Order</small>${e(f.order)}</div><div><small>Date</small>${e(f.date)}</div><div><small>Warehouse</small>${e(f.warehouse)}</div><div><small>Reference</small>${e(f.reference || '—')}</div><div><small>Type</small>${f.module === 'sales' ? 'Delivery' : 'Goods receipt'}</div></div>
    <div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Item</th><th class="numeric">Quantity</th><th>Batches</th></tr></thead><tbody>${f.lines.map((l) => `<tr><td>${e(l.item)} · ${e(itemOf(l.item).name || '')}</td><td class="numeric">${l.qty}</td><td class="mono">${(l.batches || []).length ? e(l.batches.join(', ')) : '—'}</td></tr>`).join('')}</tbody></table></div>
    <div class="related"><button class="button" data-ord-goto-order="${e(f.order)}">Open source order</button><button class="button" data-ord-cancel>Back</button></div></div></section>`;
}

export function editor(module, form, code) {
  if (form === 'delivery') return deliveryRecord(code);
  if (form === 'invoice-order') return invoiceOrderEditor(module, code);
  if (form === 'rfq-response') return rfqResponseEditor(code);
  const kind = form === 'quote' ? 'quote' : form === 'rfq' ? 'rfq' : form === 'fulfil' ? 'fulfil' : 'order';
  if (kind === 'fulfil') return fulfilEditor(module, code);
  const list = kind === 'quote' ? QUOTES : kind === 'rfq' ? RFQS : ORDERS;
  const rec = code ? list.find((r) => r.id === code && r.module === module) : null;
  const draft = rec || {id: '', module, party: '', date: today, due: '2026-12-30', validUntil: '2026-12-15', reference: '', description: '', status: 'draft', warehouse: 'WH-KHI', lines: [newLine(module)], source: 'manual'};
  const locked = rec ? draft.status !== 'draft' : false;
  const t = totals(draft.lines);
  const title = rec ? draft.id : kind === 'quote' ? 'New quotation' : kind === 'rfq' ? 'New request for quotation' : 'New order';
  const partyLabel = module === 'sales' ? 'Customer' : 'Supplier';
  const parties = PARTIES.filter((p) => p.type === (module === 'sales' ? 'customer' : 'supplier'));
  const actionMenu = rec
    ? `${kind === 'quote' && draft.status === 'sent' ? `<button type="button" data-ord-action="accept-quote">Accept quotation</button><button type="button" data-ord-action="reject-quote">Reject quotation</button>` : ''}
       ${kind === 'rfq' && draft.status === 'sent' ? `<button type="button" data-ord-action="record-response">Record supplier response</button><button type="button" data-ord-action="close-rfq">Close RFQ</button>` : ''}
       ${kind === 'quote' && draft.status === 'accepted' ? `<button type="button" data-ord-action="to-order">Convert to sales order</button><button type="button" data-ord-action="invoice-quote">Create invoice directly</button>` : ''}
       ${kind === 'rfq' && draft.status === 'closed' ? `<button type="button" data-ord-action="to-order">Convert to purchase order</button>` : ''}
       ${kind === 'order' && ['confirmed', 'partially fulfilled', 'fulfilled'].includes(draft.status) ? `<button type="button" data-ord-action="invoice">Create full ${module === 'sales' ? 'invoice' : 'bill'}</button><button type="button" data-ord-action="invoice-part">Partially ${module === 'sales' ? 'invoice' : 'bill'}</button>${['confirmed', 'partially fulfilled'].includes(draft.status) ? `<button type="button" data-ord-action="fulfil">${module === 'sales' ? 'Create delivery' : 'Create receipt'}</button>` : ''}` : ''}
       ${kind !== 'order' && draft.status !== 'cancelled' ? `<button type="button" data-ord-action="cancel">Cancel document</button>` : ''}
       ${kind === 'order' && draft.status === 'fulfilled' ? `<button type="button" data-ord-action="close-order">Close order</button>` : ''}
       ${kind === 'order' && draft.status !== 'cancelled' ? `<button type="button" data-ord-action="cancel">Cancel order</button>` : ''}
       ${draft.status === 'cancelled' ? `<button type="button" data-ord-action="delete">Delete</button>` : ''}`
    : '';
  return `<section class="panel"><div class="panel-head"><h2>${e(title)}</h2><div class="related"><span class="badge ${draft.status === 'cancelled' ? 'warn' : draft.status === 'confirmed' || draft.status === 'accepted' ? 'good' : ''}">${e(draft.status)}</span><button type="button" class="icon-button" data-ord-print aria-label="Print" title="Print">${icon('printer')}</button>${rec ? `<details class="form-menu"><summary class="icon-button">⋯</summary><div class="menu">${actionMenu}</div></details>` : ''}</div></div>
    ${locked ? `<div class="panel-body"><div class="callout"><strong>${e(draft.status)} document.</strong> The document is read-only. Its linked invoice or fulfilment documents carry the operational effect.</div>
      <div class="record-summary"><div><small>${partyLabel}</small>${e(draft.party)}</div><div><small>Date</small>${e(draft.date)}</div><div><small>${kind === 'order' ? 'Due' : 'Valid until'}</small>${e(kind === 'order' ? draft.due : draft.validUntil)}</div><div><small>Warehouse</small>${e(draft.warehouse || '—')}</div></div>
      ${draft.description ? `<p class="form-note">${e(draft.description)}</p>` : ''}${customFieldSummary(module === 'sales' ? 'Sales order' : 'Purchase order', draft)}
      <div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Item</th><th>Account</th><th class="numeric">Qty</th><th class="numeric">Price</th><th class="numeric">Tax %</th><th class="numeric">Net</th><th class="numeric">Tax</th><th class="numeric">Gross</th></tr></thead><tbody>${lineRows(module, draft.lines, true)}</tbody></table></div>
      <div class="record-summary"><div><small>Net</small>${money(t.net)}</div><div><small>Tax</small>${money(t.tax)}</div><div><small>Gross</small>${money(t.gross)}</div></div>${kind === 'rfq' ? rfqResponses(draft) : ''}</div>`
      : `<form data-ord-form="${module}:${kind}" data-form-def="${module === 'sales' ? 'Sales order' : 'Purchase order'}" class="panel-body form-grid">
        <input type="hidden" name="editingCode" value="${e(rec ? rec.id : '')}">
        <label>${partyLabel}<select name="party" class="inline-input" required><option value="">Choose a party</option>${parties.map((p) => `<option value="${e(p.name)}" ${p.name === draft.party ? 'selected' : ''}>${e(p.name)} · ${e(p.code)}</option>`).join('')}</select></label>
        <label>Date<input name="date" type="date" value="${e(docDate(draft.date))}" required></label>
        ${kind === 'order' ? `<label>Due date<input name="due" type="date" value="${e(draft.due || '2026-12-30')}" required></label><label>Warehouse<select name="warehouse" class="inline-input">${WAREHOUSES.map((w) => `<option value="${e(w.code)}" ${w.code === draft.warehouse ? 'selected' : ''}>${e(w.code)} · ${e(w.name)}</option>`).join('')}</select></label>` : `<label>Valid until<input name="validUntil" type="date" value="${e(draft.validUntil || '2026-12-15')}" required></label>`}
        <label>Reference<input name="reference" maxlength="40" value="${e(draft.reference || '')}"></label>
        <label class="wide">Description<textarea name="description" maxlength="200">${e(draft.description || '')}</textarea></label>
        <div class="wide"><div class="line-editor-heading"><h3>Lines</h3><button type="button" class="button" data-ord-add>Add line</button></div>
          <div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Item</th><th>Account</th><th class="numeric">Qty</th><th class="numeric">Price</th><th class="numeric">Tax %</th><th class="numeric">Net</th><th class="numeric">Tax</th><th class="numeric">Gross</th><th></th></tr></thead><tbody data-ord-lines>${lineRows(module, draft.lines)}</tbody><tfoot><tr><td colspan="5">Totals</td><td class="numeric" data-ord-net>${money(t.net)}</td><td class="numeric" data-ord-tax>${money(t.tax)}</td><td class="numeric" data-ord-gross>${money(t.gross)}</td><td></td></tr></tfoot></table></div></div>
        ${customFieldInputs(module === 'sales' ? 'Sales order' : 'Purchase order', rec || draft)}
        <div class="related"><button class="button primary">Save draft</button><button type="button" class="button" data-ord-confirm>${kind === 'quote' ? 'Save and send' : kind === 'rfq' ? 'Save and send' : 'Save and confirm'}</button><button type="button" class="button" data-ord-cancel>Cancel</button></div>
      </form>`}
    ${rec ? `<div class="panel-body"><div class="section-title">Document activity</div><div class="table-scroll"><table><thead><tr><th>When</th><th>Action</th><th>Detail</th></tr></thead><tbody>${AUDIT.filter((a) => a.id === rec.id).slice(-8).reverse().map((a) => `<tr><td>${e(a.at.replace('T', ' ').slice(0, 16))}</td><td>${e(a.action)}</td><td>${e(a.detail)}</td></tr>`).join('') || '<tr><td colspan="3">No activity yet.</td></tr>'}</tbody></table></div></div>` : ''}
    <div class="panel-body"><div class="table-footer">Prices are tax-exclusive. The order copies prices to the invoice; changing a price at invoicing requires an explicit reason. A confirmed order can be partially fulfilled and partially invoiced.</div></div></section>`;
}

function fulfilEditor(module, code) {
  const order = ORDERS.find((o) => o.id === code && o.module === module);
  if (!order) return `<section class="panel"><div class="panel-body"><p>Order not found.</p><div class="related"><button class="button" data-ord-cancel>Back to orders</button></div></div></section>`;
  const rows = order.lines.map((l, i) => {
    const remaining = round2((Number(l.qty) || 0) - (Number(l.fulfilled) || 0));
    return `<tr data-fulfil-line="${i}"><td class="mono">${e(l.item)} · ${e(itemOf(l.item).name || '')}</td><td class="numeric">${l.qty}</td><td class="numeric">${l.fulfilled || 0}</td><td class="numeric">${remaining}</td><td><input class="numeric" data-fulfil-qty value="${remaining}" inputmode="decimal" aria-label="Fulfil quantity for ${e(l.item)}"></td>${module === 'purchases' && batchPolicyOf(l.item) !== 'none' ? `<td><input type="date" data-fulfil-expiry aria-label="Expiry for ${e(l.item)}"></td>` : ''}</tr>`;
  }).join('');
  return `<section class="panel"><div class="panel-head"><h2>${module === 'sales' ? 'Delivery' : 'Goods receipt'} for ${e(order.id)}</h2><span class="badge">${e(order.party)}</span></div>
    <form data-ord-fulfil="${module}:${e(order.id)}" class="panel-body">
      <div class="form-grid"><label>Date<input name="date" type="date" value="${today}" required></label><label>Warehouse<select name="warehouse" class="inline-input">${WAREHOUSES.map((w) => `<option value="${e(w.code)}" ${w.code === order.warehouse ? 'selected' : ''}>${e(w.code)} · ${e(w.name)}</option>`).join('')}</select></label><label class="wide">Reference<input name="reference" value="${e(order.reference || order.id)}"></label></div>
      <div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Item</th><th class="numeric">Ordered</th><th class="numeric">Already fulfilled</th><th class="numeric">Remaining</th><th class="numeric">This document</th>${module === 'purchases' ? '<th>Batch expiry</th>' : ''}</tr></thead><tbody>${rows}</tbody></table></div>
      <div class="related"><button class="button primary">${module === 'sales' ? 'Issue stock' : 'Receive stock'}</button><button type="button" class="button" data-ord-cancel>Cancel</button></div>
      <p class="form-note">Partial fulfilment is allowed. Stock moves are recorded item by item, in batches when the item uses batch tracking.</p>
    </form></section>`;
}

function goBack(navigate, module, tab) { navigate({module, tab}); }

export function bind(render, notify, navigate, invoiceFromOrder, invoiceRows, dirty) {
  document.querySelectorAll('[data-ord-filter]').forEach((form) => {
    form.addEventListener('input', () => { const v = Object.fromEntries(new FormData(form)); F.q = v.q || ''; clearTimeout(form._t); form._t = setTimeout(() => render(), 160); });
    form.addEventListener('change', () => { const v = Object.fromEntries(new FormData(form)); F.q = v.q || ''; F.status = v.status || ''; render(); });
  });
  document.querySelector('[data-ord-reset]')?.addEventListener('click', () => { F.q = ''; F.status = ''; render(); });
  document.querySelectorAll('[data-ord-tab]').forEach((b) => b.addEventListener('click', () => navigate({module: F.module, tab: b.dataset.ordTab})));
  document.querySelectorAll('[data-ord-new]').forEach((b) => b.addEventListener('click', () => { const [module, form] = b.dataset.ordNew.split(':'); navigate({module, tab: form === 'quote' ? 'quotations' : form === 'rfq' ? 'rfqs' : 'orders', mode: 'editor', form, code: ''}); }));
  document.querySelectorAll('[data-ord-open]').forEach((tr) => tr.addEventListener('click', () => { const [module, kind, code] = tr.dataset.ordOpen.split(':'); navigate({module, tab: kind === 'quote' ? 'quotations' : kind === 'rfq' ? 'rfqs' : 'orders', mode: 'editor', form: kind, code}); }));
  document.querySelectorAll('[data-ord-open-fulfil]').forEach((tr) => tr.addEventListener('click', () => { const f = FULFILMENTS.find((x) => x.id === tr.dataset.ordOpenFulfil); if (!f) return; navigate({module: f.module, tab: f.module === 'sales' ? 'deliveries' : 'receipts', mode: 'editor', form: 'delivery', code: f.id}); }));
  document.querySelectorAll('[data-ord-goto-order]').forEach((b) => b.addEventListener('click', () => { const o = ORDERS.find((x) => x.id === b.dataset.ordGotoOrder); if (!o) return; navigate({module: o.module, tab: 'orders', mode: 'editor', form: 'order', code: o.id}); }));
  document.querySelectorAll('[data-ord-party-open]').forEach((tr) => tr.addEventListener('click', () => navigate({module: 'accounting', tab: 'parties', mode: 'editor', code: tr.dataset.ordPartyOpen})));
  document.querySelector('[data-ord-print]')?.addEventListener('click', () => {
    const code = new URLSearchParams(location.hash.slice(1)).get('code');
    const record = [...ORDERS, ...QUOTES, ...RFQS].find((entry) => entry.id === code);
    if (!record) { notify('Open a saved quotation, order or request before printing.'); return; }
    openPrintDialog({snapshot: buildOrderSnapshot(record), defaultAudience: 'party', onNotify: notify});
  });
  const form = document.querySelector('[data-ord-form]');
  if (form) {
    const [module, kind] = form.dataset.ordForm.split(':');
    const lines = () => [...form.querySelectorAll('[data-ord-line]')].map((tr) => ({
      item: (tr.querySelector('[data-ord-field=item]') || {}).value || '',
      account: (tr.querySelector('[data-ord-field=account]') || {}).value || '',
      qty: (tr.querySelector('[data-ord-field=qty]') || {}).value || '',
      price: (tr.querySelector('[data-ord-field=price]') || {}).value || '',
      tax: (tr.querySelector('[data-ord-field=tax]') || {}).value || '0',
    }));
    const capture = () => { const v = Object.fromEntries(new FormData(form)); return {...v, lines: lines()}; };
    const listOfKind = () => kind === 'quote' ? QUOTES : kind === 'rfq' ? RFQS : ORDERS;
    const persistDraft = (current) => {
      if (!current.party) { notify('Choose a party before adding or removing lines.'); return null; }
      if (!current.date) { notify('Choose the document date.'); return null; }
      const list = listOfKind();
      let rec = current.editingCode ? list.find((r) => r.id === current.editingCode) : null;
      if (!rec) {
        const prefix = kind === 'quote' ? 'SQ-2026-' : kind === 'rfq' ? 'RFQ-2026-' : module === 'sales' ? 'SO-2026-' : 'PO-2026-';
        rec = {id: nextId(prefix, list), module, party: current.party || '', date: current.date || today, due: current.due || '', validUntil: current.validUntil || '', reference: current.reference || '', description: current.description || '', warehouse: current.warehouse || 'WH-KHI', status: 'draft', lines: current.lines || [], invoiceId: '', source: 'manual'};
        list.push(rec);
        const hidden = form.querySelector('[name=editingCode]');
        if (hidden) hidden.value = rec.id;
      } else {
        Object.assign(rec, {party: current.party || rec.party, date: current.date || rec.date, due: current.due || rec.due, validUntil: current.validUntil || rec.validUntil, reference: current.reference || '', description: current.description || '', warehouse: current.warehouse || rec.warehouse, lines: current.lines});
      }
      return rec;
    };
    form.querySelector('[data-ord-add]')?.addEventListener('click', () => { const current = capture(); current.lines = (current.lines || []).concat([newLine(module)]); const rec = persistDraft(current); if (!rec) return; navigate({module, tab: kind === 'quote' ? 'quotations' : kind === 'rfq' ? 'rfqs' : 'orders', mode: 'editor', form: kind, code: rec.id}); });
    form.querySelectorAll('[data-ord-remove]').forEach((b) => b.addEventListener('click', () => { const current = capture(); if (current.lines.length <= 1) { notify('Keep at least one line.'); return; } current.lines = current.lines.filter((_, i) => i !== Number(b.dataset.ordRemove)); const rec = persistDraft(current); if (!rec) return; navigate({module, tab: kind === 'quote' ? 'quotations' : kind === 'rfq' ? 'rfqs' : 'orders', mode: 'editor', form: kind, code: rec.id}); }));
    form.addEventListener('input', (ev) => {
      if (!ev.target.matches('[data-ord-field=qty], [data-ord-field=price], [data-ord-field=tax]')) return;
      const tr = ev.target.closest('[data-ord-line]');
      const l = lines()[Number(tr.dataset.ordLine)];
      tr.querySelector('td:nth-child(6)').textContent = money(lineNet(l));
      tr.querySelector('td:nth-child(7)').textContent = money(lineTax(l));
      tr.querySelector('td:nth-child(8)').textContent = money(lineNet(l) + lineTax(l));
      const t = totals(lines());
      form.querySelector('[data-ord-net]').textContent = money(t.net);
      form.querySelector('[data-ord-tax]').textContent = money(t.tax);
      form.querySelector('[data-ord-gross]').textContent = money(t.gross);
    });
    form.addEventListener('change', (ev) => {
      if (!ev.target.matches('[data-ord-field=item]')) return;
      const tr = ev.target.closest('[data-ord-line]');
      const item = itemOf(ev.target.value);
      tr.querySelector('[data-ord-field=account]').value = accountFor(item.code, module);
      tr.querySelector('[data-ord-field=price]').value = String(item.salePrice || item.purchasePrice || 0);
      tr.querySelector('[data-ord-field=tax]').value = String(rateFor(item.code, module));
    });
    form.addEventListener('input', () => dirty && dirty(true));
    form.addEventListener('submit', (ev) => { ev.preventDefault(); save(form, module, kind, render, notify, navigate, '', dirty); });
    form.querySelector('[data-ord-confirm]')?.addEventListener('click', () => save(form, module, kind, render, notify, navigate, kind === 'order' ? 'confirmed' : 'sent', dirty));
    form.querySelector('[data-ord-cancel]')?.addEventListener('click', () => dirty && dirty(false));
  }
  const recCode = document.querySelector('[data-ord-form]')?.querySelector('[name=editingCode]')?.value || document.querySelector('.form-menu')?.closest('section')?.querySelector('.panel-head h2')?.textContent.trim() || '';
  document.querySelectorAll('[data-ord-action]').forEach((b) => b.addEventListener('click', () => {
    const action = b.dataset.ordAction;
    const list = QUOTES.concat(RFQS, ORDERS);
    const rec = list.find((r) => r.id === recCode);
    if (!rec) { notify('The document is not in the register.'); return; }
    if (action === 'save') { if (form) save(form, rec.module, docTypeOf(rec) === 'quotation' ? 'quote' : docTypeOf(rec) === 'rfq' ? 'rfq' : 'order', render, notify, navigate); return; }
    if (action === 'accept-quote') { if (rec.status !== 'sent') { notify('Only a sent quotation can be accepted.'); return; } rec.status = 'accepted'; audit('accept', rec.id, 'Quotation accepted'); notify(`${rec.id} accepted.`); render(); return; }
    if (action === 'reject-quote') { if (rec.status !== 'sent') { notify('Only a sent quotation can be rejected.'); return; } rec.status = 'rejected'; audit('reject', rec.id, 'Quotation rejected'); notify(`${rec.id} rejected.`); render(); return; }
    if (action === 'record-response') { navigate({module: rec.module, tab: 'rfqs', mode: 'editor', form: 'rfq-response', code: rec.id}); return; }
    if (action === 'close-rfq') { if (rec.status !== 'sent') { notify('Only a sent RFQ can be closed.'); return; } rec.status = 'closed'; audit('close', rec.id, 'RFQ closed'); notify(`${rec.id} closed.`); render(); return; }
    if (action === 'to-order') {
      if (rec.status !== 'accepted' && rec.status !== 'closed') { notify('Accept the quotation or close the RFQ before converting it.'); return; }
      const order = {...rec, id: nextId(rec.module === 'sales' ? 'SO-2026-' : 'PO-2026-', ORDERS), docType: 'order', status: 'draft', lines: rec.lines.map((l) => ({...l, fulfilled: 0, invoiced: 0})), quote: rec.id, invoiceId: '', invoiceIds: [], billed: [], source: docTypeOf(rec) === 'quotation' ? 'quotation' : 'rfq'};
      rec.status = 'converted';
      rec.convertedOrder = order.id;
      ORDERS.push(order);
      audit('to-order', order.id, `From ${rec.id}`);
      notify(`${order.id} created from ${rec.id}. Review and confirm it.`);
      navigate({module: rec.module, tab: 'orders', mode: 'editor', form: 'order', code: order.id}); return;
    }
    if (action === 'invoice' || action === 'invoice-quote') {
      reconcileInvoices(rec, invoiceRows);
      const available = rec.lines.map((l, index) => ({index, qty: round2((Number(l.qty) || 0) - (Number(l.invoiced) || 0))})).filter((x) => x.qty > 0.005);
      if (!available.length) { notify('Every line is already invoiced.'); return; }
      const id = createInvoiceFrom(rec, available, rec.module, invoiceFromOrder);
      notify(`${id} created as a draft ${rec.module === 'sales' ? 'invoice' : 'bill'}. Review it in Accounting.`);
      navigate({module: rec.module === 'sales' ? 'sales' : 'purchases', tab: rec.module === 'sales' ? 'invoices' : 'bills', mode: 'editor', form: 'invoice', code: id}); return;
    }
    if (action === 'invoice-part') {
      reconcileInvoices(rec, invoiceRows);
      if (!rec.lines.some((l) => (Number(l.qty) || 0) - (Number(l.invoiced) || 0) > 0.005)) { notify('Every line is already invoiced.'); return; }
      navigate({module: rec.module, tab: 'orders', mode: 'editor', form: 'invoice-order', code: rec.id}); return;
    }
    if (action === 'fulfil') {
      navigate({module: rec.module, tab: 'orders', mode: 'editor', form: 'fulfil', code: rec.id}); return;
    }
    if (action === 'cancel') {
      if (rec.status === 'converted') { notify('This document is already converted. Cancel the downstream order or invoice instead.'); return; }
      reconcileInvoices(rec, invoiceRows);
      if (rec.invoiceId) {
        const linked = invoiceRows ? invoiceRows(rec.module === 'sales' ? 'sales' : 'purchase').find((x) => x.id === rec.invoiceId) : null;
        if (!linked || linked.state === 'cancelled') rec.invoiceId = '';
      }
      if (rec.invoiceId) { notify(`Cancel ${rec.invoiceId} first; the order cannot be cancelled while an invoice or bill is linked.`); return; }
      if (rec.lines.some((l) => Number(l.fulfilled) > 0)) { notify('This order has stock fulfilment. Reverse those movements in Inventory before cancelling it.'); return; }
      rec.status = 'cancelled'; audit('cancel', rec.id, 'Cancelled'); notify(`${rec.id} cancelled.`); render(); return;
    }
    if (action === 'delete') {
      if (rec.status !== 'cancelled') { notify('Cancel the document before deleting it.'); return; }
      if ((rec.invoiceIds || []).length || rec.lines.some((l) => Number(l.fulfilled) > 0)) { notify('Linked invoices or fulfilment remain. Remove them before deleting the document.'); return; }
      rec.deleted = true; rec.deletedAt = '2026-11-30'; rec.deletedBy = 'A. Rehman'; rec.deletionReason = 'Logical deletion after cancellation';
      audit('delete', rec.id, 'Removed from ordinary registers; original and audit retained');
      notify(`${rec.id} removed from ordinary registers; its identity, source links and audit remain retained.`);
      navigate({module: rec.module, tab: 'orders'}); return;
    }
  }));
  const rfqForm = document.querySelector('[data-ord-rfq-response]');
  if (rfqForm) rfqForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!rfqForm.reportValidity()) return;
    const rfq = RFQS.find((r) => r.id === rfqForm.dataset.ordRfqResponse);
    if (!rfq) { notify('RFQ not found.'); return; }
    const v = Object.fromEntries(new FormData(rfqForm));
    const lines = [...rfqForm.querySelectorAll('[data-ord-rfq-line]')].map((tr, i) => ({index: i, item: rfq.lines[i].item, qty: rfq.lines[i].qty, price: tr.querySelector('[data-ord-rfq-price]').value, tax: Number(tr.querySelector('[data-ord-rfq-tax]').value) || 0}));
    if (lines.some((l) => Number(l.price) < 0 || Number(l.tax) < 0 || Number(l.tax) > 100)) { notify('Prices must be non-negative and tax must be 0–100.'); return; }
    const id = 'RFQR-2026-' + String(RFQ_RESPONSES.reduce((n, r) => Math.max(n, Number(String(r.id).split('-').pop()) || 0), 0) + 1).padStart(3, '0');
    RFQ_RESPONSES.push({id, rfq: rfq.id, supplier: v.supplier, date: v.date, validUntil: v.validUntil, leadTime: Number(v.leadTime) || 0, status: 'received', notes: v.notes || '', lines});
    audit('rfq-response', rfq.id, `${id} from ${v.supplier}`);
    notify('Supplier response recorded.'); navigate({module: 'purchases', tab: 'rfqs', mode: 'editor', form: 'rfq', code: rfq.id});
  });
  document.querySelectorAll('[data-ord-award]').forEach((b) => b.addEventListener('click', () => {
    const response = RFQ_RESPONSES.find((r) => r.id === b.dataset.ordAward);
    if (!response) return;
    const rfq = RFQS.find((r) => r.id === response.rfq);
    if (!rfq) return;
    if (rfq.status === 'converted') { notify('This RFQ has already been awarded.'); return; }
    const order = {...rfq, id: nextId('PO-2026-', ORDERS), docType: 'order', module: 'purchases', party: response.supplier, status: 'draft', due: response.validUntil || rfq.validUntil, lines: response.lines.map((l) => ({item: l.item, account: rfq.lines[l.index]?.account || accountFor(l.item, 'purchases'), qty: l.qty, price: l.price, discountType: '', discountValue: '', tax: l.tax, fulfilled: 0, invoiced: 0})), quote: rfq.id, invoiceId: '', invoiceIds: [], billed: [], source: 'rfq-response'};
    ORDERS.push(order);
    response.status = 'awarded';
    RFQ_RESPONSES.filter((r) => r.rfq === rfq.id && r.id !== response.id).forEach((r) => { r.status = 'rejected'; });
    rfq.status = 'converted';
    audit('award', rfq.id, `${response.id} → ${order.id}`);
    notify(`${order.id} created from ${response.id}. Review and confirm it.`);
    navigate({module: 'purchases', tab: 'orders', mode: 'editor', form: 'order', code: order.id});
  }));

  const invoiceForm = document.querySelector('[data-ord-invoice]');
  if (invoiceForm) invoiceForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!invoiceForm.reportValidity()) return;
    const [module, sourceType, code] = invoiceForm.dataset.ordInvoice.split(':');
    const rec = sourceType === 'quote' ? QUOTES.find((q) => q.id === code) : ORDERS.find((o) => o.id === code);
    if (!rec) { notify('Source document not found.'); return; }
    if (sourceType === 'order' && !['confirmed', 'partially fulfilled', 'fulfilled'].includes(rec.status)) { notify('Confirm the order before invoicing it.'); return; }
    const selected = [...invoiceForm.querySelectorAll('[data-ord-inv-line]')].map((tr) => ({index: Number(tr.dataset.ordInvLine), qty: Number(tr.querySelector('[data-ord-inv-qty]').value) || 0})).filter((x) => x.qty > 0);
    if (!selected.length) { notify('Enter at least one quantity to invoice.'); return; }
    const over = selected.find((x) => x.qty > (Number(rec.lines[x.index].qty) || 0) - (Number(rec.lines[x.index].invoiced) || 0) + 0.005);
    if (over) { notify(`The quantity for ${rec.lines[over.index].item} is more than the remaining unbilled quantity.`); return; }
    const id = createInvoiceFrom(rec, selected, module, invoiceFromOrder);
    notify(`${id} created as a draft ${module === 'sales' ? 'invoice' : 'bill'}. Review it in Accounting.`);
    navigate({module: module === 'sales' ? 'sales' : 'purchases', tab: module === 'sales' ? 'invoices' : 'bills', mode: 'editor', form: 'invoice', code: id});
  });

  const fulfil = document.querySelector('[data-ord-fulfil]');
  if (fulfil) {
    fulfil.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!fulfil.reportValidity()) return;
      const [module, id] = fulfil.dataset.ordFulfil.split(':');
      const order = ORDERS.find((o) => o.id === id && o.module === module);
      if (!order) { notify('Order not found.'); return; }
      const v = Object.fromEntries(new FormData(fulfil));
      if (!['confirmed', 'partially fulfilled', 'fulfilled'].includes(order.status)) { notify('Confirm the order before fulfilling it.'); return; }
      const dateProblem = postingProblem(v.date);
      if (dateProblem) { notify(dateProblem); return; }
      const moving = [...fulfil.querySelectorAll('[data-fulfil-line]')].map((tr) => ({line: order.lines[Number(tr.dataset.fulfilLine)], qty: Number(tr.querySelector('[data-fulfil-qty]').value) || 0, expiry: (tr.querySelector('[data-fulfil-expiry]') || {}).value || ''})).filter((x) => x.qty > 0);
      if (!moving.length) { notify('Enter a quantity to fulfil.'); return; }
      const over = moving.find((x) => x.qty > (Number(x.line.qty) || 0) - (Number(x.line.fulfilled) || 0) + 0.005);
      if (over) { notify(`The quantity for ${over.line.item} is more than the remaining order quantity.`); return; }
      const missingExpiry = moving.find((x) => module === 'purchases' && batchPolicyOf(x.line.item) === 'required' && !x.expiry);
      if (missingExpiry) { notify(`${missingExpiry.line.item} requires a batch expiry date.`); return; }
      const warehouse = v.warehouse || order.warehouse || 'WH-KHI';
      const batchSnapshot = BATCHES.map((b) => ({id: b.id, remaining: b.remaining, status: b.status}));
      const moveStart = STOCK_MOVES.length;
      const fulfilledSnapshot = order.lines.map((l) => Number(l.fulfilled) || 0);
      const fLines = [];
      try {
        for (const x of moving) {
          const batches = [];
          if (module === 'sales') {
            if (costingPolicy(x.line.item).includes('specific') || costingPolicy(x.line.item).includes('identification')) throw new Error(`Specific identification for ${x.line.item} requires an explicit batch; use the batch issue workflow.`);
            if (batchPolicyOf(x.line.item) !== 'none') {
              const picks = allocateBatches(x.line.item, warehouse, x.qty);
              const costs = batchIssueCost({item: x.line.item, warehouse, qty: x.qty, date: v.date, picks});
              for (const pick of costs) {
                batches.push(pick.batch);
                registerStockMovement({id: 'MV-' + String(8101 + STOCK_MOVES.length), date: v.date, type: 'issue', item: x.line.item, warehouse, qty: -pick.qty, unitCost: pick.unitCost, value: round2(-pick.value), costingPolicy: costingPolicy(x.line.item), source: 'Delivery note', sourceType: 'delivery-note', sourceDocument: id, reference: id, project: '', location: warehouse, reason: v.reference || '', batch: pick.batch, order: id, cogsAccount: itemAccountFor('cogs', x.line.item), inventoryAccount: itemAccountFor('inventory', x.line.item)});
              }
            } else {
              const valuation = issueValuation({item: x.line.item, warehouse, qty: x.qty, date: v.date});
              registerStockMovement({id: 'MV-' + String(8101 + STOCK_MOVES.length), date: v.date, type: 'issue', item: x.line.item, warehouse, qty: -x.qty, unitCost: valuation.unitCost, value: round2(-valuation.value), costingPolicy: valuation.method, source: 'Delivery note', sourceType: 'delivery-note', sourceDocument: id, reference: id, project: '', location: warehouse, reason: v.reference || '', batch: '', order: id, cogsAccount: itemAccountFor('cogs', x.line.item), inventoryAccount: itemAccountFor('inventory', x.line.item)});
            }
          } else {
            ensureOpeningBatches(x.line.item);
            let batch = '';
            if (batchPolicyOf(x.line.item) !== 'none') { batch = addBatch({item: x.line.item, warehouse, qty: x.qty, unitCost: Number(x.line.price) || averageCost(x.line.item), source: 'Purchase order', reference: id, received: v.date, expiry: x.expiry}).id; batches.push(batch); }
            registerStockMovement({id: 'MV-' + String(8101 + STOCK_MOVES.length), date: v.date, type: 'receipt', item: x.line.item, warehouse, qty: x.qty, unitCost: Number(x.line.price) || averageCost(x.line.item), value: round2((Number(x.line.price) || averageCost(x.line.item)) * x.qty), source: 'Goods receipt', sourceType: 'goods-receipt', sourceDocument: id, reference: id, project: '', location: warehouse, reason: v.reference || '', batch, order: id, inventoryAccount: itemAccountFor('inventory', x.line.item)});
          }
          x.line.fulfilled = round2((Number(x.line.fulfilled) || 0) + x.qty);
          fLines.push({item: x.line.item, qty: x.qty, batches});
        }
      } catch (error) {
        STOCK_MOVES.splice(moveStart);
        for (const b of BATCHES) { const snap = batchSnapshot.find((x) => x.id === b.id); if (snap) { b.remaining = snap.remaining; b.status = snap.status; } }
        order.lines.forEach((l, i) => { l.fulfilled = fulfilledSnapshot[i]; });
        notify(error.message); return;
      }
      const done = order.lines.every((l) => (Number(l.fulfilled) || 0) >= (Number(l.qty) || 0) - 0.005);
      order.status = done ? 'fulfilled' : 'partially fulfilled';
      const f = {id: nextId(module === 'sales' ? 'DN-2026-' : 'GRN-2026-', FULFILMENTS), order: id, module, date: v.date, warehouse, status: 'posted', lines: fLines, reference: v.reference || '', invoiceIds: []};
      FULFILMENTS.push(f);
      audit('fulfil', f.id, `${id}; ${moving.length} line${moving.length > 1 ? 's' : ''}`);
      notify(`${f.id} saved. ${module === 'sales' ? 'Stock issued' : 'Stock received'}; order status ${order.status}.`);
      navigate({module, tab: 'orders'}); return;
    });
  }
  document.querySelector('[data-ord-cancel]')?.addEventListener('click', () => navigate({module: F.module, tab: 'orders'}));
}

function save(form, module, kind, render, notify, navigate, statusOverride = '', dirty) {
  if (!form.reportValidity()) return;
  const v = Object.fromEntries(new FormData(form));
  const lines = [...form.querySelectorAll('[data-ord-line]')].map((tr) => ({
    item: (tr.querySelector('[data-ord-field=item]') || {}).value || '',
    account: (tr.querySelector('[data-ord-field=account]') || {}).value || '',
    qty: (tr.querySelector('[data-ord-field=qty]') || {}).value || '',
    price: (tr.querySelector('[data-ord-field=price]') || {}).value || '',
    tax: (tr.querySelector('[data-ord-field=tax]') || {}).value || '0',
  }));
  if (!v.party) { notify('Choose a party.'); return; }
  if (!v.date) { notify('Choose the document date.'); return; }
  if (kind !== 'order' && !v.validUntil) { notify('Choose the date the document is valid until.'); return; }
  if (kind !== 'order' && v.validUntil < v.date) { notify('Valid until cannot be before the document date.'); return; }
  if (kind === 'order' && v.due < v.date) { notify('Due date cannot be before the order date.'); return; }
  const dateProblem = postingProblem(v.date);
  if (dateProblem) { notify(dateProblem); return; }
  if (!lines.length) { notify('Add at least one line.'); return; }
  for (const l of lines) {
    if (!l.item || !ITEMS.some((i) => i.code === l.item)) { notify('Choose a valid item on every line.'); return; }
    if (Number(l.qty) <= 0) { notify(`Enter a quantity greater than zero for ${l.item}.`); return; }
    if (Number(l.price) < 0) { notify(`The price for ${l.item} cannot be negative.`); return; }
    if (Number(l.tax) < 0 || Number(l.tax) > 100) { notify(`The tax rate for ${l.item} must be between 0 and 100.`); return; }
  }
  const list = kind === 'quote' ? QUOTES : kind === 'rfq' ? RFQS : ORDERS;
  const editing = v.editingCode || '';
  let savedId = editing;
  if (editing) {
    const rec = list.find((r) => r.id === editing);
    if (!rec) { notify('The document is not in the register.'); return; }
    Object.assign(rec, {party: v.party, date: v.date, due: v.due || rec.due, validUntil: v.validUntil || rec.validUntil, reference: v.reference || '', description: v.description || '', warehouse: v.warehouse || rec.warehouse, status: statusOverride || rec.status, lines: lines.map((l, i) => ({...l, fulfilled: rec.lines[i]?.fulfilled || 0, invoiced: rec.lines[i]?.invoiced || 0})), custom: readCustomFields(form, module === 'sales' ? 'Sales order' : 'Purchase order', rec.custom || {})});
    audit('update', rec.id, 'Draft updated');
    notify(`${rec.id} updated.`);
  } else {
    const prefix = kind === 'quote' ? 'SQ-2026-' : kind === 'rfq' ? 'RFQ-2026-' : module === 'sales' ? 'SO-2026-' : 'PO-2026-';
    const id = nextId(prefix, list);
    savedId = id;
    list.push({id, docType: kind === 'quote' ? 'quotation' : kind === 'rfq' ? 'rfq' : 'order', module, party: v.party, date: v.date, due: v.due || '', validUntil: v.validUntil || '', reference: v.reference || '', description: v.description || '', warehouse: v.warehouse || 'WH-KHI', status: statusOverride || 'draft', lines: lines.map((l) => ({...l, fulfilled: 0, invoiced: 0})), invoiceId: '', invoiceIds: [], billed: [], source: 'manual', custom: readCustomFields(form, module === 'sales' ? 'Sales order' : 'Purchase order', {})});
    audit('create', id, 'Draft created');
    notify(`${id} saved as a draft.`);
  }
  if (dirty) dirty(false);
  navigate({module, tab: kind === 'quote' ? 'quotations' : kind === 'rfq' ? 'rfqs' : 'orders', mode: 'editor', form: kind, code: savedId});
}

export function view(module, tab = 'dashboard', invoiceRows) {
  const key = module + ':' + tab;
  if (F.tab !== key) { F.tab = key; F.q = ''; F.status = ''; }
  F.module = module;
  ORDERS.filter((o) => o.module === module && !o.deleted).forEach((o) => reconcileInvoices(o, invoiceRows));
  QUOTES.filter((q) => q.module === module && !q.deleted).forEach((q) => reconcileInvoices(q, invoiceRows));
  if (tab === 'quotations') return register(module, 'quote');
  if (tab === 'rfqs') return register(module, 'rfq');
  if (tab === 'orders') return register(module, 'order');
  if (tab === 'deliveries' || tab === 'receipts') {
    const rows = FULFILMENTS.filter((f) => f.module === module);
    return `<section class="panel"><div class="panel-head"><h2>${module === 'sales' ? 'Deliveries' : 'Goods receipts'}</h2><span class="badge">${rows.length}</span></div><div class="table-scroll"><table><thead><tr><th>Number</th><th>Order</th><th>Date</th><th>Warehouse</th><th>Reference</th><th class="numeric">Lines</th><th>Status</th></tr></thead><tbody>${rows.map((f) => `<tr class="row-link" data-ord-open-fulfil="${e(f.id)}"><td class="mono">${e(f.id)}</td><td>${e(f.order)}</td><td>${e(f.date)}</td><td>${e(f.warehouse)}</td><td>${e(f.reference || '—')}</td><td class="numeric">${f.lines.length}</td><td>${badge(f.status || 'posted', 'good')}</td></tr>`).join('') || '<tr><td colspan="7">No fulfilment documents yet.</td></tr>'}</tbody></table></div></section>`;
  }
  if (tab === 'parties') {
    const rows = PARTIES.filter((p) => p.type === (module === 'sales' ? 'customer' : 'supplier'));
    return `<section class="panel"><div class="panel-head"><h2>${module === 'sales' ? 'Customers' : 'Suppliers'}</h2><span class="badge">${rows.length}</span></div><div class="table-scroll"><table><thead><tr><th>Code</th><th>Party</th><th>Group</th><th>Terms</th><th>Status</th></tr></thead><tbody>${rows.map((p) => `<tr class="row-link" data-ord-party-open="${e(p.code)}"><td class="mono">${e(p.code)}</td><td>${e(p.name)}</td><td>${e(p.group)}</td><td>${p.terms} days</td><td>${badge(p.status, p.status === 'Hold' ? 'warn' : 'good')}</td></tr>`).join('')}</tbody></table></div><div class="table-footer">Party master is shared with Accounting. Open items, credit limits and statements are on Accounting → Parties.</div></section>`;
  }
  return dashboard(module);
}

/* Canonical command adapters for quotations and orders. They create drafts
   only; conversion, fulfilment, invoicing and posting remain separate. */
function commandResolveParty(value, module) {
  const party = PARTIES.find((p) => p.code === value || p.name === value);
  if (!party) throw new Error(`Unknown ${module === 'sales' ? 'customer' : 'supplier'} ${value}.`);
  if (party.type !== (module === 'sales' ? 'customer' : 'supplier')) throw new Error(`${party.name} is not a ${module === 'sales' ? 'customer' : 'supplier'}.`);
  return party;
}
function commandResolveLines(lines, module) {
  if (!Array.isArray(lines) || !lines.length) throw new Error('At least one line is required.');
  return lines.map((line) => {
    const item = ITEMS.find((i) => i.code === line.item || i.name === line.item);
    if (!item) throw new Error(`Unknown item ${line.item}.`);
    const qty = Number(line.qty), price = Number(line.price);
    if (!(qty > 0)) throw new Error(`Quantity for ${item.code} must be greater than zero.`);
    if (!(price >= 0)) throw new Error(`Price for ${item.code} must not be negative.`);
    const account = line.account || (module === 'sales' ? (item.income || '402001') : (item.tracked ? '204001' : (item.expense || '502001')));
    if (!chart.some((a) => a.code === account && a.active !== false)) throw new Error(`Unknown account ${account}.`);
    return {item: item.code, account, qty: String(qty), price: String(price), discountType: line.discountType || '', discountValue: String(line.discountValue || ''), tax: String(Number(line.tax) || 0)};
  });
}
export function commandQuote(payload) {
  const party = commandResolveParty(payload.party, 'sales');
  const lines = commandResolveLines(payload.lines, 'sales');
  const id = nextId('SQ-2026-', QUOTES);
  const record = {id, docType: 'quotation', module: 'sales', party: party.name, date: payload.date, validUntil: payload.validUntil || payload.date, reference: payload.reference || '', description: payload.description || '', status: 'draft', lines, source: 'canonical-command'};
  QUOTES.push(record);
  return {ok: true, status: 'draft', documents: [{type: 'quotation', id, state: 'draft'}], totals: {gross: totals(lines).gross}, message: `Quotation ${id} created as a draft.`};
}
export function commandSalesOrder(payload) {
  const party = commandResolveParty(payload.party, 'sales');
  const lines = commandResolveLines(payload.lines, 'sales');
  const id = nextId('SO-2026-', ORDERS);
  const record = {id, docType: 'order', module: 'sales', party: party.name, date: payload.date, due: payload.due || payload.date, reference: payload.reference || '', description: payload.description || '', status: 'draft', warehouse: payload.warehouse || 'WH-KHI', quote: payload.quote || '', lines: lines.map((l) => ({...l, fulfilled: 0, invoiced: 0})), invoiceId: '', invoiceIds: [], billed: [], source: 'canonical-command'};
  ORDERS.push(record);
  return {ok: true, status: 'draft', documents: [{type: 'sales-order', id, state: 'draft'}], totals: {gross: totals(record.lines).gross}, message: `Sales order ${id} created as a draft.`};
}
export function commandPurchaseOrder(payload) {
  const party = commandResolveParty(payload.party, 'purchases');
  const lines = commandResolveLines(payload.lines, 'purchases');
  const id = nextId('PO-2026-', ORDERS);
  const record = {id, docType: 'order', module: 'purchases', party: party.name, date: payload.date, due: payload.due || payload.date, reference: payload.reference || '', description: payload.description || '', status: 'draft', warehouse: payload.warehouse || 'WH-KHI', quote: '', lines: lines.map((l) => ({...l, fulfilled: 0, invoiced: 0})), invoiceId: '', invoiceIds: [], billed: [], source: 'canonical-command'};
  ORDERS.push(record);
  return {ok: true, status: 'draft', documents: [{type: 'purchase-order', id, state: 'draft'}], totals: {gross: totals(record.lines).gross}, message: `Purchase order ${id} created as a draft.`};
}
