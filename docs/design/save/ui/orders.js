// Selling and buying: quotations, RFQs, orders, fulfilment and conversion
// to the existing invoice/bill and inventory workflows. Session fixtures only.
import {escape as e} from './model.js';
import {ITEMS, PARTIES, TAX_RULES} from './accounting-model.js';
import {WAREHOUSES, STOCK_MOVES, addBatch, allocateBatches, batchPolicyOf, ensureOpeningBatches, averageCost} from './ops-model.js';

const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const badge = (t, k = '') => `<span class="badge ${k}">${e(t)}</span>`;
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const activeItems = () => ITEMS.filter((i) => (i.status || 'Active') !== 'Archived');
const itemOf = (code) => ITEMS.find((i) => i.code === code) || {};
const partyOf = (name) => PARTIES.find((p) => p.name === name) || {};
const today = '2026-11-30';

const AUDIT = [];
const audit = (action, id, detail = '') => AUDIT.push({at: new Date().toISOString(), action, id, detail, actor: 'A. Rehman'});
const nextId = (prefix, rows) => prefix + String(rows.reduce((n, r) => Math.max(n, Number(String(r.id || '').split('-').pop()) || 0), 1000) + 1);
const docDate = (value, fallback = today) => value || fallback;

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
function newLine(kind) {
  const item = activeItems().find((i) => i.tracked) || activeItems()[0] || {};
  return {item: item.code || '', account: accountFor(item.code, kind), qty: '1', price: String(item.salePrice || item.purchasePrice || 0), discountType: '', discountValue: '', tax: rateFor(item.code, kind)};
}

export const QUOTES = [
  {id: 'SQ-2026-1001', module: 'sales', party: 'Atlas Studio', date: '2026-11-05', validUntil: '2026-12-05', reference: 'Website refresh', description: 'Packaging and print support for the December launch.', status: 'accepted', lines: [{item: 'ITM-PACK', account: '402001', qty: '100', price: '42', discountType: '', discountValue: '', tax: 10}], source: 'manual'},
  {id: 'SQ-2026-1002', module: 'sales', party: 'Linden Design', date: '2026-11-12', validUntil: '2026-12-12', reference: 'Studio consumables', description: 'Printing ink for the studio.', status: 'sent', lines: [{item: 'ITM-INK', account: '402001', qty: '12', price: '620', discountType: '', discountValue: '', tax: 10}], source: 'manual'},
];
export const RFQS = [
  {id: 'RFQ-2026-1001', module: 'purchases', party: 'Willow Supplies', date: '2026-11-06', validUntil: '2026-11-20', reference: 'Carton restock', description: 'Request for carton pricing.', status: 'sent', lines: [{item: 'ITM-PACK', account: '502001', qty: '500', price: '24', discountType: '', discountValue: '', tax: 10}], source: 'manual'},
];
export const ORDERS = [
  {id: 'SO-2026-1001', module: 'sales', party: 'Atlas Studio', date: '2026-11-08', due: '2026-12-08', reference: 'Website refresh', description: 'Confirmed packaging order.', status: 'confirmed', warehouse: 'WH-KHI', quote: 'SQ-2026-1001', lines: [{item: 'ITM-PACK', account: '402001', qty: '100', price: '42', discountType: '', discountValue: '', tax: 10, fulfilled: 0, invoiced: 0}], invoiceId: '', source: 'quotation'},
  {id: 'PO-2026-1001', module: 'purchases', party: 'Willow Supplies', date: '2026-11-10', due: '2026-12-10', reference: 'Carton restock', description: 'Purchase order for cartons.', status: 'confirmed', warehouse: 'WH-KHI', quote: 'RFQ-2026-1001', lines: [{item: 'ITM-PACK', account: '502001', qty: '300', price: '24', discountType: '', discountValue: '', tax: 10, fulfilled: 0, invoiced: 0}], invoiceId: '', source: 'rfq'},
];
export const FULFILMENTS = [];

const F = {q: '', status: '', module: 'sales'};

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
  return `<form class="filterbar" data-ord-filter="${module}:${kind}">
      <label>Search<input type="search" name="q" value="${e(F.q)}" placeholder="Number, party or reference"></label>
      <label>Status<select name="status"><option value="">All states</option>${['draft', 'sent', 'accepted', 'confirmed', 'partially fulfilled', 'fulfilled', 'invoiced', 'closed', 'rejected', 'cancelled'].map((s) => `<option value="${s}" ${F.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <button class="button" type="button" data-ord-reset>Reset</button>
    </form>
    <section class="panel"><div class="panel-head"><h2>${title}</h2><div class="related"><span class="badge">${rows.length} of ${(kind === 'quote' ? QUOTES : kind === 'rfq' ? RFQS : ORDERS).filter((r) => r.module === module).length}</span><button class="button primary" data-ord-new="${module}:${newForm}">New ${isQuote ? 'quotation' : isRfq ? 'RFQ' : 'order'}</button><button class="button" data-export-table>Export CSV</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Number</th><th>Party</th><th>Date</th><th>${isQuote || isRfq ? 'Valid until' : 'Due'}</th><th>Reference</th><th class="numeric">Net</th><th class="numeric">Tax</th><th class="numeric">Gross</th><th>Status</th>${isQuote || isRfq ? '' : '<th>Invoiced</th><th>Fulfilment</th>'}</tr></thead>
    <tbody>${rows.map((r) => {
      const t = totals(r.lines);
      const ordered = r.lines.reduce((n, l) => n + (Number(l.qty) || 0), 0);
      const done = r.lines.reduce((n, l) => n + (Number(l.fulfilled) || 0), 0);
      return `<tr class="row-link" data-ord-open="${module}:${kind}:${e(r.id)}"><td class="mono">${e(r.id)}</td><td>${e(r.party)}</td><td>${e(r.date)}</td><td>${e(isQuote || isRfq ? r.validUntil : r.due)}</td><td>${e(r.reference || '—')}</td><td class="numeric">${money(t.net)}</td><td class="numeric">${money(t.tax)}</td><td class="numeric">${money(t.gross)}</td><td>${badge(r.status, r.status === 'cancelled' ? 'warn' : r.status === 'confirmed' || r.status === 'accepted' || r.status === 'fulfilled' ? 'good' : '')}</td>${isQuote || isRfq ? '' : `<td>${r.invoiceId ? badge(r.invoiceId) : '—'}</td><td class="numeric">${done} / ${ordered}</td>`}</tr>`;
    }).join('') || `<tr><td colspan="${isQuote || isRfq ? 9 : 11}">No ${title.toLowerCase()} match these filters.</td></tr>`}</tbody></table></div>
    <div class="table-footer">A row opens its document. Quotations convert to orders; confirmed orders convert to invoices or bills and create deliveries or receipts. Cancelled documents can be deleted; posted invoices keep the audit trail.</div></section>`;
}

function dashboard(module) {
  const orders = ORDERS.filter((o) => o.module === module);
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
    <td>${readonly ? e(l.account) : `<select data-ord-field="account" class="inline-input">${(kind === 'sales' ? ['402001'] : ['502001', '204001', '103001']).map((code) => `<option value="${code}" ${code === l.account ? 'selected' : ''}>${e(code)}</option>`).join('')}</select>`}</td>
    <td class="numeric">${readonly ? e(l.qty) : `<input class="numeric" data-ord-field="qty" value="${e(l.qty)}" inputmode="decimal">`}</td>
    <td class="numeric">${readonly ? money(l.price) : `<input class="numeric" data-ord-field="price" value="${e(l.price)}" inputmode="decimal">`}</td>
    <td class="numeric">${readonly ? e(l.tax) + '%' : `<input class="numeric" data-ord-field="tax" value="${e(l.tax)}" inputmode="decimal">`}</td>
    <td class="numeric">${money(lineNet(l))}</td><td class="numeric">${money(lineTax(l))}</td><td class="numeric">${money(lineNet(l) + lineTax(l))}</td>
    <td>${readonly ? '' : `<button type="button" class="text-button" data-ord-remove="${i}" ${lines.length === 1 ? 'disabled' : ''}>Remove</button>`}</td></tr>`).join('');
}

export function editor(module, form, code) {
  const kind = form === 'quote' ? 'quote' : form === 'rfq' ? 'rfq' : form === 'fulfil' ? 'fulfil' : 'order';
  if (kind === 'fulfil') return fulfilEditor(module, code);
  const list = kind === 'quote' ? QUOTES : kind === 'rfq' ? RFQS : ORDERS;
  const rec = code ? list.find((r) => r.id === code && r.module === module) : null;
  const draft = rec || {id: '', module, party: '', date: today, due: '2026-12-30', validUntil: '2026-12-15', reference: '', description: '', status: 'draft', warehouse: 'WH-KHI', lines: [newLine(module)], source: 'manual'};
  const locked = rec ? !['draft', 'sent'].includes(draft.status) && kind !== 'order' || rec && !['draft'].includes(draft.status) && kind === 'order' : false;
  const t = totals(draft.lines);
  const title = rec ? draft.id : kind === 'quote' ? 'New quotation' : kind === 'rfq' ? 'New request for quotation' : 'New order';
  const partyLabel = module === 'sales' ? 'Customer' : 'Supplier';
  const parties = PARTIES.filter((p) => p.type === (module === 'sales' ? 'customer' : 'supplier'));
  const actionMenu = rec
    ? `${locked ? '' : `<button type="button" data-ord-action="save">Save draft</button><button type="button" data-ord-action="confirm">${kind === 'quote' ? 'Mark as sent' : kind === 'rfq' ? 'Mark as sent' : 'Confirm order'}</button>`}
       ${kind === 'quote' && draft.status === 'accepted' ? `<button type="button" data-ord-action="to-order">Convert to sales order</button>` : ''}
       ${kind === 'rfq' && draft.status === 'closed' ? `<button type="button" data-ord-action="to-order">Convert to purchase order</button>` : ''}
       ${kind === 'order' && ['confirmed', 'partially fulfilled', 'fulfilled'].includes(draft.status) ? `<button type="button" data-ord-action="invoice">Create ${module === 'sales' ? 'invoice' : 'bill'}</button>${['confirmed', 'partially fulfilled'].includes(draft.status) ? `<button type="button" data-ord-action="fulfil">${module === 'sales' ? 'Create delivery' : 'Create receipt'}</button>` : ''}` : ''}
       ${kind === 'order' && draft.status !== 'cancelled' ? `<button type="button" data-ord-action="cancel">Cancel order</button>` : ''}
       ${draft.status === 'cancelled' ? `<button type="button" data-ord-action="delete">Delete</button>` : ''}`
    : '';
  return `<section class="panel"><div class="panel-head"><h2>${e(title)}</h2><div class="related"><span class="badge ${draft.status === 'cancelled' ? 'warn' : draft.status === 'confirmed' || draft.status === 'accepted' ? 'good' : ''}">${e(draft.status)}</span><button type="button" class="icon-button" data-ord-print aria-label="Print" title="Print">Print</button>${rec ? `<details class="form-menu"><summary class="icon-button">⋯</summary><div class="menu">${actionMenu}</div></details>` : ''}</div></div>
    ${locked ? `<div class="panel-body"><div class="callout"><strong>${e(draft.status)} document.</strong> The document is read-only. Its linked invoice or fulfilment documents carry the operational effect.</div>
      <div class="record-summary"><div><small>${partyLabel}</small>${e(draft.party)}</div><div><small>Date</small>${e(draft.date)}</div><div><small>${kind === 'order' ? 'Due' : 'Valid until'}</small>${e(kind === 'order' ? draft.due : draft.validUntil)}</div><div><small>Warehouse</small>${e(draft.warehouse || '—')}</div></div>
      ${draft.description ? `<p class="form-note">${e(draft.description)}</p>` : ''}
      <div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Item</th><th>Account</th><th class="numeric">Qty</th><th class="numeric">Price</th><th class="numeric">Tax %</th><th class="numeric">Net</th><th class="numeric">Tax</th><th class="numeric">Gross</th></tr></thead><tbody>${lineRows(module, draft.lines, true)}</tbody></table></div>
      <div class="record-summary"><div><small>Net</small>${money(t.net)}</div><div><small>Tax</small>${money(t.tax)}</div><div><small>Gross</small>${money(t.gross)}</div></div></div>`
      : `<form data-ord-form="${module}:${kind}" class="panel-body form-grid">
        <input type="hidden" name="editingCode" value="${e(rec ? rec.id : '')}">
        <label>${partyLabel}<select name="party" class="inline-input" required><option value="">Choose a party</option>${parties.map((p) => `<option value="${e(p.name)}" ${p.name === draft.party ? 'selected' : ''}>${e(p.name)} · ${e(p.code)}</option>`).join('')}</select></label>
        <label>Date<input name="date" type="date" value="${e(docDate(draft.date))}" required></label>
        ${kind === 'order' ? `<label>Due date<input name="due" type="date" value="${e(draft.due || '2026-12-30')}" required></label><label>Warehouse<select name="warehouse" class="inline-input">${WAREHOUSES.map((w) => `<option value="${e(w.code)}" ${w.code === draft.warehouse ? 'selected' : ''}>${e(w.code)} · ${e(w.name)}</option>`).join('')}</select></label>` : `<label>Valid until<input name="validUntil" type="date" value="${e(draft.validUntil || '2026-12-15')}" required></label>`}
        <label>Reference<input name="reference" maxlength="40" value="${e(draft.reference || '')}"></label>
        <label class="wide">Description<textarea name="description" maxlength="200">${e(draft.description || '')}</textarea></label>
        <div class="wide"><div class="line-editor-heading"><h3>Lines</h3><button type="button" class="button" data-ord-add>Add line</button></div>
          <div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Item</th><th>Account</th><th class="numeric">Qty</th><th class="numeric">Price</th><th class="numeric">Tax %</th><th class="numeric">Net</th><th class="numeric">Tax</th><th class="numeric">Gross</th><th></th></tr></thead><tbody data-ord-lines>${lineRows(module, draft.lines)}</tbody><tfoot><tr><td colspan="5">Totals</td><td class="numeric" data-ord-net>${money(t.net)}</td><td class="numeric" data-ord-tax>${money(t.tax)}</td><td class="numeric" data-ord-gross>${money(t.gross)}</td><td></td></tr></tfoot></table></div></div>
        <div class="related"><button class="button primary">Save draft</button><button type="button" class="button" data-ord-cancel>Cancel</button></div>
      </form>`}
    <div class="panel-body"><div class="table-footer">Prices are tax-exclusive. The order copies prices to the invoice; changing a price at invoicing requires an explicit reason. A confirmed order can be partially fulfilled and partially invoiced.</div></div></section>`;
}

function fulfilEditor(module, code) {
  const order = ORDERS.find((o) => o.id === code && o.module === module);
  if (!order) return `<section class="panel"><div class="panel-body"><p>Order not found.</p><div class="related"><button class="button" data-ord-cancel>Back to orders</button></div></div></section>`;
  const rows = order.lines.map((l, i) => {
    const remaining = round2((Number(l.qty) || 0) - (Number(l.fulfilled) || 0));
    return `<tr data-fulfil-line="${i}"><td class="mono">${e(l.item)} · ${e(itemOf(l.item).name || '')}</td><td class="numeric">${l.qty}</td><td class="numeric">${l.fulfilled || 0}</td><td class="numeric">${remaining}</td><td><input class="numeric" data-fulfil-qty value="${remaining}" inputmode="decimal" aria-label="Fulfil quantity for ${e(l.item)}"></td></tr>`;
  }).join('');
  return `<section class="panel"><div class="panel-head"><h2>${module === 'sales' ? 'Delivery' : 'Goods receipt'} for ${e(order.id)}</h2><span class="badge">${e(order.party)}</span></div>
    <form data-ord-fulfil="${module}:${e(order.id)}" class="panel-body">
      <div class="form-grid"><label>Date<input name="date" type="date" value="${today}" required></label><label>Warehouse<select name="warehouse" class="inline-input">${WAREHOUSES.map((w) => `<option value="${e(w.code)}" ${w.code === order.warehouse ? 'selected' : ''}>${e(w.code)} · ${e(w.name)}</option>`).join('')}</select></label><label class="wide">Reference<input name="reference" value="${e(order.reference || order.id)}"></label></div>
      <div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Item</th><th class="numeric">Ordered</th><th class="numeric">Already fulfilled</th><th class="numeric">Remaining</th><th class="numeric">This document</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="related"><button class="button primary">${module === 'sales' ? 'Issue stock' : 'Receive stock'}</button><button type="button" class="button" data-ord-cancel>Cancel</button></div>
      <p class="form-note">Partial fulfilment is allowed. Stock moves are recorded item by item, in batches when the item uses batch tracking.</p>
    </form></section>`;
}

function goBack(navigate, module, tab) { navigate({module, tab}); }

export function bind(render, notify, navigate, invoiceFromOrder, invoiceRows) {
  document.querySelectorAll('[data-ord-filter]').forEach((form) => {
    form.addEventListener('input', () => { const v = Object.fromEntries(new FormData(form)); F.q = v.q || ''; clearTimeout(form._t); form._t = setTimeout(() => render(), 160); });
    form.addEventListener('change', () => { const v = Object.fromEntries(new FormData(form)); F.q = v.q || ''; F.status = v.status || ''; render(); });
  });
  document.querySelector('[data-ord-reset]')?.addEventListener('click', () => { F.q = ''; F.status = ''; render(); });
  document.querySelectorAll('[data-ord-tab]').forEach((b) => b.addEventListener('click', () => navigate({module: F.module, tab: b.dataset.ordTab})));
  document.querySelectorAll('[data-ord-new]').forEach((b) => b.addEventListener('click', () => { const [module, form] = b.dataset.ordNew.split(':'); navigate({module, tab: form === 'quote' ? 'quotations' : form === 'rfq' ? 'rfqs' : 'orders', mode: 'editor', form, code: ''}); }));
  document.querySelectorAll('[data-ord-open]').forEach((tr) => tr.addEventListener('click', () => { const [module, kind, code] = tr.dataset.ordOpen.split(':'); navigate({module, tab: kind === 'quote' ? 'quotations' : kind === 'rfq' ? 'rfqs' : 'orders', mode: 'editor', form: kind, code}); }));
  document.querySelector('[data-ord-print]')?.addEventListener('click', () => window.print());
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
    form.querySelector('[data-ord-add]')?.addEventListener('click', () => { const current = capture(); current.lines = (current.lines || []).concat([newLine(module)]); const rec = persistDraft(current); navigate({module, tab: kind === 'quote' ? 'quotations' : kind === 'rfq' ? 'rfqs' : 'orders', mode: 'editor', form: kind, code: rec.id}); });
    form.querySelectorAll('[data-ord-remove]').forEach((b) => b.addEventListener('click', () => { const current = capture(); if (current.lines.length <= 1) { notify('Keep at least one line.'); return; } current.lines = current.lines.filter((_, i) => i !== Number(b.dataset.ordRemove)); const rec = persistDraft(current); navigate({module, tab: kind === 'quote' ? 'quotations' : kind === 'rfq' ? 'rfqs' : 'orders', mode: 'editor', form: kind, code: rec.id}); }));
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
    form.addEventListener('submit', (ev) => { ev.preventDefault(); save(form, module, kind, render, notify, navigate); });
  }
  const recCode = document.querySelector('[data-ord-form]')?.querySelector('[name=editingCode]')?.value || document.querySelector('.form-menu')?.closest('section')?.querySelector('.panel-head h2')?.textContent.trim() || '';
  document.querySelectorAll('[data-ord-action]').forEach((b) => b.addEventListener('click', () => {
    const action = b.dataset.ordAction;
    const list = QUOTES.concat(RFQS, ORDERS);
    const rec = list.find((r) => r.id === recCode);
    if (!rec) { notify('The document is not in the register.'); return; }
    if (action === 'save') { if (form) save(form, rec.module, rec.id.startsWith('SQ') ? 'quote' : rec.id.startsWith('RFQ') ? 'rfq' : 'order', render, notify, navigate); return; }
    if (action === 'confirm') {
      if (!rec.lines.length) { notify('Add at least one line.'); return; }
      rec.status = rec.id.startsWith('SQ') ? 'accepted' : rec.id.startsWith('RFQ') ? 'closed' : 'confirmed';
      audit('confirm', rec.id, `Status ${rec.status}`);
      notify(`${rec.id} marked ${rec.status}.`);
      render(); return;
    }
    if (action === 'to-order') {
      if (rec.status !== 'accepted' && rec.status !== 'closed') { notify('Accept the quotation or close the RFQ before converting it.'); return; }
      const order = {...rec, id: nextId(rec.module === 'sales' ? 'SO-2026-' : 'PO-2026-', ORDERS), status: 'draft', lines: rec.lines.map((l) => ({...l, fulfilled: 0, invoiced: 0})), quote: rec.id, invoiceId: '', source: rec.id.startsWith('SQ') ? 'quotation' : 'rfq'};
      ORDERS.push(order);
      audit('to-order', order.id, `From ${rec.id}`);
      notify(`${order.id} created from ${rec.id}. Review and confirm it.`);
      navigate({module: rec.module, tab: 'orders', mode: 'editor', form: 'order', code: order.id}); return;
    }
    if (action === 'invoice') {
      const remaining = rec.lines.filter((l) => (Number(l.qty) || 0) > (Number(l.invoiced) || 0));
      if (!remaining.length) { notify('Every ordered line is already invoiced.'); return; }
      const lines = remaining.map((l) => ({item: l.item, account: l.account || accountFor(l.item, rec.module), qty: round2((Number(l.qty) || 0) - (Number(l.invoiced) || 0)), price: l.price, discountType: l.discountType || '', discountValue: l.discountValue || '', tax: l.tax}));
      const id = invoiceFromOrder({kind: rec.module === 'sales' ? 'sales' : 'purchase', party: rec.party, date: today, due: rec.due || '2026-12-30', reference: rec.id, description: `Converted from ${rec.id}. ${rec.description || ''}`.trim(), lines, order: rec.id});
      rec.invoiceId = id;
      rec.lines = rec.lines.map((l) => ({...l, invoiced: l.qty}));
      audit('invoice', rec.id, `Created ${id}`);
      notify(`${id} created as a draft ${rec.module === 'sales' ? 'invoice' : 'bill'}. Review it in Accounting.`);
      navigate({module: 'accounting', tab: rec.module === 'sales' ? 'sales-invoices' : 'purchase-invoices', mode: 'editor', form: 'invoice', code: id}); return;
    }
    if (action === 'fulfil') {
      navigate({module: rec.module, tab: 'orders', mode: 'editor', form: 'fulfil', code: rec.id}); return;
    }
    if (action === 'cancel') {
      if (rec.invoiceId) {
        const linked = invoiceRows ? invoiceRows(rec.module === 'sales' ? 'sales' : 'purchase').find((x) => x.id === rec.invoiceId) : null;
        if (!linked || linked.state === 'cancelled') rec.invoiceId = '';
      }
      if (rec.invoiceId) { notify(`Cancel ${rec.invoiceId} first; the order cannot be cancelled while an invoice or bill is linked.`); return; }
      if (rec.lines.some((l) => Number(l.fulfilled) > 0)) { notify('This order has stock fulfilment. Reverse those movements in Inventory before cancelling it.'); return; }
      rec.status = 'cancelled'; audit('cancel', rec.id, 'Cancelled'); notify(`${rec.id} cancelled.`); render(); return;
    }
    if (action === 'delete') {
      const arr = rec.id.startsWith('SQ') ? QUOTES : rec.id.startsWith('RFQ') ? RFQS : ORDERS;
      const i = arr.findIndex((r) => r.id === rec.id);
      if (i >= 0) arr.splice(i, 1);
      audit('delete', rec.id, 'Deleted; audit retained');
      notify(`${rec.id} deleted; the audit record remains.`);
      navigate({module: rec.module, tab: 'orders'}); return;
    }
  }));
  const fulfil = document.querySelector('[data-ord-fulfil]');
  if (fulfil) {
    fulfil.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!fulfil.reportValidity()) return;
      const [module, id] = fulfil.dataset.ordFulfil.split(':');
      const order = ORDERS.find((o) => o.id === id && o.module === module);
      if (!order) { notify('Order not found.'); return; }
      if (order.status === 'cancelled' || order.invoiceId) { notify('A cancelled or invoiced order cannot be fulfilled here.'); return; }
      const v = Object.fromEntries(new FormData(fulfil));
      const moving = [...fulfil.querySelectorAll('[data-fulfil-line]')].map((tr) => ({line: order.lines[Number(tr.dataset.fulfilLine)], qty: Number(tr.querySelector('[data-fulfil-qty]').value) || 0})).filter((x) => x.qty > 0);
      if (!moving.length) { notify('Enter a quantity to fulfil.'); return; }
      const over = moving.find((x) => x.qty > (Number(x.line.qty) || 0) - (Number(x.line.fulfilled) || 0) + 0.005);
      if (over) { notify(`The quantity for ${over.line.item} is more than the remaining order quantity.`); return; }
      const warehouse = v.warehouse || order.warehouse || 'WH-KHI';
      try {
        for (const x of moving) {
          if (module === 'sales') {
            if (batchPolicyOf(x.line.item) !== 'none') {
              const picks = allocateBatches(x.line.item, warehouse, x.qty);
              for (const pick of picks) STOCK_MOVES.push({id: 'MV-' + String(8101 + STOCK_MOVES.length), date: v.date, type: 'issue', item: x.line.item, warehouse, qty: -pick.qty, unitCost: pick.unitCost, value: round2(-pick.unitCost * pick.qty), source: 'Sales order', reference: id, project: '', location: warehouse, reason: v.reference || '', batch: pick.batch, order: id});
            } else {
              const cost = averageCost(x.line.item);
              STOCK_MOVES.push({id: 'MV-' + String(8101 + STOCK_MOVES.length), date: v.date, type: 'issue', item: x.line.item, warehouse, qty: -x.qty, unitCost: cost, value: round2(-cost * x.qty), source: 'Sales order', reference: id, project: '', location: warehouse, reason: v.reference || '', batch: '', order: id});
            }
          } else {
            ensureOpeningBatches(x.line.item);
            let batch = '';
            if (batchPolicyOf(x.line.item) !== 'none') batch = addBatch({item: x.line.item, warehouse, qty: x.qty, unitCost: Number(x.line.price) || averageCost(x.line.item), source: 'Purchase order', reference: id, received: v.date}).id;
            STOCK_MOVES.push({id: 'MV-' + String(8101 + STOCK_MOVES.length), date: v.date, type: 'receipt', item: x.line.item, warehouse, qty: x.qty, unitCost: Number(x.line.price) || averageCost(x.line.item), value: round2((Number(x.line.price) || averageCost(x.line.item)) * x.qty), source: 'Purchase order', reference: id, project: '', location: warehouse, reason: v.reference || '', batch, order: id});
          }
          x.line.fulfilled = round2((Number(x.line.fulfilled) || 0) + x.qty);
        }
      } catch (error) { notify(error.message); return; }
      const done = order.lines.every((l) => (Number(l.fulfilled) || 0) >= (Number(l.qty) || 0) - 0.005);
      order.status = done ? 'fulfilled' : 'partially fulfilled';
      const f = {id: nextId(module === 'sales' ? 'DN-2026-' : 'GRN-2026-', FULFILMENTS), order: id, module, date: v.date, warehouse, lines: moving.map((x) => ({item: x.line.item, qty: x.qty, batch: ''})), reference: v.reference || ''};
      FULFILMENTS.push(f);
      audit('fulfil', f.id, `${id}; ${moving.length} line${moving.length > 1 ? 's' : ''}`);
      notify(`${f.id} saved. ${module === 'sales' ? 'Stock issued' : 'Stock received'}; order status ${order.status}.`);
      navigate({module, tab: 'orders'}); return;
    });
  }
  document.querySelector('[data-ord-cancel]')?.addEventListener('click', () => navigate({module: F.module, tab: 'orders'}));
}

function save(form, module, kind, render, notify, navigate) {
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
  if (!lines.length) { notify('Add at least one line.'); return; }
  for (const l of lines) {
    if (!l.item || !ITEMS.some((i) => i.code === l.item)) { notify('Choose a valid item on every line.'); return; }
    if (Number(l.qty) <= 0) { notify(`Enter a quantity greater than zero for ${l.item}.`); return; }
    if (Number(l.price) < 0) { notify(`The price for ${l.item} cannot be negative.`); return; }
    if (Number(l.tax) < 0 || Number(l.tax) > 100) { notify(`The tax rate for ${l.item} must be between 0 and 100.`); return; }
  }
  const list = kind === 'quote' ? QUOTES : kind === 'rfq' ? RFQS : ORDERS;
  const editing = v.editingCode || '';
  if (editing) {
    const rec = list.find((r) => r.id === editing);
    if (!rec) { notify('The document is not in the register.'); return; }
    Object.assign(rec, {party: v.party, date: v.date, due: v.due || rec.due, validUntil: v.validUntil || rec.validUntil, reference: v.reference || '', description: v.description || '', warehouse: v.warehouse || rec.warehouse, lines: lines.map((l, i) => ({...l, fulfilled: rec.lines[i]?.fulfilled || 0, invoiced: rec.lines[i]?.invoiced || 0}))});
    audit('update', rec.id, 'Draft updated');
    notify(`${rec.id} updated.`);
  } else {
    const prefix = kind === 'quote' ? 'SQ-2026-' : kind === 'rfq' ? 'RFQ-2026-' : module === 'sales' ? 'SO-2026-' : 'PO-2026-';
    const id = nextId(prefix, list);
    list.push({id, module, party: v.party, date: v.date, due: v.due || '', validUntil: v.validUntil || '', reference: v.reference || '', description: v.description || '', warehouse: v.warehouse || 'WH-KHI', status: 'draft', lines: lines.map((l) => ({...l, fulfilled: 0, invoiced: 0})), invoiceId: '', source: 'manual'});
    audit('create', id, 'Draft created');
    notify(`${id} saved as a draft.`);
  }
  navigate({module, tab: kind === 'quote' ? 'quotations' : kind === 'rfq' ? 'rfqs' : 'orders'});
}

export function view(module, tab = 'dashboard') {
  F.module = module;
  if (tab === 'quotations') return register(module, 'quote');
  if (tab === 'rfqs') return register(module, 'rfq');
  if (tab === 'orders') return register(module, 'order');
  if (tab === 'deliveries' || tab === 'receipts') {
    const rows = FULFILMENTS.filter((f) => f.module === module);
    return `<section class="panel"><div class="panel-head"><h2>${module === 'sales' ? 'Deliveries' : 'Goods receipts'}</h2><span class="badge">${rows.length}</span></div><div class="table-scroll"><table><thead><tr><th>Number</th><th>Order</th><th>Date</th><th>Warehouse</th><th>Reference</th><th class="numeric">Lines</th></tr></thead><tbody>${rows.map((f) => `<tr><td class="mono">${e(f.id)}</td><td>${e(f.order)}</td><td>${e(f.date)}</td><td>${e(f.warehouse)}</td><td>${e(f.reference || '—')}</td><td class="numeric">${f.lines.length}</td></tr>`).join('') || '<tr><td colspan="6">No fulfilment documents yet.</td></tr>'}</tbody></table></div></section>`;
  }
  if (tab === 'parties') {
    const rows = PARTIES.filter((p) => p.type === (module === 'sales' ? 'customer' : 'supplier'));
    return `<section class="panel"><div class="panel-head"><h2>${module === 'sales' ? 'Customers' : 'Suppliers'}</h2><span class="badge">${rows.length}</span></div><div class="table-scroll"><table><thead><tr><th>Code</th><th>Party</th><th>Group</th><th>Terms</th><th>Status</th></tr></thead><tbody>${rows.map((p) => `<tr><td class="mono">${e(p.code)}</td><td>${e(p.name)}</td><td>${e(p.group)}</td><td>${p.terms} days</td><td>${badge(p.status, p.status === 'Hold' ? 'warn' : 'good')}</td></tr>`).join('')}</tbody></table></div><div class="table-footer">Party master is shared with Accounting. Open items, credit limits and statements are on Accounting → Parties.</div></section>`;
  }
  return dashboard(module);
}
